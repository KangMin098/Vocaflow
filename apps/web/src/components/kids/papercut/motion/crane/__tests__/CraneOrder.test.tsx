// apps/web/src/components/kids/papercut/motion/crane/__tests__/CraneOrder.test.tsx
// @vitest-environment happy-dom
import { act, useEffect, useRef } from 'react'
import { createRoot } from 'react-dom/client'
import { beforeEach, expect, it, vi } from 'vitest'
import { CraneOrder } from '../CraneOrder'

const scene = vi.hoisted(() => ({
  drawStill: vi.fn(), reset: vi.fn(), deliver: vi.fn(), offer: vi.fn(), haul: vi.fn(), pick: vi.fn(), highlight: vi.fn(), waitForChoice: vi.fn(),
}))
const play = vi.hoisted(() => vi.fn(async (word: string) => word.length > 0))
vi.mock('../recordings', () => ({ Recordings: class { play = play; close() {} } }))
vi.mock('../crane-scene', () => ({ buildCrane: async () => scene }))
vi.mock('../../PixiStage', () => ({
  PixiStage({ build, onReady, paused }: { build: () => Promise<unknown>; onReady: () => void; paused: boolean }) {
    const ready = useRef(onReady)
    useEffect(() => { void build().then(ready.current) }, [build])
    return <div data-paused={paused} />
  },
}))

beforeEach(() => { vi.clearAllMocks() })

it.each(['paired', 'replay', 'failed'])('같은 짐을 두 번 가리키는 대신 두 배를 함께 짚는다 (%s)', async mode => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  const host = document.createElement('div')
  document.body.append(host)
  const root = createRoot(host)
  const button = (name: string) => host.querySelector<HTMLButtonElement>('button[aria-label="' + name + '"]')
  const click = async (name: string) => { await act(async () => button(name)!.click()) }
  try {
    await act(async () => root.render(<CraneOrder random={() => .25} />))
    let finish!: (ok: boolean) => void
    play.mockImplementationOnce(() => new Promise(resolve => { finish = resolve }))
    await click('Play')
    expect(scene.drawStill).toHaveBeenCalledOnce()
    expect(host.querySelector('[data-paused="true"]')).toBeTruthy()
    expect(button('red cargo')).toBeNull()
    await act(async () => finish(true))
    expect(host.querySelector('[data-paused="false"]')).toBeTruthy()

    for (const word of ['red', 'one', 'big']) await click(word + ' cargo')
    expect(button('red cargo')?.dataset.escort).toBe('true')
    if (mode === 'replay') await click('Listen again')
    if (mode === 'failed') play.mockResolvedValueOnce(false)
    scene.highlight.mockClear()
    play.mockClear()
    await click('red cargo')

    const heard = play.mock.calls.map(([word]) => word)
    // 마지막 한 말은 다음 배의 새 주문이다.
    expect(heard.slice(0, -1)).toEqual(mode === 'failed'
      ? ['red', 'red', 'one', 'big'] : ['red', 'one', 'big'])
    expect(scene.highlight.mock.calls[0]).toEqual(['escort', mode === 'replay' ? -1 : 0])
    const reviewed = scene.highlight.mock.calls.map(([bay]) => bay).filter(bay => typeof bay === 'number' && bay >= 0)
    expect(reviewed).toEqual(mode === 'paired' ? [1, 2] : [0, 1, 2])
    expect(scene.deliver).toHaveBeenCalledOnce()
    expect(host.querySelector('[data-paused="false"]')).toBeTruthy()
  } finally {
    act(() => root.unmount())
    host.remove()
    vi.unstubAllGlobals()
  }
})


