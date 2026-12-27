// apps/web/src/lib/play-factory/__tests__/contract-v8.test.ts
// 계약 판 8 — word_count·series(해시 제외)·unit_precheck(정답은 화면에 없음).
import { describe, expect, it } from 'vitest'
import findCount from '../__fixtures__/handoff/find-count.json'
import { bundleSha256 } from '../book-bundle-hash'
import { readSeries, readWordCount, type PlayBookBundleElements } from '../book-bundle'
import { checkUnitPrecheck, judgePrecheckItem, precheckForScreen, precheckPassed, readUnitPrecheckBundle, type PrecheckMedia, type UnitPrecheck } from '../unit-precheck'

const base = (() => { const { _handoff, ...e } = findCount as Record<string, unknown>; void _handoff; return e as unknown as PlayBookBundleElements })()

describe('판 8 word_count · series', () => {
  it('더해도 해시가 그대로다(옛 해시·검수 결속 보존)', () => {
    const before = bundleSha256(base)
    const after = bundleSha256({ ...base, word_count: 41, word_count_basis: { method: 'pages@1', pages: 8, excluded: [], counts: [41, 41], counted_at: '2026-12-21' }, series: { id: 'hero:lucky', kind: 'hero', order: 2, name: 'Lucky', judged: [] } })
    expect(after).toBe(before)
  })
  it('다른 칸이 바뀌면 해시가 바뀐다', () => {
    expect(bundleSha256({ ...base, words: ['cat'] })).not.toBe(bundleSha256(base))
  })
  it('읽기는 너그럽다 — 모양이 아니면 null', () => {
    expect(readWordCount({ word_count: 12 })).toBe(12)
    expect(readWordCount({ word_count: -1 })).toBeNull()
    expect(readWordCount({ word_count: 1.5 })).toBeNull()
    expect(readWordCount(base)).toBeNull()
    expect(readSeries({ series: { id: 'author:x', kind: 'author', order: 1, name: 'X' } })?.judged).toEqual([])
    expect(readSeries({ series: { id: 'x', kind: 'pal', order: 1, name: 'X' } })).toBeNull()
    expect(readSeries({ series: { id: 'x', kind: 'hero', order: 0, name: 'X' } })).toBeNull()
  })
})

const unit: UnitPrecheck = {
  unit_id: 'i2-l10-u1',
  items: [
    { kind: 'listen_pick', word: 'jam', options: ['jam', 'jim', 'ham'], answer: 0 },
    { kind: 'read_pick', word: 'pan', options: ['pin', 'pan', 'pen'], answer: 1 },
    { kind: 'listen_pick', word: 'tag', options: ['tug', 'bag', 'tag'], answer: 2 },
    { kind: 'listen_pick', word: 'rat', options: ['rat', 'rot', 'mat'], answer: 0 },
    { kind: 'listen_pick', word: 'lap', options: ['lip', 'lap', 'cap'], answer: 1 },
  ],
}
const media: PrecheckMedia = {
  itemAudio: (u, n) => `/api/play/precheck/${u}/${n}/audio`,
  optionMedia: (u, n, i) => ({ audio: `/api/play/precheck/${u}/${n}/option/${i}` }),
}

describe('판 8 unit_precheck', () => {
  it('모양이 맞으면 막힘 없음, 가르친 낱말은 막는다', () => {
    expect(checkUnitPrecheck(unit)).toEqual([])
    expect(checkUnitPrecheck(unit, new Set(['pan']))).toEqual(['word.taught:2:pan'])
  })
  it('정답이 둘이거나 정답 위치가 낱말과 다르면 막는다', () => {
    const bad: UnitPrecheck = { ...unit, items: unit.items.map((it, i) => i === 0 ? { ...it, answer: 1 } : i === 1 ? { ...it, options: ['pan', 'pan', 'pen'] } : it) }
    const issues = checkUnitPrecheck(bad)
    expect(issues).toContain('answer.not_word:1')
    expect(issues).toContain('options.duplicate:2')
  })
  it('화면 값에 정답·들을 낱말이 없다', () => {
    const s = precheckForScreen(unit, media)!
    const json = JSON.stringify(s)
    expect(json).not.toMatch(/answer/)
    for (const it of s.items) if (it.kind === 'listen_pick') expect(it.text).toBeUndefined()
    // read_pick 보기는 글자를 싣지 않는다
    expect(s.items[1].options.every((o) => o.text === undefined)).toBe(true)
    // listen_pick 들을 낱말(jam)은 문항 소리 주소에 없다
    expect(s.items[0].audio).not.toContain('jam')
  })
  it('소리 주소에 낱말이 드러나거나 없으면 띄우지 않는다', () => {
    expect(precheckForScreen(unit, { ...media, itemAudio: (u, n) => n === 1 ? '/kids/media/voice-g1/word/jam.wav' : `/x/${n}` })).toBeNull()
    expect(precheckForScreen(unit, { ...media, itemAudio: () => null })).toBeNull()
    expect(precheckForScreen(unit, { ...media, optionMedia: () => null })).toBeNull()
  })
  it('다섯 중 다섯 첫 응답만 「아는 유닛」', () => {
    expect(judgePrecheckItem(unit, 2, 1)).toBe(true)
    expect(precheckPassed(unit, [0, 1, 2, 0, 1])).toBe(true)
    expect(precheckPassed(unit, [0, 1, 2, 0, 0])).toBe(false)
    expect(precheckPassed(unit, [0, 1, 2, 0])).toBe(false)
  })
  it('묶음 읽기 — release 모르면 prod', () => {
    expect(readUnitPrecheckBundle({ schema: 'vocaflow/play-unit-precheck@1', revision: 1, units: [unit] })?.release).toBe('prod')
    expect(readUnitPrecheckBundle({ schema: 'x', units: [] })).toBeNull()
  })
})
