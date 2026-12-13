// apps/web/src/app/admin/play/__tests__/video-source-curation.test.tsx
// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
vi.mock('@/components/admin/AdminScreenHelp', () => ({ AdminScreenHelp: () => null }))
vi.mock('../PlayOpenVideoLessons', () => ({ PlayOpenVideoLessons: () => null }))
import { PlayVideoSourceCuration } from '../PlayVideoSourceCuration'
import { PLAY_VIDEO_SOURCES } from '@/lib/play-video-sources/registry'
import type { VideoSourceCandidate } from '@/lib/play-video-sources/model'

const voa = PLAY_VIDEO_SOURCES.voa
const allChecks = Object.fromEntries(voa.rightsChecks.map(check => [check.id, true]))
function candidate(over: Partial<VideoSourceCandidate>): VideoSourceCandidate {
  return {
    id: 'c-1', sourceId: 'voa', externalId: 'voa-lle-level-1', title: 'LLE Lesson 1', series: 'LLE Level 1', url: 'https://learningenglish.voanews.com/a/lesson-1.html',
    mediaKind: 'video', useMode: 'overlay', durationSec: 300, license: 'VOA-public-domain', licenseEvidenceUrl: voa.licenseUrl,
    attribution: '“LLE Lesson 1” — VOA Learning English. Courtesy of Voice of America.', rightsChecks: allChecks, ageBand: 'kids', kidFit: 'fit', vLevel: 2, words: ['hello'],
    status: 'candidate', note: null, rightsSha256: 'a'.repeat(64), createdBy: 'me', reviewedBy: null, approvedSha256: null, decisionReason: null,
    createdAt: '2026-12-12T00:00:00Z', updatedAt: '2026-12-12T00:00:00Z', ...over,
  }
}

const fetchMock = vi.fn()
let host: HTMLDivElement, root: Root
const ok = (body: unknown, status = 200) => ({ ok: status < 400, status, json: async () => body })
async function mount(candidates: VideoSourceCandidate[] = [], actorId: string | null = 'me') {
  fetchMock.mockResolvedValueOnce(ok({ sources: Object.values(PLAY_VIDEO_SOURCES), candidates, gates: {}, actorId }))
  host = document.createElement('div'); document.body.append(host); root = createRoot(host)
  await act(async () => { root.render(<PlayVideoSourceCuration />) })
}
beforeEach(() => { vi.clearAllMocks(); Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true }); vi.stubGlobal('fetch', fetchMock) })
afterEach(() => { act(() => root.unmount()); host.remove(); vi.unstubAllGlobals() })

