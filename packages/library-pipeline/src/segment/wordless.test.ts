// packages/library-pipeline/src/segment/wordless.test.ts
// 글 없는 그림책 — 본문이 ' ' 자리 문단뿐이면 trim 하지 않고 한 장으로 남긴다(그림 idx 자리 보존).
import { describe, expect, it } from 'vitest'
import type { NormalizedBook } from '../types'
import { segmentBook } from './segment'

const book = (body: string) => ({ raw: {}, body, body_hash: '' }) as unknown as NormalizedBook

describe('segmentBook — 글 없는 그림책', () => {
  it('자리 문단뿐인 본문은 그대로 한 장(0단어)', () => {
    const ch = segmentBook(book(' \n\n \n\n '))
    expect(ch).toHaveLength(1)
    expect(ch[0]!.content).toBe(' \n\n \n\n ')
    expect(ch[0]!.content.split('\n\n')).toHaveLength(3)
    expect(ch[0]!.word_count).toBe(0)
  })

  it('글 있는 본문은 기존 규칙(trim)대로', () => {
    const ch = segmentBook(book('Hello there.\n\n '))
    expect(ch[0]!.content).toBe('Hello there.')
  })
})
