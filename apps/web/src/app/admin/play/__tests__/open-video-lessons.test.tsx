// apps/web/src/app/admin/play/__tests__/open-video-lessons.test.tsx
// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
vi.mock('@/components/admin/AdminScreenHelp', () => ({ AdminScreenHelp: () => null }))
import { PlayOpenVideoLessons } from '../PlayOpenVideoLessons'
import type { LessonDraft } from '@/lib/play-video-sources/lesson'
import type { OpenVideoLessonRecord } from '@/lib/play-video-sources/lesson-server'
import type { VideoSourceCandidate } from '@/lib/play-video-sources/model'

const SHA_V = 'a'.repeat(64)
const SHA_P = 'b'.repeat(64)
const CREDITS = '“Daily Dweebs” (CC) Blender Foundation | studio.blender.org. English narration and quiz added by everyEn Play.'

function draft(change: (d: LessonDraft) => void = () => {}): LessonDraft {
  const d: LessonDraft = {
    slug: 'ov-daily-dweebs', titleKo: '강아지의 하루',
    media: {
      bucket: 'video', path: `play-open/ov-daily-dweebs/${SHA_V}.mp4`, sha256: SHA_V, bytes: 5_000_000, mime: 'video/mp4', durationSec: 60, width: 1280, height: 720,
      poster: { path: `play-open/ov-daily-dweebs/${SHA_P}.jpg`, sha256: SHA_P },
      original: { url: 'https://download.blender.org/demo/dailydweebs.mp4', sha256: 'c'.repeat(64), bytes: 9_000_000 },
    },
    cues: [
      { id: 'c1', atSec: 0, endSec: 4, caption: 'The sun is up.', words: ['sun'], stop: { prompt: '무엇이 보여요?', choices: ['sun', 'cat', 'dog'], answer: 'sun' } },
      { id: 'c2', atSec: 4, endSec: 9, caption: 'A big rabbit sits.', words: ['big', 'rabbit'] },
      { id: 'c3', atSec: 9.5, endSec: 14, caption: 'He sees a red apple.', words: ['red', 'apple'], stop: { prompt: '무엇을 봤어요?', choices: ['apple', 'ball', 'hat'], answer: 'apple' } },
    ],
    credits: CREDITS,
  }
  change(d)
  return d
}

function candidate(over: Partial<VideoSourceCandidate>): VideoSourceCandidate {
  return {
    id: 'cand-1', sourceId: 'blender', externalId: 'blender-daily-dweebs', title: 'The Daily Dweebs (2017)', series: null, url: 'https://studio.blender.org/projects/dailydweebs/',
    mediaKind: 'video', useMode: 'overlay', durationSec: 60, license: 'CC-BY-4.0', licenseEvidenceUrl: 'https://studio.blender.org/terms-and-conditions', attribution: CREDITS,
    rightsChecks: {}, ageBand: 'kids', kidFit: 'fit', vLevel: 0, words: ['dog'], status: 'approved', note: null, rightsSha256: 'e'.repeat(64), createdBy: 'other', reviewedBy: 'me',
    approvedSha256: 'e'.repeat(64), decisionReason: null, createdAt: '2026-12-12T00:00:00Z', updatedAt: '2026-12-12T00:00:00Z', ...over,
  }
}

function lesson(over: Partial<OpenVideoLessonRecord>): OpenVideoLessonRecord {
  const d = draft()
  return {
    id: 'l-1', slug: d.slug, revision: 1, candidateId: 'cand-1', candidateRightsSha256: 'e'.repeat(64), titleKo: d.titleKo, media: d.media, cues: d.cues, credits: d.credits, lessonSha256: 'f'.repeat(64),
    status: 'in_review', createdBy: 'me', reviewedBy: null, reviewedAt: null, reviewNote: null, reviewEvidence: null, reviewedLessonSha256: null, publishedBy: null, publishedAt: null,
    withdrawnBy: null, withdrawnAt: null, withdrawReason: null, createdAt: '2026-12-13T00:00:00Z', updatedAt: '2026-12-13T00:00:00Z', ...over,
  }
}

const candidates = [
  candidate({}),
  candidate({ id: 'cand-stale', title: 'Stale approval', approvedSha256: 'd'.repeat(64) }),
  candidate({ id: 'cand-footage', sourceId: 'pexels', title: 'Pexels dog', useMode: 'footage' }),
  candidate({ id: 'cand-rights', title: 'Rights only', status: 'rights_ok', approvedSha256: null }),
]

