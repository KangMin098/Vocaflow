// packages/library-pipeline/src/normalize/picture-book-slots.test.ts
// 그림책 문단 자리 불변식 — normalizeBook 뒤에도 모든 illustrations[].idx < 문단 수.
// 2026-12-13 QA: 끝쪽이 그림만 있는 책(Let's Count Legs · Hare and Tortoise (Again!) · ASB 「Where Is...?」)에서
// reflow 의 trim() 이 마지막 ' ' 문단을 지워 그림 idx 가 문단 수와 같아졌다.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { normalizeBook } from './index'
import { asbRawBook } from '../ingest/african-storybook'
import { letsReadRawBook, type LetsReadDetail } from '../ingest/lets-read'
import type { RawBook } from '../types'

const NOW = new Date('2026-12-13T00:00:00Z')
const FIX = join(__dirname, '..', 'ingest', '__fixtures__')

function expectSlotsKept(raw: RawBook) {
  const body = normalizeBook(raw).body
  const paras = body.split('\n\n')
  expect(paras.length).toBe(raw.raw_content.split('\n\n').length)
  for (const ill of raw.illustrations ?? []) expect(ill.idx).toBeLessThan(paras.length)
  return paras
}

const base = (raw_content: string, idxs: number[]): RawBook => ({
  source: 'african_storybook',
  source_id: 't',
  source_url: 'https://example.org/t',
  title: 't',
  author: 'a',
  language: 'en',
  license: 'CC BY 4.0',
  raw_content,
  fetched_at: NOW,
  illustrations: idxs.map((idx) => ({ idx, url: `https://example.org/${idx}.png` })),
})

describe('normalizeBook — 그림책 문단 자리', () => {
  it('끝·처음의 그림만 있는 쪽(\' \')을 지우지 않는다 — ASB 「Where Is...?」 꼴(문단 0~9 + 그림 쪽)', () => {
    const pages = ['Where is the cat?', 'Is it under the bed?', 'No!', 'Is it in the box?', 'No!', 'Is it on the roof?', 'No!', 'Is it in the tree?', 'No!', 'Here it is!', ' ']
    const paras = expectSlotsKept(base(pages.join('\n\n'), pages.map((_, i) => i)))
    expect(paras).toHaveLength(11)
    expect(paras[10]).toBe(' ')
    expectSlotsKept(base([' ', 'Hello.', ' '].join('\n\n'), [0, 1, 2]))
  })

  it('그림이 없는 책은 예전처럼 trim 한다', () => {
    expect(normalizeBook({ ...base('  Hello.\n\n ', []), illustrations: undefined }).body).toBe('Hello.')
  })

  it('녹화한 ASB 책·Let\'s Count Legs(끝쪽이 그림만) 전 구간', () => {
    expectSlotsKept(asbRawBook(readFileSync(join(FIX, 'african-storybook-20299.html'), 'utf8'), '20299', NOW))
    const lr = JSON.parse(readFileSync(join(FIX, 'lets-read-books.json'), 'utf8')) as { books: Record<string, LetsReadDetail> }
    const legs = letsReadRawBook(lr.books['10937fd4-86dc-4672-9033-2e8089f4cfe8']!, NOW)
    const paras = expectSlotsKept(legs)
    expect(paras[paras.length - 1]).toBe(' ')
    expect(legs.illustrations!.at(-1)!.idx).toBe(paras.length - 1)
  })
})
