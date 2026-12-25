// @vitest-environment happy-dom
// apps/web/src/components/csat/bundle/__tests__/BundleFlow.test.tsx
//
// 기출 묶음 화면 — 수용 #1(키보드만으로 완주, 컴포넌트 수준) · #2(세 갈래가 다르게 열린다) · 전이 제출(phase transfer + src).
// 서버는 fetch 흉내로 대신한다. 모든 조작은 `press` — 초점을 옮기고(Tab 순서에 있는 활성 단추인지 확인) Enter 로 누른다.
// (저장소에 @testing-library 가 없다 — happy-dom 은 단추의 Enter → click 기본 동작을 하지 않아 그 기본 동작을 같은 자리에서 낸다.)
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('@/lib/analytics/client', () => ({ track: vi.fn() }))
const store = vi.hoisted(() => ({ formulas: [] as unknown[] }))
vi.mock('@/lib/csat/session/store', () => ({
  updateDissectionRecord: async (fn: (r: { formulas: unknown[]; updatedAt: number }) => { formulas: unknown[] }) => {
    const next = fn({ formulas: store.formulas, updatedAt: 0 })
    store.formulas = next.formulas
    return { record: next, saved: true }
  },
}))

// 기기 문제지 — 읽힌 원문을 알리고, 문장 범위를 고르는 단추 하나
const paperMissing = new Set<string>()
vi.mock('@/components/csat/theater/ItemPaper', async () => {
  const { useEffect } = await import('react')
  return {
    // 묶음 시작의 시험지 준비 — 회차별로 준비됨/필요를 테스트가 정한다
    warmExamPaper: async (_c: unknown, examId: string) => !paperMissing.has(examId),
    ItemPaper: ({ examId, no, onPassageChange, onSentenceSelect }: { examId: string; no: number; onPassageChange?: (p: unknown) => void; onSentenceSelect?: (r: { start: number; end: number }) => void }) => {
      useEffect(() => { onPassageChange?.({ itemId: `${examId}#${no}`, passage: 'PASSAGE', status: 'ready' }) }, [examId, no])
      return onSentenceSelect ? <button type="button" data-testid="paper-pick" onClick={() => onSentenceSelect({ start: 10, end: 20 })}>짚기</button> : null
    },
  }
})
vi.mock('@/components/csat/theater/judge-paper-pick', async (orig) => ({ ...(await orig<object>()), skeletonSentenceForRange: () => 5 }))

