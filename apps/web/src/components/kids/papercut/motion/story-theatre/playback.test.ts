// apps/web/src/components/kids/papercut/motion/story-theatre/playback.test.ts
import { describe, it, expect } from 'vitest'
import { finishStory } from './playback'
import approvals from './server/approvals.json'
import intake from './server/intake.json'
import { forSelectedBook } from './server/select'
import { selectStory } from './release.fixture'
import { watchResult } from '../../../../../lib/play-content/watch-story'

const day = {
  optIn: true,
  beforeReading: true,
  independent: false,
  alreadyShown: false,
  learningSeconds: 120,
  presentationSeconds: 0,
  reduced: false,
}
it('separates reviewed inventory from approval and catches aggregate drift', () => {
  const current = intake.stories.filter((s) => s.sourceGroup === 'C')
  const lines = current.flatMap((s) => s.sentences)
  expect(current).toHaveLength(9)
  expect(lines).toHaveLength(60)
  expect(
    current.filter((s) => s.storyId !== 'unit-fit-numbers').flatMap((s) => s.sentences)
  ).toHaveLength(54)
  expect(intake.stories).toHaveLength(15)

  expect(intake.stories.every((s) => !s.approved)).toBe(true)
  expect(intake.stories.flatMap((s) => s.sentences)).toHaveLength(97)
  expect(intake.stories.flatMap((s) => s.sentences).filter((s) => s.clipSha256)).toHaveLength(95)
})
for (const item of intake.stories)
  describe(item.storyId, () => {
    const budget = { ...day, learningSeconds: item.durationMs / 250 }
    // Test fixture only. Never exported as a release list.
    const accepted = {
      ...item,
      publicRights: true,
      independentPass: true,
      verifiedGetSha256: item.sha256,
    }
    it('fails closed and honours edition, choice, day, first reading and M5', () => {
      expect(selectStory(item, null, budget)).toBeNull()
      expect(selectStory(null, accepted, budget)).toBeNull()
      for (const change of [
        { optIn: false },
        { alreadyShown: true },
        { independent: true },
        { beforeReading: false },
        { presentationSeconds: 0.001 },
      ])
        expect(selectStory(item, accepted, { ...budget, ...change })).toBeNull()
      for (const change of [
        { revision: 99 },
        { bundleId: '' },
        { elementsSha256: '' },
        { bookId: '' },
      ])
        expect(selectStory({ ...item, ...change }, accepted, budget)).toBeNull()
      for (const change of [
        { publicRights: false },
        { independentPass: false },
        { sha256: '' },
        { object: '' },
        { bytes: 0 },
        { verifiedGetSha256: '' },
      ])
        expect(selectStory(item, { ...accepted, ...change }, budget)).toBeNull()
      if (item.storyId === 'unit-fit-my-family') {
        expect(selectStory(item, accepted, budget)).toBeNull()
        return
      }
      for (const reduced of [true, false])
        expect(selectStory(item, accepted, { ...budget, reduced })?.mode).toBe(
          reduced ? 'still-pages' : 'movie'
        )
    })
    it('counts only played speech, separately charges the full presentation and suppresses re-entry', () => {
      const end = item.durationMs,
        first = item.sentences[0]
      const empty = { displayedMs: 0, playedMs: [], reachedEnd: false }
      expect(finishStory(item, { ...empty, audioFailed: true })).toEqual({
        watchedFull: false,
        listenedSeconds: 0,
        presentationSeconds: 0,
        shownToday: false,
        practiceOnly: false,
      })
      expect(finishStory(item, { ...empty, displayedMs: 3000, audioFailed: true })).toMatchObject({
        listenedSeconds: 0,
        practiceOnly: true,
        presentationSeconds: 3,
      })
      expect(
        finishStory(item, { ...empty, playedMs: [[0, first.speechStartMs]] }).listenedSeconds
      ).toBe(0)
      const playedMs = [
        [end - 1200, end],
        [0, 2000],
        [0, 2000],
        [250, 1250],
      ] as const
      const skip = finishStory(item, { playedMs, displayedMs: 6200, reachedEnd: true })
      expect(skip).toMatchObject({
        ...watchResult(item, playedMs, true),
        watchedFull: false,
        presentationSeconds: 6.2,
        practiceOnly: true,
      })
      expect(selectStory(item, accepted, { ...budget, alreadyShown: skip.shownToday })).toBeNull()
      const all = finishStory(item, {
        displayedMs: end + 4500,
        playedMs: [
          [0, end],
          [0, 4500],
        ],
        reachedEnd: true,
      })
      expect(all).toEqual({
        ...watchResult(item, [[0, end]], true),
        presentationSeconds: end / 1000 + 4.5,
        practiceOnly: true,
        shownToday: true,
      })
      expect(
        finishStory(item, { displayedMs: end, playedMs: [[0, end]], reachedEnd: false }).watchedFull
      ).toBe(false)
      if (item.storyId === 'unit-fit-numbers') {
        expect(
          item.sentences.reduce((sum, s) => sum + s.speechEndMs - s.speechStartMs, 0)
        ).toBeCloseTo(17712.875, 5)
        expect(all.listenedSeconds).toBe(17)
      }
    })
  })
