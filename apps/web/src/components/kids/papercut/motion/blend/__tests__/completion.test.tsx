// apps/web/src/components/kids/papercut/motion/blend/__tests__/completion.test.tsx
// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, expect, it, vi } from 'vitest'
import { buildPhonicsIsland } from '@/lib/play-content/phonics-island'
import { courseGame } from '../../day/course-game'
import { SoundMill, type MillCompletion, type MillConnection } from '../SoundMill'

const audio = vi.hoisted(() => vi.fn<[string, { onEnd: (ok: boolean) => void }], void>())
vi.mock('@/components/kids/useKidsAudio', () => {
  const controls = { play: audio, stop: vi.fn(), clipProgress: vi.fn() }
  return { useKidsAudio: () => controls }
})
vi.mock('../mill', () => ({ buildMill: async () => ({ show: vi.fn(), engage: vi.fn(), fold: vi.fn() }) }))
vi.mock('../../PixiStage', async () => {
  const { useEffect, useRef } = await import('react')
  return { PixiStage({ build, onReady }: { build: () => Promise<void>; onReady: () => void }) {
    const initial = useRef({ build, onReady })
    useEffect(() => { void initial.current.build().then(initial.current.onReady) }, [])
    return null
  } }
})
const courses = buildPhonicsIsland().courses
const days = ['i3-l11-u4-day-3', 'i3-l11-u6-day-4']
afterEach(() => { audio.mockClear(); vi.unstubAllGlobals() })

async function play(id: string, run: (helpers: {
  click: (label: string) => Promise<void>; finish: (ok?: boolean) => Promise<void>
  results: MillCompletion[]; attempts: ReturnType<typeof vi.fn>; leave: () => Promise<void>
}) => Promise<void>) {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  const course = courses.find(c => c.id === id)!
  const game = courseGame(course, false)
  if (game?.kind !== 'Mill' || !game.activity) throw Error(id)
  const host = document.createElement('div')
  const root = createRoot(host)
  const results: MillCompletion[] = []
  const attempts = vi.fn()
  const connection: MillConnection = {
    course: id, revision: course.revision, activity: game.activity, pendingAssessment: false,
    Meaning({ event, onExit }) {
      results.push(event)
      return <button onClick={() => onExit('retry-mill')}>Resume</button>
    },
  }
  const click = async (label: string) => {
    const button = Array.from(host.querySelectorAll('button')).find(b => b.textContent === label || b.getAttribute('aria-label') === label)
    if (!button) throw Error(label)
    await act(async () => button.click())
  }
  const finish = async (ok = true) => {
    const end = audio.mock.calls.at(-1)![1].onEnd
    await act(async () => { end(ok); end(true) })
  }
  const leave = async () => { await act(async () => root.render(null)) }
  try {
    await act(async () => root.render(<SoundMill lesson={game.lesson} connection={connection}
      random={() => .1} onAttempt={attempts} />))
    await click('Play')
    await finish()
    await run({ click, finish, results, attempts, leave })
  } finally {
    await act(async () => root.unmount())
  }
}

it.each(days)('%s 첫 응답은 즉시, 결과는 실제로 고른 낱말 재생이 끝난 뒤 한 번만', async id => {
  await play(id, async ({ click, finish, results, attempts }) => {
    await click('Listen again')
    await finish()
    await click('s')
    expect(attempts).toHaveBeenCalledTimes(1)
    expect(results).toEqual([])
    expect(audio.mock.calls.at(-1)![0]).toMatch(/sing\.wav$/)
    await finish(false)
    expect(results).toEqual([])
    await click('Retry')
    await finish()
    expect(results).toHaveLength(1)
    expect(results[0]).toMatchObject({
      course: id, revision: '1', activity: id + '-activity-' + (id === days[0] ? 1 : 2),
      completed: false, replays: 1, selectedWord: 'sing', selectedClipEnded: true,
      attempt: { ask: { say: 'ring', goal: 'r', contrast: 's' }, picked: 's', firstTry: true },
      demonstration: false, interrupted: false, pendingAssessment: false,
    })
    await click('Resume')
    await finish()
    await click('r')
    await finish()
    expect(results).toHaveLength(2)
    expect(results[1]).toMatchObject({ completed: true, selectedWord: 'ring', attempt: { firstTry: false } })
    expect(attempts).toHaveBeenCalledTimes(2)
  })
})
it.each(days)('%s 중간 종료 뒤 늦게 온 결과는 무시한다', async id => {
  await play(id, async ({ click, finish, leave, results }) => {
    await click('r')
    await leave()
    await finish()
    expect(results).toEqual([])
  })
})
