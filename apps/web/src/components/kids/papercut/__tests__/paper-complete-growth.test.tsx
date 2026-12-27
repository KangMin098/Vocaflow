// apps/web/src/components/kids/papercut/__tests__/paper-complete-growth.test.tsx
// @vitest-environment happy-dom
// 16차 표 3·5 — 종이 하루 마침: 오늘 자란 것(종이 꼬리표 · 숫자 없음) · 오늘 만난 낱말(처음 만난 것 앞 · 오린 별) ·
// 가운데 책 표지가 없거나 못 읽으면 다른 실제 표지로 · 오늘의 책 자리는 바닥 낱말 줄과 겹치지 않는 왼쪽 위.
import React, { act } from 'react'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { PaperComplete, PaperTodayGrowth, coverCandidates, metWordsOf, GROWTH_DOTS_MAX } from '../PaperComplete'
import { PapercutRoot } from '../PapercutRoot'
import type { PaperCompleteProps } from '../contracts'
import type { KidsCourse } from '../../contracts'
import { completeCoverFallbacks } from '../../PlayCompleteView'

const mocks = vi.hoisted(() => ({ sfx: vi.fn(), sfxStep: vi.fn() }))
vi.mock('@/lib/play-content/sfx', () => ({ sfx: mocks.sfx, sfxStep: mocks.sfxStep }))
vi.mock('@/app/kids/_data/today-book-actions', () => ({ checkTodayBookAnswer: vi.fn(), loadCourseFinishBook: vi.fn(), loadMoreBooks: vi.fn(), recordTodayBookRead: vi.fn() }))

let root: Root, host: HTMLDivElement
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
beforeEach(() => { vi.clearAllMocks(); window.localStorage.clear(); host = document.createElement('div'); document.body.append(host); root = createRoot(host) })
afterEach(async () => { await act(async () => root.unmount()); host.remove() })

const w = (word: string) => ({ word, ko: '낱말', kind: 'shape', value: word, audio: '/a.wav' })
const course = { id: 'c-g', revision: 1, activities: [
  { id: 'a', kind: 'listen', instruction: '', instructionAudio: '', target: w('sun'), choices: [w('sun'), w('moon')] },
  { id: 'b', kind: 'listen', instruction: '', instructionAudio: '', target: w('star'), choices: [w('star'), w('cat')] },
  { id: 'c', kind: 'repeat', instruction: '', instructionAudio: '', target: w('dog') },
] } as unknown as KidsCourse
function props(over: Partial<PaperCompleteProps> = {}): PaperCompleteProps {
  return { course, wordsToday: 5, wordsNew: 2, bookCover: '/kids/media/test/cover.webp', onHello: vi.fn(), onBook: vi.fn(), homeHref: '/kids', ...over }
}
async function render(p: PaperCompleteProps) { await act(async () => root.render(<PapercutRoot screen="complete"><PaperComplete {...p} /></PapercutRoot>)) }
/** 보이는 글 — 화면 읽기 전용(.pc-sr)과 SVG title 은 뺀다 */
const visibleText = () => [...host.querySelectorAll('*')].filter(el => !el.closest('title') && !el.closest('.pc-sr')).map(el => [...el.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent).join('')).join(' ')

describe('종이 하루 마침 — 오늘 자란 것(16차 표 3)', () => {
  it('shows one paper tag per grown skill with its activity object and an English word — counts only for screen readers', async () => {
    await render(props())
    const items = [...host.querySelectorAll<HTMLElement>('.pc-growth .pc-growth-item')]
    expect(items.map(item => item.dataset.skill)).toEqual(['listen', 'speak'])
    expect(items.map(item => item.getAttribute('aria-label'))).toEqual(['듣기 2번', '말하기 1번'])
    expect(host.querySelector('.pc-growth')?.getAttribute('aria-label')).toBe('오늘 자란 것')
    expect(items[0].querySelector('[data-papercut-art="HornBird"]')).not.toBeNull()
    expect(items[1].querySelector('[data-papercut-art="Megaphone"]')).not.toBeNull()
    expect(items[0].querySelectorAll('.pc-growth-dot')).toHaveLength(2)
    expect(items[0].querySelector('[data-cut="tag"]')).not.toBeNull()
    const text = visibleText()
    expect(text).toContain('Listen')
    expect(text.match(/\d+/g)).toBeNull()
    expect(/[가-힣]/.test(text)).toBe(false)
    expect(host.querySelector('.lucide')).toBeNull()
  })

  it('caps the visible dots and draws nothing when no skill grew', async () => {
    await act(async () => root.render(<PapercutRoot screen="complete"><PaperTodayGrowth kinds={Array(9).fill('listen')} /></PapercutRoot>))
    expect(host.querySelectorAll('.pc-growth-dot')).toHaveLength(GROWTH_DOTS_MAX)
    expect(host.querySelector('.pc-growth-item')?.getAttribute('aria-label')).toBe('듣기 9번')
    await act(async () => root.render(<PapercutRoot screen="complete"><PaperTodayGrowth kinds={['not-a-skill']} /></PapercutRoot>))
    expect(host.querySelector('.pc-growth')).toBeNull()
  })
})