const fetchMock = vi.fn()
let host: HTMLDivElement, root: Root
let lessonsBody: unknown, lessonsStatus: number
const ok = (body: unknown, status = 200) => ({ ok: status < 400, status, json: async () => body })
const writes: { method: string; body: Record<string, unknown> }[] = []
let nextWrite: (() => unknown) | null = null

beforeEach(() => {
  vi.clearAllMocks()
  writes.length = 0; nextWrite = null
  lessonsStatus = 200
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://proj.supabase.co/')
  fetchMock.mockImplementation(async (url: string, init?: RequestInit) => {
    if (!init?.method || init.method === 'GET') {
      if (url === '/api/admin/play/open-video-lessons') return ok(lessonsBody, lessonsStatus)
      if (url === '/api/admin/play/video-sources') return ok({ candidates, gates: {}, actorId: 'me' })
      throw new Error(`unexpected GET ${url}`)
    }
    writes.push({ method: init.method, body: JSON.parse(String(init.body)) })
    if (!nextWrite) throw new Error('no write response prepared')
    const respond = nextWrite
    nextWrite = null
    return respond()
  })
  vi.stubGlobal('fetch', fetchMock)
})
afterEach(() => { act(() => root.unmount()); host.remove(); vi.unstubAllGlobals(); vi.unstubAllEnvs() })

async function mount(lessons: OpenVideoLessonRecord[] = [], actorId: string | null = 'me') {
  lessonsBody = { lessons, actorId }
  host = document.createElement('div'); document.body.append(host); root = createRoot(host)
  await act(async () => { root.render(<PlayOpenVideoLessons />) })
}

