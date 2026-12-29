// apps/web/src/components/kids/papercut/motion/day/__tests__/finish-games.test.tsx
// @vitest-environment happy-dom
import { act, useEffect, useRef } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, expect, it, vi } from 'vitest'
import { buildIslandOne } from '@/lib/play-content/island-one'
import type { PlayCommands } from '@/lib/play-port/contract'
import { CourseGameOffer } from '../CourseGameOffer'
import { PlayCourseView } from '@/components/kids/PlayCourseView'

const state = vi.hoisted(() => ({
  ask: vi.fn(async () => [{ x: 0, y: 0, w: 80, h: 80 }, { x: 120, y: 0, w: 80, h: 80 }]),
  offer: vi.fn(), started: vi.fn(), ended: () => {},
}))
vi.mock('next/dynamic', async () => {
  const { lazy, Suspense } = await import('react')
  return { default: (load: () => Promise<React.ComponentType>) => {
    const Screen = lazy(async () => ({ default: await load() }))
    return function Dynamic(props: object) { return <Suspense fallback={null}><Screen {...props} /></Suspense> }
  } }
})
vi.mock('@/components/kids/PlayCompleteView', () => ({ PlayCourseFinish: () => <button>Read</button> }))
vi.mock('@/components/kids/KidsApp', () => ({ KidsHome: () => null, KidsCoursePlayer: () => null }))
vi.mock('@/components/kids/KidsUnitQuiz', () => ({}))
vi.mock('../../castle/gate-scene', () => ({
  STAGE: { w: 1024, h: 768 },
  buildGateScene: async () => ({ play: vi.fn(), ask: state.ask, hint: vi.fn() }),
}))
vi.mock('../../crane/crane-scene', () => ({
  buildCrane: async () => ({ offer: state.offer, drawStill: vi.fn(), waitForChoice: vi.fn(), reset: vi.fn() }),
}))
vi.mock('../../PixiStage', () => ({
  PixiStage({ build, onReady }: { build: () => Promise<unknown>; onReady: () => void }) {
    const ready = useRef(onReady)
    useEffect(() => { void build().then(ready.current) }, [build])
    return null
  },
}))
class Context {
  state = 'running'
  resume = async () => { this.state = 'running' }
  close = async () => { this.state = 'closed' }
  async decodeAudioData() {
    return { duration: 1, numberOfChannels: 1, sampleRate: 4,
      getChannelData: () => new Float32Array([0, .2, 0, 0]) }
  }
  createBufferSource() {
    return {
      connect() {}, disconnect() {}, onended: () => {},
      start() { state.started(); state.ended = this.onended },
    }
  }
}
const { courses } = buildIslandOne()

it.each(['big-small-day-5', 'count-picnic-day-1'])('%s 복습 근거가 없으면 자료 요청과 제안이 없다', async id => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  const fetch = vi.fn()
  vi.stubGlobal('fetch', fetch)
  const host = document.createElement('div')
  const root = createRoot(host)
  try {
    const course = courses.find(c => c.id === id)!
    await act(async () => root.render(<CourseGameOffer course={course} childId="" gate knownBefore={[]} />))
    expect(host.querySelector('.pg-offer')).toBeNull()
    expect(fetch).not.toHaveBeenCalled()
  } finally {
    await act(async () => root.unmount())
  }
})