import { track } from '@/lib/analytics/client'
import type { TtsAdapter } from '@/lib/csat/lecture/tts'
import type { PublicBundle } from '@/lib/csat/bundles/model'
import { BundleFlow } from '../BundleFlow'
import { TransferItem } from '../BundleSteps'
// 서버가 실제로 싣는 자료 — 판단 전 조각(publicBundleOf)과 공개 뒤 원장 묶음(reveal 응답)
import { criteriaSliceOf } from '@/lib/csat/method/ledger'
import { lureBundleOf } from '@/lib/csat/method/reveal-ledger'
import { getGateLecture } from '@/lib/csat/method/gate-lectures'
import { solidEvidence } from '../bundle-api'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const BUNDLE: PublicBundle = {
  id: 'purpose-01',
  title: '글의 목적 — 배경과 용건 가르기',
  typeId: 'R-PURPOSE',
  criteria: criteriaSliceOf('R-PURPOSE'),
  relationLabel: '글의 목적',
  task: { prompt: '이 유형이 재는 관계는 무엇일까요?', options: ['가장 자세한 사실', '배경과 새로 요구하는 문장을 가른다', '마지막 문단 요약'] },
  items: [
    { id: '2026#18', slug: '2026-18', role: 'study', label: '2026 수능 18번', analysisVersion: 4, sentences: [80, 90, 70, 60, 100, 120, 80, 40, 30], judgeable: true, srcSlug: null, underlines: null },
    { id: 'M2609#18', slug: 'M2609-18', role: 'study', label: '2025.09 모평 18번', analysisVersion: 4, sentences: [60, 70, 80, 90, 100, 60, 50, 40, 30], judgeable: true, srcSlug: null, underlines: null },
    { id: 'M2706#18', slug: 'M2706-18', role: 'transfer', label: '2026.06 모평 18번', analysisVersion: 5, sentences: [50, 60, 70, 80, 90, 60, 50, 40], judgeable: true, srcSlug: 'M2609-18', underlines: null },
  ],
}
const LABELS = { background: '배경', support: '뒷받침', speech_act: '용건', closing: '맺음' }
const NOTES: Record<string, object> = {
  '2026#18': { itemId: '2026#18', roles: ['background', 'background', 'background', 'background', 'background', 'speech_act', 'support', 'closing', 'closing'], roleLabels: LABELS, evidence: [5, 6], lureSpots: { '1': [1], '3': [5], '4': [3, 4], '5': [2, 4] }, lureHow: { '4': '주체를 뒤집었다' }, frame: '요청', cue: '학교의 결정은 배경이다' },
  'M2609#18': { itemId: 'M2609#18', roles: ['background', 'background', 'support', 'support', 'speech_act', 'support', 'closing', 'closing', 'closing'], roleLabels: LABELS, evidence: [4, 5], lureSpots: { '1': [1, 2], '3': [0, 2], '4': [0], '5': [3, 4] }, lureHow: { '4': '강사를 섭외 대상으로 주체를 뒤집었다', '5': '옮긴다는 결정을 취소로 뒤집었다' }, frame: '통보', cue: '좌석 부족은 원인이다', pairs: { answer: [{ from: 'we have decided to', to: '알리려고', k: '서술어' }, { from: 'move the location', to: '장소 변경', k: '목적어' }], lures: { '4': [{ keep: '강사', from: '강사가 보낸다', to: '강사를 섭외한다', k: '주체', kind: '주체 뒤집힘' }], '5': [{ keep: '결정', from: '장소를 옮긴다', to: '프로그램 취소', k: '방향', kind: '방향 뒤집힘' }] } } },
  'M2706#18': { itemId: 'M2706#18', roles: ['background', 'background', 'background', 'speech_act', 'support', 'support', 'closing', 'closing'], roleLabels: LABELS, evidence: [3], lureSpots: {}, lureHow: {}, frame: '요청', cue: '뒷절에 요청이 붙어 있다' },
}
const cue = (id: string, text: string, t = 'head') => ({ id, order: 1, target: t.startsWith('sentence:') ? { kind: 'anchor', id: t } : { kind: 'analysis', id: t }, role: 'intro', segments: [{ lang: 'ko-KR', text }], est_sec: 0, pause_after_ms: 0 })
const FRAG: Record<string, object> = {
  open: { kind: 'open', choice: null, size: null, parts: [{ cues: [cue('c1', '여는 말')], pause: { after: 'c1', ask: 'pick-option', prompt: '결정은 무엇일까요?', options: ['배경', '할 일'], accept: 0 } }, { cues: [cue('c2', '이어서')], pause: null }] },
  transform: { kind: 'transform', choice: null, size: null, parts: [{ cues: [cue('c1', '여기 여섯 번째 문장', 'sentence:5')], pause: { after: 'c1', ask: 'pick-sentence', prompt: '용건 문장을 짚어 보세요', accept: [5] } }, { cues: [cue('c2', '옮겼죠')], pause: null }] },
  lure: { kind: 'lure', choice: null, size: 'short', parts: [{ cues: [cue('l1-c1', '짧은 오답')], pause: null }] },
  contrast: { kind: 'contrast', choice: null, size: null, parts: [{ cues: [cue('c1', '두 편지를 나란히')], pause: null }] },
}
const CONTRAST = {
  contrast: { same: ['앞쪽은 배경이었다'], different: ['하나는 요청, 하나는 통보'] },
  criterion: { rule: '용건 문장 하나가 목적을 정한다', condition: '배경과 용건이 나뉜 편지', shortcut: '결론 연결어 뒤', breaks: '연결어 없이 뒷절에 요청', fallback: '받는 사람에게 새로 일어날 일인지 묻는다' },
  roleLabels: LABELS,
  maps: [
    { itemId: '2026#18', roles: (NOTES['2026#18'] as { roles: string[] }).roles, evidence: [5, 6] },
    { itemId: 'M2609#18', roles: (NOTES['M2609#18'] as { roles: string[] }).roles, evidence: [4, 5] },
  ],
}
const reveal = (answer: number, evidence: number[] = []) => ({ gate: { answer, evidence, selection: null, transform_note: null }, blocks: [{ key: 'analysis:reject:4', kind: 'reject', title: '', chips: [{ text: '오답', tone: 'warn' }, { text: '주체 역전' }], body: [], quote: null }] })

