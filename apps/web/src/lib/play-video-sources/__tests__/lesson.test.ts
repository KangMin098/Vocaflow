// apps/web/src/lib/play-video-sources/__tests__/lesson.test.ts
import { describe, expect, it } from 'vitest'

import { LESSON_STATUS_LABEL, captionHasWord, lessonWords, validateLessonDraft, type LessonDraft } from '../lesson'

const SHA_V = 'a'.repeat(64)
const SHA_P = 'b'.repeat(64)
const SHA_O = 'c'.repeat(64)

function validDraft(): LessonDraft {
  return {
    slug: 'ov-big-buck-sun',
    titleKo: '해와 토끼',
    media: {
      bucket: 'video', path: `play-open/ov-big-buck-sun/${SHA_V}.mp4`, sha256: SHA_V, bytes: 1_000_000, mime: 'video/mp4', durationSec: 60, width: 1280, height: 720,
      poster: { path: `play-open/ov-big-buck-sun/${SHA_P}.jpg`, sha256: SHA_P },
      original: { url: 'https://download.blender.org/peach/bigbuckbunny_movies/BigBuckBunny_320x180.mp4', sha256: SHA_O, bytes: 2_000_000 },
    },
    cues: [
      { id: 'c1', atSec: 0, endSec: 4, caption: 'The sun is up.', words: ['sun'], stop: { prompt: '무엇이 보여요?', choices: ['sun', 'cat', 'dog'], answer: 'sun' } },
      { id: 'c2', atSec: 4, endSec: 9, caption: 'A big rabbit sits.', words: ['big', 'rabbit'] },
      { id: 'c3', atSec: 9.5, endSec: 14, caption: 'He sees a red apple.', words: ['red', 'apple'], stop: { prompt: '무엇을 봤어요?', choices: ['apple', 'ball', 'hat'], answer: 'apple' } },
    ],
    credits: '“Big Buck Bunny” — Blender Foundation | peach.blender.org (CC BY 3.0)',
  }
}

function withChange(mutate: (d: LessonDraft) => void): LessonDraft {
  const d = structuredClone(validDraft())
  mutate(d)
  return d
}