function buttons(name: string, scope: ParentNode = host) { return [...scope.querySelectorAll<HTMLButtonElement>('button')].filter(item => item.textContent === name) }
function button(name: string, scope: ParentNode = host) { const found = buttons(name, scope)[0]; if (!found) throw new Error(`Missing button ${name}`); return found }
function named<T extends Element = HTMLInputElement>(name: string, scope: ParentNode = host) { const found = scope.querySelector<T & Element>(`[name="${name}"]`); if (!found) throw new Error(`Missing field ${name}`); return found as T }
function type(name: string, value: string, scope: ParentNode = host) {
  const node = named<HTMLInputElement | HTMLTextAreaElement>(name, scope)
  const proto = node instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype
  act(() => { Object.getOwnPropertyDescriptor(proto, 'value')!.set!.call(node, value); node.dispatchEvent(new Event('input', { bubbles: true })) })
}
function choose(name: string, value: string, scope: ParentNode = host) {
  const node = named<HTMLSelectElement>(name, scope)
  act(() => { Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value')!.set!.call(node, value); node.dispatchEvent(new Event('change', { bubbles: true })) })
}
const status = () => host.querySelector('[data-lesson-notice]')!.textContent ?? ''
const row = (id: string) => host.querySelector(`[data-lesson="${id}"]`)!

describe('Play open video lessons admin', () => {
  it('lists revisions with status, candidate, words, cue counts, review evidence and publication', async () => {
    await mount([
      lesson({}),
      lesson({ id: 'l-2', revision: 2, status: 'published', createdBy: 'other', reviewedBy: 'me', reviewedAt: '2026-12-13T01:00:00Z', reviewNote: '전편을 대조했습니다.', reviewEvidence: { kind: 'ai_review', model: 'claude-opus-5-5', checks: ['자막 시각', '정답 화면', '크레디트'], framesChecked: 120 }, publishedAt: '2026-12-13T02:00:00Z', publishedBy: 'me' }),
      lesson({ id: 'l-3', revision: 3, status: 'withdrawn', withdrawnAt: '2026-12-13T03:00:00Z', withdrawReason: '새 개정으로 교체되었습니다(자동).' }),
    ])
    const first = row('l-1').textContent!
    expect(first).toContain('ov-daily-dweebs r1')
    expect(first).toContain('상태: 검수 대기')
    expect(first).toContain('The Daily Dweebs (2017) · Blender Studio Open Movies')
    expect(first).toContain('장면 3개 · 멈춤 질문 2개')
    expect(first).toContain('낱말: apple, ball, big, cat, dog, hat, rabbit, red, sun')
    expect(first).toContain('검수: 아직 없음')
    const second = row('l-2').textContent!
    expect(second).toContain('상태: 제공 중')
    expect(second).toContain('AI 검수(claude-opus-5-5) · 확인 3항목 · 프레임 120장')
    expect(second).toContain('검수 메모: 전편을 대조했습니다.')
    expect(second).toContain('제공 시작:')
    expect(row('l-3').textContent).toContain('사유: 새 개정으로 교체되었습니다(자동).')
  })

  it('offers only approved, current, video as_is/overlay candidates', async () => {
    await mount()
    const options = [...named<HTMLSelectElement>('lessonCandidate').options].map(o => o.value)
    expect(options).toEqual(['', 'cand-1'])
  })

  it('disables self-review with an explanation and allows another account', async () => {
    await mount([lesson({}), lesson({ id: 'l-2', createdBy: 'other' })])
    expect(button('검수', row('l-1')).disabled).toBe(true)
    expect(row('l-1').textContent).toContain('제작자는 검수할 수 없습니다 — 다른 계정이 검수합니다.')
    expect(button('검수', row('l-2')).disabled).toBe(false)
  })

  it('disables every write for the dev bypass (no actor)', async () => {
    await mount([lesson({ createdBy: 'other' }), lesson({ id: 'l-2', status: 'approved' })], null)
    expect(button('검수', row('l-1')).disabled).toBe(true)
    expect(button('제공 시작', row('l-2')).disabled).toBe(true)
    expect(row('l-1').textContent).toContain('실제 로그인 계정에서만')
  })

  it('previews the draft live: JSON errors, contract errors, then a cue table, stops and a captioned video', async () => {
    await mount()
    expect(button('검수 대기로 등록').disabled).toBe(true)
    type('lessonDraft', '{ nope')
    expect(host.querySelector('[data-draft-error]')!.textContent).toContain('JSON 형식이 아닙니다')
    type('lessonDraft', JSON.stringify(draft(d => { d.cues[1].atSec = 3 })))
    expect(host.querySelector('[data-draft-error]')!.textContent).toContain('2번 자막 시간이 순서·겹침·영상 길이를 벗어났습니다')
    type('lessonDraft', JSON.stringify(draft(d => { d.cues[2].stop!.choices = ['apple', 'red', 'hat'] })))
    expect(host.querySelector('[data-draft-error]')!.textContent).toContain('오답 보기가 자막에 들어 있어')
    type('lessonDraft', JSON.stringify(draft()))
    expect(host.querySelector('[data-draft-ok]')!.textContent).toContain('장면 3개 · 멈춤 질문 2개')
    expect(host.querySelectorAll('[data-cue]')).toHaveLength(3)
    expect(host.querySelector('[data-cue="c3"]')!.textContent).toContain('보기 apple / ball / hat · 정답 apple')
    const video = host.querySelector<HTMLVideoElement>('[data-lesson-video]')!
    expect(video.getAttribute('src')).toBe(`https://proj.supabase.co/storage/v1/object/public/video/play-open/ov-daily-dweebs/${SHA_V}.mp4`)
    expect(video.getAttribute('poster')).toBe(`https://proj.supabase.co/storage/v1/object/public/video/play-open/ov-daily-dweebs/${SHA_P}.jpg`)
    const track = video.querySelector('track')!
    expect(track.getAttribute('kind')).toBe('captions')
    expect(decodeURIComponent(track.getAttribute('src')!.split(',')[1])).toContain('00:00:09.500 --> 00:00:14.000\nHe sees a red apple.')
    expect(button('검수 대기로 등록').disabled).toBe(true)
    choose('lessonCandidate', 'cand-1')
    expect(button('검수 대기로 등록').disabled).toBe(false)
  })

  it('marks the cue under the playhead and seeks when a cue is pressed', async () => {
    await mount()
    type('lessonDraft', JSON.stringify(draft()))
    const list = host.querySelector('[aria-label="초안 영상 미리보기 — 장면 자막"]')!
    const cueButtons = [...list.querySelectorAll('button')]
    expect(cueButtons[0].getAttribute('aria-current')).toBe('true')
    act(() => cueButtons[2].click())
    expect(cueButtons[2].getAttribute('aria-current')).toBe('true')
    expect(cueButtons[2].textContent).toContain('지금 ▶')
    expect(cueButtons[0].getAttribute('aria-current')).toBeNull()
  })

  it('says so when no public storage URL is configured instead of faking a preview', async () => {
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', '')
    await mount()
    type('lessonDraft', JSON.stringify(draft()))
    expect(host.querySelector('[data-lesson-video]')).toBeNull()
    expect(host.textContent).toContain('영상 미리보기 주소가 없습니다')
  })

  it('blocks a credits mismatch before sending', async () => {
    await mount()
    choose('lessonCandidate', 'cand-1')
    type('lessonDraft', JSON.stringify(draft(d => { d.credits = 'Blender Foundation (CC BY 4.0)' })))
    expect(host.textContent).toContain('크레디트가 고른 후보의 출처 표기와 다릅니다')
    expect(button('검수 대기로 등록').disabled).toBe(true)
    expect(writes).toHaveLength(0)
  })

  it('creates a revision with the normalized draft and adds it to the list', async () => {
    await mount()
    choose('lessonCandidate', 'cand-1')
    type('lessonDraft', JSON.stringify(draft(d => { d.cues[1].words = ['BIG', 'rabbit'] })))
    nextWrite = () => ok({ lesson: lesson({ id: 'l-new', createdBy: 'me' }) }, 201)
    await act(async () => { button('검수 대기로 등록').click() })
    expect(writes).toEqual([{ method: 'POST', body: { draft: { ...draft(), cues: draft().cues }, candidateId: 'cand-1' } }])
    expect((writes[0].body.draft as LessonDraft).cues[1].words).toEqual(['big', 'rabbit'])
    expect(status()).toContain('ov-daily-dweebs r1 등록 — 현재 상태 검수 대기')
    expect(row('l-new')).toBeTruthy()
    expect(named<HTMLTextAreaElement>('lessonDraft').value).toBe('')
  })

  it('shows the server error, keeps the input and claims no success', async () => {
    await mount()
    choose('lessonCandidate', 'cand-1')
    const text = JSON.stringify(draft())
    type('lessonDraft', text)
    nextWrite = () => ok({ error: '낱말 관문을 통과하지 못했습니다 — kid_safe 아님: hat' }, 400)
    await act(async () => { button('검수 대기로 등록').click() })
    expect(status()).toContain('kid_safe 아님: hat')
    expect(status()).not.toContain('등록 —')
    expect(named<HTMLTextAreaElement>('lessonDraft').value).toBe(text)
    expect(host.querySelectorAll('[data-lesson]')).toHaveLength(0)
  })

  it('ignores a double submit while a request is pending', async () => {
    await mount()
    choose('lessonCandidate', 'cand-1')
    type('lessonDraft', JSON.stringify(draft()))
    let resolve!: (value: unknown) => void
    nextWrite = () => new Promise(done => { resolve = done })
    const submit = button('검수 대기로 등록')
    await act(async () => { submit.click(); submit.click() })
    expect(writes).toHaveLength(1)
    await act(async () => { resolve(ok({ lesson: lesson({ id: 'l-new' }) }, 201)) })
    expect(row('l-new')).toBeTruthy()
  })

  it('reviews with note and evidence; the submit stays off until the evidence is complete', async () => {
    await mount([lesson({ createdBy: 'other' })])
    act(() => button('검수', row('l-1')).click())
    const panel = host.querySelector('[aria-label="ov-daily-dweebs r1 검수"]')!
    expect(panel.querySelector('[data-lesson-video]')).toBeTruthy()
    expect(button('검수 확정', panel).disabled).toBe(true)
    type('reviewNote', '전편을 대조했습니다. 자막이 맞습니다.', panel)
    type('evidenceChecks', '자막 시각이 장면과 맞음\n\n정답이 화면에 보임', panel)
    expect(panel.textContent).toContain('확인 항목 3개 이상(지금 2개)')
    type('evidenceChecks', '자막 시각이 장면과 맞음\n정답이 화면에 보임\n크레디트가 끝에 보임', panel)
    choose('evidenceKind', 'ai_review', panel)
    expect(panel.textContent).toContain('AI 검수는 모델 이름 필요')
    expect(button('검수 확정', panel).disabled).toBe(true)
    type('evidenceModel', 'claude-opus-5-5', panel)
    type('framesChecked', '120', panel)
    act(() => named('reviewDecision', panel).click())
    expect(button('검수 확정', panel).disabled).toBe(false)
    nextWrite = () => ok({ lesson: lesson({ createdBy: 'other', status: 'approved', reviewedBy: 'me', reviewedAt: '2026-12-13T01:00:00Z', reviewEvidence: { kind: 'ai_review', model: 'claude-opus-5-5', checks: ['a1', 'b2', 'c3'], framesChecked: 120 } }) })
    await act(async () => { button('검수 확정', panel).click() })
    expect(writes[0]).toEqual({ method: 'PATCH', body: { id: 'l-1', action: 'approve', note: '전편을 대조했습니다. 자막이 맞습니다.', evidence: { kind: 'ai_review', model: 'claude-opus-5-5', checks: ['자막 시각이 장면과 맞음', '정답이 화면에 보임', '크레디트가 끝에 보임'], framesChecked: 120 } } })
    expect(row('l-1').textContent).toContain('상태: 검수 통과')
    expect(host.querySelector('[aria-label="ov-daily-dweebs r1 검수"]')).toBeNull()
  })

  it('sends a rejection and keeps the panel open on a 403 self-review error', async () => {
    await mount([lesson({ createdBy: 'other' })])
    act(() => button('검수', row('l-1')).click())
    const panel = host.querySelector('[aria-label="ov-daily-dweebs r1 검수"]')!
    act(() => (panel.querySelector('[name="reviewDecision"][value="reject"]') as HTMLInputElement).click())
    type('reviewNote', '3번 자막이 장면보다 늦습니다.', panel)
    type('evidenceChecks', 'a1\nb2\nc3', panel)
    nextWrite = () => ok({ error: '제작자는 검수할 수 없습니다. 다른 계정이 검수합니다.' }, 403)
    await act(async () => { button('검수 확정', panel).click() })
    expect(writes[0].body).toMatchObject({ action: 'reject', evidence: { kind: 'human_review', checks: ['a1', 'b2', 'c3'] } })
    expect(status()).toContain('제작자는 검수할 수 없습니다')
    expect(named<HTMLTextAreaElement>('reviewNote').value).toBe('3번 자막이 장면보다 늦습니다.')
    expect(row('l-1').textContent).toContain('상태: 검수 대기')
  })

  it('publishes an approved revision and reloads the list', async () => {
    await mount([lesson({ status: 'approved', createdBy: 'other' })])
    nextWrite = () => ok({ lesson: lesson({ status: 'published', createdBy: 'other', publishedAt: '2026-12-13T02:00:00Z' }) })
    lessonsBody = { lessons: [lesson({ status: 'published', createdBy: 'other', publishedAt: '2026-12-13T02:00:00Z' })], actorId: 'me' }
    await act(async () => { button('제공 시작', row('l-1')).click() })
    expect(writes).toEqual([{ method: 'PATCH', body: { id: 'l-1', action: 'publish' } }])
    expect(status()).toContain('제공 시작 — 현재 상태 제공 중')
    expect(row('l-1').textContent).toContain('상태: 제공 중')
    expect(fetchMock.mock.calls.filter(([url, init]) => url === '/api/admin/play/open-video-lessons' && !init?.method)).toHaveLength(2)
  })

  it('shows a publish re-check failure without changing the status', async () => {
    await mount([lesson({ status: 'approved', createdBy: 'other' })])
    nextWrite = () => ok({ error: '후보 관문을 다시 통과하지 못했습니다: 승인 상태가 아님' }, 400)
    await act(async () => { button('제공 시작', row('l-1')).click() })
    expect(status()).toContain('후보 관문을 다시 통과하지 못했습니다')
    expect(row('l-1').textContent).toContain('상태: 검수 통과')
  })

  it('withdraws a published revision with a reason of 10 characters or more', async () => {
    await mount([lesson({ status: 'published', createdBy: 'other', publishedAt: '2026-12-13T02:00:00Z' })])
    act(() => button('제공 중지', row('l-1')).click())
    expect(button('중지 확정', row('l-1')).disabled).toBe(true)
    type('withdrawReason', '자막 오류를 발견했습니다.')
    nextWrite = () => ok({ lesson: lesson({ status: 'withdrawn', createdBy: 'other', publishedAt: '2026-12-13T02:00:00Z', withdrawnAt: '2026-12-13T03:00:00Z', withdrawReason: '자막 오류를 발견했습니다.' }) })
    await act(async () => { button('중지 확정', row('l-1')).click() })
    expect(writes[0]).toEqual({ method: 'PATCH', body: { id: 'l-1', action: 'withdraw', reason: '자막 오류를 발견했습니다.' } })
    expect(row('l-1').textContent).toContain('상태: 제공 중지')
    expect(row('l-1').textContent).toContain('사유: 자막 오류를 발견했습니다.')
  })

  it('does not present a failed list read as zero lessons', async () => {
    lessonsStatus = 403
    lessonsBody = { error: '관리자 권한이 필요합니다.' }
    host = document.createElement('div'); document.body.append(host); root = createRoot(host)
    await act(async () => { root.render(<PlayOpenVideoLessons />) })
    expect(host.querySelector('[role="alert"]')!.textContent).toContain('관리자 권한이 필요합니다.')
    expect(host.querySelector('[role="alert"]')!.textContent).toContain('0건이 아닙니다')
    expect(host.textContent).not.toContain('등록된 수업 개정이 없습니다')
  })
})
