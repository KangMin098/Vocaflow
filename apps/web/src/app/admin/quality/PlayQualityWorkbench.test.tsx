// apps/web/src/app/admin/quality/PlayQualityWorkbench.test.tsx
// @vitest-environment happy-dom
import React, { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { PlayQualityWorkbench } from './PlayQualityWorkbench'
vi.mock('@/lib/analytics/client', () => ({ track: vi.fn() }))
vi.mock('@/lib/play-factory/model', () => ({ factoryAssets: () => ['/kids/media/expansion/word.wav', '/kids/media/expansion/picture.webp'] }))
const draft = { id: 'draft-one', revision: 3, state: 'assembled', spec: { title: '햇살 소풍', words: ['sun', 'bag'] }, manifest: {} }
const request = vi.fn()
const response = (body: unknown, ok = true) => ({ ok, json: async () => body })
let root: Root, host: HTMLDivElement
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
beforeEach(() => { request.mockReset(); vi.stubGlobal('fetch', request); request.mockResolvedValue(response({ drafts: [draft] })); host = document.createElement('div'); document.body.append(host); root = createRoot(host) })
afterEach(async () => { await act(async () => root.unmount()); host.remove(); vi.unstubAllGlobals() })
async function render(mode: 'gates'|'judge' = 'judge') { await act(async () => root.render(<PlayQualityWorkbench mode={mode} initialDraftId="draft-one" />)) }
function submit() { return [...host.querySelectorAll('button')].find(b => b.textContent === '현재 개정의 판정 저장')! }
describe('shared platform Play content judge', () => {
  it('opens the linked draft, shows actual files and leaves every AI check undecided', async () => {
    await render()
    expect(host.querySelector('select')?.value).toBe('draft-one')
    const checks = [...host.querySelectorAll<HTMLInputElement>('input[type="checkbox"]')]
    expect(checks).toHaveLength(5); checks.forEach(check => expect(check.checked).toBe(false))
    expect(host.querySelector('img')?.getAttribute('src')).toBe('/kids/media/expansion/picture.webp')
    expect(submit().disabled).toBe(true)
    expect(host.querySelectorAll('textarea')).toHaveLength(1)
    expect(host.textContent).not.toContain('JSON')
  })
  it('persists an honest rejected decision and prevents duplicate submission', async () => {
    await render()
    const input = host.querySelector('textarea')!
    const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!
    await act(async () => { setter.call(input, '실제 음성을 확인했으나 목표 낱말과 발음이 일치하지 않아 다시 제작해야 합니다.'); input.dispatchEvent(new Event('input', { bubbles: true })) })
    let finish!: (value: unknown) => void
    request.mockImplementationOnce(() => new Promise(resolve => { finish = resolve }))
    await act(async () => { submit().click(); submit().click() })
    expect(request).toHaveBeenCalledTimes(2)
    const body = JSON.parse(request.mock.calls[1][1].body)
    expect(body).toMatchObject({ action: 'judge', id: 'draft-one', revision: 3, model: 'codex' })
    expect(Object.values(body.checks).every(value => value === false)).toBe(true)
    expect(body.reviewerId).toBeUndefined(); expect(body.subjectHash).toBeUndefined()
    await act(async () => finish(response({ draft: { ...draft, review: null } })))
    expect(host.querySelector('[role="status"]')?.textContent).toBe('미통과 판정을 저장했습니다. 수정 대기에 남습니다.')
  })
  it('shows source read failure without a passing result', async () => {
    request.mockResolvedValue(response({ error: '원천 DB unavailable' }, false))
    await render('gates')
    expect(host.querySelector('[role="status"]')?.textContent).toBe('원천 DB unavailable')
    expect(host.textContent).not.toContain('PASS')
  })
})
