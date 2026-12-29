// apps/web/src/components/kids/__tests__/play-home.test.tsx
// @vitest-environment happy-dom
// 동료의 집 화면 — 벽 줄·바닥 두 줄(6칸씩), 옛 배치 이전, 들었을 때 놓을 수 있는 칸만 열림, 영어 이름 소리·철자, 뒤집기(좌우),
// 러그 겹쳐 깔기, 색칠하기·색 도감, 벽지·바닥재 사서 고르기, 방 미션, 동료는 빈 칸에만·가구 놀이, 빈 방 골라 놓기 권유,
// 방이 먼저(stage → side 순서, 방 아래 dock 에 안내·가방·손님 주문), 방문 말풍선은 방 밖 위, 자리 주문(next to 등)은 그 자리에 놓아야 들어준다·놓을 때 먼지 고리·손님 기쁨 모션
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { PlayHome } from '../PlayHome'
import { HubWalletProvider } from '../HubWalletContext'
import { COMPANIONS, type CompanionState } from '@/lib/play-content/companions'
import type { PlayGrowth } from '@/lib/play-content/growth'
import { cleanHome, visitorRequest } from '@/lib/play-content/home'
vi.mock('@/lib/play-content/speak', () => import('./speak-test-double'))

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
const rich: PlayGrowth = { ...growth, skills: { ...growth.skills, listen: { total: 200, today: 0, week: 0 } } }
/** 네 기능을 한 번씩 놀고 낱말 하나를 기억한 아이 — 원화 손님 동료를 모두 만났다(손님은 만난 동료만 온다) */
const friends: PlayGrowth = { ...growth, skills: { listen: { total: 1, today: 0, week: 0 }, speak: { total: 1, today: 0, week: 0 }, read: { total: 1, today: 0, week: 0 }, write: { total: 1, today: 0, week: 0 } }, words: { ...growth.words, known: 1 } }
const cell = (n: number) => host.querySelector<HTMLButtonElement>(`[data-cell="${n}"]`)!
const button = (label: string | RegExp) => [...host.querySelectorAll<HTMLButtonElement>('button')].find(el => typeof label === 'string' ? el.getAttribute('aria-label') === label || el.textContent === label : label.test(el.getAttribute('aria-label') ?? ''))!
const stored = () => JSON.parse(localStorage.getItem('everyen-play-home:kid')!)