function buttons(name: string, scope: ParentNode = host) { return [...scope.querySelectorAll<HTMLButtonElement>('button')].filter(item => item.textContent === name) }
function button(name: string, scope: ParentNode = host) { const found = buttons(name, scope)[0]; if (!found) throw new Error(`Missing button ${name}`); return found }
function named<T extends Element = HTMLInputElement>(name: string) { const found = host.querySelector<T & Element>(`[name="${name}"]`); if (!found) throw new Error(`Missing field ${name}`); return found as T }
function type(name: string, value: string) {
  const node = named<HTMLInputElement | HTMLTextAreaElement>(name)
  const proto = node instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype
  act(() => { Object.getOwnPropertyDescriptor(proto, 'value')!.set!.call(node, value); node.dispatchEvent(new Event('input', { bubbles: true })) })
}
function choose(name: string, value: string) {
  const node = named<HTMLSelectElement>(name)
  act(() => { Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value')!.set!.call(node, value); node.dispatchEvent(new Event('change', { bubbles: true })) })
}
const status = () => host.querySelector('[role="status"]')!.textContent ?? ''
const gate = (title: string) => host.querySelector(`[aria-label="관문 미리보기"] [aria-label="${title}"]`)!.textContent ?? ''
const row = (id: string) => host.querySelector(`[data-candidate="${id}"]`)!
function starterTake(externalId: string) { act(() => button('후보로 담기', host.querySelector(`[data-starter="${externalId}"]`)!).click()) }

describe('Play video source curation', () => {
  it('renders the seven source cards in priority order and filters by card with aria-pressed', async () => {
    await mount([candidate({}), candidate({ id: 'c-2', sourceId: 'nasa', externalId: 'nasa-x', title: 'Moon', url: 'https://images.nasa.gov/details/x' })])
    const cards = [...host.querySelectorAll('[data-source-card]')]
    expect(cards.map(card => card.getAttribute('data-source-card'))).toEqual(['voa', 'storyweaver', 'bookdash', 'nasa', 'smithsonian', 'blender', 'pexels'])
    expect(cards[0].textContent).toContain('VOA-public-domain')
    expect(cards[0].textContent).toContain('출처 표기: 필수')
    expect(cards[0].textContent).toContain('후보 1')
    const license = cards[0].querySelector('a')!
    expect(license.getAttribute('href')).toBe(voa.licenseUrl); expect(license.getAttribute('target')).toBe('_blank'); expect(license.getAttribute('rel')).toContain('noopener')
    const nasaCard = cards[3].querySelector<HTMLButtonElement>('button')!
    act(() => nasaCard.click())
    expect(nasaCard.getAttribute('aria-pressed')).toBe('true')
    expect(host.querySelectorAll('[data-candidate]')).toHaveLength(1)
    expect(named<HTMLSelectElement>('sourceId').value).toBe('nasa')
    choose('filterSource', 'all'); expect(host.querySelectorAll('[data-candidate]')).toHaveLength(2)
    choose('filterStatus', 'approved'); expect(host.querySelectorAll('[data-candidate]')).toHaveLength(0)
    expect(host.textContent).toContain('조건에 맞는 후보가 없습니다.')
  })

  it('prefills the form from a starter and marks registered starters', async () => {
    await mount([candidate({})])
    expect(host.querySelector('[data-starter="voa-lle-level-1"]')!.textContent).toContain('등록됨')
    starterTake('voa-lle-anna-kids')
    expect(named('title').value).toBe("Let's Learn English with Anna")
    expect(named('externalId').value).toBe('voa-lle-anna-kids')
    expect(named('licenseEvidenceUrl').value).toBe(voa.licenseUrl)
    expect(named<HTMLSelectElement>('useMode').value).toBe('overlay')
    expect(named<HTMLTextAreaElement>('attribution').value).toContain('VOA Learning English')
    expect(fetchMock).toHaveBeenCalledOnce()
  })

  it('shows rights and kid gate issues as text in the live preview', async () => {
    await mount()
    starterTake('voa-lle-anna-kids')
    expect(gate('권리 관문')).toContain(`권리 확인 ${voa.rightsChecks.length}개 남음`)
    expect(gate('아이 관문')).toContain('연령대 kids 판정 필요')
    expect(gate('아이 관문')).toContain('영상 길이 필요')
    for (const check of voa.rightsChecks) act(() => named(`rights-${check.id}`).click())
    expect(gate('권리 관문')).toContain('통과')
    expect(gate('권리 관문')).not.toContain('남음')
    type('url', 'https://example.com/video')
    expect(gate('권리 관문')).toContain('자료 주소가 공식 도메인이 아님')
  })

  it('disables self-approval with the reason and allows a different reviewer', async () => {
    await mount([candidate({ status: 'rights_ok', createdBy: 'me' }), candidate({ id: 'c-2', externalId: 'other', status: 'rights_ok', createdBy: 'someone' })], 'me')
    expect(button('승인', row('c-1')).disabled).toBe(true)
    expect(row('c-1').textContent).toContain('등록자는 승인할 수 없습니다 — 다른 검수 계정')
    expect(button('승인', row('c-2')).disabled).toBe(false)
  })

  it('requires a reason of at least ten characters before holding', async () => {
    await mount([candidate({})])
    act(() => button('보류', row('c-1')).click())
    const confirm = () => button('보류 확정', row('c-1'))
    expect(confirm().disabled).toBe(true)
    type('decisionReason', '짧은 사유')
    expect(confirm().disabled).toBe(true)
    type('decisionReason', '원본 회차 주소 확인 전까지 보류합니다')
    expect(confirm().disabled).toBe(false)
    fetchMock.mockResolvedValueOnce(ok({ candidate: candidate({ status: 'held', decisionReason: '원본 회차 주소 확인 전까지 보류합니다' }) }))
    await act(async () => { confirm().click() })
    const [url, options] = fetchMock.mock.calls[1]
    expect(url).toBe('/api/admin/play/video-sources'); expect(options.method).toBe('PATCH')
    expect(JSON.parse(options.body)).toEqual({ id: 'c-1', action: 'hold', reason: '원본 회차 주소 확인 전까지 보류합니다' })
    expect(row('c-1').textContent).toContain('상태: 보류')
    expect(row('c-1').textContent).toContain('판정 사유: 원본 회차 주소 확인 전까지 보류합니다')
    expect(button('수정', row('c-1')).disabled).toBe(true)
  })

  it('shows the server error on a failed POST and keeps the form input', async () => {
    await mount()
    starterTake('voa-lle-anna-kids')
    type('url', 'https://learningenglish.voanews.com/a/anna-1.html')
    fetchMock.mockResolvedValueOnce(ok({ error: '같은 원천 ID 후보가 이미 있습니다.' }, 409))
    await act(async () => { button('후보 등록').click() })
    const [, options] = fetchMock.mock.calls[1]
    expect(options.method).toBe('POST'); expect(options.cache).toBe('no-store')
    const body = JSON.parse(options.body)
    expect(body.input.externalId).toBe('voa-lle-anna-kids'); expect(body.input.url).toBe('https://learningenglish.voanews.com/a/anna-1.html')
    expect(status()).toContain('같은 원천 ID 후보가 이미 있습니다.')
    expect(status()).not.toContain('저장')
    expect(named('title').value).toBe("Let's Learn English with Anna")
    expect(named('url').value).toBe('https://learningenglish.voanews.com/a/anna-1.html')
    expect(host.querySelectorAll('[data-candidate]')).toHaveLength(0)
  })

  it('sends the screen action as a PATCH body and shows the open_video link after approval', async () => {
    await mount([candidate({})], 'reviewer')
    fetchMock.mockResolvedValueOnce(ok({ candidate: candidate({ status: 'rights_ok' }) }))
    await act(async () => { button('권리 관문 통과', row('c-1')).click() })
    expect(JSON.parse(fetchMock.mock.calls[1][1].body)).toEqual({ id: 'c-1', action: 'screen' })
    expect(fetchMock.mock.calls[1][1].method).toBe('PATCH')
    fetchMock.mockResolvedValueOnce(ok({ candidate: candidate({ status: 'approved', reviewedBy: 'reviewer', approvedSha256: 'a'.repeat(64) }) }))
    await act(async () => { button('승인', row('c-1')).click() })
    expect(JSON.parse(fetchMock.mock.calls[2][1].body)).toEqual({ id: 'c-1', action: 'approve' })
    expect(row('c-1').textContent).toContain('open_video:c-1')
    expect(row('c-1').textContent).toContain('Play 조립 화면의 기존 공정 결과 연결에 종류 open_video, ID c-1')
    expect(row('c-1').textContent).toContain('승인이 현재 내용과 일치합니다')
  })

  it('ignores a double submit while a request is pending', async () => {
    await mount([candidate({})], 'reviewer')
    let resolve!: (value: unknown) => void
    fetchMock.mockReturnValueOnce(new Promise(done => { resolve = done }))
    const screen = button('권리 관문 통과', row('c-1'))
    await act(async () => { screen.click(); screen.click() })
    expect(fetchMock).toHaveBeenCalledTimes(2)
    await act(async () => { resolve(ok({ candidate: candidate({ status: 'rights_ok' }) })) })
    expect(row('c-1').textContent).toContain('상태: 권리 통과')
  })

  it('does not present a failed list read as zero candidates', async () => {
    fetchMock.mockResolvedValueOnce(ok({ error: '관리자 권한이 필요합니다.' }, 403))
    host = document.createElement('div'); document.body.append(host); root = createRoot(host)
    await act(async () => { root.render(<PlayVideoSourceCuration />) })
    expect(host.querySelector('[role="alert"]')!.textContent).toContain('관리자 권한이 필요합니다.')
    expect(host.querySelector('[data-source-card="voa"]')!.textContent).toContain('집계 실패')
  })

  it('shows which sources can reach Play, the StoryWeaver stock and a curation decision per starter', async () => {
    const inventory = {
      lessonsPublished: { blender: 4, nasa: 2 }, servedCandidates: ['blender:blender-wing-it'],
      storyweaver: { booksPublished: 20, booksReady: 26, booksV01: 0, catalogTotal: 19828, catalogEmergent: 2856, catalogLevel1: 5331, catalogImported: 50 },
      editionsByStatus: { in_review: 1 }, bundlesByStatus: { approved: 1 },
    }
    fetchMock.mockResolvedValueOnce(ok({ sources: Object.values(PLAY_VIDEO_SOURCES), candidates: [], gates: {}, actorId: 'me', inventory, inventoryError: null }))
    host = document.createElement('div'); document.body.append(host); root = createRoot(host)
    await act(async () => { root.render(<PlayVideoSourceCuration />) })
    const state = (id: string) => host.querySelector(`[data-readiness="${id}"]`)!.getAttribute('data-state')
    expect(state('blender')).toBe('serving')
    expect(state('voa')).toBe('blocked')
    expect(state('pexels')).toBe('needs_tool')
    expect(host.querySelector('[data-readiness="voa"]')!.textContent).toContain('voa_own')
    expect(host.querySelector('[data-storyweaver-stock]')!.textContent).toContain('Emergent 2,856')
    expect(host.querySelector('[data-source-card="voa"] [data-source-blocker]')).not.toBeNull()
    // VOA 카드의 시작 후보는 모두 보류
    expect([...host.querySelectorAll('[data-starter]')].every(li => li.getAttribute('data-decision') === 'hold')).toBe(true)
    act(() => button('6. Blender Studio Open Movies').click())
    const spring = host.querySelector('[data-starter="blender-spring"]')!
    expect(spring.getAttribute('data-decision')).toBe('exclude')
    expect(buttons('후보로 담기', spring)).toHaveLength(0)
    expect(host.querySelector('[data-starter="blender-wing-it"]')!.getAttribute('data-decision')).toBe('serving')
    expect(host.querySelector('[data-starter="blender-hero"]')!.getAttribute('data-decision')).toBe('review')
  })

  it('still judges sources from the registry when the inventory cannot be read', async () => {
    fetchMock.mockResolvedValueOnce(ok({ sources: Object.values(PLAY_VIDEO_SOURCES), candidates: [], gates: {}, actorId: 'me', inventory: null, inventoryError: 'Play 발행 재고를 읽지 못했습니다.' }))
    host = document.createElement('div'); document.body.append(host); root = createRoot(host)
    await act(async () => { root.render(<PlayVideoSourceCuration />) })
    expect(host.querySelector('[data-play-readiness] [role="alert"]')!.textContent).toContain('재고를 읽지 못했습니다')
    expect(host.querySelector('[data-readiness="blender"]')!.getAttribute('data-state')).toBe('ready')
    expect(host.querySelector('[data-storyweaver-stock]')).toBeNull()
  })
})
