// apps/web/src/components/kids/papercut/__tests__/paper-home-inert.test.tsx
// @vitest-environment happy-dom
// 종이 홈 위에 겹 화면(핍의 집 · 영어 나무, 지도, 놀이)이 떠 있는 동안 홈의 단추(보호자 문 · 장소들)는 초점 순서·보조 기술에서 빠진다(inert).
import React, { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { KidsHome } from '../../KidsApp'
import { PapercutRoot } from '../PapercutRoot'
import type { KidsCourse, KidsWord } from '../../contracts'
import type { PlayGrowth } from '@/lib/play-content/growth'
import { PLAY_ART_KEY } from '@/lib/play-device/art-mode'

const mocks = vi.hoisted(() => ({ play: vi.fn(), stop: vi.fn(), track: vi.fn() }))
vi.mock('../../useKidsAudio', () => ({ useKidsAudio: () => ({ ...mocks, retry: vi.fn(), failed: false, playing: false, activeSrc: null, position: () => 0 }) }))
vi.mock('@/lib/analytics/client', () => ({ track: mocks.track }))
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }), usePathname: () => '/kids' }))
vi.mock('next/image', () => ({ default: ({ src, alt, className }: React.ImgHTMLAttributes<HTMLImageElement>) => React.createElement('img', { src, alt: alt ?? '', className }) }))
vi.mock('next/link', () => ({ default: ({ children, ...props }: React.AnchorHTMLAttributes<HTMLAnchorElement>) => <a {...props}>{children}</a> }))
vi.mock('../../PlayHubSync', () => ({ PlayHubSync: () => null }))
// 겹 화면 안(성장 나무)은 이 시험의 대상이 아니다 — 자리만 그린다
vi.mock('../../PlayGrowthTree', async importOriginal => ({ ...await importOriginal<typeof import('../../PlayGrowthTree')>(), PlayGrowthTree: () => <div data-testid="growth-tree" /> }))

const audio = '/kids/media/test/audio.mp3'
const sun: KidsWord = { word: 'sun', ko: '해', kind: 'shape', value: 'sun', audio }
const moon: KidsWord = { word: 'moon', ko: '달', kind: 'shape', value: 'moon', audio }
const course: KidsCourse = {
  id: 'inert-test', revision: '1', title: 'Test', welcomeAudio: audio, completeAudio: audio,
  activities: [{ instruction: '들어요', instructionAudio: audio, id: 'listen', kind: 'listen', target: sun, choices: [sun, moon] }],
}
const growth: PlayGrowth = {
  skills: { listen: { total: 20, today: 3, week: 8 }, speak: { total: 5, today: 1, week: 2 }, read: { total: 12, today: 1, week: 4 }, write: { total: 2, today: 0, week: 1 } },
  words: { known: 18, learned: 20, fading: 2, met: 40, next: 30, previous: 10 }, listening: { week: 70, lastWeek: 55 }, reading: { week: 60, lastWeek: 50 }, daysThisWeek: 3, playDays: 9,
  weeks: [], readingShelf: { books: [], milestones: [100] },
} as unknown as PlayGrowth

let root: Root, host: HTMLDivElement
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
beforeEach(() => { vi.clearAllMocks(); sessionStorage.clear(); localStorage.setItem(PLAY_ART_KEY, 'papercut'); host = document.createElement('div'); document.body.append(host); root = createRoot(host) })
afterEach(async () => { await act(async () => root.unmount()); host.remove(); localStorage.removeItem(PLAY_ART_KEY); delete document.documentElement.dataset.playArt })

const homeRoot = () => host.querySelector<HTMLElement>('.pc-root[data-papercut-screen="home"]')!

describe('종이 홈 — 겹 화면이 떠 있으면 아래 홈은 inert', () => {
  it('PapercutRoot carries inert only when asked', async () => {
    await act(async () => root.render(<PapercutRoot screen="home" inert><button type="button">x</button></PapercutRoot>))
    expect(homeRoot().hasAttribute('inert')).toBe(true)
    await act(async () => root.render(<PapercutRoot screen="home"><button type="button">x</button></PapercutRoot>))
    expect(homeRoot().hasAttribute('inert')).toBe(false)
  })

  it('opening Pip’s house (growth sheet) makes the paper home inert; the sheet itself is not', async () => {
    await act(async () => root.render(<KidsHome availability={{ course, reason: 'ready' }} profiles={[{ id: 'c1', name: '나무', avatar: 'leaf' }]} selectedProfileId="c1" initialProgress={0} growth={growth} />))
    expect(homeRoot().hasAttribute('inert')).toBe(false)
    const me = [...host.querySelectorAll<HTMLButtonElement>('button')].find(b => b.getAttribute('aria-label') === "Pip's house")!
    await act(async () => me.click())
    const sheet = host.querySelector<HTMLElement>('.pc-sheet[role="dialog"]')
    expect(sheet).not.toBeNull()
    expect(homeRoot().hasAttribute('inert')).toBe(true)
    expect(homeRoot().contains(sheet)).toBe(false)
    expect(sheet!.closest('[inert]')).toBeNull()
    // 보호자 문도 홈 안에 있어 함께 빠진다
    const door = [...homeRoot().querySelectorAll('button')].find(b => b.getAttribute('aria-label') === 'Grown-ups')
    expect(door?.closest('[inert]')).toBe(homeRoot())
  })
})