type Judged = { isCorrect: boolean; answer: number; gate?: number[] }
let answers: Record<string, Judged>
let calls: { url: string; method: string; body: Record<string, unknown> | null }[]
const ok = (b: object) => new Response(JSON.stringify({ ok: true, ...b }), { status: 200, headers: { 'content-type': 'application/json' } })

function server(url: string, init?: RequestInit): Response {
  const method = init?.method ?? 'GET'
  const body = init?.body ? (JSON.parse(String(init.body)) as Record<string, unknown>) : null
  calls.push({ url, method, body })
  const u = new URL(url, 'http://x')
  const item = /\/api\/csat\/item\/([^/]+)\/(\w+)/.exec(u.pathname)
  if (u.pathname.endsWith('/task')) return ok({ correct: body?.pick === 1, accept: 1, why: '목적은 받는 사람에게 일어날 일입니다' })
  if (item && item[2] === 'reveal') return ok({ outcome: 'applied' })
  if (item && item[2] === 'judgment') return ok({ reveal: reveal(2) })
  if (item && item[2] === 'answer') {
    const a = answers[item[1]]
    return ok({ stored: true, isCorrect: a.isCorrect, choice: body?.choice, evidenceSentence: body?.evidenceSentence, evidenceMatch: a.gate ? a.gate.includes(Number(body?.evidenceSentence)) : a.isCorrect, reveal: reveal(a.answer, a.gate) })
  }
  if (u.pathname.endsWith('/reveal') && u.searchParams.get('part') === 'contrast') return ok({ contrast: CONTRAST })
  if (u.pathname.endsWith('/reveal')) {
    const id = BUNDLE.items.find((x) => x.slug === u.searchParams.get('item'))!.id
    return ok({ reveal: { ...NOTES[id], ledger: lureBundleOf('R-PURPOSE') } })
  }
  if (u.pathname.endsWith('/lecture')) return ok({ fragment: FRAG[u.searchParams.get('kind')!] })
  return new Response('{}', { status: 404 })
}

const instant = async (): Promise<TtsAdapter> => ({
  kind: 'silent',
  leadMs: 0,
  speak: async () => ({ completed: true, cancelled: false, errors: [], spoken: 1, planned: 1 }),
  pause() {},
  resume() {},
  cancel() {},
  setRate() {},
})

let root: Root | null = null
let host: HTMLDivElement | null = null
beforeEach(() => {
  answers = {}
  calls = []
  store.formulas = []
  vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => server(url, init)))
  vi.mocked(track).mockClear()
})
afterEach(() => {
  act(() => root?.unmount())
  host?.remove()
  root = null
  vi.unstubAllGlobals()
})

