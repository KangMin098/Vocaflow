// apps/web/src/lib/csat/__tests__/vocab-load.test.ts
// B10-1 — 문항별 어휘 부담: 자료 파일은 숫자뿐 · 판정은 수준만 본 위쪽 어림 · 수준을 모르면 판정하지 않는다.

import fs from 'node:fs'
import path from 'node:path'

import { describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))

import { MIN_VOCAB_WORDS, vocabLoadOf, vocabVerdict, type VocabLoad } from '../vocab-load'

const load = (byLevel: number[], unresolved = 0): VocabLoad => ({ total: byLevel.reduce((s, n) => s + n, 0) + unresolved, unresolved, byLevel: [...byLevel, ...new Array(12 - byLevel.length).fill(0)] })

describe('어휘 부담 자료 파일', () => {
  const raw = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../vocab-load-data.json'), 'utf8')) as { levels: number; items: Record<string, unknown[]> }
  it('문항마다 [해시, 전체, 못 찾음, V0…V11] — 숫자뿐이고 합이 맞는다', () => {
    const entries = Object.entries(raw.items)
    expect(entries.length).toBeGreaterThan(1000)
    for (const [id, row] of entries) {
      expect(id).toMatch(/^[A-Z0-9]+#\d+$/)
      expect(row).toHaveLength(3 + raw.levels)
      const [hash, total, unresolved, ...levels] = row as [string, number, number, ...number[]]
      expect(hash).toMatch(/^[0-9a-f]{12}$/)
      for (const n of [total, unresolved, ...levels]) expect(Number.isInteger(n) && n >= 0).toBe(true)
      expect(unresolved + levels.reduce((s, n) => s + n, 0)).toBe(total)
    }
  })
  it('지문 · 낱말 글자가 들어 있지 않다(영어 낱말로 보이는 문자열 없음)', () => {
    const text = fs.readFileSync(path.resolve(__dirname, '../vocab-load-data.json'), 'utf8')
    const strings = text.match(/"[^"]*"/g) ?? []
    const allowed = /^"([A-Z0-9]+#\d+|[0-9a-f]{12}|levels|shape|items|hash|total|unresolved|v0\.\.v11)"$/
    expect(strings.filter((s) => !allowed.test(s))).toEqual([])
  })
  it('vocabLoadOf — 있는 문항은 수로, 없는 문항은 null', () => {
    const id = Object.keys(raw.items)[0]
    const l = vocabLoadOf(id)
    expect(l).not.toBeNull()
    expect(l!.byLevel).toHaveLength(12)
    expect(l!.unresolved + l!.byLevel.reduce((s, n) => s + n, 0)).toBe(l!.total)
    expect(vocabLoadOf('NOPE#1')).toBeNull()
  })
})

describe('vocabVerdict — 이 지문은 어휘부터인가', () => {
  it('자료 없음 · 수준 모름(미진단) · 너무 짧은 지문은 판정하지 않는다', () => {
    expect(vocabVerdict(null, 5)).toEqual({ state: 'unknown', why: 'no_data' })
    expect(vocabVerdict(load([0, 100]), null)).toEqual({ state: 'unknown', why: 'no_level' })
    expect(vocabVerdict(load([0, 100]), 0)).toEqual({ state: 'unknown', why: 'no_level' })
    expect(vocabVerdict(load([0, MIN_VOCAB_WORDS - 1]), 5)).toEqual({ state: 'unknown', why: 'too_short' })
  })
  it('수준 이하 낱말이 90% 에 못 미치면 어휘부터 — 경계 90% 는 어휘부터가 아니다', () => {
    // V1 80 · V5 9 · V8 11 = 100낱말
    const l = load([0, 80, 0, 0, 0, 9, 0, 0, 11])
    expect(vocabVerdict(l, 4)).toEqual({ state: 'vocab_first', known: 80, counted: 100, above: 20 })
    expect(vocabVerdict(l, 5)).toEqual({ state: 'vocab_first', known: 89, counted: 100, above: 11 })
    expect(vocabVerdict(load([0, 80, 0, 0, 0, 10, 0, 0, 10]), 5)).toEqual({ state: 'ok', known: 90, counted: 100, above: 10 })
    expect(vocabVerdict(l, 8)).toMatchObject({ state: 'ok', above: 0 })
  })
  it('사전에서 못 찾은 낱말(고유명사 등)은 분모에서 뺀다', () => {
    expect(vocabVerdict(load([0, 45, 0, 0, 0, 0, 0, 0, 5], 50), 4)).toEqual({ state: 'ok', known: 45, counted: 50, above: 5 })
  })
})
