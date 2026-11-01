// apps/web/src/lib/echo/__tests__/assemble-echo-sentences.test.ts
// T-0345 — 믿을 수 있는 장 본문에만 짧은 줄을 `-s<offset 순번>` 으로 끼우고, 예전 id · 글 · 순서는 바이트 그대로.
import { describe, expect, it } from 'vitest'

import { splitIntoSentences } from '@/lib/echo/sentence-splitter'
import { stripLeadingChapterMarker } from '@/lib/reader/chapter-marker'

import { assembleEchoSentences, validOffsets } from '../assemble-echo-sentences'

// 기준선 — main 3fc550406 의 page.tsx 조립을 그대로 옮긴 것(비교용 고정 사본)
function legacy(textId: string, chapterIdx: number | null, content: string | null, offsets: number[] | null) {
  const fromOffsets = (c: string, o: number[] | null): string[] => {
    if (!o || o.length === 0) return []
    const out: string[] = []
    for (let i = 0; i < o.length; i++) {
      const text = c.slice(o[i]!, i + 1 < o.length ? o[i + 1]! : c.length).trim()
      if (text.length >= 4) out.push(text)
    }
    return out
  }
  let raw: string[] = []
  if (content) raw = offsets && offsets.length > 0 ? fromOffsets(content, offsets) : splitIntoSentences(content)
  return raw
    .map((s, idx) => ({ id: `${textId}-${idx}`, text: idx === 0 ? stripLeadingChapterMarker(s).text : s, chapterIdx: chapterIdx ?? undefined }))
    .filter((s) => s.text.trim().length > 0)
}

/** 조각 배열 → 본문 + 시작 offsets */
function build(parts: string[]): { content: string; offsets: number[] } {
  let content = ''
  const offsets: number[] = []
  for (const p of parts) {
    offsets.push(content.length)
    content += p
  }
  return { content, offsets }
}

const run = (content: string | null, offsets: number[] | null, trustedChunk: boolean, chapterIdx: number | null = 3) =>
  assembleEchoSentences({ textId: 'T', chapterIdx, content, offsets, trustedChunk, split: splitIntoSentences })
const legacyOnly = (rows: { id: string }[]) => rows.filter((r) => !/^T-s\d+$/.test(r.id))

const MARKER = 'CHAPTER 1. The Door\u001Ehttps://example.org/c1\n'
const FIXTURES: Record<string, string[]> = {
  normal: ['She ran to the door. ', 'Go! ', 'He stopped and looked back. ', 'I! ', 'Then the night was quiet.'],
  shortFirst: ['Go! ', 'She ran to the door. ', 'No. ', 'Hi.'],
  markerFirstOnly: [MARKER, 'Go! ', 'She ran to the door. ', 'Ok. '],
  markerWithText: [MARKER + 'It began at dawn. ', 'Go! ', 'Run home now.'],
  duplicateShort: ['Go! ', 'She ran to the door. ', 'Go! ', 'He followed her. ', 'Go!'],
  punctOnly: ['She ran to the door. ', '... ', '!? ', '— ', 'He followed her.'],
  koreanShort: ['She ran to the door. ', '네! ', '아. ', 'He followed her.'],
}

describe('예전 결과 회귀 — 4자 이상 줄의 id · 글 · 순서 · 장 표식 처리는 바이트 그대로', () => {
  for (const [name, parts] of Object.entries(FIXTURES)) {
    const { content, offsets } = build(parts)
    it(`${name}: 믿을 수 있어도 짧은 줄을 빼면 기준선과 같다`, () => {
      expect(legacyOnly(run(content, offsets, true))).toEqual(legacy('T', 3, content, offsets))
    })
    it(`${name}: 믿을 수 없으면 기준선과 완전히 같다`, () => {
      expect(run(content, offsets, false)).toEqual(legacy('T', 3, content, offsets))
    })
  }
  it('offsets 없는 경로(사용자 글) — 기존 분리기 결과 그대로, 끼우지 않음', () => {
    const c = 'Mr. Smith arrived. He left. Go! It was late.'
    expect(run(c, null, true)).toEqual(legacy('T', 3, c, null))
    expect(run(c, [], true)).toEqual(legacy('T', 3, c, []))
    expect(run(c, null, true).some((s) => s.text === 'Go!')).toBe(false)
  })
  it('본문 없음 · chapterIdx null', () => {
    expect(run(null, [0], true)).toEqual([])
    const { content, offsets } = build(FIXTURES.normal!)
    expect(legacyOnly(run(content, offsets, true, null))).toEqual(legacy('T', null, content, offsets))
  })
})

