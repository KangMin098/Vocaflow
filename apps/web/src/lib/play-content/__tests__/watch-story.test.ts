// apps/web/src/lib/play-content/__tests__/watch-story.test.ts
// 보는 이야기 규칙: 정본 시간표와 사본이 같다 · mp4 해시가 맞다 · 주소가 없으면 없다 · 들은 시간만 센다(R15) · 기기 장부.
import { createHash } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { heardSpeechSeconds, readWatchLedger, recordWatchListen, sentenceAt, watchListenedSeconds, watchResult, watchStoryFor, watchStoryUrl, WATCH_STORIES } from '../watch-story'

const repo = path.resolve(__dirname, '../../../../../..')
const SOURCE = path.join(repo, 'art-src/game/story-anim/stories.json')
type Source = { stories: { storyId: string; title: string; bookId: string; file: string; sha256: string; bytes: number; durationMs: number; sentences: { n: number; text: string; sceneStartMs: number; speechStartMs: number; speechEndMs: number; sceneEndMs: number }[] }[] }

function memory() {
  const data = new Map<string, string>()
  return { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => { data.set(k, v) }, data }
}
const horse = watchStoryFor('b5f483d0-292d-4297-be6d-2c16bd661f02')!

describe('보는 이야기 시간표 — 정본과 같다', () => {
  it('사본이 art-src 정본과 이야기·파일·해시·문장 시각이 같다', () => {
    const source = JSON.parse(readFileSync(SOURCE, 'utf8')) as Source
    expect(WATCH_STORIES.map(s => s.storyId)).toEqual(source.stories.map(s => s.storyId))
    for (const [i, s] of source.stories.entries()) {
      const copy = WATCH_STORIES[i]
      expect({ ...copy, sentences: undefined }).toEqual({ storyId: s.storyId, title: s.title, bookId: s.bookId, file: s.file, sha256: s.sha256, bytes: s.bytes, durationMs: s.durationMs, sentences: undefined })
      expect(copy.sentences).toEqual(s.sentences.map(({ n, text, sceneStartMs, speechStartMs, speechEndMs, sceneEndMs }) => ({ n, text, sceneStartMs, speechStartMs, speechEndMs, sceneEndMs })))
    }
  })
  it.runIf(existsSync(path.join(repo, 'art-src/game/story-anim', WATCH_STORIES[0].file)))('mp4 여섯 편의 sha256 · 크기가 시간표와 같다', () => {
    expect(WATCH_STORIES).toHaveLength(6)
    for (const s of WATCH_STORIES) {
      const bytes = readFileSync(path.join(repo, 'art-src/game/story-anim', s.file))
      expect(bytes.length).toBe(s.bytes)
      expect(createHash('sha256').update(bytes).digest('hex')).toBe(s.sha256)
    }
  })
})

describe('영상 주소 — 둘 곳이 정해지기 전에는 없다', () => {
  it('base 가 없거나 이상하면 null', () => {
    expect(watchStoryUrl(horse, undefined)).toBeNull()
    expect(watchStoryUrl(horse, '')).toBeNull()
    expect(watchStoryUrl(horse, '   ')).toBeNull()
    expect(watchStoryUrl(horse, 'http://insecure.example')).toBeNull()
    expect(watchStoryUrl(horse, 'javascript:alert(1)')).toBeNull()
    expect(watchStoryUrl(horse, '//cdn.example')).toBeNull()
    expect(watchStoryUrl(null, 'https://cdn.example')).toBeNull()
  })
  it('https 또는 같은 사이트 길이면 파일 이름을 붙인다', () => {
    expect(watchStoryUrl(horse, 'https://cdn.example/play-story/v1/')).toBe('https://cdn.example/play-story/v1/a-horse-and-a-mouse-2d-v1.mp4')
    expect(watchStoryUrl(horse, '/media/story')).toBe('/media/story/a-horse-and-a-mouse-2d-v1.mp4')
  })
  it('이야기가 없는 책은 null', () => { expect(watchStoryFor('no-such-book')).toBeNull(); expect(watchStoryFor(null)).toBeNull() })
})

describe('들은 시간만 센다(R15)', () => {
  it('말이 나온 구간만 — 장면만 흐른 시간은 아니다', () => {
    const first = horse.sentences[0]
    expect(heardSpeechSeconds(horse, [[0, first.speechStartMs]])).toBe(0)
    const all = horse.sentences.reduce((ms, s) => ms + s.speechEndMs - s.speechStartMs, 0)
    expect(heardSpeechSeconds(horse, [[0, horse.durationMs]])).toBe(Math.floor(all / 1000))
  })
  it('되감아 다시 본 곳은 한 번만', () => {
    expect(heardSpeechSeconds(horse, [[0, horse.durationMs], [0, horse.durationMs], [5000, 9000]])).toBe(heardSpeechSeconds(horse, [[0, horse.durationMs]]))
  })
  it('끝까지 봤는가는 끝에 닿고 모든 말을 들었을 때만', () => {
    expect(watchResult(horse, [[0, horse.durationMs]], true).watchedFull).toBe(true)
    expect(watchResult(horse, [[0, horse.durationMs]], false).watchedFull).toBe(false)
    expect(watchResult(horse, [[0, 3000], [20000, horse.durationMs]], true).watchedFull).toBe(false)
  })
  it('돌려주는 것은 다 봤는지와 들은 시간뿐 — 읽은 책 · 낱말 · 계단 · 보상 자리가 없다', () => {
    expect(Object.keys(watchResult(horse, [[0, horse.durationMs]], true)).sort()).toEqual(['listenedSeconds', 'watchedFull'])
  })
  it('자막은 말이 시작한 때부터 그 장면 끝까지', () => {
    const s = horse.sentences[1]
    expect(sentenceAt(horse, s.speechStartMs)?.n).toBe(s.n)
    expect(sentenceAt(horse, horse.sentences[0].speechStartMs - 1)).toBeNull()
  })
})

describe('기기 들은 시간 장부', () => {
  it('같은 날 같은 이야기는 가장 긴 한 번만 · 이야기 길이를 넘지 않는다', () => {
    const store = memory()
    expect(recordWatchListen(store, 'c1', '2026-12-25', horse, 10)).toBe(true)
    recordWatchListen(store, 'c1', '2026-12-25', horse, 6)
    recordWatchListen(store, 'c1', '2026-12-25', horse, 9999)
    expect(watchListenedSeconds(readWatchLedger(store, 'c1'), '2026-12-25')).toBe(Math.floor(horse.durationMs / 1000))
  })
  it('0초 · 저장소 없음 · 이상한 날짜는 남기지 않는다', () => {
    const store = memory()
    expect(recordWatchListen(store, 'c1', '2026-12-25', horse, 0)).toBe(false)
    expect(recordWatchListen(null, 'c1', '2026-12-25', horse, 5)).toBe(false)
    expect(recordWatchListen(store, 'c1', 'today', horse, 5)).toBe(false)
    expect(store.data.size).toBe(0)
  })
  it('깨진 장부는 빈 장부로 읽는다', () => {
    const store = memory(); store.setItem('everyen-play-watch:c1', '{oops')
    expect(readWatchLedger(store, 'c1')).toEqual({})
  })
})
