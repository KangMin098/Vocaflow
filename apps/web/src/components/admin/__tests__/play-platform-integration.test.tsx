// apps/web/src/components/admin/__tests__/play-platform-integration.test.tsx
// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
vi.mock('server-only', () => ({}))
vi.mock('@/lib/play-factory/server', () => ({ factorySubjectHash: () => 'hash' }))
vi.mock('@/lib/analytics/client', () => ({ track: vi.fn() }))
const refresh = vi.hoisted(() => vi.fn())
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh }) }))
import { PlayAgeBandQueue } from '../PlayAgeBandQueue'
import { PlayCurriculumSupply } from '../PlayCurriculumSupply'
import { AdminWorkInbox } from '../AdminWorkInbox'
import type { AdminPlayDraft, AdminPlayPipeline } from '@/lib/admin/play-pipeline'
import type { DashboardStats } from '@/lib/admin/dashboard-stats'

const draft: AdminPlayDraft = { id: 'draft-1', revision: 3, title: '나의 방', unitId: 'my-room', islandId: 'sound-island', levelId: 'room-level', levelOrder: 1, vLevel: 0, words: ['bed', 'box'], state: 'assembled', manifestHash: 'hash', review: null, updatedAt: '2026-12-08T00:00:00Z', ageBandReview: null, qualityFailed: false }
let host: HTMLDivElement, root: Root
beforeEach(() => { host = document.createElement('div'); document.body.append(host); root = createRoot(host); Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true }); refresh.mockClear() })
afterEach(() => { act(() => root.unmount()); host.remove(); vi.unstubAllGlobals() })
function render(node: React.ReactNode) { act(() => root.render(node)) }
function buttons() { return [...host.querySelectorAll('button')] }
describe('shared Play admin surfaces', () => {
  it('shows real pending units and V-Level supply gaps, not just destination links', () => {
    const data: AdminPlayPipeline = { drafts: [draft], units: [], draftsAvailable: true, releaseAvailable: true }
    render(<PlayCurriculumSupply data={data}/>)
    expect(host.textContent).toContain('V0 · sound-island / room-level')
    expect(host.textContent).toContain('공급 부족: 발행 유닛 없음')
    expect(host.textContent).toContain('나의 방 (my-room) · r3 · assembled')
    expect(host.querySelector('a')?.getAttribute('href')).toBe('/admin/play?draft=draft-1')
  })
  it('distinguishes failed reads from empty supply', () => {
    render(<PlayCurriculumSupply data={{ drafts: [], units: [], draftsAvailable: false, releaseAvailable: false }}/>)
    expect(host.textContent).toContain('조회 불가')
    expect(host.textContent).not.toContain('공급이 필요합니다')
  })
  it('shows actual pending and rejected draft titles in the work inbox', () => {
    const stats = { books: { failed: 0, ready: 0 }, articles: { failed: 0, ready: 0 }, words: { pending: 0 } } as unknown as DashboardStats
    render(<AdminWorkInbox stats={stats} play={{ drafts: [draft, { ...draft, id: 'rejected', title: '재검토할 유닛', qualityFailed: true }], units: [], draftsAvailable: true, releaseAvailable: true }}/>)
    expect(host.textContent).toContain('나의 방 · r3')
    expect(host.textContent).toContain('검수 대기')
    expect(host.textContent).toContain('재검토할 유닛 · r3')
    expect(host.textContent).toContain('검수 실패 · 재검토')
  })
  it('refreshes shared state only after the server accepted the revision-bound judgement', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ draft: { revision: 4 } }) })
    vi.stubGlobal('fetch', fetchMock)
    render(<PlayAgeBandQueue drafts={[draft]} available/>)
    const textarea = host.querySelector('textarea')!
    await act(async () => { Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(textarea, '실제 그림과 음성을 확인했고 아이에게 적합한 맥락입니다.'); textarea.dispatchEvent(new Event('input', { bubbles: true })); textarea.dispatchEvent(new Event('change', { bubbles: true })) })
    await act(async () => { buttons()[1].click() })
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toMatchObject({ decision: 'rejected', revision: 3 })
    expect(refresh).toHaveBeenCalledOnce()
    expect(host.textContent).toContain('판정을 저장했습니다.')
  })
  it('has no optimistic approval when a concurrent server revision rejects the action', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: false, json: async () => ({ error: '개정이 바뀌었습니다.' }) })
    vi.stubGlobal('fetch', fetchMock)
    render(<PlayAgeBandQueue drafts={[draft]} available/>)
    expect(buttons().every(button => button.disabled)).toBe(true)
    const textarea = host.querySelector('textarea')!
    await act(async () => { const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!; setter.call(textarea, '실제 그림과 음성을 확인했고 아이에게 적합한 맥락입니다.'); textarea.dispatchEvent(new Event('input', { bubbles: true })); textarea.dispatchEvent(new Event('change', { bubbles: true })) })
    // React's text input event tracker differs across DOM adapters; use native event update above.
    expect(buttons()[0].disabled).toBe(false)
    await act(async () => { buttons()[0].click() })
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ action: 'age_band', id: 'draft-1', revision: 3, decision: 'approved', notes: '실제 그림과 음성을 확인했고 아이에게 적합한 맥락입니다.' })
    expect(host.textContent).toContain('개정이 바뀌었습니다.')
    expect(refresh).not.toHaveBeenCalled()
    expect(host.textContent).toContain('아이 적합성 미판정')
  })
})
