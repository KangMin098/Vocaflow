// apps/web/src/components/kids/papercut/__tests__/paper-course-cheer.test.tsx
// @vitest-environment happy-dom
// 16차 표 7·10 — 종이 코스 활동: 연속 맞힘(종이 별)과 판 중간 꼬리표가 있다 · 「핍 안내 다시 듣기」 단추는 화면에 하나뿐이다.
// 종이 활동 화면 규칙: 선 아이콘 0 · 보이는 한글 0(한국어는 aria·화면 읽기에만).
import React, { act } from 'react'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { KidsAttempt, KidsCourse } from '../../contracts'
import { PLAY_ART_KEY } from '@/lib/play-device/art-mode'

const mocks = vi.hoisted(() => ({ play: vi.fn(), stop: vi.fn(), retry: vi.fn(), track: vi.fn(), sfx: vi.fn(), sfxStep: vi.fn() }))
vi.mock('../../useKidsAudio', () => ({ useKidsAudio: () => ({ play: mocks.play, stop: mocks.stop, retry: mocks.retry, failed: false, playing: false, activeSrc: null, position: () => 0 }) }))
vi.mock('@/lib/analytics/client', () => ({ track: mocks.track }))
vi.mock('@/lib/play-content/sfx', async importOriginal => ({ ...(await importOriginal<object>()), sfx: mocks.sfx, sfxStep: mocks.sfxStep }))
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }), usePathname: () => '/kids' }))
vi.mock('next/image', () => ({ default: ({ src, alt, className }: React.ImgHTMLAttributes<HTMLImageElement>) => React.createElement('img', { src, alt: alt ?? '', className }) }))
vi.mock('next/link', () => ({ default: ({ children, ...props }: React.AnchorHTMLAttributes<HTMLAnchorElement>) => <a {...props}>{children}</a> }))
import { KidsCoursePlayer } from '../../KidsApp'
import { PaperCombo, PaperRunMoment, PAPER_COMBO_MAX, paperComboLevel } from '../PaperCombo'
import { PapercutRoot } from '../PapercutRoot'

const repo = path.resolve(__dirname, '../../../../../../..')
const course = (JSON.parse(readFileSync(path.join(repo, 'scripts/kids/expansion/island-one.bundle.json'), 'utf8')) as { courses: KidsCourse[] }).courses[0]

let root: Root, host: HTMLDivElement
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
beforeEach(() => { vi.clearAllMocks(); window.localStorage.clear(); window.sessionStorage.clear(); host = document.createElement('div'); document.body.append(host); root = createRoot(host) })
afterEach(async () => { await act(async () => root.unmount()); host.remove(); window.localStorage.clear(); window.sessionStorage.clear() })

/** 보이는 글 — 화면 읽기 전용(.pc-sr·.kids-sr)·SVG title 은 뺀다 */
function visibleText(scope: Element = host): string {
  const clone = scope.cloneNode(true) as HTMLElement
  clone.querySelectorAll('.pc-sr, .kids-sr, title').forEach(el => el.remove())
  return clone.textContent ?? ''
}
const named = (name: string) => [...host.querySelectorAll('button')].filter(b => b.getAttribute('aria-label') === name)

function seed(index: number, attempts: KidsAttempt[]) {
  window.sessionStorage.setItem('vocaflow-kids-session-v1', JSON.stringify({ courseId: course.id, revision: course.revision, index, attempts }))
}
const right = (i: number): KidsAttempt => ({ independent: true, activityId: course.activities[i].id, kind: course.activities[i].kind, firstCorrect: true, assisted: false, firstResponse: ['x'] } as KidsAttempt)