it('배에 놓기 전 취소·놓친 손·뒤따른 클릭은 답이 되지 않는다', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  const host = document.createElement('div')
  document.body.append(host)
  const root = createRoot(host)
  const answer = vi.fn()
  const button = (name: string) => host.querySelector<HTMLButtonElement>('button[aria-label="' + name + '"]')!
  try {
    await act(async () => root.render(<CraneOrder onAttempt={answer} random={() => .25} />))
    await act(async () => button('Play').click())
    const word = play.mock.calls[0][0]
    const cargo = button(word + ' cargo')
    cargo.setPointerCapture = vi.fn()
    cargo.parentElement!.getBoundingClientRect = () => new DOMRect(0, 0, 1180, 820)
    const send = (type: string, y: number, id = 1) => cargo.dispatchEvent(new PointerEvent(type, {
      pointerId: id, isPrimary: true, bubbles: true, clientX: 650, clientY: y, button: 0, buttons: 1,
    }))
    for (const end of ['pointercancel', 'lostpointercapture', 'pointerup']) {
      await act(async () => {
        send('pointerdown', 550)
        send('pointermove', 250)
        send('pointerup', 250, 2)
        send(end, end === 'pointerup' ? 450 : 250)
        cargo.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }))
      })
      expect(scene.haul).toHaveBeenLastCalledWith(expect.any(Number), 0)
      expect(answer).not.toHaveBeenCalled()
      expect(play).toHaveBeenCalledTimes(1)
    }
    await act(async () => {
      send('pointerdown', 550)
      send('pointermove', 250)
      send('pointerup', 250)
      send('lostpointercapture', 250)
    })
    expect(scene.pick).toHaveBeenCalledWith(expect.any(Number), 0, true)
    expect(answer).toHaveBeenCalledTimes(1)
    expect(answer.mock.calls[0][0]).toMatchObject({ picked: word, firstTry: true, heardFull: true, hinted: false })
  } finally {
    act(() => root.unmount())
    host.remove()
    vi.unstubAllGlobals()
  }
})

it('마지막 주문을 세 번 틀리면 정답을 들려주고 빈 배는 보내지 않는다', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  const host = document.createElement('div')
  document.body.append(host)
  const root = createRoot(host)
  const answer = vi.fn()
  const button = (name: string) => host.querySelector<HTMLButtonElement>('button[aria-label="' + name + '"]')!
  try {
    await act(async () => root.render(<CraneOrder onAttempt={answer} random={() => .25} />))
    await act(async () => button('Play').click())
    for (let i = 0; i < 8; i++) {
      const word = play.mock.calls.at(-1)![0]
      expect(button(word + ' cargo').dataset.escort).toBe(String(i % 4 === 3))
      if (i === 3) {
        expect(scene.deliver).not.toHaveBeenCalled()
        const wrong = [...host.querySelectorAll<HTMLButtonElement>('button[data-escort="true"]')]
          .find(b => b.getAttribute('aria-label') !== word + ' cargo')!
        const picked = wrong.getAttribute('aria-label')!.split(' ')[0]
        await act(async () => wrong.click())
        expect(play.mock.calls.slice(-2)).toEqual([[picked], [word]])
        expect(scene.deliver).not.toHaveBeenCalled()
        expect(button(word + ' cargo').dataset.hint).toBe('false')
      }
      await act(async () => button(word + ' cargo').click())
      if (i === 3) {
        expect(answer.mock.calls.at(-1)![0]).toMatchObject({ firstTry: false, hinted: false })
        expect(scene.pick).toHaveBeenLastCalledWith(expect.any(Number), 'escort', false)
        expect(scene.deliver).toHaveBeenCalledTimes(1)
      }
    }
    expect(scene.deliver).toHaveBeenCalledTimes(2)
    const target = play.mock.calls.at(-1)![0]
    for (let i = 0; i < 3; i++) {
      const other = [...host.querySelectorAll<HTMLButtonElement>('button[aria-label$=" cargo"]')]
        .find(b => b.getAttribute('aria-label') !== target + ' cargo')!
      expect(button(target + ' cargo').dataset.hint).toBe(String(i >= 2))
      await act(async () => other.click())
      expect(play.mock.calls.slice(-2)).toEqual([[other.getAttribute('aria-label')!.split(' ')[0]], [target]])
      expect(answer.mock.calls.at(-1)![0]).toMatchObject({ firstTry: i === 0, hinted: i >= 2, heardFull: true })
    }
    expect(button('Play again')).toBeTruthy()
    expect(answer).toHaveBeenCalledTimes(12)
    expect(scene.deliver).toHaveBeenCalledTimes(2)
  } finally {
    act(() => root.unmount())
    host.remove()
    vi.unstubAllGlobals()
  }
})
