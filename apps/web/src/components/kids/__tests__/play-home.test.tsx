// apps/web/src/components/kids/__tests__/play-home.test.tsx
// @vitest-environment happy-dom
// 동료의 집 화면 — 벽 줄·바닥 두 줄(6칸씩), 옛 배치 이전, 들었을 때 놓을 수 있는 칸만 열림, 영어 이름 소리·철자, 뒤집기(좌우),
// 러그 겹쳐 깔기, 색칠하기·색 도감, 벽지·바닥재 사서 고르기, 방 미션, 동료는 빈 칸에만·가구 놀이, 빈 방 골라 놓기 권유,
// 방이 먼저(stage → side 순서), 자리 주문(next to 등)은 그 자리에 놓아야 들어준다·놓을 때 먼지 고리·손님 기쁨 모션
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { PlayHome } from '../PlayHome'
import { COMPANIONS, type CompanionState } from '@/lib/play-content/companions'
import type { PlayGrowth } from '@/lib/play-content/growth'
import { cleanHome, visitorRequest } from '@/lib/play-content/home'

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
    expect([4, 15].map(n => [cell(n).disabled, cell(n).hasAttribute('data-fit')])).toEqual([[false, true], [false, true]])
    expect(cell(10).getAttribute('aria-label')).toBe('바닥 앞 1번 칸에 구름 침대 놓기')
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
    const turn = [...tools.querySelectorAll('button')].find(button => button.textContent === '뒤집기')!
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
    await act(async () => button('하트 안락의자 색칠하기').click())
    const colors = [...host.querySelectorAll('.play-home-paint [lang="en"]')].map(el => el.textContent)
    expect(colors).toContain('green')
    expect(colors).not.toContain('pink')
    await act(async () => button(/^green — /).click())
    expect(spoken.at(-1)).toBe('en-US:green chair')
    expect(cell(6).querySelector<HTMLImageElement>('img')!.style.getPropertyValue('--hue')).not.toBe('')
    expect(stored().paint).toEqual({ 'heart-chair': 'green' })
    expect(button(/^green — /).getAttribute('aria-pressed')).toBe('true')
    await act(async () => button('처음 색으로 되돌리기').click())
    expect(spoken.at(-1)).toBe('en-US:chair')
    expect(stored().paint).toBeUndefined()
  })

  it('러그는 가구가 있는 칸 아래에 깔리고, 칸을 다시 누르면 러그를 고른다', async () => {
    localStorage.setItem('everyen-play-home:kid', JSON.stringify({ layout: 2, owned: ['cloud-bed', 'sun-rug'], placed: { room: [null, null, null, null, null, null, null, null, null, null, 'cloud-bed'] } }))
    await act(async () => root.render(<PlayHome growth={growth} childId="kid" companion={null} />))
    const rugInBag = host.querySelector<HTMLButtonElement>('.play-home-bag button')!
    expect(rugInBag.getAttribute('aria-label')).toBe('해님 러그 들기 — 바닥에 깔아요')
    await act(async () => rugInBag.click())
    expect(cell(10).getAttribute('aria-label')).toBe('바닥 앞 1번 칸 구름 침대 아래에 해님 러그 깔기')
    await act(async () => cell(10).click())
    expect(cell(10).querySelectorAll('img')).toHaveLength(2)
    expect(cell(10).querySelector('.play-home-under img')?.getAttribute('src')).toBe('/kids/home-sun-rug.webp')
    expect(stored().under.room[10]).toBe('sun-rug')
    expect(stored().placed.room[10]).toBe('cloud-bed')
    // 놓은 뒤에는 러그가 골라져 있다 → 그만 → 다시 누르면 위 가구, 한 번 더 누르면 러그
    await act(async () => button('고르기 그만').click())
    await act(async () => cell(10).click())
    expect(cell(10).getAttribute('data-selected')).toBe('top')
    await act(async () => cell(10).click())
    expect(cell(10).getAttribute('data-selected')).toBe('under')
    expect(spoken.at(-1)).toBe('en-US:rug')
    // 러그는 뒤집기 없이 들기만
    expect([...host.querySelectorAll('.play-home-tools button')].some(el => el.textContent === '뒤집기')).toBe(false)
  })

  it('벽지·바닥재: 금화로 사서 이 방에 바르고 영어 이름을 들려준다', async () => {
    localStorage.setItem('everyen-play-home:kid', JSON.stringify({ layout: 2, owned: [], placed: {} }))
    await act(async () => root.render(<PlayHome growth={rich} childId="kid" companion={null} />))
    await act(async () => button('파랑 줄무늬 벽지(blue striped wallpaper) 금화 30개로 사서 바르기').click())
    expect(host.querySelector('.play-home-room')?.getAttribute('data-wallpaper')).toBe('blue-stripe')
    expect(spoken).toEqual(['en-US:blue striped wallpaper'])
    expect(stored().papers).toEqual(['blue-stripe'])
    await act(async () => button('나무 마루(wooden floor) 금화 30개로 사서 깔기').click())
    expect(host.querySelector('.play-home-room')?.getAttribute('data-floor')).toBe('wood')
    expect(spoken.at(-1)).toBe('en-US:wooden floor')
    // 산 벽지는 값 없이 다시 고르고, 기본으로 되돌린다
    expect(button('파랑 줄무늬 벽지(blue striped wallpaper) 내 방에 바르기').getAttribute('aria-pressed')).toBe('true')
    await act(async () => button('내 방 벽지를 기본으로 되돌리기').click())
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
    expect(toggle().textContent).toContain('색 도감1/78')
    await act(async () => cell(6).click())
    await act(async () => button('하트 안락의자 색칠하기').click())
    expect(button(/^green — /).getAttribute('aria-label')).toContain('새 색')
    await act(async () => button(/^green — /).click())
    expect(host.querySelector('.play-home-paint-dex')?.textContent).toBe('새 색을 모았어요! 색 도감 2/78')
    expect(stored().dex).toEqual({ 'heart-chair': ['green'] })
    expect(button(/^green — /).getAttribute('aria-label')).not.toContain('새 색')
    await act(async () => button('처음 색으로 되돌리기').click())
    expect(stored().dex).toEqual({ 'heart-chair': ['green'] })
    await act(async () => toggle().click())
    expect(toggle().getAttribute('aria-expanded')).toBe('true')
    const row = host.querySelector('.play-home-dex-list li[data-owned]')!
    expect(row.textContent).toContain('하트 안락의자')
    expect(row.querySelectorAll('.play-home-dex-dots i[data-got]')).toHaveLength(2)
    expect(host.querySelectorAll('.play-home-dex-list li')).toHaveLength(12)
  })

  it('뒤집기는 무료이고 눌린 상태를 알려 준다', async () => {
    localStorage.setItem('everyen-play-home:kid', JSON.stringify({ layout: 2, owned: ['heart-chair'], placed: { room: [null, null, null, null, null, null, 'heart-chair'] } }))
    await act(async () => root.render(<PlayHome growth={growth} childId="kid" companion={null} />))
    await act(async () => cell(6).click())
    const flip = button('하트 안락의자 좌우로 뒤집기(무료)')
    expect(flip.getAttribute('aria-pressed')).toBe('false')
    await act(async () => flip.click())
    expect(button('하트 안락의자 좌우로 뒤집기(무료)').getAttribute('aria-pressed')).toBe('true')
    expect(stored().pose.room[6]).toEqual({ flip: true })
  })

  it('빈 방에 가방 가구가 있으면 방 안에서 골라 놓기를 권한다 — 누르면 들기만 하고 사거나 놓지 않는다', async () => {
    localStorage.setItem('everyen-play-home:kid', JSON.stringify({ layout: 2, owned: ['cloud-bed', 'moon-window'], placed: {} }))
    await act(async () => root.render(<PlayHome growth={growth} childId="kid" companion={buddy} day={1} />))
    const invite = () => host.querySelector('.play-home-invite')
    expect(invite()?.textContent).toContain('가방에 2개가 기다려요')
    expect(host.querySelector('.play-home-hint')?.textContent).toContain('가방에 2개가 기다려요')
    await act(async () => button('방에 놓을 구름 침대 들기 — 바닥에 놓아요').click())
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
  const listen = () => [...guest().querySelectorAll<HTMLButtonElement>('button')].find(el => /주문 (다시 )?듣기$/.test(el.getAttribute('aria-label') ?? ''))!

  it('처음엔 듣기만(글자 숨김) — 듣기 전에 놓으면 스티커가 없고, 들은 뒤 놓으면 스티커·아늑함·고마움 한마디', async () => {
    localStorage.setItem('everyen-play-home:kid', JSON.stringify({ layout: 2, owned: ['cloud-bed'], placed: {} }))
    await act(async () => root.render(<PlayHome growth={growth} childId="kid" companion={null} day={0} />))
    expect(guest().querySelector('.play-home-guest-line')).toBeNull()
    expect(guest().querySelector('.play-home-guest-wants')).toBeNull()
    expect(guest().textContent).toContain('가구 낱말 하나 주문')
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
    expect(guest().textContent).toContain('그 가구를 눌러 손님에게 보여 주세요')
    await act(async () => cell(10).click())
    expect(visitors()).toHaveLength(1)
    expect(visitors()[0]).toMatch(/^0:room:[a-z]+:cloud-bed:none$/)
    // 고른 침대를 다시 누르면(고르기 그만) 손님의 고마움 한마디만 들려준다
    expect(spoken.at(-1)).toMatch(/^en-US:[^.]*\b(Thank you|cozy|perfect)\b.*!$/)
    expect(spoken.at(-1)).toContain('Thank you')
    expect(guest().hasAttribute('data-done')).toBe(true)
    expect(guest().querySelector('.play-home-guest-line')?.getAttribute('lang')).toBe('en')
    expect(guest().textContent).toContain('구름 침대를 놓아 주세요 — 들어줬어요!')
    expect(host.querySelector('.play-home-guest-joy')?.textContent).toContain('손님 스티커 +1')
    expect(host.querySelector('.play-home-album')?.textContent).toContain('손님 스티커 1장')
    expect(Number(host.querySelector('.play-home-cozy-bar')!.getAttribute('aria-valuenow'))).toBeGreaterThanOrEqual(Number(cozy))
  })

  it('두 번 들으면 글자 보기를 고를 수 있고, 가방에서 들어 놓아도(키보드 대체) 들어준다', async () => {
    localStorage.setItem('everyen-play-home:kid', JSON.stringify({ layout: 2, owned: ['bookshelf'], placed: {} }))
    await act(async () => root.render(<PlayHome growth={growth} childId="kid" companion={null} day={3} />))
    await act(async () => listen().click())
    expect(button('손님 주문을 영어 글자로 보기')).toBeUndefined()
    await act(async () => listen().click())
    await act(async () => button('손님 주문을 영어 글자로 보기').click())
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
    expect(album.textContent).toContain('손님 스티커 1장')
    expect(album.querySelectorAll('li')).toHaveLength(1)
    expect(album.querySelector('[lang="en"]')?.textContent).toBe('blue')
    expect(album.textContent).toContain('좋아하는 색 파란색')
  })

  it('자리 주문: next to 를 듣고 바로 옆 칸에 놓아야 들어준다 — 두 칸 떨어지면·누르기만으로는 아니다(키보드로 들기·놓기)', async () => {
    const saved = { layout: 2, owned: ['cloud-bed', 'star-lamp-tall'], placed: {} as Record<string, (string | null)[]> }
    const day = Array.from({ length: 80 }, (_, index) => index * 3).find(value => visitorRequest(value, 'room', cleanHome(saved), 0)?.spot?.relation === 'next to')!
    const request = visitorRequest(day, 'room', cleanHome(saved), 0)!
    const { item, anchor } = request.spot!
    saved.placed.room = Array.from({ length: 16 }, (_, index) => (index === 12 ? anchor : null))
    localStorage.setItem('everyen-play-home:kid', JSON.stringify(saved))
    await act(async () => root.render(<PlayHome growth={growth} childId="kid" companion={null} day={day} />))
    expect(guest().textContent).toContain('어디에 놓을지 듣는 자리 주문')
    await act(async () => listen().click())
    expect(spoken.at(-1)).toContain(`the ${request.wants[0].en} ${request.spot!.en}`)
    expect(guest().textContent).toContain('들은 자리에 가구를 놓아 주세요')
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
    await act(async () => button('들기').click())
    await act(async () => cell(13).click())
    expect(visitors()).toHaveLength(1)
    expect([visitors()[0].startsWith(`${request.round}:room:`), visitors()[0].endsWith(`:${item}+${anchor}:none`)]).toEqual([true, true])
    expect(spoken.at(-1)).toContain(request.thanks)
    expect(guest().hasAttribute('data-done')).toBe(true)
    expect([13, 12].map(n => cell(n).hasAttribute('data-cheer'))).toEqual([true, true])
    expect(cell(13).querySelector('.play-home-cheer img')?.getAttribute('src')).toBe(`/kids/${request.guest.art}-3.webp`)
    expect(cell(14).hasAttribute('data-cheer')).toBe(false)
  })

  it('방이 먼저 — 방·가방은 앞 칸(stage), 손님·상점·벽지는 뒤 칸(side)', async () => {
    localStorage.setItem('everyen-play-home:kid', JSON.stringify({ layout: 2, owned: ['cloud-bed'], placed: {} }))
    await act(async () => root.render(<PlayHome growth={growth} childId="kid" companion={null} day={0} />))
    const stage = host.querySelector('.play-home-stage')!
    const side = host.querySelector('.play-home-side')!
    expect(stage.querySelector('.play-home-room')).not.toBeNull()
    expect(stage.querySelector('.play-home-bag')).not.toBeNull()
    expect(side.querySelector('.play-home-guest')).not.toBeNull()
    expect(side.querySelector('.play-home-shop')).not.toBeNull()
    expect(side.querySelector('.play-home-papers')).not.toBeNull()
    expect(stage.compareDocumentPosition(side) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('잠긴 방이나 가구가 없으면 손님이 오지 않는다', async () => {
    localStorage.setItem('everyen-play-home:kid', JSON.stringify({ layout: 2, owned: [], placed: {} }))
    await act(async () => root.render(<PlayHome growth={growth} childId="kid" companion={null} day={0} />))
    expect(host.querySelector('.play-home-guest')).toBeNull()
  })
})
