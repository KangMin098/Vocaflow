// apps/web/src/app/admin/quality/__tests__/story-review-workbench.test.tsx
// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import path from 'node:path'
vi.mock('@/lib/analytics/client', () => ({ track: vi.fn() }))
import { PlayStoryReviewWorkbench } from '../PlayStoryReviewWorkbench'
const receipt = JSON.parse(readFileSync(path.join(process.cwd(), 'content/play-story-assets/pip-snack/r2/5639f1b3c5ad7c01d767148ba3fbcca98229cd14ba109a5c12f4dbf3b8c0d171/receipt.json'), 'utf8'))
const locator = { id: 'pip-snack', revision: 2, briefHash: receipt.brief_sha256 }
const checks = { word_picture: 'unknown', character_style: 'unknown', child_safety: 'unknown', provenance: 'unknown', pronunciation: 'unknown' }
const bundle = (known = true) => ({ receipt, receiptHash: 'a'.repeat(64), producer: known ? { actorId: '11111111-1111-4111-8111-111111111111', attestation: 'operator_supplied_unverified' } : null, reviews: [] })
const response = (body: unknown, ok = true) => ({ ok, json: async () => body })
const fetchMock = vi.fn()
let host: HTMLDivElement, root: Root, mounted: boolean
beforeEach(() => { fetchMock.mockReset(); Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true }); vi.stubGlobal('fetch', fetchMock); host = document.createElement('div'); document.body.append(host); root = createRoot(host); mounted = true })
afterEach(() => { if (mounted) act(() => root.unmount()); host.remove(); vi.unstubAllGlobals() })
function render(initial = true) { act(() => root.render(<PlayStoryReviewWorkbench initialLocator={initial ? locator : undefined} />)) }
function button(name: string) { const node = [...host.querySelectorAll<HTMLButtonElement>('button')].find(node => node.textContent === name); if (!node) throw new Error(name); return node }
function field(name: string) { const label = [...host.querySelectorAll('label')].find(node => node.firstChild?.textContent === name); if (!label) throw new Error(name); return label.querySelector<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>('input,textarea,select')! }
function change(name: string, value: string) { const node = field(name); const prototype = node instanceof HTMLInputElement ? HTMLInputElement.prototype : node instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLSelectElement.prototype; Object.getOwnPropertyDescriptor(prototype, 'value')!.set!.call(node, value); node.dispatchEvent(new Event(node instanceof HTMLSelectElement ? 'change' : 'input', { bubbles: true })) }
const status = () => host.querySelector('[role="status"]')!.textContent
async function load(known = true) { fetchMock.mockResolvedValueOnce(response(bundle(known))); render(); await act(async () => button('현재 입고 자료 불러오기').click()) }
describe('private story content review workbench', () => {
  it('validates locator before network without a fabricated review', () => {
    render(false); act(() => button('현재 입고 자료 불러오기').click())
    expect(status()).toContain('입고 ID'); expect(fetchMock).not.toHaveBeenCalled(); expect(host.querySelector('select')).toBeNull()
  })
  it('shows exact protected media and transcript with unknown checks by default', async () => {
    await load()
    expect(host.querySelector('img')?.getAttribute('src')).toContain('/api/admin/play/story-review?id=pip-snack&revision=2&briefHash=')
    expect(host.querySelectorAll('select')).toHaveLength(6); expect(field('네 음원을 직접 듣고 발음·누락 확인').value).toBe('unknown')
    expect(host.querySelectorAll('audio')).toHaveLength(4); expect(button('현재 파일의 독립 판정 저장').disabled).toBe(true)
    expect(host.querySelector('[aria-label="보존한 이야기 판정"]')?.children).toHaveLength(0)
  })
  it('does not allow unknown producer to save or invent an authenticated identity', async () => {
    await load(false); expect(status()).toContain('제작자 계정 기록이 없어')
    expect(field('직접 확인한 근거·미확인 사유').closest('fieldset')?.disabled).toBe(true)
    act(() => button('현재 파일의 독립 판정 저장').click()); expect(fetchMock).toHaveBeenCalledTimes(1)
  })
  it('saves unknown verdicts with current receipt hash and no client actor identity', async () => {
    await load()
    const review = { reviewHash: 'b'.repeat(64), state: 'pending', model: 'codex', checks, notes: '그림과 실제 대본을 비교했으며 음성 발음은 아직 직접 듣지 못했습니다.' }
    fetchMock.mockResolvedValueOnce(response({ review, replayed: false, gateState: 'pending' }))
    act(() => change('직접 확인한 근거·미확인 사유', review.notes)); await act(async () => button('현재 파일의 독립 판정 저장').click())
    expect(status()).toContain('미확인 항목 있음')
    expect(JSON.parse(fetchMock.mock.calls[1][1].body)).toEqual({ ...locator, receiptHash: 'a'.repeat(64), model: 'codex', checks, notes: review.notes })
    expect(host.querySelector('[aria-label="보존한 이야기 판정"]')?.textContent).toContain(review.notes)
  })
  it('retains notes on failure, blocks duplicate submit and reports self-review rejection', async () => {
    await load(); let resolve!: (result: unknown) => void
    fetchMock.mockImplementationOnce(() => new Promise(done => { resolve = done }))
    const notes = '네 장면과 대본을 직접 검토한 기록이지만 제작자 자신은 검수할 수 없습니다.'
    act(() => change('직접 확인한 근거·미확인 사유', notes))
    act(() => { button('현재 파일의 독립 판정 저장').click(); button('현재 파일의 독립 판정 저장').click() }); expect(fetchMock).toHaveBeenCalledTimes(2)
    await act(async () => resolve(response({ error: '제작자와 다른 검수자가 필요합니다.' }, false)))
    expect(status()).toContain('다른 검수자'); expect(button('현재 파일의 독립 판정 저장').disabled).toBe(false); expect(field('직접 확인한 근거·미확인 사유').value).toBe(notes)
  })
  it('shows authoritative failed gate even when the new record passes', async () => {
    await load()
    const notes = '이 기록의 항목은 통과했지만 보존된 다른 검수의 수정 필요를 취소하지 않습니다.'
    fetchMock.mockResolvedValueOnce(response({ review: { reviewHash: 'c'.repeat(64), state: 'approved_for_preview', model: 'codex', checks, notes }, gateState: 'changes_requested', replayed: false }))
    act(() => change('직접 확인한 근거·미확인 사유', notes)); await act(async () => button('현재 파일의 독립 판정 저장').click())
    expect(status()).toContain('수정 필요'); expect(status()).not.toContain('미리보기 검수 통과'); expect(host.textContent).toContain('새 제작 개정으로 입고')
  })
  it('changing locator removes prior assets and receipt binding', async () => {
    await load(); act(() => change('제작 개정', '3')); expect(host.querySelector('img,textarea')).toBeNull()
  })
  it('links only the approved current receipt to the existing Play preview area', async () => {
    fetchMock.mockResolvedValueOnce(response({ ...bundle(), gateState: 'approved_for_preview' })); render()
    await act(async () => button('현재 입고 자료 불러오기').click())
    const link = host.querySelector<HTMLAnchorElement>('a')!
    expect(link.textContent).toBe('검수한 개정의 패드 미리보기')
    expect(link.getAttribute('href')).toBe(`/admin/play/story-preview?id=pip-snack&revision=2&briefHash=${locator.briefHash}`)
    act(() => change('제작 개정', '3')); expect(host.querySelector('a')).toBeNull()
  })
  it('aborts lookup on unmount and ignores late results', async () => {
    let resolve!: (result: unknown) => void
    fetchMock.mockImplementationOnce(() => new Promise(done => { resolve = done })); render()
    act(() => button('현재 입고 자료 불러오기').click()); const signal = fetchMock.mock.calls[0][1].signal
    act(() => root.unmount()); mounted = false; expect(signal.aborted).toBe(true)
    await act(async () => resolve(response(bundle()))); expect(host.querySelector('img')).toBeNull()
  })
})
