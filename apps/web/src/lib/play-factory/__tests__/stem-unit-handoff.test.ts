// apps/web/src/lib/play-factory/__tests__/stem-unit-handoff.test.ts
// 계약 판 6(탐험 유닛) 견본 — readStemUnit 으로 읽히고, 앞 판 견본은 그대로 읽힌다.
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { BUNDLE_SCHEMA, type PlayBookBundleElements } from '../book-bundle'
import { readPremeet } from '../story-words'
import { EXPLORATION_STEPS, readStemUnit, unitPublishGate } from '../stem'

const DIR = path.resolve(__dirname, '../__fixtures__/handoff')
const read = (n: string) => JSON.parse(fs.readFileSync(path.join(DIR, `${n}.json`), 'utf8'))

describe('계약 판 6 — 탐험 유닛 견본', () => {
  const fx = read('exploration-unit') as { bookId: string; curation_metadata: unknown }
  const u = readStemUnit(fx.curation_metadata)

  it('readStemUnit 으로 읽힌다 · 다섯 걸음 · 보호자 칸', () => {
    expect(u).not.toBeNull()
    expect(u!.centerBook.id).toBe(fx.bookId)
    expect(u!.version).toBe(1)
    for (const k of EXPLORATION_STEPS) expect(typeof u!.steps[k]?.en).toBe('string')
    expect(u!.parent.questionsKo).toHaveLength(2)
    for (const k of ['learnKo', 'homeTryKo', 'materialsKo', 'findAtHomeKo', 'misconceptionKo'] as const) expect(u!.parent[k]).toBeTruthy()
    expect(u!.loop.estimate_scored).toBe(false)
  })
  it('AI 검수뿐이라 운영 관문은 막는다(개발 확인 전용) · 계정 id(editors) 없음', () => {
    expect(u!.reviews!.every((r) => r.reviewer_kind === 'ai_review')).toBe(true)
    expect(unitPublishGate({ unit: u!, rightsOk: true, similarity: { score: 0, ok: true, flagged: [] } }).ok).toBe(false)
    expect(u!.editors).toBeUndefined()
  })
  it('앞 판 견본(꾸러미)은 그대로 읽힌다', () => {
    for (const n of ['find-count', 'sort-pattern', 'compare-order']) {
      const f = read(n) as { elements: PlayBookBundleElements }
      expect(f.elements.schema).toBe(BUNDLE_SCHEMA)
      expect(readPremeet(f.elements)).toEqual({ words: [], names: [] })
      expect(readStemUnit(f.elements)).toBeNull()
    }
  })
})