function mount(paperCatalog: unknown = null) {
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
  act(() => root!.render(<BundleFlow bundle={BUNDLE} signedIn makeAdapter={instant} paperCatalog={paperCatalog as never} />))
}
const q = (id: string) => host!.querySelector<HTMLElement>(`[data-testid="${id}"]`)
const flush = () => act(async () => { await new Promise((r) => setTimeout(r, 0)) })
async function until(id: string) {
  for (let i = 0; i < 60; i += 1) {
    if (q(id)) return q(id)!
    // 판단 전 걸음(PROCESS_V2 · LedgerProcess)이 선지를 잠갔으면 키보드로 「걸음 건너뛰고 선지 열기」 — 걸음 흐름 자체는 ledger-process.test 가 본다
    if (id.startsWith('judge-') && q('ledger-skip')) {
      const skip = q('ledger-skip')!
      skip.focus()
      await act(async () => { skip.click() })
    }
    await flush()
  }
  throw new Error(`안 보임: ${id} (지금 장면 ${q('bundle-flow')?.dataset.stage})`)
}
/** 키보드로 누른다 — 초점이 갈 수 있는 활성 단추 · 링크여야 한다 */
async function press(id: string) {
  const el = await until(id)
  expect(['BUTTON', 'A']).toContain(el.tagName)
  expect((el as HTMLButtonElement).disabled ?? false).toBe(false)
  // 단추 묶음(roving · data-roving)의 칸은 Tab 한 자리 + 화살표로 닿는다 — 그 밖은 저마다 Tab 자리여야 한다
  if (!el.closest('[data-roving]')) expect(Number(el.getAttribute("tabindex") ?? 0)).toBeGreaterThanOrEqual(0)
  el.focus()
  expect(document.activeElement).toBe(el)
  await act(async () => {
    el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
    el.click()
    el.dispatchEvent(new KeyboardEvent('keyup', { key: 'Enter', bubbles: true }))
  })
  await flush()
}
async function toFirstItem() {
  mount()
  await press('bundle-task-1')
  expect(q('bundle-task-feedback')!.textContent).toContain('목적은 받는 사람에게')
  await press('bundle-start')
  await until('bundle-item-0')
}
/** 선지 · 확신은 라디오 묶음 — Tab 으로 묶음의 정지점(하나뿐) 에 들어가 화살표로 옮겨 고른다 */
async function choose(id: string) {
  const target = await until(id)
  const group = target.closest('[role="radiogroup"]')!
  const stops = [...group.querySelectorAll<HTMLElement>('[role="radio"]')].filter((r) => r.tabIndex === 0)
  expect(stops).toHaveLength(1)
  stops[0].focus()
  const key = async (k: string) => {
    await act(async () => { document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true })) })
  }
  await key('Home')
  for (let i = 0; i < 5 && document.activeElement !== target; i++) await key('ArrowDown')
  expect(document.activeElement).toBe(target)
  expect(target.getAttribute('aria-checked')).toBe('true')
  await flush()
}
async function judge(choice: number, sentence: number, confidence: 'sure' | 'unsure' | 'guess' | null) {
  await choose(`judge-choice-${choice}`)
  await press(`judge-sentence-${sentence}`)
  if (confidence) await choose(`judge-confidence-${confidence}`)
  await press('judge-submit')
}
/** 같이 가는 강의를 끝까지 — 멈춤 둘(고르기 · 짚기)에 답하며 */
async function walkGuided() {
  await press('bundle-lecture-start')
  await until('bundle-lecture-pause')
  expect(q('bundle-lecture-pause')!.dataset.ask).toBe('pick-option')
  await press('bundle-lecture-pause-opt-1')
  expect(q('bundle-lecture-pause-feedback')!.textContent).not.toMatch(/틀렸|오답|점/)
  await press('bundle-lecture-continue')
  await until('bundle-lecture-pause-map')
  await press('bundle-lecture-pause-map-s5')
  expect(q('bundle-lecture-pause-feedback')!.textContent).toContain('그 자리예요')
  await press('bundle-lecture-continue')
  await until('bundle-lecture-done')
}

