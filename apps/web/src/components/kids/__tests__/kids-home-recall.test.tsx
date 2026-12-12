// apps/web/src/components/kids/__tests__/kids-home-recall.test.tsx
// @vitest-environment happy-dom
// 성장 허브 배지판의 「다시 떠올리기 정답」 묶음: KidsHome 이 서버 누계(recallCorrect)를 PlayGrowthTree 로 그대로 넘긴다.
import React, { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { computeGrowth } from '@/lib/play-content/growth'
import type { KidsCourse } from '../contracts'

const mocks = vi.hoisted(() => ({ play: vi.fn(), stop: vi.fn(), track: vi.fn(), tree: vi.fn() }))
vi.mock('../useKidsAudio', () => ({ useKidsAudio: () => ({ ...mocks, failed: false, playing: false }) }))
vi.mock('@/lib/analytics/client', () => ({ track: mocks.track }))
vi.mock('next/image', () => ({ default: ({ src, alt, className }: React.ImgHTMLAttributes<HTMLImageElement>) => React.createElement('img', { src, alt: alt ?? '', className }) }))
vi.mock('next/link', () => ({ default: ({ children, ...props }: React.AnchorHTMLAttributes<HTMLAnchorElement>) => <a {...props}>{children}</a> }))
vi.mock('../PlayHubSync', () => ({ PlayHubSync: () => null }))
vi.mock('../PlayGrowthTree', async importOriginal => ({
  ...await importOriginal<typeof import('../PlayGrowthTree')>(),
  PlayGrowthTree: (props: { recallCorrect?: number | null }) => { mocks.tree(props); return null },
}))
import { KidsHome } from '../KidsApp'

const audio = '/kids/media/test/audio.mp3'
const sun = { word: 'sun', ko: '해', kind: 'shape' as const, value: 'sun', audio }
const course: KidsCourse = { id: 'test-only', revision: '1', title: 'Test only', welcomeAudio: audio, completeAudio: audio, activities: [{ instruction: '소리를 들어요', instructionAudio: audio, id: 'listen', kind: 'listen', target: sun, choices: [sun] }] }
const availability = { course, reason: 'ready' as const }
const growth = computeGrowth([], [], new Date(Date.UTC(2026, 11, 13)))
let root: Root | null = null
let host: HTMLDivElement
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
async function render(node: React.ReactNode) {
  if (!root) { host = document.createElement('div'); document.body.append(host); root = createRoot(host) }
  await act(async () => root?.render(node))
}
const lastTreeProps = () => mocks.tree.mock.calls.at(-1)?.[0] as { recallCorrect?: number | null } | undefined

beforeEach(() => { vi.clearAllMocks(); sessionStorage.clear() })
afterEach(async () => { if (root) await act(async () => root?.unmount()); root = null; host?.remove() })

describe('KidsHome → PlayGrowthTree recallCorrect', () => {
  it('passes the server recall-correct total to the growth hub', async () => {
    await render(<KidsHome availability={availability} selectedProfileId="c1" growth={growth} recallCorrect={12} />)
    expect(lastTreeProps()?.recallCorrect).toBe(12)
  })
  it('passes null when the total is unknown (badge group stays hidden)', async () => {
    await render(<KidsHome availability={availability} selectedProfileId="c1" growth={growth} />)
    expect(lastTreeProps()?.recallCorrect).toBeNull()
  })
  it('does not render the hub without growth', async () => {
    await render(<KidsHome availability={availability} selectedProfileId="c1" growth={null} recallCorrect={3} />)
    expect(mocks.tree).not.toHaveBeenCalled()
  })
})