it('empty release list returns no playable payload, even on opt-in', () => {
  for (const item of intake.stories)
    expect(forSelectedBook(item, { ...day, learningSeconds: 300 })).toBeNull()
})
it('serializes only WatchStory and WatchSentence fields', () => {
  for (const item of intake.stories.filter((s) => s.audioMatch)) {
    const result = selectStory(
      item,
      { ...item, publicRights: true, independentPass: true, verifiedGetSha256: item.sha256 },
      { ...day, learningSeconds: 300 }
    )
    expect(Object.keys(result!.story).sort()).toEqual([
      'bookId',
      'bytes',
      'durationMs',
      'file',
      'sentences',
      'sha256',
      'storyId',
      'title',
    ])
    for (const s of result!.story.sentences)
      expect(Object.keys(s).sort()).toEqual([
        'n',
        'sceneEndMs',
        'sceneStartMs',
        'speechEndMs',
        'speechStartMs',
        'text',
      ])
    for (const clip of item.sentences) {
      for (const margin of [0, 49, 50, 51, 100]) {
        const ranges = [
          [clip.speechStartMs + margin, clip.speechEndMs - margin],
          [0, clip.sceneStartMs],
          [clip.sceneEndMs, item.durationMs],
        ] as const
        expect(
          finishStory(result!.story, {
            playedMs: ranges,
            displayedMs: item.durationMs,
            reachedEnd: true,
          })
        ).toMatchObject(watchResult(item, ranges, true))
      }
    }
  }
})

it('rejects incomplete release evidence and duplicate reviews even when flags are true', () => {
  const item = intake.stories.find((s) => s.storyId === 'unit-fit-numbers')!
  const review = { model: 'fixture-a', ref: 'test-1', sha256: item.sha256, pass: true }
  const next = { ...review, model: 'fixture-b', ref: 'test-2' }
  const file = {
    ...item,
    publicRights: true,
    independentPass: true,
    verifiedGetSha256: item.sha256,
    verifiedGetBytes: item.bytes,
    mime: 'video/mp4',
    rangeVerified: true,
    rightsRef: 'test',
    reviews: [review, next],
  }
  const list: unknown[] = approvals.approvedFiles
  try {
    list.push(file)
    expect(forSelectedBook(item, day)?.mode).toBe('movie')
    for (const change of [
      { rightsRef: '' },
      { verifiedGetBytes: 0 },
      { mime: 'text/html' },
      { rangeVerified: false },
      { reviews: [review, review] },
      { reviews: [review, { ...next, model: null }] },
      { reviews: [review, { ...next, sha256: '' }] },
    ]) {
      list[0] = { ...file, ...change }
      expect(forSelectedBook(item, day)).toBeNull()
    }
  } finally {
    list.pop()
  }
})