describe('짧은 줄 끼우기 — 원래 자리 · 겹치지 않는 id', () => {
  it('정상: Go! · I! 가 원래 자리에, id 는 원래 offset 순번', () => {
    const { content, offsets } = build(FIXTURES.normal!)
    expect(run(content, offsets, true).map((s) => [s.id, s.text])).toEqual([
      ['T-0', 'She ran to the door.'],
      ['T-s1', 'Go!'],
      ['T-1', 'He stopped and looked back.'],
      ['T-s3', 'I!'],
      ['T-2', 'Then the night was quiet.'],
    ])
  })
  it('짧은 줄이 긴 줄 앞 · 뒤 · 끝', () => {
    const { content, offsets } = build(FIXTURES.shortFirst!)
    expect(run(content, offsets, true).map((s) => s.id)).toEqual(['T-s0', 'T-0', 'T-s2', 'T-s3'])
  })
  it('표식만 있던 첫 줄은 예전처럼 빠지고 n=0 을 쓴다(다음 긴 줄은 T-1)', () => {
    const { content, offsets } = build(FIXTURES.markerFirstOnly!)
    expect(run(content, offsets, true).map((s) => [s.id, s.text])).toEqual([
      ['T-s1', 'Go!'],
      ['T-1', 'She ran to the door.'],
      ['T-s3', 'Ok.'],
    ])
  })
  it('같은 짧은 글이 여러 자리에 있어도 id 는 다르다 · 예전 id 와 겹치지 않는다', () => {
    const { content, offsets } = build(FIXTURES.duplicateShort!)
    const ids = run(content, offsets, true).map((s) => s.id)
    expect(ids).toEqual(['T-s0', 'T-0', 'T-s2', 'T-1', 'T-s4'])
    expect(new Set(ids).size).toBe(ids.length)
  })
  it('구두점 · 공백만, 영문자 없는 한국어 짧은 줄은 끼우지 않는다', () => {
    for (const k of ['punctOnly', 'koreanShort']) {
      const { content, offsets } = build(FIXTURES[k]!)
      expect(run(content, offsets, true)).toEqual(legacy('T', 3, content, offsets))
    }
  })
  it('같은 입력이면 같은 결과(결정적)', () => {
    const { content, offsets } = build(FIXTURES.normal!)
    expect(run(content, offsets, true)).toEqual(run(content, offsets, true))
  })
})

describe('믿을 수 없는 offsets — 끼우지 않고 예전 결과 그대로', () => {
  const { content, offsets } = build(FIXTURES.normal!)
  const bad: Record<string, number[]> = {
    repeated: [offsets[0]!, offsets[1]!, offsets[1]!, offsets[3]!, offsets[4]!],
    decreasing: [offsets[0]!, offsets[2]!, offsets[1]!, offsets[3]!, offsets[4]!],
    outOfBounds: [...offsets, content.length + 5],
    atEnd: [...offsets, content.length],
    negative: [-1, ...offsets.slice(1)],
    nonInteger: [offsets[0]!, offsets[1]! + 0.5, offsets[2]!, offsets[3]!, offsets[4]!],
  }
  for (const [name, o] of Object.entries(bad)) {
    it(name, () => {
      expect(validOffsets(content, o)).toBe(false)
      expect(run(content, o, true)).toEqual(legacy('T', 3, content, o))
      expect(run(content, o, true).some((s) => s.id.includes('-s'))).toBe(false)
    })
  }
  it('문자열 · null 이 섞인 offsets', () => {
    expect(validOffsets(content, [0, '5'] as unknown)).toBe(false)
    expect(validOffsets(content, [0, null] as unknown)).toBe(false)
    expect(validOffsets(content, [])).toBe(false)
    expect(validOffsets(content, offsets)).toBe(true)
  })
  it('본문 읽기 실패(trustedChunk=false) — offsets 가 멀쩡해도 끼우지 않음', () => {
    expect(run(content, offsets, false)).toEqual(legacy('T', 3, content, offsets))
  })
})

describe('page.tsx 결속', () => {
  it('chunk 를 실제로 읽었을 때만 trustedChunk=true · 분리기는 그대로 넘긴다', async () => {
    const fs = await import('node:fs')
    const src = fs.readFileSync(new URL('../../../app/(main)/text/[id]/echo/page.tsx', import.meta.url), 'utf8').replace(/\r\n/g, '\n')
    expect(src).toMatch(/if \(chunkRow\?\.content\) \{\n\s*chapterContent = chunkRow\.content\n\s*trustedChunk = true\n\s*\}/)
    expect(src.match(/trustedChunk = true/g)).toHaveLength(1)
    expect(src).toContain('split: splitIntoSentences')
  })
})