describe('종이 하루 마침 — 오늘 만난 낱말(16차 표 3)', () => {
  it('puts the first-met words first and marks them with a paper star (shape, not colour only)', async () => {
    expect(metWordsOf(course, ['sun', 'moon'])).toEqual(['star', 'cat', 'dog', 'sun'])
    expect(metWordsOf(course)).toEqual(['sun', 'moon', 'star', 'cat'])
    await render(props({ metBefore: ['sun', 'moon'] }))
    const slots = [...host.querySelectorAll<HTMLElement>('.pc-complete-met-slot')]
    expect(slots.map(slot => slot.querySelector('.pc-complete-met-word')?.getAttribute('data-word'))).toEqual(['star', 'cat', 'dog', 'sun'])
    expect(slots.map(slot => !!slot.querySelector('.pc-complete-met-new [data-papercut-art="PaperStar"]'))).toEqual([true, true, true, false])
    expect(slots.map(slot => slot.dataset.new ?? null)).toEqual(['true', 'true', 'true', null])
    const list = host.querySelector('ul.pc-sr[aria-label="오늘 만난 낱말"]')
    expect([...list!.querySelectorAll('li')].map(li => li.textContent)).toEqual(['star (처음)', 'cat (처음)', 'dog (처음)', 'sun'])
    expect(/[가-힣]/.test(visibleText())).toBe(false)
  })

  it('without earlier words nothing is marked new', async () => {
    await render(props())
    expect(host.querySelector('.pc-complete-met-new')).toBeNull()
  })
})

describe('종이 하루 마침 — 가운데 책 표지(16차 표 5)', () => {
  it('falls back to the next real cover when the course book picture cannot be read, and to the closed book only when none is left', async () => {
    await render(props({ bookCover: '/missing/page.webp', coverFallbacks: ['/today/cover.webp', '/walk/cover.webp'] }))
    const img = () => host.querySelector<HTMLImageElement>('.pc-complete-book .pc-complete-cover img')
    expect(img()?.getAttribute('src')).toBe('/missing/page.webp')
    await act(async () => { img()!.dispatchEvent(new Event('error')) })
    expect(img()?.getAttribute('src')).toBe('/today/cover.webp')
    await act(async () => { img()!.dispatchEvent(new Event('error')) })
    expect(img()?.getAttribute('src')).toBe('/walk/cover.webp')
    await act(async () => { img()!.dispatchEvent(new Event('error')) })
    expect(img()).toBeNull()
    expect(host.querySelector('.pc-complete-book [data-papercut-art="ClosedBook"]')).not.toBeNull()
  })

  it('uses the today-book cover when the course has no book page picture', async () => {
    await render(props({ bookCover: null, coverFallbacks: ['/today/cover.webp'] }))
    expect(host.querySelector<HTMLImageElement>('.pc-complete-book .pc-complete-cover img')?.getAttribute('src')).toBe('/today/cover.webp')
  })

  it('cover candidates keep order, drop blanks and repeats', () => {
    expect(coverCandidates(null, ['', '/a.webp', '/a.webp', '/b.webp'])).toEqual(['/a.webp', '/b.webp'])
    expect(coverCandidates('/c.webp', ['/c.webp'])).toEqual(['/c.webp'])
  })

  it('completion data gives the today-book cover first, then picture-walk covers', () => {
    const pick = { book: { cover: '/today.webp' } } as unknown as Parameters<typeof completeCoverFallbacks>[0]
    const walks = [{ cover: '/walk.webp' }] as unknown as Parameters<typeof completeCoverFallbacks>[1]
    expect(completeCoverFallbacks(pick, walks)).toEqual(['/today.webp', '/walk.webp'])
    expect(completeCoverFallbacks(null, undefined)).toEqual([])
  })

  it('the today-book slot sits at the top-left, away from the bottom word row', () => {
    const css = readFileSync(path.join(__dirname, '..', 'paper-activity.css'), 'utf8')
    const rules = [...css.matchAll(/\.pc-complete-action-slots\s*\{([^}]*)\}/g)].map(m => m[1])
    expect(rules.length).toBeGreaterThan(0)
    const last = rules[rules.length - 1]
    expect(last).toMatch(/top:\s*4cqh/)
    expect(last).not.toMatch(/bottom:/)
    expect(css).toMatch(/\.pc-complete-met\s*\{[^}]*bottom:\s*2cqh/)
  })
})
