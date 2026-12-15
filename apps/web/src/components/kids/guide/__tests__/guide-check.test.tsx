// apps/web/src/components/kids/guide/__tests__/guide-check.test.tsx
// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { PlayGuidePack } from '@/lib/play-factory/guide-pack'
import { toGuideView, type GuideView } from '@/lib/play-content/guide-view'
import { GuideCheck } from '../GuideCheck'

vi.mock('server-only', () => ({}))
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const items = [{ id: 'i0', label: 'fish', x: 20, y: 30 }, { id: 'i1', label: 'crab', x: 50, y: 50 }, { id: 'i2', label: 'star', x: 70, y: 60 }]
const view = (method: GuideView['method']): GuideView => ({
  bookId: 'b', revision: 2, island: 1, kind: 'find_count', learnKo: '', questionEn: 'How many fish?', options: [4, 5, 6], openPage: 0, evidencePage: 1, method,
  items, groups: ['sea'], countChoices: [2, 3, 4], moments: { open: null, point: { parentKo: '', parentTipKo: '', en: '', pipKo: '', clip: 'guide/b-point', pipClip: null }, link: null },
  linkKind: null, materialsKo: null, silent: false,
})
const pages = [0, 1, 2, 3].map(i => ({ image: `/p${i}.jpg`, imageAlt: `page ${i}` }))

let host: HTMLDivElement
let root: Root
beforeEach(() => { host = document.createElement('div'); document.body.append(host); root = createRoot(host) })
afterEach(() => { act(() => root.unmount()); host.remove() })

async function mount(method: GuideView['method']) {
  const onFirstResponse = vi.fn(async () => ({ correct: true, checked: '3' }))
  const onDone = vi.fn()
  const play = vi.fn()
  await act(async () => root.render(<GuideCheck guide={view(method)} image="/e.jpg" imageAlt="evidence" pages={pages} lead="pip" play={play} onFirstResponse={onFirstResponse} onDone={onDone} />))
  return { onFirstResponse, onDone, play }
}
const click = async (el: Element | null | undefined) => { expect(el).toBeTruthy(); await act(async () => { (el as HTMLElement).click() }) }
const byLabel = (label: string) => host.querySelector(`[aria-label="${label}"]`)
const buttonText = (text: string) => [...host.querySelectorAll('button')].find(button => button.textContent === text)

describe('GuideCheck', () => {
  it('tap_count: marks taps, sends the picked number once', async () => {
    const { onFirstResponse } = await mount('tap_count')
    await click(byLabel('fish')); await click(byLabel('crab'))
    expect(host.querySelector('.guide-check-tally')?.textContent).toBe('2')
    await click(buttonText('3'))
    await click(buttonText('2'))
    expect(onFirstResponse).toHaveBeenCalledTimes(1)
    expect(onFirstResponse).toHaveBeenCalledWith(['3'], false)
  })
  it('tap_find: sends the tapped item id', async () => {
    const { onFirstResponse } = await mount('tap_find')
    await click(byLabel('crab'))
    expect(onFirstResponse).toHaveBeenCalledWith(['i1'], false)
  })
  it('drag_group: tap item then basket, sends sorted ids', async () => {
    const { onFirstResponse } = await mount('drag_group')
    await click(byLabel('star')); await click(host.querySelector('.guide-basket'))
    await click(byLabel('fish')); await click(host.querySelector('.guide-basket'))
    await click(byLabel('다 모았어요'))
    expect(onFirstResponse).toHaveBeenCalledWith(['i0', 'i2'], false)
  })
  it('page_turn: turns the next page, then sends the picked note label (plate 1 pageTurnLabels)', async () => {
    const { onFirstResponse } = await mount('page_turn')
    expect(host.querySelector('img.guide-check-page')).toBeTruthy()
    await click(buttonText('crab'))
    expect(onFirstResponse).toHaveBeenCalledWith(['i1'], false)
  })
  it('side_by_side: sends the picked item', async () => {
    const { onFirstResponse } = await mount('side_by_side')
    await click(byLabel('fish'))
    expect(onFirstResponse).toHaveBeenCalledWith(['i0'], false)
  })
  it('order_scenes: sends ids in the tapped order once all are placed', async () => {
    const { onFirstResponse } = await mount('order_scenes')
    await click(buttonText('star')); await click(buttonText('fish')); await click(buttonText('crab'))
    expect(onFirstResponse).toHaveBeenCalledWith(['i2', 'i0', 'i1'], false)
  })
  it('help before the first response marks assisted; done state has no wrong mark', async () => {
    const { onFirstResponse, play, onDone } = await mount('tap_find')
    await click(byLabel('질문 다시 듣기'))
    expect(play).toHaveBeenCalledWith('guide/b-point')
    await click(byLabel('fish'))
    expect(onFirstResponse).toHaveBeenCalledWith(['i0'], true)
    expect(host.textContent).not.toMatch(/✗|×|틀렸/)
    expect(host.innerHTML).not.toMatch(/red|#c00|#f00/i)
    await click(byLabel('다음'))
    expect(onDone).toHaveBeenCalledTimes(1)
  })
})

describe('toGuideView', () => {
  it('ships no answer, group membership or order to the child screen', () => {
    const pack = {
      version: 1, grade: 'B', island: 1, learnKo: '세어 봐요',
      loop: { kind: 'find_count', question_en: 'How many fish?', options: [4, 5, 6], evidence_page: 4, check: { method: 'tap_count', answer: 5 }, estimate_scored: false },
      page_notes: { page: 4, items: [{ label: 'fish', x: 1, y: 2, group: 'sea' }], order: ['a', 'b'], count: 5 },
    } as unknown as PlayGuidePack
    const out = toGuideView('b', 2, pack, 10)
    expect(out).not.toBeNull()
    const json = JSON.stringify(out)
    expect(json).not.toMatch(/"answer"|"group"|"order"|"count"/)
    expect(out!.items[0]).toEqual({ id: 'i0', label: 'fish', x: 1, y: 2 })
  })
})
