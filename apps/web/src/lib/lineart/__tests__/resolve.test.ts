// apps/web/src/lib/lineart/__tests__/resolve.test.ts
// 시드 장(A Study in Scarlet 1장) 실제 본문으로 — 스펙 30줄이 모두 화면 문장에 맞고, anchor 가 어긋나면 잡는다.
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

import { buildParagraphsFromContent } from '@/app/(main)/text/[id]/text-content-helpers'
import { validateSpec } from '@vocaflow/lineart/schema'
import { lineForSentence, locateReaderSentences, resolveLineStarts, sentenceForLine } from '../resolve'

const fx = JSON.parse(readFileSync(fileURLToPath(new URL('../__fixtures__/scarlet-ch1.json', import.meta.url)), 'utf8')) as {
  content_hash: string; content: string; paragraph_offsets: number[]; sentence_offsets: number[]
}
const specRaw = JSON.parse(readFileSync(fileURLToPath(new URL('../../../../../../packages/lineart/specs/a-study-in-scarlet.ch1.json', import.meta.url)), 'utf8'))
const v = validateSpec(specRaw)
if (!v.ok) throw new Error(v.errors.join('\n'))
const spec = v.spec

const paragraphs = buildParagraphsFromContent(fx.content, fx.paragraph_offsets)
const spans = locateReaderSentences(fx.content, paragraphs)
const readerCount = paragraphs.reduce((n, p) => n + p.sentences.length, 0)

describe('시드 장 본문', () => {
  it('스펙 content_hash = 본문 sha256', () => {
    expect(createHash('sha256').update(fx.content, 'utf8').digest('hex')).toBe(spec.content_hash)
  })
  it('화면 문장을 모두 본문에서 찾는다', () => {
    expect(spans.length).toBe(readerCount)
    spans.forEach((s, i) => { if (i) expect(s.start).toBeGreaterThanOrEqual(spans[i - 1]!.end) })
  })
})

describe('resolveLineStarts', () => {
  const r = resolveLineStarts(spec.lines, fx.content, fx.sentence_offsets, spans)

  it('30줄 모두 문제 없이 맞는다', () => {
    expect(r.problems).toEqual([])
    expect(r.lineStarts).toHaveLength(spec.lines.length)
  })

  it('장 표식 문단에 걸친 DB 문장 2 → 화면 첫 문장(0, 「In the year 1878」)', () => {
    expect(r.lineStarts[0]).toBe(0)
    expect(spans[0]!.text.startsWith('In the year 1878')).toBe(true)
  })

  it('DB 시작이 없는 화면 문장(「I gave him a short sketch」 · 「Looking for lodgings」)은 줄 시작이 아니다', () => {
    const sketch = spans.find((s) => s.text.startsWith('I gave him a short sketch'))!
    const lodgings = spans.find((s) => s.text.startsWith('"Looking for lodgings,"'))!
    expect(r.lineStarts).not.toContain(sketch.id)
    expect(r.lineStarts).not.toContain(lodgings.id)
    // 그 문장을 읽는 동안 그림은 앞 줄(같은 장면)에 머문다
    expect(spec.lines[lineForSentence(r.lineStarts, sketch.id)]!.anchor).toBe('You are as thin as a lath')
    expect(spec.lines[lineForSentence(r.lineStarts, lodgings.id)]!.anchor).toBe('What are you up to now?')
  })

  it('anchor 가 어긋나면 문제로 돌려준다', () => {
    const bad = spec.lines.map((l, i) => (i === 3 ? { ...l, anchor: 'Completely different words' } : l))
    const rb = resolveLineStarts(bad, fx.content, fx.sentence_offsets, spans)
    expect(rb.problems.join('\n')).toContain('줄 3')
  })

  it('없는 DB 문장 · 같은 화면 문장 중복은 문제', () => {
    expect(resolveLineStarts([{ sentence: 9999 }], fx.content, fx.sentence_offsets, spans).problems[0]).toContain('없음')
    // DB 문장 25 와 그 안의 같은 화면 문장을 두 번 가리키면 증가가 깨진다
    expect(resolveLineStarts([{ sentence: 25 }, { sentence: 25 }], fx.content, fx.sentence_offsets, spans).problems.join()).toContain('뒤가 아님')
  })

  it('본문이 바뀌면(문장 하나 삭제) anchor 검사가 잡는다', () => {
    const cut = fx.content.indexOf('The regiment was stationed')
    const end = fx.content.indexOf('On landing at Bombay')
    const changed = fx.content.slice(0, cut) + fx.content.slice(end)
    const delta = end - cut
    const offsets = fx.sentence_offsets.filter((o) => o < cut || o >= end).map((o) => (o >= end ? o - delta : o))
    const p2 = buildParagraphsFromContent(changed, fx.paragraph_offsets.map((o) => (o >= end ? o - delta : o)))
    const rr = resolveLineStarts(spec.lines, changed, offsets, locateReaderSentences(changed, p2))
    expect(rr.problems.length).toBeGreaterThan(0)
  })
})

describe('lineForSentence · sentenceForLine', () => {
  const starts = [0, 2, 3, 7]
  it.each([[0, 0], [1, 0], [2, 1], [3, 2], [6, 2], [7, 3], [99, 3], [-1, 0]])('문장 %i → 줄 %i', (s, line) => {
    expect(lineForSentence(starts, s)).toBe(line)
  })
  it('줄 → 시작 문장(범위 밖은 끝으로)', () => {
    expect(sentenceForLine(starts, 2)).toBe(3)
    expect(sentenceForLine(starts, 99)).toBe(7)
    expect(sentenceForLine(starts, -3)).toBe(0)
  })
})