describe('동료의 집 화면', () => {
  it('벽 4칸·바닥 뒤 6칸·앞 6칸으로 그리고, 옛 배치에서 벽 줄에 있던 침대는 가방으로 돌려보낸다', async () => {
    localStorage.setItem('everyen-play-home:kid', JSON.stringify({ owned: ['cloud-bed', 'moon-window'], placed: { room: ['cloud-bed', 'moon-window'] }, pose: { room: [{ flip: false, turn: 1 }] } }))
    await act(async () => root.render(<PlayHome growth={growth} childId="kid" companion={null} />))
    expect(host.querySelectorAll('.play-home-wall [data-cell]')).toHaveLength(4)
    expect(host.querySelectorAll('.play-home-row[data-depth="back"] [data-cell]')).toHaveLength(6)
    expect(host.querySelectorAll('.play-home-row[data-depth="front"] [data-cell]')).toHaveLength(6)
    expect(cell(0).querySelector('.play-home-slot')).not.toBeNull()
    expect(cell(1).querySelector('img')?.getAttribute('src')).toBe('/kids/home-moon-window.webp')
    expect([...host.querySelectorAll('.play-home-bag small')].map(el => el.textContent)).toEqual(['bed'])
    expect(host.querySelector('.play-home-bag .play-home-surface')?.textContent).toBe('Floor')
    expect(host.querySelector('.play-home-tools')).toBeNull()
  })

  it('가구를 들면 맞는 면의 칸만 열리고, 놓으면 영어 이름을 들려주고 철자를 보인다', async () => {
    localStorage.setItem('everyen-play-home:kid', JSON.stringify({ owned: ['cloud-bed'], placed: {} }))
    await act(async () => root.render(<PlayHome growth={growth} childId="kid" companion={null} />))
    await act(async () => host.querySelector<HTMLButtonElement>('.play-home-bag button')!.click())
    expect(host.querySelector('.play-home-room')?.getAttribute('data-holding')).toBe('floor')
    expect([0, 1, 2, 3].map(n => cell(n).disabled)).toEqual([true, true, true, true])
    expect(cell(0).getAttribute('aria-label')).toContain("can't go on the wall")
    expect([4, 15].map(n => [cell(n).disabled, cell(n).hasAttribute('data-fit')])).toEqual([[false, true], [false, true]])
    expect(cell(10).getAttribute('aria-label')).toBe('Front 1: put bed here')
    await act(async () => cell(11).click())
    expect(cell(11).querySelector('img')?.getAttribute('src')).toBe('/kids/home-cloud-bed.webp')
    expect(cell(0).disabled).toBe(false)
    expect(spoken).toEqual(['en-US:bed'])
    expect(cell(11).querySelector('.play-home-word')?.textContent).toBe('bed')
    expect(stored().placed.room[11]).toBe('cloud-bed')
    expect(stored().layout).toBe(2)
  })

  it('놓인 가구를 누르면 영어 이름 듣기·뒤집기(좌우)·들기가 나온다 — 옛 색 가구는 원래 가구 + 색으로 이전', async () => {
    localStorage.setItem('everyen-play-home:kid', JSON.stringify({ owned: ['heart-chair-blue'], placed: { room: [null, null, null, null, null, 'heart-chair-blue'] } }))
    await act(async () => root.render(<PlayHome growth={growth} childId="kid" companion={null} />))
    const art = () => cell(6).querySelector<HTMLImageElement>('img')!
    expect(art().getAttribute('src')).toBe('/kids/home-heart-chair.webp')
    expect(art().style.getPropertyValue('--hue')).toBe('235deg')
    await act(async () => cell(6).click())
    expect(spoken).toEqual(['en-US:blue chair'])
    const tools = host.querySelector('.play-home-tools')!
    expect(tools.querySelector('.play-home-say')?.textContent).toBe('blue chair')
    const turn = [...tools.querySelectorAll('button')].find(button => button.textContent === 'Flip')!
    await act(async () => turn.click())
    expect(art().style.transform).toBe('scaleX(-1)')
    await act(async () => turn.click())
    expect(art().style.transform).toBe('')
    await act(async () => tools.querySelector<HTMLButtonElement>('.play-home-say')!.click())
    expect(spoken).toEqual(['en-US:blue chair', 'en-US:blue chair'])
  })

  it('색칠하기: 영어 색 이름을 누르면 듣고 그 색으로 바뀐다(무료)', async () => {
    localStorage.setItem('everyen-play-home:kid', JSON.stringify({ layout: 2, owned: ['heart-chair'], placed: { room: [null, null, null, null, null, null, 'heart-chair'] } }))
    await act(async () => root.render(<PlayHome growth={growth} childId="kid" companion={null} />))
    await act(async () => cell(6).click())
    expect(host.querySelector('.play-home-paint')).toBeNull()
    await act(async () => button('Paint chair').click())
    const colors = [...host.querySelectorAll('.play-home-paint [lang="en"]')].map(el => el.textContent)
    expect(colors).toContain('green')
    expect(colors).not.toContain('pink')
    await act(async () => button(/^Paint it green/).click())
    expect(spoken.at(-1)).toBe('en-US:green chair')
    expect(cell(6).querySelector<HTMLImageElement>('img')!.style.getPropertyValue('--hue')).not.toBe('')
    expect(stored().paint).toEqual({ 'heart-chair': 'green' })
    expect(button(/^Paint it green/).getAttribute('aria-pressed')).toBe('true')
    await act(async () => button('Original color').click())
    expect(spoken.at(-1)).toBe('en-US:chair')
    expect(stored().paint).toBeUndefined()
  })

  it('러그는 가구가 있는 칸 아래에 깔리고, 칸을 다시 누르면 러그를 고른다', async () => {
    localStorage.setItem('everyen-play-home:kid', JSON.stringify({ layout: 2, owned: ['cloud-bed', 'sun-rug'], placed: { room: [null, null, null, null, null, null, null, null, null, null, 'cloud-bed'] } }))
    await act(async () => root.render(<PlayHome growth={growth} childId="kid" companion={null} />))
    const rugInBag = host.querySelector<HTMLButtonElement>('.play-home-bag button')!
    expect(rugInBag.getAttribute('aria-label')).toBe('Pick up rug')
    await act(async () => rugInBag.click())
    expect(cell(10).getAttribute('aria-label')).toBe('Front 1: put rug under bed')
    await act(async () => cell(10).click())
    expect(cell(10).querySelectorAll('img')).toHaveLength(2)
    expect(cell(10).querySelector('.play-home-under img')?.getAttribute('src')).toBe('/kids/home-sun-rug.webp')
    expect(stored().under.room[10]).toBe('sun-rug')
    expect(stored().placed.room[10]).toBe('cloud-bed')
    // 놓은 뒤에는 러그가 골라져 있다 → 그만 → 다시 누르면 위 가구, 한 번 더 누르면 러그
    await act(async () => button('Done').click())
    await act(async () => cell(10).click())
    expect(cell(10).getAttribute('data-selected')).toBe('top')
    await act(async () => cell(10).click())
    expect(cell(10).getAttribute('data-selected')).toBe('under')
    expect(spoken.at(-1)).toBe('en-US:rug')
    // 러그는 뒤집기 없이 들기만
    expect([...host.querySelectorAll('.play-home-tools button')].some(el => el.textContent === 'Flip')).toBe(false)
  })

  it('벽지·바닥재: 금화로 사서 이 방에 바르고 영어 이름을 들려준다', async () => {
    localStorage.setItem('everyen-play-home:kid', JSON.stringify({ layout: 2, owned: [], placed: {} }))
    await act(async () => root.render(<PlayHome growth={rich} childId="kid" companion={null} />))
    await act(async () => button('Buy blue striped wallpaper for 30 coins').click())
    expect(host.querySelector('.play-home-room')?.getAttribute('data-wallpaper')).toBe('blue-stripe')
    expect(spoken).toEqual(['en-US:blue striped wallpaper'])
    expect(stored().papers).toEqual(['blue-stripe'])
    await act(async () => button('Buy wooden floor for 30 coins').click())
    expect(host.querySelector('.play-home-room')?.getAttribute('data-floor')).toBe('wood')
    expect(spoken.at(-1)).toBe('en-US:wooden floor')
    // 산 벽지는 값 없이 다시 고르고, 기본으로 되돌린다
    expect(button('Use blue striped wallpaper').getAttribute('aria-pressed')).toBe('true')
    await act(async () => button('Plain wallpaper').click())
    expect(host.querySelector('.play-home-room')?.hasAttribute('data-wallpaper')).toBe(false)
    expect(stored().style).toEqual({ room: { floor: 'wood' } })
  })

  it('방 미션: bed·desk·lamp 를 놓으면 완성 — 동료의 새 대사를 들려주고 기록한다', async () => {
    localStorage.setItem('everyen-play-home:kid', JSON.stringify({ layout: 2, owned: ['cloud-bed', 'study-desk', 'star-lamp-tall'], placed: { room: [null, null, null, null, 'study-desk', null, null, null, null, null, 'cloud-bed'] } }))
    await act(async () => root.render(<PlayHome growth={growth} childId="kid" companion={null} />))
    const chips = () => [...host.querySelectorAll<HTMLButtonElement>('.play-home-mission li button')]
    expect(chips().map(el => el.textContent)).toEqual(['bed', 'desk', 'lamp'])
    expect(chips().map(el => el.hasAttribute('data-have'))).toEqual([true, true, false])
    await act(async () => chips()[2].click())
    expect(spoken).toEqual(['en-US:lamp'])
    await act(async () => host.querySelector<HTMLButtonElement>('.play-home-bag button')!.click())
    await act(async () => cell(5).click())
    expect(chips().every(el => el.hasAttribute('data-have'))).toBe(true)
    expect(spoken.at(-1)).toBe('en-US:lamp. I love my cozy room!')
    expect(host.querySelector('.play-home-reward')?.textContent).toContain('I love my cozy room!')
    expect(stored().missions).toEqual(['room'])
  })

  const buddy: CompanionState = { companion: COMPANIONS[0], stage: 2, trained: 0, next: null, today: 0, progress: 0 }

  it('동료는 놓인 가구 칸에 서지 않고, 가구를 누르면 그 옆으로 가서 쓰고 영어 한마디를 들려준다(금화 없음)', async () => {
    localStorage.setItem('everyen-play-home:kid', JSON.stringify({ layout: 2, owned: ['cloud-bed', 'bookshelf'], placed: { room: [null, null, null, null, null, null, null, null, null, null, 'cloud-bed', null, 'bookshelf'] }, visitDay: 5 }))
    await act(async () => root.render(<PlayHome growth={rich} childId="kid" companion={buddy} day={5} />))
    const pet = () => host.querySelector<HTMLElement>('.play-home-pet')!
    const filled = () => [...host.querySelectorAll<HTMLElement>('.play-home-cell[data-filled]')].map(el => el.dataset.cell)
    expect(filled()).toEqual(['10', '12'])
    expect(filled()).not.toContain(pet().dataset.stand)
    expect(cell(10).querySelector('img')?.getAttribute('src')).toBe('/kids/home-cloud-bed.webp')
    await act(async () => cell(10).click())
    expect(spoken).toEqual(['en-US:bed. I love my bed!'])
    expect(pet().dataset.act).toBe('sleep')
    expect(pet().dataset.stand).toBe('11')
    expect(pet().dataset.face).toBe('left')
    expect(pet().querySelector('.play-home-pet-say')?.textContent).toBe('I love my bed!')
    await act(async () => cell(12).click())
    expect(spoken.at(-1)).toBe('en-US:bookshelf. I like to read books!')
    expect(pet().dataset.act).toBe('read')
    expect(filled()).not.toContain(pet().dataset.stand)
    expect(stored().owned).toEqual(['cloud-bed', 'bookshelf'])
  })

  it('색 도감: 칠해 본 색이 모이고(처음 색 포함), 펼치면 가구마다 모은 색을 보여 준다', async () => {
    localStorage.setItem('everyen-play-home:kid', JSON.stringify({ layout: 2, owned: ['heart-chair'], placed: { room: [null, null, null, null, null, null, 'heart-chair'] } }))
    await act(async () => root.render(<PlayHome growth={growth} childId="kid" companion={null} />))
    const toggle = () => host.querySelector<HTMLButtonElement>('.play-home-dex-toggle')!
    expect(toggle().textContent).toContain('Colors1')
    await act(async () => cell(6).click())
    await act(async () => button('Paint chair').click())
    expect(button(/^Paint it green/).getAttribute('aria-label')).toContain('new color')
    await act(async () => button(/^Paint it green/).click())
    expect(host.querySelector('.play-home-paint-dex')?.textContent).toBe('New color! Colors 2')
    expect(stored().dex).toEqual({ 'heart-chair': ['green'] })
    expect(button(/^Paint it green/).getAttribute('aria-label')).not.toContain('new color')
    await act(async () => button('Original color').click())
    expect(stored().dex).toEqual({ 'heart-chair': ['green'] })
    await act(async () => toggle().click())
    expect(toggle().getAttribute('aria-expanded')).toBe('true')
    const row = host.querySelector('.play-home-dex-list li[data-owned]')!
    expect(row.textContent).toContain('chair')
    expect(row.querySelectorAll('.play-home-dex-dots i[data-got]')).toHaveLength(2)
    expect(host.querySelectorAll('.play-home-dex-list li')).toHaveLength(12)
  })

  it('뒤집기는 무료이고 눌린 상태를 알려 준다', async () => {
    localStorage.setItem('everyen-play-home:kid', JSON.stringify({ layout: 2, owned: ['heart-chair'], placed: { room: [null, null, null, null, null, null, 'heart-chair'] } }))
    await act(async () => root.render(<PlayHome growth={growth} childId="kid" companion={null} />))
    await act(async () => cell(6).click())
    const flip = button('Flip chair')
    expect(flip.getAttribute('aria-pressed')).toBe('false')
    await act(async () => flip.click())
    expect(button('Flip chair').getAttribute('aria-pressed')).toBe('true')
    expect(stored().pose.room[6]).toEqual({ flip: true })
  })

  it('빈 방에 가방 가구가 있으면 방 안에서 골라 놓기를 권한다 — 누르면 들기만 하고 사거나 놓지 않는다', async () => {
    localStorage.setItem('everyen-play-home:kid', JSON.stringify({ layout: 2, owned: ['cloud-bed', 'moon-window'], placed: {} }))
    await act(async () => root.render(<PlayHome growth={growth} childId="kid" companion={buddy} day={1} />))
    const invite = () => host.querySelector('.play-home-invite')
    expect(invite()?.textContent).toContain('Pick one and put it in!')
    expect(host.querySelector('.play-home-hint')?.textContent).toContain('Drag a thing to a spot')
    await act(async () => [...host.querySelectorAll<HTMLButtonElement>('.play-home-invite button')].find(el => el.getAttribute('aria-label') === 'Pick up bed')!.click())
    expect(host.querySelector('.play-home-room')?.getAttribute('data-holding')).toBe('floor')
    expect(invite()).toBeNull()
    expect(stored().owned).toEqual(['cloud-bed', 'moon-window'])
    expect(JSON.stringify(stored().placed ?? {})).not.toContain('cloud-bed')
    await act(async () => cell(13).click())
    expect(invite()).toBeNull()
    expect(host.querySelector<HTMLElement>('.play-home-pet')!.dataset.stand).not.toBe('13')
  })
})

