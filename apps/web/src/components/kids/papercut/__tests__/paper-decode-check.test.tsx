// apps/web/src/components/kids/papercut/__tests__/paper-decode-check.test.tsx
// @vitest-environment happy-dom
// 보완 10.4 「New words!」 — 글자만 보이고 그림 셋에서 고른다 · 확인 중 낱말 소리 0(보완 11) · 첫 고름만 센다 · 8/10 통과 · 키보드로 끝까지 · 아이 화면 한국어 0.
// 홈(PaperHome)은 권할 때만 표지를 세운다.
import React, { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { PaperDecodeCheck, NewWordsSign } from '../PaperDecodeCheck'
import { PaperHome } from '../PaperHome'
import { PapercutRoot } from '../PapercutRoot'
import type { PaperHomeProps } from '../contracts'
import { DECODE_PICTURES, pickDecodeItems } from '@/lib/play-content/decode-check'

const mocks = vi.hoisted(() => ({ sfx: vi.fn(), sfxStep: vi.fn(), track: vi.fn(), speak: vi.fn() }))
vi.mock('@/lib/play-content/speak', async importOriginal => ({ ...(await importOriginal<object>()), speakEnglish: mocks.speak }))
vi.mock('@/lib/play-content/sfx', async importOriginal => ({ ...(await importOriginal<object>()), sfx: mocks.sfx, sfxStep: mocks.sfxStep, sfxDawnBird: vi.fn() }))
vi.mock('@/lib/analytics/client', () => ({ track: mocks.track }))
vi.mock('next/image', () => ({ default: ({ src, alt, className }: React.ImgHTMLAttributes<HTMLImageElement>) => React.createElement('img', { src, alt: alt ?? '', className }) }))
vi.mock('next/link', () => ({ default: ({ children, ...props }: React.AnchorHTMLAttributes<HTMLAnchorElement>) => <a {...props}>{children}</a> }))

const child = '6f1c2a40-1b2c-4d3e-8f90-0a1b2c3d4e5f'
let root: Root, host: HTMLDivElement
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
beforeEach(() => { vi.clearAllMocks(); host = document.createElement('div'); document.body.append(host); root = createRoot(host) })
afterEach(async () => { await act(async () => root.unmount()); host.remove() })

const byLabel = (name: string) => [...host.querySelectorAll<HTMLButtonElement>('button')].find(b => b.getAttribute('aria-label') === name)
const byText = (text: string) => [...host.querySelectorAll<HTMLButtonElement>('button')].find(b => b.textContent?.trim() === text)
const click = (el: Element | undefined) => { if (!el) throw new Error('missing element'); act(() => { el.dispatchEvent(new MouseEvent('click', { bubbles: true })) }) }
const frame = () => act(async () => { await new Promise(resolve => setTimeout(resolve, 40)) })

function renderCheck(onDone = vi.fn(), onClose = vi.fn()) {
  act(() => root.render(<PapercutRoot screen="activity"><PaperDecodeCheck childId={child} attempt={1} onDone={onDone} onClose={onClose} /></PapercutRoot>))
  return { say: mocks.speak, onDone, onClose }
}

describe('PaperDecodeCheck', () => {
  const items = pickDecodeItems(child, 1)

  it('shows the word as text only with three picture choices, and no sound before a choice', () => {
    const { say } = renderCheck()
    expect(host.querySelector('h2')?.textContent).toBe('New words!')
    expect(host.querySelector('[data-decode-word]')?.textContent).toBe(items[0].word)
    const pictures = ['Picture 1', 'Picture 2', 'Picture 3'].map(byLabel)
    expect(pictures.every(Boolean)).toBe(true)
    expect(pictures.map(button => button!.querySelector('img')!.getAttribute('src'))).toEqual(items[0].choices.map(word => DECODE_PICTURES[word]))
    // 그림 대체 글이 낱말을 알려 주지 않는다 · 소리·오디오 요소 없음
    expect([...host.querySelectorAll('img')].every(img => img.getAttribute('alt') === '')).toBe(true)
    expect(host.querySelector('audio')).toBeNull()
    expect(say).not.toHaveBeenCalled()
    expect(byText('Next')).toBeUndefined()
    expect(mocks.track).toHaveBeenCalledWith({ name: 'play_decode_check_opened', props: { attempt: 1 } })
  })

  it('says no word even after the choice (보완 11), and counts only the first choice', () => {
    const { say } = renderCheck()
    const wrong = (items[0].answer + 1) % 3
    click(byLabel(`Picture ${wrong + 1}`))
    expect(say).not.toHaveBeenCalled()
    expect(host.querySelector('audio')).toBeNull()
    expect(byLabel(`Picture ${wrong + 1}`)!.getAttribute('aria-pressed')).toBe('true')
    expect(byLabel(`Picture ${items[0].answer + 1}`)!.dataset.state).toBe('answer')
    click(byLabel(`Picture ${items[0].answer + 1}`))
    expect(say).not.toHaveBeenCalled()
    expect(byLabel(`Picture ${wrong + 1}`)!.getAttribute('aria-pressed')).toBe('true')
  })

  it('passes at 8 of 10 and reports correct count, pass and wrong words once', async () => {
    const { onDone } = renderCheck()
    for (let i = 0; i < items.length; i++) {
      const pick = i < 8 ? items[i].answer : (items[i].answer + 1) % 3
      click(byLabel(`Picture ${pick + 1}`))
      await frame()
      click(byText(i + 1 < items.length ? 'Next' : 'Finish'))
    }
    expect(onDone).toHaveBeenCalledTimes(1)
    const { score } = onDone.mock.calls[0][0]
    expect(score).toMatchObject({ correct: 8, total: 10, passed: true, wrong: items.slice(8).map(item => item.word) })
    expect(host.querySelector('[role="status"]')?.textContent).toContain('You read 8 new words!')
    expect(mocks.track).toHaveBeenCalledWith({ name: 'play_decode_check_done', props: { attempt: 1, correct: 8, passed: true } })
  })

  it('7 of 10 does not pass, and nothing is locked — Done just closes', async () => {
    const { onDone, onClose } = renderCheck()
    for (let i = 0; i < items.length; i++) {
      click(byLabel(`Picture ${(i < 7 ? items[i].answer : (items[i].answer + 2) % 3) + 1}`))
      await frame()
      click(byText(i + 1 < items.length ? 'Next' : 'Finish'))
    }
    expect(onDone.mock.calls[0][0].score).toMatchObject({ correct: 7, passed: false })
    expect(host.textContent).toContain('Then try again!')
    click(byText('Done'))
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('can be finished with the keyboard: focus goes to the pictures, then Next, then Done', async () => {
    renderCheck()
    await frame()
    expect(document.activeElement?.getAttribute('aria-label')).toBe('Picture 1')
    for (let i = 0; i < items.length; i++) {
      const picture = byLabel(`Picture ${items[i].answer + 1}`)!
      picture.focus()
      click(picture)
      await frame()
      expect(document.activeElement?.textContent?.trim()).toBe(i + 1 < items.length ? 'Next' : 'Finish')
      click(document.activeElement!)
      await frame()
    }
    expect(document.activeElement?.textContent?.trim()).toBe('Done')
  })

  it('child-facing text is English only', async () => {
    renderCheck()
    expect(host.textContent).not.toMatch(/[가-힣]/)
    expect([...host.querySelectorAll('[aria-label]')].map(el => el.getAttribute('aria-label')).join(' ')).not.toMatch(/[가-힣]/)
  })
})

describe('New words! entry on the papercut home', () => {
  const base: PaperHomeProps = {
    course: null, cursor: 0, complete: false, stars: 0, startHref: null, onBlocked: vi.fn(), todayBookCover: null, onTodayBook: vi.fn(),
    onBooks: vi.fn(), onPlay: null, onMe: vi.fn(), onMap: null, onAdult: vi.fn(), shopOpen: false, onShop: null, play: vi.fn(), playingAudio: null,
  }
  it('shows the sign only when the check is offered, and opens it', () => {
    act(() => root.render(<PapercutRoot screen="home"><PaperHome {...base} /></PapercutRoot>))
    expect(byLabel('New words!')).toBeUndefined()
    const onNewWords = vi.fn()
    act(() => root.render(<PapercutRoot screen="home"><PaperHome {...base} onNewWords={onNewWords} /></PapercutRoot>))
    const sign = byLabel('New words!')!
    expect(sign.textContent).toContain('New words!')
    click(sign)
    expect(onNewWords).toHaveBeenCalledTimes(1)
  })
  it('the sign alone is a real button', () => {
    const onOpen = vi.fn()
    act(() => root.render(<NewWordsSign onOpen={onOpen} />))
    const sign = byLabel('New words!')!
    expect(sign.tagName).toBe('BUTTON')
    expect(sign.getAttribute('type')).toBe('button')
    click(sign)
    expect(onOpen).toHaveBeenCalledTimes(1)
  })
})
