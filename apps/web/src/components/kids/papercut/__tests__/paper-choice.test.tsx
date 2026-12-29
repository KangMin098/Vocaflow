// apps/web/src/components/kids/papercut/__tests__/paper-choice.test.tsx
// @vitest-environment happy-dom
// 듣고 고르기 종이 장면 — 판정·기록은 ChoiceActivity 그대로, 모습만 장면의 물건(지시 C.3).
import React, { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { KidsActivityView } from '../../Activities'
import { PapercutRoot } from '../PapercutRoot'
import { LETTER_START_MS, LETTER_STEP_MS, sceneChangeOf, wordSpeakAt } from '../PaperChoice'
import { actingLetterAt, letterSoundsOf } from '../PaperCutWord'
import { SFX, createSfxState, shapeSfx, type SfxName } from '@/lib/play-content/sfx'
import type { KidsActivity, KidsWord } from '../../contracts'

const mocks = vi.hoisted(() => ({ sfx: vi.fn(), sfxStep: vi.fn() }))
vi.mock('@/lib/play-content/sfx', async importOriginal => ({ ...(await importOriginal<object>()), sfx: mocks.sfx, sfxStep: mocks.sfxStep }))

const audio = '/kids/media/test/sun.wav'
const sun: KidsWord = { word: 'sun', ko: '해', kind: 'shape', value: 'sun', audio }
const moon: KidsWord = { word: 'moon', ko: '달', kind: 'shape', value: 'moon', audio: '/kids/media/test/moon.wav' }
const star: KidsWord = { ...moon, word: 'star', ko: '별' }
const listen = (target = sun, choices = [sun, moon, star]): KidsActivity => ({ id: 'test', instruction: '들어요', instructionAudio: '/kids/media/test/listen.wav', kind: 'listen', target, choices })

let root: Root, host: HTMLDivElement
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
beforeEach(() => { vi.clearAllMocks(); host = document.createElement('div'); document.body.append(host); root = createRoot(host) })
afterEach(async () => { await act(async () => root.unmount()); host.remove() })

const button = (name: string) => {
  const found = [...host.querySelectorAll<HTMLButtonElement>('button')].find(b => b.getAttribute('aria-label') === name)
  if (!found) throw new Error(`Missing button ${name}`)
  return found
}
const click = (el: Element) => act(() => { el.dispatchEvent(new MouseEvent('click', { bubbles: true })) })
function renderPaper(activity: KidsActivity, play = vi.fn(), complete = vi.fn(), feedback = vi.fn(), playingAudio: string | null = null) {
  act(() => root.render(<PapercutRoot screen="activity"><KidsActivityView activity={activity} play={play} onComplete={complete} onFeedback={feedback} playingAudio={playingAudio} /></PapercutRoot>))
  return { play, complete, feedback }
}

describe('PaperChoice — listen-and-choose as a papercut scene', () => {
  it('draws standing paper choices on a stump, not white cards, with the horn bird as replay', () => {
    renderPaper(listen())
    expect(host.querySelector('.pc-choice')).not.toBeNull()
    expect(host.querySelector('.kids-answer')).toBeNull()
    expect(host.querySelector('[data-papercut-art="Stump"]')).not.toBeNull()
    expect(button('낱말 다시 듣기').querySelector('[data-papercut-art="HornBird"]')).not.toBeNull()
    const standees = host.querySelectorAll('.pc-standee')
    expect(standees).toHaveLength(3)
    standees.forEach(s => expect(s.querySelector('[data-papercut="shape"]')).not.toBeNull())
    expect(host.querySelector('.lucide')).toBeNull()
  })

  it('records only the first response and follows the help order (fold, replay, then hint)', async () => {
    const { play, complete, feedback } = renderPaper(listen())
    click(button('달'))
    // 틀린 것은 접히고(fold) 접힌 채 남는다 — 빨간 × 없이 회색 종이
    expect(button('달').classList.contains('pc-fold')).toBe(true)
    expect(button('달').getAttribute('data-choice-state')).toBe('out')
    expect(button('달').disabled).toBe(true)
    expect(button('달').querySelector('[data-papercut="shape"] > path[fill]')?.getAttribute('fill')).toBe('var(--pc-retry)')
    expect(play).toHaveBeenLastCalledWith(audio)
    expect(feedback).toHaveBeenLastCalledWith('retry')
    expect(document.activeElement).toBe(button('낱말 다시 듣기'))
    expect(button('해').getAttribute('data-choice-state')).toBe('idle')
    click(button('별'))
    expect(feedback).toHaveBeenLastCalledWith('help')
    expect(button('해').getAttribute('data-choice-state')).toBe('hint')
    expect(button('해').classList.contains('pc-glint')).toBe(true)
    click(button('해'))
    expect(feedback).toHaveBeenLastCalledWith('correct')
    await act(async () => { button('Next activity').dispatchEvent(new MouseEvent('click', { bubbles: true })) })
    expect(complete).toHaveBeenCalledTimes(1)
    expect(complete).toHaveBeenCalledWith({ independent: true, activityId: 'test', kind: 'listen', firstCorrect: false, assisted: true, firstResponse: ['moon'] })
  })

  it('a correct first answer changes the scene: the sun rises for "sun"', async () => {
    const { complete } = renderPaper(listen())
    expect(host.querySelector('[data-papercut-art="PaperSun"]')).toBeNull()
    click(button('해'))
    expect(host.querySelector('.pc-choice')?.getAttribute('data-scene-change')).toBe('sun')
    expect(host.querySelector('[data-papercut-art="PaperSun"]')).not.toBeNull()
    expect(button('해').getAttribute('data-choice-state')).toBe('solved')
    const tiles = host.querySelector('.pc-word-tiles')
    expect(tiles?.getAttribute('data-word')).toBe('sun')
    expect([...tiles!.querySelectorAll('.pc-cutletter-glyph')].map(el => el.textContent)).toEqual(['s', 'u', 'n'])
    expect(mocks.sfxStep).not.toHaveBeenCalledWith('paper-flap', 4)
    await act(async () => { button('Next activity').dispatchEvent(new MouseEvent('click', { bubbles: true })) })
    expect(complete).toHaveBeenCalledWith({ independent: true, activityId: 'test', kind: 'listen', firstCorrect: true, assisted: false, firstResponse: ['sun'] })
  })

  it('after solving, the word stands up letter by letter on a paper-tick ladder, and each letter plays its note', () => {
    vi.useFakeTimers()
    try {
      renderPaper(listen())
      expect(host.querySelector('.pc-word-tiles')).toBeNull()
      click(button('해'))
      act(() => { vi.advanceTimersByTime(LETTER_START_MS + 2 * LETTER_STEP_MS + 5) })
      expect(mocks.sfxStep.mock.calls.filter(call => call[0] === 'paper-tick').map(call => call[1])).toEqual([0, 1, 2])
      mocks.sfxStep.mockClear()
      const letters = host.querySelectorAll('.pc-cutletter')
      act(() => { letters[2].dispatchEvent(new Event('pointerdown', { bubbles: true })) })
      expect(mocks.sfxStep).toHaveBeenCalledWith('paper-tick', 2)
    } finally { vi.useRealTimers() }
  })

  it('Pip stands next to the horn bird and listens while the word or the instruction audio really plays', () => {
    vi.useFakeTimers()
    try {
      const play = vi.fn()
      renderPaper(listen(), play)
      const pip = () => host.querySelector('.pc-choice-pip')!
      expect(pip().getAttribute('data-pip')).toBe('point')
      act(() => { vi.advanceTimersByTime(2500) })
      expect(pip().getAttribute('data-pip')).toBe('idle')
      renderPaper(listen(), play, vi.fn(), vi.fn(), audio)
      expect(pip().getAttribute('data-pip')).toBe('listen')
      expect(host.querySelector('.pc-choice-replay [data-papercut-art="HornBird"]')?.getAttribute('data-singing')).toBe('true')
      // 59차: 한국어 안내 녹음은 틀지 않는다 — 그 소리가 나도 핍은 듣는 척하지 않고, 귀 단추도 그것을 틀지 않는다(영어 한마디 클립이 올 때만).
      renderPaper(listen(), play, vi.fn(), vi.fn(), '/kids/media/test/listen.wav')
      expect(pip().getAttribute('data-pip')).not.toBe('listen')
      click(button('Pip 안내 다시 듣기'))
      expect(play).not.toHaveBeenCalledWith('/kids/media/test/listen.wav')
    } finally { vi.useRealTimers() }
  })

  it('splits the word sound across the letters, one acting letter at a time', () => {
    expect([0, 299, 300, 650, 899, 2000].map(ms => actingLetterAt(ms, 3, 900))).toEqual([0, 0, 1, 2, 2, 2])
  })

  it('cut letters act their sounds: long vowels stretch, plosives pop, continuants hum, silent e stays', () => {
    expect(letterSoundsOf('sun')).toEqual(['hum', 'stretch', 'hum'])
    expect(letterSoundsOf('kite')).toEqual(['pop', 'stretch', 'pop', 'plain'])
    expect(letterSoundsOf('bed')).toEqual(['pop', 'stretch', 'pop'])
  })

  it('after a correct answer the word audio plays once, only after the letters stand, and the letters act it', () => {
    vi.useFakeTimers()
    try {
      const play = vi.fn()
      renderPaper(listen(), play)
      click(button('해'))
      expect(play).not.toHaveBeenCalled()
      act(() => { vi.advanceTimersByTime(wordSpeakAt('sun') - 10) })
      expect(play).not.toHaveBeenCalled()
      act(() => { vi.advanceTimersByTime(20) })
      expect(play).toHaveBeenCalledTimes(1)
      expect(play).toHaveBeenCalledWith(audio)
      renderPaper(listen(), play, vi.fn(), vi.fn(), audio)
      expect(host.querySelector('.pc-choice .pc-word-tiles')?.getAttribute('data-speaking')).toBe('true')
      expect([...host.querySelectorAll('.pc-word-tiles .pc-cutword-act')].map(el => el.getAttribute('data-sound'))).toEqual(['hum', 'stretch', 'hum'])
      // 소리가 나는 동안 한 글자씩 연기하고, 핍은 서 있는 채 글자를 가리키며 함께 말한다
      expect(host.querySelectorAll('.pc-word-tiles [data-acting="true"]')).toHaveLength(1)
      expect(host.querySelector('.pc-choice-pip')?.getAttribute('data-pip')).toBe('show')
      expect(host.querySelector('.pc-choice-pip')?.getAttribute('data-saying')).toBe('true')
      expect(host.querySelector('.pc-choice-pip-slot.pc-stand .pc-choice-pip')).not.toBeNull()
    } finally { vi.useRealTimers() }
  })

  it('a correct answer after a wrong try never folds or swishes the correct standee', () => {
    renderPaper(listen())
    click(button('달'))
    expect(mocks.sfx.mock.calls.filter(c => c[0] === 'paper-swish')).toHaveLength(1)
    click(button('해'))
    expect(button('해').classList.contains('pc-fold')).toBe(false)
    expect(button('해').getAttribute('data-choice-state')).toBe('solved')
    expect(mocks.sfx.mock.calls.filter(c => c[0] === 'paper-swish')).toHaveLength(1)
  })

  it('every letter note after a correct answer fits inside the real sfx limit (no sound dropped)', () => {
    vi.useFakeTimers({ now: 0 })
    try {
      const played: { name: SfxName; t: number }[] = []
      mocks.sfx.mockImplementation((name: SfxName) => { played.push({ name, t: Date.now() / 1000 }) })
      mocks.sfxStep.mockImplementation((name: SfxName) => { played.push({ name, t: Date.now() / 1000 }) })
      const five: KidsWord = { ...sun, word: 'stamp', ko: '도장' }
      renderPaper(listen(five, [five, moon]))
      click(button('도장'))
      act(() => { vi.advanceTimersByTime(LETTER_START_MS + 5 * LETTER_STEP_MS + 50) })
      const state = createSfxState()
      const kept = played.filter(p => shapeSfx(p.name, SFX[p.name], p.t, state) !== null)
      expect(played.filter(p => p.name === 'paper-tick')).toHaveLength(6)
      expect(kept).toEqual(played)
    } finally { vi.useRealTimers(); mocks.sfx.mockReset(); mocks.sfxStep.mockReset() }
  })

  it('moon rises for "moon"; words without a matching change make flowers bloom', () => {
    expect(sceneChangeOf('Moon')).toBe('moon')
    expect(sceneChangeOf('cat')).toBe('flowers')
    const cat: KidsWord = { ...sun, word: 'cat', ko: '고양이' }
    renderPaper(listen(cat, [cat, moon]))
    click(button('고양이'))
    expect(host.querySelector('.pc-choice')?.getAttribute('data-scene-change')).toBe('flowers')
    expect(host.querySelectorAll('[data-papercut-art="Flower"]').length).toBeGreaterThan(0)
  })

  it('classic markup is unchanged outside the papercut activity root', () => {
    act(() => root.render(<KidsActivityView activity={listen()} play={vi.fn()} onComplete={vi.fn()} />))
    expect(host.querySelector('.pc-choice')).toBeNull()
    expect(host.querySelectorAll('.kids-answer')).toHaveLength(3)
    expect(host.querySelector('.kids-choice-scene.kids-activity-board')).not.toBeNull()
  })
})
