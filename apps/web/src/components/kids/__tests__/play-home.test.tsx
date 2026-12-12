// apps/web/src/components/kids/__tests__/play-home.test.tsx
// @vitest-environment happy-dom
// 동료의 집 화면 — 벽 줄·바닥 두 줄, 옛 배치 이전, 들었을 때 놓을 수 있는 칸만 열림, 영어 이름 소리·철자, 돌리기(좌우)
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { PlayHome } from '../PlayHome'
import type { PlayGrowth } from '@/lib/play-content/growth'

let host: HTMLDivElement, root: Root
const spoken: string[] = []
class FakeUtterance { lang = ''; rate = 1; constructor(public text: string) {} }
beforeEach(() => {
  host = document.createElement('div'); document.body.append(host); root = createRoot(host)
  spoken.length = 0
  vi.stubGlobal('SpeechSynthesisUtterance', FakeUtterance)
  Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: { cancel: () => {}, speak: (say: FakeUtterance) => spoken.push(`${say.lang}:${say.text}`), getVoices: () => [] } })
  localStorage.clear()
})
afterEach(async () => { await act(async () => root.unmount()); host.remove(); vi.unstubAllGlobals() })

const growth: PlayGrowth = {
  skills: { listen: { total: 0, today: 0, week: 0 }, speak: { total: 0, today: 0, week: 0 }, read: { total: 0, today: 0, week: 0 }, write: { total: 0, today: 0, week: 0 } },
  words: { known: 0, met: 0, next: 10, previous: 0 }, listening: { week: null, lastWeek: null }, daysThisWeek: 0, playDays: 1,
}
const cell = (n: number) => host.querySelector<HTMLButtonElement>(`[data-cell="${n}"]`)!

describe('동료의 집 화면', () => {
  it('벽 4칸·바닥 뒤 4칸·앞 4칸으로 그리고, 옛 배치에서 벽 줄에 있던 침대는 가방으로 돌려보낸다', async () => {
    localStorage.setItem('everyen-play-home:kid', JSON.stringify({ owned: ['cloud-bed', 'moon-window'], placed: { room: ['cloud-bed', 'moon-window'] }, pose: { room: [{ flip: false, turn: 1 }] } }))
    await act(async () => root.render(<PlayHome growth={growth} childId="kid" companion={null} />))
    expect(host.querySelectorAll('.play-home-wall [data-cell]')).toHaveLength(4)
    expect(host.querySelectorAll('.play-home-row[data-depth="back"] [data-cell]')).toHaveLength(4)
    expect(host.querySelectorAll('.play-home-row[data-depth="front"] [data-cell]')).toHaveLength(4)
    expect(cell(0).querySelector('.play-home-slot')).not.toBeNull()
    expect(cell(1).querySelector('img')?.getAttribute('src')).toBe('/kids/home-moon-window.webp')
    expect([...host.querySelectorAll('.play-home-bag small')].map(el => el.textContent)).toEqual(['구름 침대'])
    expect(host.querySelector('.play-home-bag .play-home-surface')?.textContent).toBe('바닥에 놓기')
    expect(host.querySelector('.play-home-tools')).toBeNull()
  })

  it('가구를 들면 맞는 면의 칸만 열리고, 놓으면 영어 이름을 들려주고 철자를 보인다', async () => {
    localStorage.setItem('everyen-play-home:kid', JSON.stringify({ owned: ['cloud-bed'], placed: {} }))
    await act(async () => root.render(<PlayHome growth={growth} childId="kid" companion={null} />))
    await act(async () => host.querySelector<HTMLButtonElement>('.play-home-bag button')!.click())
    expect(host.querySelector('.play-home-room')?.getAttribute('data-holding')).toBe('floor')
    expect([0, 1, 2, 3].map(n => cell(n).disabled)).toEqual([true, true, true, true])
    expect(cell(0).getAttribute('aria-label')).toContain('벽에 못 놓아요')
    expect([4, 11].map(n => [cell(n).disabled, cell(n).hasAttribute('data-fit')])).toEqual([[false, true], [false, true]])
    await act(async () => cell(9).click())
    expect(cell(9).querySelector('img')?.getAttribute('src')).toBe('/kids/home-cloud-bed.webp')
    expect(cell(0).disabled).toBe(false)
    expect(spoken).toEqual(['en-US:bed'])
    expect(cell(9).querySelector('.play-home-word')?.textContent).toBe('bed')
    expect(JSON.parse(localStorage.getItem('everyen-play-home:kid')!).placed.room[9]).toBe('cloud-bed')
  })

  it('놓인 가구를 누르면 영어 이름 듣기·돌리기(좌우 뒤집기)·들기가 나온다', async () => {
    localStorage.setItem('everyen-play-home:kid', JSON.stringify({ owned: ['heart-chair-blue'], placed: { room: [null, null, null, null, null, 'heart-chair-blue'] } }))
    await act(async () => root.render(<PlayHome growth={growth} childId="kid" companion={null} />))
    const art = () => cell(5).querySelector<HTMLImageElement>('img')!
    expect(art().style.getPropertyValue('--hue')).toBe('240deg')
    await act(async () => cell(5).click())
    expect(spoken).toEqual(['en-US:blue chair'])
    const tools = host.querySelector('.play-home-tools')!
    expect(tools.querySelector('.play-home-say')?.textContent).toBe('blue chair')
    const turn = [...tools.querySelectorAll('button')].find(button => button.textContent === '돌리기')!
    await act(async () => turn.click())
    expect(art().style.transform).toBe('scaleX(-1)')
    await act(async () => turn.click())
    expect(art().style.transform).toBe('')
    await act(async () => tools.querySelector<HTMLButtonElement>('.play-home-say')!.click())
    expect(spoken).toEqual(['en-US:blue chair', 'en-US:blue chair'])
  })
})