describe('동료의 집 — 영어 손님 주문', () => {
  const visitors = () => JSON.parse(localStorage.getItem('everyen-play-home-visitors:kid') ?? '[]') as string[]
  const guest = () => host.querySelector<HTMLElement>('.play-home-guest')!
  const listen = () => [...guest().querySelectorAll<HTMLButtonElement>('button')].find(el => /^Hear (the order|again)$/.test(el.getAttribute('aria-label') ?? ''))!

  it('처음엔 듣기만(글자 숨김) — 듣기 전에 놓으면 스티커가 없고, 들은 뒤 놓으면 스티커·아늑함·고마움 한마디', async () => {
    localStorage.setItem('everyen-play-home:kid', JSON.stringify({ layout: 2, owned: ['cloud-bed'], placed: {} }))
    await act(async () => root.render(<PlayHome growth={friends} childId="kid" companion={null} day={0} />))
    expect(guest().querySelector('.play-home-guest-line')).toBeNull()
    expect(guest().querySelector('.play-home-guest-wants')).toBeNull()
    expect(guest().textContent).toContain('Listen. What does the guest want?')
    const cozy = host.querySelector('.play-home-cozy-bar')!.getAttribute('aria-valuenow')
    // 듣기 전에 놓기 — 스티커 없음
    await act(async () => host.querySelector<HTMLButtonElement>('.play-home-bag button')!.click())
    await act(async () => cell(10).click())
    expect(visitors()).toEqual([])
    expect(spoken).toEqual(['en-US:bed'])
    // 듣기 → 주문 칸이 보이지만 글자는 아직 숨김. 방에 이미 있으면 눌러 보여 주기
    await act(async () => listen().click())
    expect(spoken.at(-1)).toMatch(/^en-US:Hi, I'm [A-Z][a-z]+! .*\bbed\b/)
    expect(guest().querySelector('.play-home-guest-line')).toBeNull()
    expect(guest().querySelectorAll('.play-home-guest-wants li')).toHaveLength(1)
    expect(guest().textContent).toContain('Tap it to show.')
    await act(async () => cell(10).click())
    expect(visitors()).toHaveLength(1)
    expect(visitors()[0]).toMatch(/^0:room:[a-z]+:cloud-bed:none$/)
    // 고른 침대를 다시 누르면(고르기 그만) 손님의 고마움 한마디만 들려준다
    expect(spoken.at(-1)).toMatch(/^en-US:[^.]*\b(Thank you|cozy|perfect)\b.*!$/)
    expect(spoken.at(-1)).toContain('Thank you')
    expect(guest().hasAttribute('data-done')).toBe(true)
    expect(guest().querySelector('.play-home-guest-line')?.getAttribute('lang')).toBe('en')
    expect(guest().textContent).toContain('Thank you! You got a sticker.')
    expect(host.querySelector('.play-home-guest-joy')?.textContent).toContain('Sticker +1')
    expect(host.querySelector('.play-home-album')?.textContent).toContain('Stickers 1')
    expect(Number(host.querySelector('.play-home-cozy-bar')!.getAttribute('aria-valuenow'))).toBeGreaterThanOrEqual(Number(cozy))
  })

  it('두 번 들으면 글자 보기를 고를 수 있고, 가방에서 들어 놓아도(키보드 대체) 들어준다', async () => {
    localStorage.setItem('everyen-play-home:kid', JSON.stringify({ layout: 2, owned: ['bookshelf'], placed: {} }))
    await act(async () => root.render(<PlayHome growth={friends} childId="kid" companion={null} day={3} />))
    await act(async () => listen().click())
    expect(button('Show the words')).toBeUndefined()
    await act(async () => listen().click())
    await act(async () => button('Show the words').click())
    expect(guest().querySelector('.play-home-guest-line')?.textContent).toContain('bookshelf')
    expect(guest().querySelector('.play-home-guest-wants [lang="en"]')?.textContent).toBe('bookshelf')
    await act(async () => host.querySelector<HTMLButtonElement>('.play-home-bag button')!.click())
    await act(async () => cell(4).click())
    expect(visitors()).toEqual([expect.stringMatching(/^1:room:[a-z]+:bookshelf:none$/)])
  })

  it('허브 동기화로 같은 스티커가 겹쳐 와도 한 장으로 세고, 손님마다 좋아하는 색을 앨범에 보인다', async () => {
    localStorage.setItem('everyen-play-home:kid', JSON.stringify({ layout: 2, owned: ['cloud-bed'], placed: {} }))
    localStorage.setItem('everyen-play-home-visitors:kid', JSON.stringify(['0:room:lumi:cloud-bed:blue', '0:room:lumi:cloud-bed:blue', 'broken']))
    await act(async () => root.render(<PlayHome growth={growth} childId="kid" companion={null} day={30} />))
    const album = host.querySelector('.play-home-album')!
    expect(album.textContent).toContain('Stickers 1')
    expect(album.querySelectorAll('li')).toHaveLength(1)
    expect(album.querySelector('.play-home-album-color [lang="en"]')?.textContent).toBe('blue')
    expect(album.textContent).toContain('likes blue')
  })

  it('자리 주문: next to 를 듣고 바로 옆 칸에 놓아야 들어준다 — 두 칸 떨어지면·누르기만으로는 아니다(키보드로 들기·놓기)', async () => {
    const saved = { layout: 2, owned: ['cloud-bed', 'star-lamp-tall'], placed: {} as Record<string, (string | null)[]> }
    const day = Array.from({ length: 80 }, (_, index) => index * 3).find(value => visitorRequest(value, 'room', cleanHome(saved), 0)?.spot?.relation === 'next to')!
    const request = visitorRequest(day, 'room', cleanHome(saved), 0)!
    const { item, anchor } = request.spot!
    saved.placed.room = Array.from({ length: 16 }, (_, index) => (index === 12 ? anchor : null))
    localStorage.setItem('everyen-play-home:kid', JSON.stringify(saved))
    await act(async () => root.render(<PlayHome growth={friends} childId="kid" companion={null} day={day} />))
    expect(guest().textContent).toContain('Listen. Where does it go?')
    await act(async () => listen().click())
    expect(spoken.at(-1)).toContain(`the ${request.wants[0].en} ${request.spot!.en}`)
    expect(guest().textContent).toContain('Put it where you heard.')
    // 두 칸 떨어진 곳(14)에 놓기 — 들어주지 않는다. 먼지 고리는 놓을 때마다
    await act(async () => host.querySelector<HTMLButtonElement>('.play-home-bag button')!.click())
    await act(async () => cell(14).click())
    expect(stored().placed.room[14]).toBe(item)
    expect(cell(14).querySelector('.play-home-puff')).not.toBeNull()
    expect(visitors()).toEqual([])
    expect(guest().querySelector('.play-home-guest-wants li')?.hasAttribute('data-have')).toBe(false)
    // 기준 가구를 눌러 보여 줘도 자리 주문은 들어주지 않는다
    await act(async () => cell(12).click())
    expect(visitors()).toEqual([])
    // 놓은 가구를 골라 들고(들기) 바로 옆 칸(13)을 누른다
    await act(async () => cell(14).click())
    await act(async () => button('Lift').click())
    await act(async () => cell(13).click())
    expect(visitors()).toHaveLength(1)
    expect([visitors()[0].startsWith(`${request.round}:room:`), visitors()[0].endsWith(`:${item}+${anchor}:none`)]).toEqual([true, true])
    expect(spoken.at(-1)).toContain(request.thanks)
    expect(guest().hasAttribute('data-done')).toBe(true)
    expect([13, 12].map(n => cell(n).hasAttribute('data-cheer'))).toEqual([true, true])
    // 손님은 칸 위에 폴짝이 아니라 방 바닥 빈 칸으로 걸어 들어온다(H10) — 칸에는 색종이만
    expect(cell(13).querySelector('.play-home-cheer img')).toBeNull()
    const walker = host.querySelector<HTMLElement>('.play-home-walker')!
    expect(walker.querySelector('img')?.getAttribute('src')).toBe(`/kids/${request.guest.art}-3.webp`)
    expect(cell(Number(walker.dataset.stand)).hasAttribute('data-filled')).toBe(false)
    expect(['11', '14']).toContain(walker.dataset.stand)
    expect(walker.querySelector('.play-home-walker-say')?.textContent).toBe(request.thanks)
    expect(cell(14).hasAttribute('data-cheer')).toBe(false)
  })

  it('방이 먼저 — 방(stage) 바로 아래 dock 에 안내·가방·손님 주문, 상점·벽지는 그 뒤(side)', async () => {
    localStorage.setItem('everyen-play-home:kid', JSON.stringify({ layout: 2, owned: ['cloud-bed'], placed: {} }))
    await act(async () => root.render(<PlayHome growth={friends} childId="kid" companion={null} day={0} />))
    const stage = host.querySelector('.play-home-stage')!
    const side = host.querySelector('.play-home-side')!
    const dock = stage.querySelector<HTMLElement>('.play-home-dock')!
    expect(stage.querySelector('.play-home-room')).not.toBeNull()
    // 방은 dock·side 와 같은 칸에 나란히 서지 않는다 — 가로에서도 패널 폭 전체(두 열 배치의 좁은 방 회귀 방지)
    expect(stage.querySelector('.play-home-room')!.compareDocumentPosition(dock) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect([...dock.children].map(el => el.classList[0])).toEqual(['play-home-hint', 'play-home-bag', 'play-home-guest'])
    expect(dock.hasAttribute('data-guest')).toBe(true)
    expect(side.querySelector('.play-home-guest')).toBeNull()
    expect(side.querySelector('.play-home-shop')).not.toBeNull()
    expect(side.querySelector('.play-home-papers')).not.toBeNull()
    expect(stage.compareDocumentPosition(side) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('아직 아무 동료도 만나지 않았으면(놀이 기록 없음) 가구가 있어도 손님이 오지 않는다', async () => {
    localStorage.setItem('everyen-play-home:kid', JSON.stringify({ layout: 2, owned: ['cloud-bed'], placed: {} }))
    await act(async () => root.render(<PlayHome growth={growth} childId="kid" companion={null} day={0} />))
    expect(host.querySelector('.play-home-stage .play-home-dock')!.hasAttribute('data-guest')).toBe(false)
    expect(host.querySelector('.play-home-guest')).toBeNull()
  })

  it('손님이 없으면 dock 은 안내·가방 한 칸으로 남는다(data-guest 없음)', async () => {
    localStorage.setItem('everyen-play-home:kid', JSON.stringify({ layout: 2, owned: [], placed: {} }))
    await act(async () => root.render(<PlayHome growth={growth} childId="kid" companion={null} day={0} />))
    const dock = host.querySelector<HTMLElement>('.play-home-stage .play-home-dock')!
    expect(dock.hasAttribute('data-guest')).toBe(false)
    expect(dock.querySelector('.play-home-guest')).toBeNull()
  })

  it('동료 방문 말풍선은 방 밖(방 바로 위)에 떠서 벽·바닥 칸을 가리지 않는다', async () => {
    const pal: CompanionState = { companion: COMPANIONS[0], stage: 2, trained: 0, next: null, today: 0, progress: 0 }
    localStorage.setItem('everyen-play-home:kid', JSON.stringify({ layout: 2, owned: ['heart-chair'], placed: { room: [null, null, null, null, null, null, 'heart-chair'] }, visitDay: 1 }))
    await act(async () => root.render(<PlayHome growth={growth} childId="kid" companion={pal} day={2} />))
    const bubble = host.querySelector<HTMLElement>('.play-home-visit')!
    const room = host.querySelector<HTMLElement>('.play-home-room')!
    expect(bubble).not.toBeNull()
    expect(bubble.textContent).toContain('Hi! I came to play!')
    expect(room.contains(bubble)).toBe(false)
    expect(bubble.parentElement?.classList.contains('play-home-stage')).toBe(true)
    expect(bubble.compareDocumentPosition(room) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(host.querySelector('.play-home-tabs')!.compareDocumentPosition(bubble) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    await act(async () => button('Close').click())
    expect(host.querySelector('.play-home-visit')).toBeNull()
  })

  it('잠긴 방이나 가구가 없으면 손님이 오지 않는다', async () => {
    localStorage.setItem('everyen-play-home:kid', JSON.stringify({ layout: 2, owned: [], placed: {} }))
    await act(async () => root.render(<PlayHome growth={growth} childId="kid" companion={null} day={0} />))
    expect(host.querySelector('.play-home-guest')).toBeNull()
  })
})

describe('동료의 집 — 가구 쓰기(H7)', () => {
  const room = () => host.querySelector<HTMLElement>('.play-home-room')!
  const saved = { layout: 2, owned: ['star-lamp-tall', 'moon-window', 'aquarium', 'mini-piano', 'word-globe'], placed: { room: [null, 'moon-window', null, null, null, 'star-lamp-tall', null, 'aquarium', 'mini-piano', 'word-globe'] } }

  it('별 스탠드를 고르기만 해서는 켜지지 않고, 도구 줄 단추로 켜고 끄며 방 불빛 색조가 바뀌고, 방마다 저장된다', async () => {
    localStorage.setItem('everyen-play-home:kid', JSON.stringify(saved))
    await act(async () => root.render(<PlayHome growth={growth} childId="kid" companion={null} />))
    expect(room().hasAttribute('data-lamp')).toBe(false)
    expect(cell(5).getAttribute('aria-label')).toContain('off, Light on')
    // 첫 누름은 고르기만(옮기기·치우기용) — 켜지지 않는다
    await act(async () => cell(5).click())
    expect(cell(5).getAttribute('data-selected')).toBe('top')
    expect(room().hasAttribute('data-lamp')).toBe(false)
    expect(cell(5).hasAttribute('data-on')).toBe(false)
    expect(spoken.at(-1)).toBe('en-US:lamp')
    expect(stored().switches).toBeUndefined()
    const use = () => host.querySelector<HTMLButtonElement>('.play-home-use')!
    expect([use().getAttribute('aria-pressed'), use().textContent]).toEqual(['false', 'Light on'])
    // 쓰기 단추로 켠다
    await act(async () => use().click())
    expect(room().hasAttribute('data-lamp')).toBe(true)
    expect(cell(5).hasAttribute('data-on')).toBe(true)
    expect(cell(5).querySelector('.play-home-glow')).not.toBeNull()
    expect(spoken.at(-1)).toBe('en-US:Lights on!')
    expect(stored().switches).toEqual({ room: { 'star-lamp-tall': true } })
    expect([use().getAttribute('aria-pressed'), use().textContent]).toEqual(['true', 'Light off'])
    // 고르기를 그만두는 누름도 끄지 않는다
    await act(async () => cell(5).click())
    expect(cell(5).hasAttribute('data-selected')).toBe(false)
    expect(room().hasAttribute('data-lamp')).toBe(true)
    expect(stored().switches).toEqual({ room: { 'star-lamp-tall': true } })
    await act(async () => cell(5).click())
    await act(async () => use().click())
    expect(room().hasAttribute('data-lamp')).toBe(false)
    expect(spoken.at(-1)).toBe('en-US:Lights off!')
    expect(stored().switches).toEqual({ room: { 'star-lamp-tall': false } })
    // 다시 켜고 화면을 새로 열어도 남아 있다
    await act(async () => use().click())
    await act(async () => root.unmount())
    root = createRoot(host)
    await act(async () => root.render(<PlayHome growth={growth} childId="kid" companion={null} />))
    expect(room().hasAttribute('data-lamp')).toBe(true)
    expect(stored().owned).toEqual(saved.owned)
  })

  it('창문은 낮 하늘 ↔ 밤하늘(방이 어두워진다), 수족관은 켜면 물고기가 헤엄친다', async () => {
    localStorage.setItem('everyen-play-home:kid', JSON.stringify(saved))
    await act(async () => root.render(<PlayHome growth={growth} childId="kid" companion={null} />))
    const use = () => host.querySelector<HTMLButtonElement>('.play-home-use')!
    expect(cell(1).querySelector('.play-home-sky')?.getAttribute('data-sky')).toBe('day')
    await act(async () => cell(1).click())
    expect(room().hasAttribute('data-sky')).toBe(false)
    await act(async () => use().click())
    expect(room().getAttribute('data-sky')).toBe('night')
    expect(cell(1).querySelector('.play-home-sky')?.getAttribute('data-sky')).toBe('night')
    expect(spoken.at(-1)).toBe('en-US:Good night, moon!')
    expect(use().textContent).toBe('Day sky')
    expect(cell(7).querySelector('.play-home-fish')).toBeNull()
    await act(async () => cell(7).click())
    expect(cell(7).querySelector('.play-home-fish')).toBeNull()
    await act(async () => use().click())
    expect(cell(7).querySelectorAll('.play-home-fish svg')).toHaveLength(2)
    expect(spoken.at(-1)).toBe('en-US:Swim, fish, swim!')
    expect(stored().switches).toEqual({ room: { 'moon-window': true, aquarium: true } })
  })

  it('피아노는 건반 넷(도·레·미·솔)을 치고, 지구본은 누르면 돈다 — 저장 상태 없음', async () => {
    localStorage.setItem('everyen-play-home:kid', JSON.stringify(saved))
    await act(async () => root.render(<PlayHome growth={growth} childId="kid" companion={null} />))
    await act(async () => cell(8).click())
    expect(cell(8).getAttribute('data-playing')).toBe('1')
    expect(cell(8).querySelectorAll('.play-home-notes svg')).toHaveLength(3)
    const keys = () => [...host.querySelectorAll<HTMLButtonElement>('.play-home-keys button')]
    expect(keys().map(key => key.getAttribute('aria-label'))).toEqual(['Play C', 'Play D', 'Play E', 'Play G'])
    await act(async () => keys()[2].click())
    expect(keys()[2].hasAttribute('data-hit')).toBe(true)
    expect(keys()[0].hasAttribute('data-hit')).toBe(false)
    await act(async () => cell(9).click())
    expect(cell(9).getAttribute('data-use')).toBe('spin')
    expect(cell(9).hasAttribute('data-playing')).toBe(true)
    expect(spoken.at(-1)).toBe('en-US:globe. Round and round!')
    expect(stored().switches).toBeUndefined()
  })
})

describe('동료의 집 — 집 사진(H9)', () => {
  it('사진 찍기로 지금 배치를 액자 카드로 남기고(이미지 아님), 같은 모습은 한 장 — 앨범에 작은 방으로 다시 그린다', async () => {
    localStorage.setItem('everyen-play-home:kid', JSON.stringify({ layout: 2, owned: ['cloud-bed', 'moon-window'], placed: { room: [null, 'moon-window', null, null, null, null, null, null, null, null, 'cloud-bed'] } }))
    await act(async () => root.render(<PlayHome growth={growth} childId="kid" companion={null} day={20} />))
    expect(host.querySelector('.play-home-photos')).toBeNull()
    await act(async () => button(/^Take a photo of My room/).click())
    expect(stored().album).toHaveLength(1)
    expect(stored().album[0]).toMatchObject({ day: 20, played: 1, room: 'room' })
    expect(JSON.stringify(stored().album)).not.toMatch(/data:|base64/)
    expect(host.querySelector('.play-home-photo-say')?.textContent).toContain('Snap!')
    const figure = host.querySelector('.play-home-photos figure')!
    expect(figure.getAttribute('aria-label')).toMatch(/^My room photo: [a-z ]*window, bed$/)
    expect([...figure.querySelectorAll('img')].map(img => img.getAttribute('src'))).toEqual(['/kids/home-moon-window.webp', '/kids/home-cloud-bed.webp'])
    expect(host.querySelector('.play-home-photos b')?.textContent).toBe(' Photos 1')
    await act(async () => button(/^Take a photo of My room/).click())
    expect(stored().album).toHaveLength(1)
    expect(host.querySelector('.play-home-photo-say')?.textContent).toContain('Already saved today')
  })

  it('빈 방에는 사진기가 없다', async () => {
    localStorage.setItem('everyen-play-home:kid', JSON.stringify({ layout: 2, owned: ['cloud-bed'], placed: {} }))
    await act(async () => root.render(<PlayHome growth={growth} childId="kid" companion={null} />))
    expect(host.querySelector('.play-home-snap-take')).toBeNull()
  })
})

describe('동료의 집 — 손님이 방에 들어온다(H10)', () => {
  afterEach(() => { vi.useRealTimers() })

  it('주문을 들어주면 손님이 주문한 가구 옆 빈 바닥 칸으로 걸어 들어와 고마움 한마디 + 하트, 잠시 뒤 나간다', async () => {
    vi.useFakeTimers()
    const home = { layout: 2, owned: ['cloud-bed'], placed: { room: [null, null, null, null, null, null, null, null, null, null, 'cloud-bed'] } }
    localStorage.setItem('everyen-play-home:kid', JSON.stringify(home))
    const request = visitorRequest(0, 'room', cleanHome(home), 0)!
    await act(async () => root.render(<PlayHome growth={friends} childId="kid" companion={null} day={0} />))
    const listen = [...host.querySelectorAll<HTMLButtonElement>('.play-home-guest button')].find(el => /^Hear the order$/.test(el.getAttribute('aria-label') ?? ''))!
    await act(async () => listen.click())
    expect(host.querySelector('.play-home-walker')).toBeNull()
    await act(async () => cell(10).click())
    const walker = () => host.querySelector<HTMLElement>('.play-home-walker')
    expect(walker()?.querySelector('img')?.getAttribute('src')).toBe(`/kids/${request.guest.art}-3.webp`)
    expect(walker()!.dataset.stand).toBe('11')
    expect(walker()!.dataset.face).toBe('left')
    expect(walker()!.querySelector('.play-home-walker-say')?.textContent).toBe(request.thanks)
    expect(walker()!.querySelector('.play-home-walker-heart')).not.toBeNull()
    expect(cell(10).querySelector('.play-home-cheer img')).toBeNull()
    await act(async () => { vi.advanceTimersByTime(4200) })
    expect(walker()!.hasAttribute('data-leaving')).toBe(true)
    expect(walker()!.querySelector('.play-home-walker-say')).toBeNull()
    await act(async () => { vi.advanceTimersByTime(1000) })
    expect(walker()).toBeNull()
  })
})

describe('성장 허브 안의 집', () => {
  it('허브 머리 지갑이 보이면 가구 상점 이름 옆 잔액 칩은 없고 가구 값표는 그대로 · 허브 밖이면 잔액 칩이 있다', async () => {
    await act(async () => root.render(<HubWalletProvider shown><PlayHome growth={rich} childId="kid" companion={null} /></HubWalletProvider>))
    const shop = () => host.querySelector('.play-home-shop')!
    expect(shop().querySelector('[data-wallet-chip]')).toBeNull()
    expect(shop().querySelector('b')?.textContent).toBe('Shop')
    expect(shop().querySelector('li .play-shop-price')).not.toBeNull()
    await act(async () => root.render(<PlayHome growth={rich} childId="kid" companion={null} />))
    expect(shop().querySelector('b > .play-shop-price[data-wallet-chip]')?.textContent).toMatch(/^\d+$/)
  })
})
