// apps/web/src/components/kids/papercut/motion/blend-b/__tests__/session.test.ts
import { describe, it, expect, vi, afterEach } from 'vitest'
import {
  priorContrast,
  MeaningSession,
  receive,
  releasedLesson,
  type Completion,
  type Lesson,
} from '../session'
import { accepted } from '../release'
import { listen } from '../listen'
import { createHash } from 'node:crypto'

const sample = (review = false) => {
  const course = review ? 'i3-l11-u6-day-4' : 'i3-l11-u4-day-3'
  const row: Lesson = {
    course,
    revision: '1',
    activity: course + '-activity-' + (review ? 2 : 1),
    audio: {
      ring: { src: '/kids/media/test/ring.wav', sha256: '1'.repeat(64) },
      sing: { src: '/kids/media/test/sing.wav', sha256: '2'.repeat(64) },
    },
  }
  const event: Completion = {
    course,
    revision: row.revision,
    activity: row.activity,
    completed: true,
    selectedWord: 'sing',
    selectedClip: '/kids/media/phonics-island/words/sing.wav',
    selectedClipEnded: true,
    interrupted: false,
    demonstration: false,
    pendingAssessment: false,
    replays: 0,
    attempt: {
      ask: {
        say: 'sing',
        clip: '/kids/media/phonics-island/words/sing.wav',
        goal: 's',
        contrast: 'r',
        tests: ['s'],
      },
      picked: 's',
      firstTry: true,
      hinted: false,
      heardFull: true,
    },
  }
  return { course, row, event }
}
describe.each([false, true])('mill review=%s', (review) => {
  const { course, row, event } = sample(review)
  const open = (change: Partial<Completion> = {}) => receive(course, { ...event, ...change }, [row])
  it('rejects early, stale, assisted demonstration, mismatched and missing inputs', () => {
    expect(releasedLesson(event, [row])).toBe(row)
    expect(releasedLesson({ ...event, revision: '2' }, [row])).toBeNull()
    expect(releasedLesson({ ...event, activity: 'other' }, [row])).toBeNull()
    expect(receive(course, event, accepted)).toBeNull()
    expect(receive('i3-l11-u1-day-3', event, [row])).toBeNull()
    expect(receive(course, event, [row, row])).toBeNull()
    for (const change of [
      { revision: '2' },
      { activity: 'other' },
      { course: 'other' },
      { replays: -1 },
      { interrupted: true },
      { completed: false },
      { selectedWord: 'ring' },
      { selectedClip: 'other' },
      { pendingAssessment: true },
      { selectedClipEnded: false },
      { demonstration: true },
      { attempt: { ...event.attempt, heardFull: false } },
      { attempt: { ...event.attempt, picked: 'k' } },
      { attempt: { ...event.attempt, ask: { ...event.attempt.ask, contrast: 'k' } } },
    ])
      expect(open(change)).toBeNull()
  })
  it('returns the exact wrong action without drawing another question', () => {
    const rng = vi.fn(() => 0)
    const g = new MeaningSession(
      open({
        completed: false,
        selectedWord: 'ring',
        selectedClip: '/kids/media/letter-island/words/ring.wav',
        attempt: { ...event.attempt, picked: 'r' },
      })!,
      rng
    )
    g.ready()
    expect(g.active).toBe('ring')
    expect(g.begin()).toBeNull()
    expect(g.settle()).toBe('retry-mill')
    expect(rng).not.toHaveBeenCalled()
  })
  it('waits for the action and full audio; separates stale playback, repeat, retry and help', () => {
    const random = vi.fn(() => 0)
    const g = new MeaningSession(open({ replays: 1 })!, random)
    g.ready()
    expect(g.active).toBe('sing')
    expect(random).not.toHaveBeenCalled()
    g.settle()
    expect(random).toHaveBeenCalledTimes(2)
    const first = g.begin()!
    expect(first.file).toEqual(row.audio.ring)
    expect(g.begin()).toBeNull()
    expect(g.pick(0)).toBeNull()
    g.end(first.ticket, true)
    const replay = g.begin()!
    expect(g.end(first.ticket, true)).toBe(false)
    expect(g.pick(0)).toBeNull()
    g.end(replay.ticket, true)
    const a = g.pick(1)
    expect(a).toMatchObject({
      firstTry: true,
      right: false,
      priorHelp: true,
      replays: 1,
      hinted: false,
    })
    expect(g.pick(0)).toBeNull()
    g.settle()
    g.end(g.begin()!.ticket, true)
    g.help()
    expect(g.hint).toBeNull()
    g.pick(1)
    g.settle()
    g.end(g.begin()!.ticket, true)
    g.help()
    expect(g.hint).toBe('ring')
    expect(g.pick(0)).toMatchObject({ firstTry: false, hinted: true, right: true, practice: true })
    g.settle()
    expect(g.phase).toBe('done')
    expect(a?.right).toBe(false)
  })
  it('cannot revive on late playback or failed audio', () => {
    for (const close of [true, false]) {
      const g = new MeaningSession(open()!)
      g.ready()
      g.settle()
      const t = g.begin()!
      if (close) g.close()
      g.end(t.ticket, close)
      expect(g.phase).toBe('closed')
      expect(g.pick(0)).toBeNull()
    }
  })
})
it('12,000 independent draws for first slot, last slot copied, picture, mill copy, cycle and random', () => {
  let seed = 34,
    last = 0
  function rng() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
  const hits = Array(6).fill(0)
  for (let i = 0; i < 12000; i++) {
    const { course, event, row } = sample(i % 2 === 1)
    if (rng() < 0.5) {
      event.attempt.picked = 'r'
      event.selectedWord = 'ring'
      event.selectedClip = '/kids/media/letter-island/words/ring.wav'
      event.attempt.ask = {
        say: 'ring',
        clip: '/kids/media/letter-island/words/ring.wav',
        tests: ['r'],
        goal: 'r',
        contrast: 's',
      }
    }
    const g = new MeaningSession(receive(course, event, [row])!, rng)
    g.ready()
    const made = g.active!
    g.settle()
    const t = g.begin()!
    g.end(t.ticket, true)
    expect(g.active).toBeNull()
    expect(g.hint).toBeNull()
    const answer = g.choices.indexOf(g.pick(0)!.goal)
    const slots = [0, last, g.choices.indexOf('ring'), g.choices.indexOf(made), i % 2, Math.floor(rng() * 2)]
    slots.forEach((s, k) => (hits[k] += Number(s === answer)))
    last = answer
  }
  console.log('meaning hits', hits)
  expect(hits.every((n) => Math.abs(n - 6000) < 240)).toBe(true)
})
afterEach(() => {
  vi.unstubAllGlobals()
})
it.each(['valid', 'offline', 'muted', 'hidden', 'short', 'changed', 'aborted', 'seek', 'zero'])(
  'audio boundary %s',
  async (mode) => {
    const data = new Uint8Array([1, 2, 3])
    const file = {
      src: '/kids/media/test/ring.wav',
      sha256: createHash('sha256').update(data).digest('hex'),
    }
    const c = new AbortController()
    vi.stubGlobal('document', { hidden: mode === 'hidden' })
    vi.stubGlobal(
      'fetch',
      async () =>
        new Response(mode === 'changed' ? new Uint8Array([2]) : data, {
          status: mode === 'offline' ? 404 : 200,
        })
    )
    vi.stubGlobal(
      'Audio',
      class {
        playbackRate = 1
        muted = mode === 'muted'
        volume = mode === 'zero' ? 0 : 1
        ended = true
        duration = 1
        currentTime = 1
        played = { length: 1, start: () => 0, end: () => (mode === 'short' ? 0.4 : 1) }
        onplaying?(): void
        onended?(): void
        onseeking?(): void
        pause() {}
        async play() {
          this.onplaying?.()
          if (mode === 'seek') this.onseeking?.()
          if (mode === 'aborted') c.abort()
          this.onended?.()
        }
      }
    )
    expect(await listen(file, c.signal)).toBe(mode === 'valid')
  }
)

it.each([false, true])('requires taught senses from earlier completed activities, review=%s', (review) => {
  const { course } = sample(review)
  const done = (activity: string) => ({ activity, revision: '1' })
  const sing = done('i3-l11-u4-day-1-activity-1')
  for (const id of [
    'i2-l07-u4-day-3-activity-4',
    'i2-l07-u6-day-2-activity-3',
    'i2-l07-u6-day-3-activity-5',
  ]) {
    const ring = done(id)
    expect(priorContrast(course, [ring, sing])).toBe(true)
    expect(priorContrast(course, [ring, done('i3-l11-u6-day-1-activity-1')])).toBe(false)
    expect(priorContrast(course, [ring, { ...sing, revision: '2' }])).toBe(false)
    expect(priorContrast(course, [sing, { ...ring, revision: '0' }])).toBe(false)
  }
  expect(priorContrast(course, [sing])).toBe(false)
  expect(priorContrast(course)).toBe(false)
})