it.each(['missing', 'silent', 'interrupted'])('성문 녹음 %s 상태에서는 선택을 받지 않고 책으로 돌아갈 수 있다', async problem => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  class Faulty extends Context {
    override async decodeAudioData() {
      const buffer = await super.decodeAudioData()
      if (problem === 'silent') buffer.getChannelData = () => new Float32Array(4)
      return buffer
    }
  }
  vi.stubGlobal('AudioContext', Faulty)
  vi.stubGlobal('fetch', vi.fn(async () => new Response(new ArrayBuffer(16), {
    status: problem === 'missing' ? 404 : 200, headers: { 'content-type': 'audio/wav' },
  })))
  const course = courses.find(c => c.id === 'big-small-day-5')!
  const host = document.createElement('div')
  document.body.append(host)
  const root = createRoot(host)
  try {
    await act(async () => root.render(<PlayCourseView data={{
      view: 'complete', childId: '', key: course.id, course, rewardsEnabled: false, motion: { gate: true },
    }} port={{} as PlayCommands} />))
    const offer = host.querySelector<HTMLButtonElement>('.pg-offer')!
    await act(async () => offer.click())
    if (problem !== 'missing') await act(async () => host.querySelector<HTMLButtonElement>('button[aria-label="Play"]')!.click())
    if (problem === 'interrupted') {
      expect(state.started).toHaveBeenCalledOnce()
      await act(async () => { window.dispatchEvent(new Event('pagehide')) })
      await act(async () => state.ended())
    } else expect(state.started).not.toHaveBeenCalled()
    await act(async () => { await new Promise(resolve => requestAnimationFrame(resolve)) })
    expect(host.querySelector('[data-gate-sheet], .gb-hit')).toBeNull()
    expect(host.querySelector('button')?.textContent).toBe('Read')
    expect(document.activeElement).toBe(offer)
  } finally {
    await act(async () => root.unmount())
    host.remove()
  }
})
afterEach(() => { vi.clearAllMocks(); vi.unstubAllGlobals() })

it.each(['big-small-day-5', 'count-picnic-day-1'])('%s 수업 마침에서 첫 대조를 듣고, 중단해도 책과 초점을 유지한다', async id => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  vi.stubGlobal('AudioContext', Context)
  vi.stubGlobal('fetch', vi.fn(async (src: string) => new Response(new ArrayBuffer(16), {
    headers: { 'content-type': src.endsWith('.webp') ? 'image/webp' : 'audio/wav' },
  })))
  const host = document.createElement('div')
  document.body.append(host)
  const root = createRoot(host)
  const course = courses.find(c => c.id === id)!
  const gate = id.startsWith('big-small')
  const play = () => host.querySelector<HTMLButtonElement>('button[aria-label="Play"]')
  const choice = () => host.querySelector<HTMLButtonElement>(gate ? '.gb-hit' : '[aria-label$=" cargo"]')
  try {
    await act(async () => root.render(<PlayCourseView data={{
      view: 'complete', childId: '', key: id, course, rewardsEnabled: false, motion: { gate: true },
    }} port={{} as PlayCommands} />))
    const read = host.querySelector('button')
    expect(read?.textContent).toBe('Read')
    const offer = host.querySelector<HTMLButtonElement>('.pg-offer')!
    expect(offer.textContent).toContain(gate ? 'Bridge' : 'Harbor')
    expect(state.started).not.toHaveBeenCalled()
    await act(async () => offer.click())
    if (!gate) await act(async () => { await import('../../crane/CraneOrder') })
    expect(play()).toBeTruthy()
    await act(async () => play()!.click())
    expect(state.started).toHaveBeenCalledOnce()
    expect(choice()?.disabled ?? true).toBe(true)
    if (gate) expect(state.ask).toHaveBeenCalledWith(expect.objectContaining({ kind: 'size' }))
    else expect(state.offer).toHaveBeenCalledWith(expect.arrayContaining(['one', 'two']), false)
    await act(async () => state.ended())
    expect(choice()?.disabled).toBe(false)
    await act(async () => host.querySelector<HTMLButtonElement>('.pg-close')!.click())
    await act(async () => { await new Promise(resolve => requestAnimationFrame(resolve)) })
    expect(document.activeElement).toBe(offer)
    expect(host.querySelector('button')).toBe(read)
    expect(host.querySelector('dialog[open], [data-gate-sheet]')).toBeNull()
  } finally {
    await act(async () => root.unmount())
    host.remove()
  }
})