describe('기출 묶음 — 키보드만으로 완주', () => {
  it('시작 → 과제 → 문항1(같이 가는 길) → 문항2(대조 길) → 대조 장 → 전이 → 마침', async () => {
    answers = { 'M2609-18': { isCorrect: false, answer: 2 }, 'M2706-18': { isCorrect: true, answer: 2 } }
    await toFirstItem()
    // 정답 자료는 판단 전에 받지 않는다
    expect(calls.some((c) => c.url.includes('/api/csat/bundle/purpose-01/reveal'))).toBe(false)
    expect(q('bundle-recommend')).not.toBeNull()

    // 문항 1 — 권한 대로 같이 가는 길(판단 없이 = viewed_first 열람 → 정답 요청)
    await press('bundle-recommend-guided')
    await until('bundle-guided')
    expect(q('bundle-item-0')!.dataset.path).toBe('guided')
    expect(calls.find((c) => c.url === '/api/csat/item/2026-18/reveal')?.body).toMatchObject({ help: 'viewed_first' })
    expect(calls.find((c) => c.url === '/api/csat/item/2026-18/judgment')?.body).toMatchObject({ analysisVersion: 4, source: 'judgment_scene' })
    await walkGuided()
    expect(q('bundle-answer')!.textContent).toContain('②')
    await press('bundle-next')

    // 문항 1 끝 — 가져갈 한 줄: 보여 주지 않고 채운다. 틀린 조각은 되돌아오고 자막이 왜 아닌지 말한다(정오 색 · 벌점 없음)
    await until('bundle-take')
    expect(q('bundle-take-line')!.textContent).not.toContain('바라는 일')
    expect(q('bundle-take-next')).toBeNull()
    await press('bundle-take-piece-많이 나온 일')
    expect(q('bundle-take-scene')!.textContent).toContain('바라는 일이 아니에요')
    expect(q('bundle-take-piece-많이 나온 일')!.hasAttribute('disabled')).toBe(false)
    await press('bundle-take-piece-바라는 일')
    await press('bundle-take-piece-시키는 행동')
    expect(q('bundle-take')!.dataset.done).toBe('true')
    expect(q('bundle-take-line')!.textContent).toBe('글쓴이가 받는 이에게 바라는 일이 목적. 이미 된 일을 걸러 내고 시키는 행동을 잡는다.')
    // 채운 뒤 자막이 한 줄을 글자 그대로 · 세 층(맞힌 길이라 「내가 걸린 곳」 없음) + 「단,」
    expect(q('bundle-take-scene')!.querySelector('figcaption')!.textContent).toContain('글쓴이가 받는 이에게 바라는 일이 목적. 이미 된 일을 걸러 내고 시키는 행동을 잡는다.')
    expect(q('bundle-take-cases')!.textContent).toContain('학교의 결정은 배경이다')
    expect(q('bundle-take-cases')!.querySelector('[data-k="trap"]')).toBeNull()
    expect(q('bundle-take-cases')!.querySelector('[data-k="but"]')).not.toBeNull()
    // 네 번째 줄 — 오답은 이 물음으로(원장 ask)
    expect(q('bundle-take-cases')!.querySelector('[data-k="ask"]')!.textContent).toContain('선지 동사가 글쓴이가 부탁한 동사와 같은가?')
    await press('bundle-take-save')
    expect(store.formulas[0]).toMatchObject({ text: '글쓴이가 받는 이에게 바라는 일이 목적. 이미 된 일을 걸러 내고 시키는 행동을 잡는다.', type: 'R-PURPOSE', sources: ['2026#18'], cases: { '2026#18': '학교의 결정은 배경이다' } })
    await press('bundle-take-next')

    // 문항 2 시작 — 여는 말이 한 줄을 다시 말하지 않고, 한 곳만 비운 같은 채우기로 먼저 떠올린다
    await until('bundle-recall')
    expect(q('bundle-take-piece-시키는 행동')).toBeNull()
    await press('bundle-take-piece-바라는 일')
    await press('bundle-recall-go')

    // 문항 2 — ④ 를 헷갈린 채 골랐다 → 대조 길: 비튼 자리를 먼저 짚고 나서 비튼 방식 · 함정 이름
    await until('bundle-item-1')
    expect(q('bundle-recommend')).toBeNull()
    await judge(4, 3, 'unsure')
    await until('bundle-contrast-ask')
    expect(q('bundle-lure-how')).toBeNull()
    expect(q('bundle-contrast-map-tag-4')!.textContent).toBe('')
    // 대조 지도 머리 — 유형 이름 · 첫 걸음 say 를 글자로(번호 · 막대만이 아니다), 정답 번호는 없다
    expect(q('bundle-contrast-map-head')!.textContent).toContain('글의 목적')
    expect(q('bundle-contrast-map-head')!.textContent).not.toMatch(/[①-⑤]|정답/)
    expect(q('bundle-contrast-map-s0')!.textContent).toContain('1번째')
    await press('bundle-contrast-map-s0')
    expect(q('bundle-contrast-reveal')!.dataset.hit).toBe('true')
    expect(q('bundle-lure-how')!.textContent).toContain('주체를 뒤집었다')
    expect(q('bundle-trap-name')!.textContent).toBe('하나만 바꾸기')
    // 한 번에 한 장면: 고른 오답(④) 어긋남만 크게 — 근거 · 정답 · 다른 오답은 아직 없다
    expect(q('bundle-lure-scene-4')!.dataset.size).toBe('big')
    expect(q('bundle-transform')).toBeNull()
    expect(q('bundle-lure-other-5')).toBeNull()
    await press('bundle-scene-answer')
    expect(q('bundle-lure-scene-4')).toBeNull()
    expect(q('bundle-transform')!.dataset.total).toBe('2')
    expect(q('bundle-contrast-map-tag-4')!.textContent).toContain('용건')
    // 나머지 오답은 요청 시 — 눌렀을 때 작게
    await press('bundle-scene-others')
    await press('bundle-lure-other-5')
    expect(q('bundle-lure-scene-5')!.dataset.size).toBe('small')
    await press('bundle-next')
    // 오답을 골랐으니 「내가 걸린 곳」 이 열린다 — 같은 한 줄에 사례만 늘어난다
    await until('bundle-take')
    await press('bundle-take-piece-바라는 일')
    await press('bundle-take-piece-시키는 행동')
    expect(q('bundle-take-cases')!.querySelector('[data-k="trap"]')!.textContent).toContain('주체를 뒤집었다 (하나만 바꾸기)')
    await press('bundle-take-save')
    expect(store.formulas[0]).toMatchObject({ sources: ['2026#18', 'M2609#18'], cases: { 'M2609#18': '좌석 부족은 원인이다' } })
    await press('bundle-take-next')

    // 대조 장 — 겹쳐 보기 → 같았던 것 · 달랐던 것 · 기준 → 내 기준에 넣기
    await until('bundle-overlay-go')
    expect(q('bundle-criterion')).toBeNull()
    await press('bundle-overlay-go')
    expect(q('bundle-overlay')!.dataset.overlaid).toBe('true')
    expect(q('bundle-criterion')!.textContent).toContain('깨지면 돌아갈 원리')
    await press('bundle-criterion-save')
    expect(q('bundle-criterion-saved')).not.toBeNull()
    expect(store.formulas).toHaveLength(2)
    expect(store.formulas[1]).toMatchObject({ text: '용건 문장 하나가 목적을 정한다', conditions: '배경과 용건이 나뉜 편지', sources: ['2026#18', 'M2609#18'] })
    await press('bundle-to-transfer')

    // 전이 — 혼자(강의 없음 · 확신도 칸 없음) → phase transfer + src
    await until('bundle-transfer')
    expect(q('bundle-lecture-start')).toBeNull()
    expect(q('judge-confidence-sure')).toBeNull()
    const lectureCallsBefore = calls.filter((c) => c.url.includes('/lecture') && c.url.includes('M2706')).length
    await judge(2, 3, null)
    const sent = calls.find((c) => c.url === '/api/csat/item/M2706-18/answer')!
    expect(sent.body).toMatchObject({ phase: 'transfer', src: 'M2609-18', choice: 2, evidenceSentence: 3, analysisVersion: 5 })
    expect(lectureCallsBefore).toBe(0)
    await until('bundle-transfer-result')
    expect(q('bundle-transfer')!.dataset.outcome).toBe('held')
    expect(q('bundle-transfer-result')!.textContent).not.toMatch(/점수|정답률|\d+\s*%/)
    await press('bundle-finish-go')

    await until('bundle-finish')
    expect(q('bundle-finish-criterion')!.textContent).toContain('용건 문장 하나가 목적을 정한다')
    expect(q('bundle-finish-criteria')!.getAttribute('href')).toBe('/csat/criteria')
    // 장면이 바뀌면 제목에 초점
    expect(document.activeElement).toBe(q('bundle-stage-title'))
    const steps = vi.mocked(track).mock.calls.map((c) => (c[0] as { name: string; props: { step: string } }).props.step)
    expect(steps).toEqual(expect.arrayContaining(['start', 'task', 'skip', 'path', 'pause', 'take', 'recall', 'judge', 'lure_tap', 'overlay', 'criterion_saved', 'transfer', 'finish']))
  })
})

