// apps/web/src/lib/play-device/__tests__/listen-only.test.ts
import { describe, expect, it } from 'vitest'
import { listenOnlyBooks, parseListenOnly, storyClips } from '../listen-only'
import { parseBookmark } from '../more-bookmark'
import type { RereadBook } from '@/lib/play-content/book-reads'

const clip = (url: string) => ({ url, sha256: 'a', seconds: 1 })
const book = (id: string, voiced = true): RereadBook => ({ id, title: id, level: 3, cover: '', pages: [
  { image: '', imageAlt: '', text: 'A b.', audio: '', ...(voiced ? { voice: [{ text: 'A b.', story: clip(`https://x/${id}-1s.wav`), clear: clip(`https://x/${id}-1c.wav`) }, { text: 'C.', story: null, clear: clip(`https://x/${id}-2c.wav`) }] } : {}) },
] })

describe('듣기만 설정', () => {
  it('기본 끔, 15·30분만', () => {
    expect(parseListenOnly(null)).toEqual({ on: false, minutes: 15 })
    expect(parseListenOnly('on:30')).toEqual({ on: true, minutes: 30 })
    expect(parseListenOnly('on:45')).toEqual({ on: false, minutes: 15 })
  })
  it('이야기 소리 먼저, 없으면 또렷한 소리 · 문장 소리 없는 책은 틀지 않는다', () => {
    expect(storyClips(book('a'))).toEqual(['https://x/a-1s.wav', 'https://x/a-2c.wav'])
    expect(storyClips(book('b', false))).toEqual([])
  })
  it('이 기기에 보관된 읽은 책만(오늘의 책 보관 id 포함), 차례 유지', () => {
    const books = [book('a'), book('b'), book('c', false), book('d')]
    expect(listenOnlyBooks(books, new Set(['today:b', 'a', 'today:c'])).map(b => b.id)).toEqual(['a', 'b'])
    expect(listenOnlyBooks(books, new Set())).toEqual([])
  })
})

describe('책갈피', () => {
  it('꼴이 맞는 값만', () => {
    expect(parseBookmark('{"bookId":"b-1","page":3}')).toEqual({ bookId: 'b-1', page: 3 })
    expect(parseBookmark('{"bookId":"b 1","page":3}')).toBeNull()
    expect(parseBookmark('{"bookId":"b","page":-1}')).toBeNull()
    expect(parseBookmark('{"bookId":"b","page":500}')).toBeNull()
    expect(parseBookmark('nope')).toBeNull()
    expect(parseBookmark(null)).toBeNull()
  })
})
