// apps/web/src/components/kids/__tests__/day-prefetch-quiet.test.tsx
// @vitest-environment happy-dom
// 하루 미리 받기(60차 5): 받는 동안에도 아이 화면에 한국어 · 수(남은 개수 · 퍼센트)가 뜨지 않는다 · useKidsAudio 는 받아 둔 blob 을 튼다.
import React, { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
vi.mock('../PlayCompleteView', () => ({ prefetchCourseFinish: () => Promise.resolve({ todayBook: { elements: { narration_v2: { sentences: [{ clear: { url: 'https://x.supabase.co/storage/v1/object/public/a/p01s1.wav' } }] } } } }) }))
import { useDayPrefetch } from '../useDayPrefetch'
import { useKidsAudio } from '../useKidsAudio'
import { prefetchDay, resetDayPrefetch } from '@/lib/play-device/day-prefetch'

const course = { id: 'c1', revision: '1', title: 'Day', welcomeAudio: '/kids/media/zz-test/welcome.wav', completeAudio: '/kids/media/zz-test/done.wav', activities: [] }
const KOREAN_OR_NUMBER = /[가-힣0-9%]/
let root: Root | null = null
let host: HTMLDivElement | null = null
async function mount(node: React.ReactNode) { host = document.createElement('div'); document.body.append(host); root = createRoot(host); await act(async () => root!.render(node)) }

describe('하루 미리 받기 — 아이 화면', () => {
  afterEach(async () => { await act(async () => root?.unmount()); host?.remove(); root = null; resetDayPrefetch(); vi.unstubAllGlobals() })
  it('받는 동안 · 받은 뒤 화면에 한국어도 수도 없다', async () => {
    let release!: () => void
    const gate = new Promise<void>(r => { release = r })
    const fetchMock = vi.fn(async () => { await gate; return new Response(new Uint8Array([1])) })
    vi.stubGlobal('fetch', fetchMock)
    function Screen() { useDayPrefetch('kid', course as never); return <main /> }
    await mount(<Screen />)
    expect(host!.textContent).toBe('')
    await act(async () => { release(); await gate; await new Promise(r => setTimeout(r, 0)) })
    expect(fetchMock).toHaveBeenCalled()
    expect(host!.textContent ?? '').not.toMatch(KOREAN_OR_NUMBER)
  })
  it('useKidsAudio 는 받아 둔 소리를 blob 주소로 튼다(망 없이도)', async () => {
    const made: string[] = []
    vi.stubGlobal('Audio', vi.fn(function (this: Record<string, unknown>, src: string) { made.push(src); this.src = src; this.play = () => Promise.resolve(); this.pause = () => {} }))
    await prefetchDay({ audio: ['/kids/media/zz-test/welcome.wav'], pictures: [] }, { caches: null, fetcher: (async () => new Response(new Uint8Array([1]))) as unknown as typeof fetch, makeUrl: () => 'blob:day/1' })
    let play: ((src: string) => Promise<void>) | null = null
    function Harness() { play = useKidsAudio().play; return null }
    await mount(<Harness />)
    await act(async () => { await play!('/kids/media/zz-test/welcome.wav') })
    expect(made[0]).toBe('blob:day/1')
  })
})