describe('세 갈래가 실제로 다르게 열린다', () => {
  it('맞음 + 확실 → 빠른 길: 짚기 없이 근거 → 정답 변환이 바로', async () => {
    answers = { '2026-18': { isCorrect: true, answer: 2 } }
    await toFirstItem()
    await judge(2, 5, 'sure')
    await until('bundle-fast')
    expect(q('bundle-item-0')!.dataset.path).toBe('fast')
    expect(q('bundle-transform')).not.toBeNull()
    expect(q('bundle-contrast-ask')).toBeNull()
    expect(q('bundle-guided')).toBeNull()
    expect(q('bundle-map-tag-5')!.textContent).toContain('근거')
  })

  it('틀림 → 대조 길: 짚기 전에는 비튼 방식 · 함정 이름 · 역할이 없다', async () => {
    answers = { '2026-18': { isCorrect: false, answer: 2 } }
    await toFirstItem()
    await judge(4, 1, 'sure')
    await until('bundle-contrast-ask')
    expect(q('bundle-item-0')!.dataset.path).toBe('contrast')
    expect(q('bundle-contrast-ask')!.textContent).toContain('④')
    expect(q('bundle-lure-how')).toBeNull()
    expect(q('bundle-trap-name')).toBeNull()
    expect(q('bundle-transform')).toBeNull()
    await press('bundle-contrast-map-s8')
    expect(q('bundle-contrast-reveal')!.dataset.hit).toBe('false')
    expect(q('bundle-contrast-reveal')!.textContent).toContain('점선')
    expect(q('bundle-contrast-map-s3')!.dataset.lure).toBe('true')
    expect(q('bundle-transform')).toBeNull()
    await press('bundle-scene-answer')
    expect(q('bundle-transform')).not.toBeNull()
  })

  it('찍음 → 같이 가는 길: 강의가 앞에서 끌고 멈춤에서 묻는다', async () => {
    answers = { '2026-18': { isCorrect: true, answer: 2 } }
    await toFirstItem()
    await judge(2, 5, 'guess')
    await until('bundle-guided')
    expect(q('bundle-item-0')!.dataset.path).toBe('guided')
    expect(q('bundle-transform')).toBeNull()
    await walkGuided()
    expect(q('bundle-transform')).not.toBeNull()
    expect(calls.filter((c) => c.url.includes('/lecture')).map((c) => new URL(c.url, 'http://x').searchParams.get('kind'))).toEqual(['open', 'transform', 'lure'])
  })
})