describe('PaperCombo · PaperRunMoment', () => {
  it('combo: nothing under two, paper stars up to five, count only for screen readers', async () => {
    await act(async () => root.render(<PapercutRoot screen="activity"><PaperCombo count={1} /></PapercutRoot>))
    expect(host.querySelector('.pc-combo')).toBeNull()
    await act(async () => root.render(<PapercutRoot screen="activity"><PaperCombo count={3} /></PapercutRoot>))
    const combo = host.querySelector<HTMLElement>('.pc-combo')!
    expect(combo.getAttribute('role')).toBe('status')
    expect(combo.getAttribute('aria-label')).toBe('3번 연속 한 번에 맞혔어요')
    expect(combo.querySelectorAll('[data-papercut-art="PaperStar"]')).toHaveLength(3)
    expect(combo.dataset.level).toBe('warm')
    expect(combo.querySelectorAll('[data-new="true"]')).toHaveLength(1)
    await act(async () => root.render(<PapercutRoot screen="activity"><PaperCombo count={10} /></PapercutRoot>))
    expect(host.querySelectorAll('.pc-combo [data-papercut-art="PaperStar"]')).toHaveLength(PAPER_COMBO_MAX)
    expect(host.querySelector<HTMLElement>('.pc-combo')!.dataset.pop).toBe('true')
    expect(visibleText()).toBe('')
    expect(host.querySelector('svg.lucide')).toBeNull()
    expect(paperComboLevel(12)).toBe('blaze')
    expect(paperComboLevel(2)).toBeUndefined()
  })

  it('run moment: an English one-word paper tag hidden from screen readers, nothing without a moment', async () => {
    await act(async () => root.render(<PapercutRoot screen="activity"><PaperRunMoment moment={{ id: 'half', text: 'Great!' }} /></PapercutRoot>))
    const tag = host.querySelector<HTMLElement>('.pc-run-moment')!
    expect(tag.getAttribute('aria-hidden')).toBe('true')
    expect(tag.dataset.moment).toBe('half')
    expect(tag.textContent).toBe('Great!')
    expect(tag.querySelector('[data-cut="tag"]')).not.toBeNull()
    await act(async () => root.render(<PapercutRoot screen="activity"><PaperRunMoment moment={null} /></PapercutRoot>))
    expect(host.querySelector('.pc-run-moment')).toBeNull()
  })

  it('reduced motion keeps only fades for the cheer pieces (no translate/rotate/scale)', () => {
    const css = readFileSync(path.join(__dirname, '..', 'paper-cheer.css'), 'utf8')
    const media = css.slice(css.indexOf('@media (prefers-reduced-motion: reduce)'))
    expect(media).toMatch(/\.pc-run-moment \{ animation-name: pc-cheer-fade; \}/)
    const fades = [...css.matchAll(/@keyframes (pc-cheer-fade[\w-]*) \{([^\n]*)\}/g)]
    expect(fades.length).toBe(2)
    for (const [, , body] of fades) expect(body).not.toMatch(/transform|translate|rotate|scale/)
    expect(css).toMatch(/html:is\(\[data-reduced-motion='on'\], \[data-reduced-motion='true'\]\) \.pc-root \.pc-run-moment/)
  })
})

describe('종이 코스 활동 머리 — 연속 맞힘 · 판 중간 꼬리표(16차 표 7)', () => {
  it('shows paper combo stars after three first-try answers (not the classic sparkles)', async () => {
    window.localStorage.setItem(PLAY_ART_KEY, 'papercut')
    seed(3, [right(0), right(1), right(2)])
    await act(async () => root.render(<KidsCoursePlayer course={course} />))
    const header = host.querySelector('.pc-course .kids-course-header')!
    expect(header.querySelector('.pc-combo')?.getAttribute('aria-label')).toBe('3번 연속 한 번에 맞혔어요')
    expect(header.querySelector('.play-combo')).toBeNull()
    expect(header.querySelector('svg.lucide')).toBeNull()
    expect(visibleText(header)).not.toMatch(/[가-힣]/)
  })

  it('shows the paper run moment once the activity begins', async () => {
    window.localStorage.setItem(PLAY_ART_KEY, 'papercut')
    seed(0, [])
    await act(async () => root.render(<KidsCoursePlayer course={course} />))
    expect(host.querySelector('.pc-run-moment')).toBeNull()
    await act(async () => { named('안내 듣고 활동 시작')[0].click() })
    const moment = host.querySelector('.kids-course-header .pc-run-moment')
    expect(moment?.textContent).toBe('Go!')
    expect(host.querySelector('.play-run-moment')).toBeNull()
  })

  it('classic screen keeps its own combo', async () => {
    window.localStorage.setItem(PLAY_ART_KEY, 'classic')
    seed(3, [right(0), right(1), right(2)])
    await act(async () => root.render(<KidsCoursePlayer course={course} />))
    expect(host.querySelector('.kids-course-combo .play-combo')).not.toBeNull()
    expect(host.querySelector('.pc-combo')).toBeNull()
  })
})

describe('「핍 안내 다시 듣기」는 하나(16차 표 10)', () => {
  it('listen activity: only the scene Pip carries the name — the corner guide Pip is not rendered at all', async () => {
    window.localStorage.setItem(PLAY_ART_KEY, 'papercut')
    seed(0, [])
    await act(async () => root.render(<KidsCoursePlayer course={course} />))
    // 시작 전: 장면 핍이 없으니 구석 핍이 그 일을 맡는다
    expect(named('Pip 안내 다시 듣기')).toHaveLength(1)
    await act(async () => { named('안내 듣고 활동 시작')[0].click() })
    expect(host.querySelector('.pc-choice')).not.toBeNull()
    const pips = named('Pip 안내 다시 듣기')
    expect(pips).toHaveLength(1)
    expect(pips[0].classList.contains('pc-choice-pip')).toBe(true)
    expect(host.querySelector('.pc-guide-pip')).toBeNull()
    // 달팽이(천천히 듣기)는 그대로 남는다
    expect(host.querySelector('.pc-guide .pc-guide-slow')).not.toBeNull()
  })

  it('other activities keep the corner guide Pip', async () => {
    window.localStorage.setItem(PLAY_ART_KEY, 'papercut')
    seed(1, [right(0)])
    await act(async () => root.render(<KidsCoursePlayer course={course} />))
    await act(async () => { named('안내 듣고 활동 시작')[0].click() })
    const pips = named('Pip 안내 다시 듣기')
    expect(pips).toHaveLength(1)
    expect(pips[0].classList.contains('pc-guide-pip')).toBe(true)
  })
})