describe('validateLessonDraft', () => {
  it('accepts a valid draft and returns a normalized copy', () => {
    const input = withChange(d => { d.titleKo = '  해와 토끼  '; d.cues[1].words = ['BIG', 'rabbit', 'big']; d.cues[0].stop!.choices = ['SUN', 'cat', 'dog']; d.cues[0].stop!.answer = ' Sun ' })
    const out = validateLessonDraft(input)
    expect(out.titleKo).toBe('해와 토끼')
    expect(out.cues[1].words).toEqual(['big', 'rabbit'])
    expect(out.cues[0].stop).toEqual({ prompt: '무엇이 보여요?', choices: ['sun', 'cat', 'dog'], answer: 'sun' })
    expect(out.cues[1]).not.toHaveProperty('stop')
    expect(out).not.toBe(input)
  })

  it('drops unknown keys (only contract fields survive)', () => {
    const input = { ...validDraft(), extra: 'x', media: { ...validDraft().media, secret: 'y' } }
    const out = validateLessonDraft(input) as unknown as Record<string, unknown>
    expect(out).not.toHaveProperty('extra')
    expect(out.media).not.toHaveProperty('secret')
  })

  it('rejects non-objects and bad slugs', () => {
    expect(() => validateLessonDraft(null)).toThrow('수업 초안이 필요합니다')
    expect(() => validateLessonDraft(withChange(d => { d.slug = 'big-buck' }))).toThrow('ov-')
    expect(() => validateLessonDraft(withChange(d => { d.slug = 'ov-Big' }))).toThrow('ov-')
  })

  it('rejects overlapping cues', () => {
    expect(() => validateLessonDraft(withChange(d => { d.cues[1].atSec = 3.5 }))).toThrow('2번 자막 시간이 순서·겹침·영상 길이를 벗어났습니다')
  })

  it('rejects cues out of order, inverted, negative or too short', () => {
    expect(() => validateLessonDraft(withChange(d => { d.cues[0].atSec = -1 }))).toThrow('1번 자막 시간')
    expect(() => validateLessonDraft(withChange(d => { d.cues[1].endSec = 4 }))).toThrow('2번 자막 시간')
    expect(() => validateLessonDraft(withChange(d => { d.cues[1].endSec = 5 }))).toThrow('2번 자막은 1.5초 이상')
    expect(() => validateLessonDraft(withChange(d => { d.cues[2].atSec = Number.NaN }))).toThrow('3번 자막 시간')
  })

  it('rejects cues beyond the video duration (0.5s tolerance)', () => {
    expect(validateLessonDraft(withChange(d => { d.cues[2].endSec = 60.5 })).cues[2].endSec).toBe(60.5)
    expect(() => validateLessonDraft(withChange(d => { d.cues[2].endSec = 60.6 }))).toThrow('3번 자막 시간이 순서·겹침·영상 길이를 벗어났습니다')
  })

  it('rejects a cue word that is not in its caption (word-boundary match)', () => {
    expect(() => validateLessonDraft(withChange(d => { d.cues[1].words = ['cat'] }))).toThrow('2번 자막에 「cat」가 없습니다')
    // "sit" is only a substring of "sits" — not a word of the caption
    expect(() => validateLessonDraft(withChange(d => { d.cues[1].words = ['sit'] }))).toThrow('2번 자막에 「sit」가 없습니다')
  })

  it('rejects a distractor that appears in the caption (two right answers)', () => {
    expect(() => validateLessonDraft(withChange(d => { d.cues[2].stop!.choices = ['apple', 'red', 'hat'] }))).toThrow('3번 오답 보기가 자막에 들어 있어 정답이 둘이 됩니다')
  })

  it('requires the answer to be one of the choices and a word of the cue', () => {
    expect(() => validateLessonDraft(withChange(d => { d.cues[0].stop!.answer = 'moon' }))).toThrow('1번 멈춤 정답은 보기이자 자막 낱말이어야 합니다')
    expect(() => validateLessonDraft(withChange(d => { d.cues[2].stop!.choices = ['ball', 'hat', 'cup']; d.cues[2].stop!.answer = 'ball' }))).toThrow('3번 멈춤 정답')
  })

  it('requires three distinct choices', () => {
    expect(() => validateLessonDraft(withChange(d => { d.cues[0].stop!.choices = ['sun', 'cat'] }))).toThrow('1번 멈춤 보기는 셋입니다')
    expect(() => validateLessonDraft(withChange(d => { d.cues[0].stop!.choices = ['sun', 'cat', 'CAT'] }))).toThrow('서로 다른 낱말 셋')
  })

  it('requires at least two stop questions', () => {
    expect(() => validateLessonDraft(withChange(d => { delete d.cues[2].stop }))).toThrow('멈춤 질문은 2개 이상입니다')
  })

  it('requires 3~16 cues and 1~4 words per cue', () => {
    expect(() => validateLessonDraft(withChange(d => { d.cues = d.cues.slice(0, 2) }))).toThrow('장면 자막은 3~16개입니다')
    expect(() => validateLessonDraft(withChange(d => { d.cues[1].words = [] }))).toThrow('2번 자막 낱말은 1~4개입니다')
  })

  it('rejects duplicate cue IDs', () => {
    expect(() => validateLessonDraft(withChange(d => { d.cues[1].id = 'c1' }))).toThrow('2번 자막 ID')
  })

  it('rejects a video path that does not carry the file SHA-256 as its file name', () => {
    expect(() => validateLessonDraft(withChange(d => { d.media.sha256 = 'd'.repeat(64) }))).toThrow('영상 경로는 파일 SHA-256')
    // the SHA appearing as a directory name is not enough
    expect(() => validateLessonDraft(withChange(d => { d.media.path = `play-open/${'d'.repeat(64)}/${SHA_V}.mp4`; d.media.sha256 = 'd'.repeat(64) }))).toThrow('영상 경로는 파일 SHA-256')
    expect(() => validateLessonDraft(withChange(d => { d.media.path = `play-open/ov-big-buck-sun/${SHA_V}.jpg` }))).toThrow('영상 경로 형식')
    expect(() => validateLessonDraft(withChange(d => { d.media.path = `other/ov/${SHA_V}.mp4` }))).toThrow('영상 경로 형식')
  })

  it('rejects a poster whose path and SHA-256 disagree', () => {
    expect(() => validateLessonDraft(withChange(d => { d.media.poster.sha256 = 'e'.repeat(64) }))).toThrow('포스터 기록')
    expect(() => validateLessonDraft(withChange(d => { d.media.poster.path = `play-open/x/${SHA_P}.mp4` }))).toThrow('포스터 기록')
  })

  it('requires an https official original with SHA-256 and size', () => {
    expect(() => validateLessonDraft(withChange(d => { d.media.original.url = 'http://download.blender.org/x.mp4' }))).toThrow('공식 원본 기록')
    expect(() => validateLessonDraft(withChange(d => { d.media.original.sha256 = 'nope' }))).toThrow('공식 원본 기록')
  })

  it('checks media bucket, mime, size, duration and resolution', () => {
    expect(() => validateLessonDraft(withChange(d => { (d.media as { bucket: string }).bucket = 'kids' }))).toThrow('video 버킷의 mp4')
    expect(() => validateLessonDraft(withChange(d => { d.media.bytes = 0 }))).toThrow('영상 크기')
    expect(() => validateLessonDraft(withChange(d => { d.media.durationSec = 1801 }))).toThrow('영상 길이')
    expect(() => validateLessonDraft(withChange(d => { d.media.width = 100 }))).toThrow('영상 해상도')
  })

  it('rejects angle brackets in every text field shown to a child', () => {
    expect(() => validateLessonDraft(withChange(d => { d.titleKo = '<b>해</b>' }))).toThrow('한국어 제목에 꺾쇠 기호')
    expect(() => validateLessonDraft(withChange(d => { d.cues[1].caption = 'A big <rabbit> sits.' }))).toThrow('2번 자막에 꺾쇠 기호')
    expect(() => validateLessonDraft(withChange(d => { d.cues[0].stop!.prompt = '<무엇>' }))).toThrow('1번 멈춤 물음에 꺾쇠 기호')
    expect(() => validateLessonDraft(withChange(d => { d.credits = 'Blender <Foundation> CC BY' }))).toThrow('크레디트에 꺾쇠 기호')
  })

  it('bounds credits and title length', () => {
    expect(() => validateLessonDraft(withChange(d => { d.credits = 'short' }))).toThrow('크레디트은(는) 8~600자')
    expect(() => validateLessonDraft(withChange(d => { d.titleKo = '가'.repeat(41) }))).toThrow('한국어 제목은(는) 1~40자')
  })
})

describe('lessonWords · captionHasWord · labels', () => {
  it('collects cue words and every choice (distractors too), unique and sorted', () => {
    expect(lessonWords(validateLessonDraft(validDraft()).cues)).toEqual(['apple', 'ball', 'big', 'cat', 'dog', 'hat', 'rabbit', 'red', 'sun'])
  })

  it('matches whole words case-insensitively, including at punctuation', () => {
    expect(captionHasWord('The Sun is up.', 'sun')).toBe(true)
    expect(captionHasWord('Sunny day.', 'sun')).toBe(false)
    expect(captionHasWord("It's the dog's ball.", 'dog')).toBe(false)
    expect(captionHasWord('An ice-cream!', 'ice-cream')).toBe(true)
  })

  it('labels every status in Korean', () => {
    expect(LESSON_STATUS_LABEL).toEqual({ in_review: '검수 대기', approved: '검수 통과', rejected: '수정 필요', published: '제공 중', withdrawn: '제공 중지' })
  })
})