describe('원문 곁판', () => {
  it('곁판 없이(카탈로그 없음)도 판단 → 길이 열린다', async () => {
    answers = { '2026-18': { isCorrect: true, answer: 2 } }
    await toFirstItem()
    expect(q('bundle-paper')).toBeNull()
    await judge(2, 5, 'sure')
    await until('bundle-fast')
  })

  it('문제지에서 고른 문장이 근거 문장으로 제출된다', async () => {
    answers = { '2026-18': { isCorrect: true, answer: 2 } }
    mount({ items: [], exams: [] })
    await press('bundle-task-1')
    await press('bundle-start')
    await until('bundle-item-0')
    expect(q('bundle-paper')).not.toBeNull()
    await press('ledger-skip')
    await press('paper-pick')
    await choose('judge-choice-2')
    await choose('judge-confidence-sure')
    await press('judge-submit')
    await until('bundle-fast')
    // 공부 문항 = 걸음 전부(§6 ①) — 걸음을 받은 시도라 숙달 미산입(scaffold)으로 보낸다
    expect(calls.find((c) => c.url === '/api/csat/item/2026-18/answer')?.body).toMatchObject({ choice: 2, evidenceSentence: 5, scaffold: true })
  })

  it('준비 안 된 회차가 있으면 「시험지 없이 진행」을 골라야 시작되고, 그 문항은 곁판 없이 번호 막대로 짚는다', async () => {
    answers = { '2026-18': { isCorrect: true, answer: 2 } }
    paperMissing.add('2026')
    try {
      mount({ items: [], exams: [], papers: {} })
      await until('bundle-paper-2026')
      await act(async () => { await new Promise((r) => setTimeout(r, 0)) })
      expect(q('bundle-paper-2026')!.dataset.state).toBe('need')
      expect(q('bundle-paper-M2609')!.dataset.state).toBe('ready')
      await press('bundle-task-1')
      expect((q('bundle-start') as HTMLButtonElement).disabled).toBe(true)
      await press('bundle-no-paper-go')
      expect(q('bundle-no-paper')).not.toBeNull()
      await press('bundle-start')
      await until('bundle-item-0')
      expect(q('bundle-paper')).toBeNull()
      await press('ledger-skip')
      expect(q('judge-hint')!.textContent).toContain('시험지 없이')
      await press('judge-sentence-5')
      await choose('judge-choice-2')
      await choose('judge-confidence-sure')
      await press('judge-submit')
      await until('bundle-fast')
      expect(calls.find((c) => c.url === '/api/csat/item/2026-18/answer')?.body).toMatchObject({ choice: 2, evidenceSentence: 5 })
    } finally {
      paperMissing.clear()
    }
  })

  it('시험지가 열린 문항은 막대 대신 문제지에서 고른다(열리는 동안은 기다림 표시)', async () => {
    mount({ items: [], exams: [] })
    await press('bundle-task-1')
    await press('bundle-start')
    await until('bundle-item-0')
    await press('ledger-skip')
    expect(q('judge-paper-pick')).not.toBeNull()
    expect(q('judge-sentence-0')).toBeNull()
    // 원문이 주 영역(먼저 · 넓은 쪽), 답 · 확신이 곁
    expect(q('bundle-with-paper')!.dataset.layout).toBe('paper-main')
    expect(q('bundle-with-paper')!.firstElementChild!.getAttribute('data-testid')).toBe('bundle-paper')
  })
})

