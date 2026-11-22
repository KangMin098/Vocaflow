// apps/web/src/lib/factory/source-slots/__tests__/write-yield.test.ts
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

// 스크립트 쪽 정본(_write-yield.mjs)과 같은 결과인지 대 본다.
import * as Mjs from '../../../../../../../scripts/source-order/_write-yield.mjs'
import { writeTotal, yieldTable, type WriteYieldInput } from '../write-yield'

const input = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../../../../../../../scripts/source-order/write-yield.input.json'), 'utf8')) as WriteYieldInput

describe('권당 글 수 — 스크립트 정본과 같음', () => {
  it('write-yield.input.json 실제 입력으로 유형 × 학년마다 path · end_rate · texts_per_book 이 같다', () => {
    const want = (Mjs.yieldTable(input) as { type: string; grade: string; path: string | null; end_rate: number | null; texts_per_book: number | null }[])
      .map((r) => ({ type: r.type, grade: r.grade, path: r.path, end_rate: r.end_rate, texts_per_book: r.texts_per_book }))
    expect(yieldTable(input)).toEqual(want)
    expect(want.length).toBeGreaterThan(0)
  })
})

describe('써야 함 총 집필 편수', () => {
  const yields = [
    { type: 'order', grade: 'g3', path: 'prefilter' as const, end_rate: 0.5, texts_per_book: 32 },
    { type: 'insert', grade: 'g1', path: 'no_prefilter' as const, end_rate: 0, texts_per_book: Infinity },
    { type: 'mood', grade: 'g2', path: null, end_rate: null, texts_per_book: null },
  ]
  it('아는 칸만 모자람 × 권당 글 ÷ 16(올림) · 모름 · 통과 0 은 따로 · 써서 칸만', () => {
    const t = writeTotal([
      { band: 'top', type: 'order_choice', verdict: 'write', needed: 30, have: 10 }, // 20 × 32 / 16 = 40
      { band: 'hak1', type: 'insert', verdict: 'write', needed: 5, have: 0 }, // 통과 0
      { band: 'hak2', type: 'mood', verdict: 'write', needed: 7, have: 0 }, // 값 없음
      { band: 'below', type: 'order_choice', verdict: 'write', needed: 3, have: 0 }, // 학년 대응 없음 → 모름
      { band: 'top', type: 'order_choice', verdict: 'read', needed: 99, have: 0 }, // 써서 칸 아님
      { band: 'top', type: 'order_choice', verdict: 'write', needed: 4, have: 9 }, // 모자람 없음
    ], yields)
    expect(t).toEqual({ texts: 40, knownShort: 20, knownCells: 1, unknownCells: 2, unknownShort: 10, zeroCells: 1, zeroShort: 5 })
  })
  it('통과율이 하나도 없으면 집필 0 이 아니라 전부 모름으로', () => {
    expect(writeTotal([{ band: 'top', type: 'insert', verdict: 'write', needed: 8, have: 0 }], [])).toMatchObject({ texts: 0, knownCells: 0, unknownCells: 1, unknownShort: 8 })
  })
})
