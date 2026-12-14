// apps/web/src/lib/play-content/__tests__/motto-pilot.test.ts
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { allowedActivityResponses, courseAssets, isCourseReady, validListenStory, validReadAlone, validSayFrame, validWriteFrame, validWritePicture, type KidsActivity } from '@/components/kids/contracts'
import { MOTTO_PILOT_COURSE, MOTTO_PILOT_WORDS } from '../motto-pilot'

const safe = new Set<string>(MOTTO_PILOT_WORDS)
const of = <K extends KidsActivity['kind']>(kind: K) => MOTTO_PILOT_COURSE.activities.find(item => item.kind === kind) as Extract<KidsActivity, { kind: K }>

describe('motto pilot course', () => {
  it('is course-ready with the safe word set', () => {
    expect(isCourseReady(MOTTO_PILOT_COURSE, safe)).toBe(true)
    expect(isCourseReady(MOTTO_PILOT_COURSE, new Set(['car']))).toBe(false)
  })
  it('reuses only assets that exist on disk', () => {
    const missing = courseAssets(MOTTO_PILOT_COURSE).filter(path => !existsSync(join(process.cwd(), 'public', path)))
    expect(missing).toEqual([])
  })
  it('write-frame accepts every allowed sentence', () => {
    expect(allowedActivityResponses(of('write-frame'))).toEqual([['cake', 'and', 'milk'], ['milk', 'and', 'cake']])
  })
  it('validators reject bad shapes', () => {
    const story = of('listen-story')
    expect(validListenStory(story)).toBe(true)
    expect(validListenStory({ ...story, scenes: [story.choices[0]] })).toBe(false)
    expect(validListenStory({ ...story, answer: '/kids/media/expansion/x.webp' })).toBe(false)
    expect(validListenStory({ ...story, choices: [story.choices[0]] })).toBe(false)
    const read = of('read-alone')
    expect(validReadAlone(read)).toBe(true)
    expect(validReadAlone({ ...read, pages: [] })).toBe(false)
    expect(validReadAlone({ ...read, pages: [{ ...read.pages[0], audio: 'https://x/a.wav' }] })).toBe(false)
    const frame = of('say-frame')
    expect(validSayFrame(frame)).toBe(true)
    expect(validSayFrame({ ...frame, frame: 'I like cake.' })).toBe(false)
    expect(validSayFrame({ ...frame, choices: [frame.choices[0]] })).toBe(false)
    expect(validSayFrame({ ...frame, retell: [{ image: read.pages[0].image, imageAlt: 'a', keywords: ['race'] }] })).toBe(false)
    const write = of('write-picture')
    expect(validWritePicture(write)).toBe(true)
    expect(validWritePicture({ ...write, tiles: [{ letter: 'b' }, { letter: 'e' }, { letter: 'd' }] })).toBe(false)
    const sentence = of('write-frame')
    expect(validWriteFrame(sentence)).toBe(true)
    expect(validWriteFrame({ ...sentence, shown: [0, 1, 2] })).toBe(false)
    expect(validWriteFrame({ ...sentence, allowed: ['cake and cake'] })).toBe(false)
    expect(validWriteFrame({ ...sentence, allowed: [] })).toBe(false)
  })
})