describe('전이 결과 — 실선은 서버가 판정한 근거', () => {
  it('묶음 메모 근거와 서버 근거가 다르면 서버 근거(gate.evidence)로 그린다 — 글과 그림이 맞는다', async () => {
    answers = { 'M2706-18': { isCorrect: true, answer: 2, gate: [4] } }
    host = document.createElement('div')
    document.body.appendChild(host)
    root = createRoot(host)
    act(() => root!.render(<TransferItem bundleId="purpose-01" item={BUNDLE.items[2]} onDone={() => {}} />))
    await choose('judge-choice-2')
    await press('judge-sentence-3')
    await press('judge-submit')
    await until('bundle-transfer-result')
    // 메모 근거는 [3], 서버 근거는 [4] — 고른 3 은 실선이 아니고, 글도 「달랐어요」
    expect(q('bundle-transfer')!.dataset.outcome).toBe('answer_only')
    expect(q('bundle-transfer-map-s4')!.dataset.evidence).toBe('true')
    expect(q('bundle-transfer-map-s3')!.dataset.evidence).toBe('false')
    expect(q('bundle-transfer-map-s3')!.dataset.picked).toBe('true')
  })
  it('서버 근거가 비었을 때만 묶음 근거로', () => {
    expect(solidEvidence({ gateEvidence: [] }, [3])).toEqual([3])
    expect(solidEvidence({ gateEvidence: [4] }, [3])).toEqual([4])
  })
})

describe('유형 관문 — 묶음 시작 화면 맨 위', () => {
  const mountGate = () => {
    host = document.createElement('div')
    document.body.appendChild(host)
    root = createRoot(host)
    act(() => root!.render(<BundleFlow bundle={{ ...BUNDLE, criteria: criteriaSliceOf(BUNDLE.typeId) }} signedIn makeAdapter={instant} gateLecture={getGateLecture(BUNDLE.typeId)} />))
  }
  beforeEach(() => window.localStorage.clear())

  it('처음 연 유형이면 펼쳐지고, 닫아도 시작 단계 그대로다 · 다시 열면 한 줄 띠 · 판단 전 정답 자료는 받지 않는다', async () => {
    mountGate()
    await until('type-gate')
    expect(q('bundle-flow')!.dataset.stage).toBe('start')
    expect(q('type-gate-caption')!.textContent).toContain(getGateLecture(BUNDLE.typeId)!.cues[0].s[0])
    await press('type-gate-skip')
    expect(q('type-gate-band')).not.toBeNull()
    expect(q('bundle-flow')!.dataset.stage).toBe('start')
    await press('bundle-task-1')
    await press('bundle-start')
    await until('bundle-item-0')
    expect(calls.some((c) => c.url.includes('/reveal'))).toBe(false)
  })
})
