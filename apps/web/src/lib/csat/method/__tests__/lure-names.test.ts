// apps/web/src/lib/csat/method/__tests__/lure-names.test.ts
//
// 함정 이름 한 벌 — 6벌의 옛 체계가 모두 원장 오답 갈래로만 읽힌다(INBOX 18:15 ⓑ#7).
import { describe, expect, it } from 'vitest'

import table from '../ledger/lure-names.json'
import ledger from '../ledger/criteria.json'
import { LURE_BRANCHES, lureBranchOf, lureName, lureKeysOf, trapLabel, lureAsk } from '../lure-names'
import { RAW_TRAPS, TRAPS } from '../../trap-atlas'
import { POSITION_TRAPS, PROPOSITION_TRAPS } from '../../understanding-check'
import { TRAP_FAMILY_NAME } from '../../diagnosis/labels'

describe('함정 이름 한 벌', () => {
  it('대응표의 값은 모두 갈래 목록 안이다(또는 null = 함정 아님)', () => {
    for (const [sys, map] of Object.entries(table.systems)) {
      for (const [k, v] of Object.entries(map)) if (v !== null) expect(LURE_BRANCHES, `${sys}.${k}`).toContain(v)
    }
  })

  it('갈래 이름은 원장 lure_questions.group 에 있는 이름이다(기타 제외)', () => {
    const groups = new Set(Object.values(ledger.types as Record<string, { lure_questions?: { group?: string }[] }>).flatMap((t) => (t.lure_questions ?? []).map((q) => q.group)))
    for (const b of LURE_BRANCHES) if (b !== '기타') expect(groups.has(b), b).toBe(true)
  })

  it('atlas 의 옛 이름은 빠짐없이 대응표에 있다', () => {
    const keys = new Set(lureKeysOf('atlas'))
    for (const t of RAW_TRAPS) expect(keys.has(t.key), t.key).toBe(true)
  })

  it('화면이 읽는 이름 — 오답 지도 · 이해 확인 · 진단은 모두 갈래', () => {
    for (const t of TRAPS) expect(LURE_BRANCHES).toContain(t.key)
    for (const t of [...PROPOSITION_TRAPS, ...POSITION_TRAPS]) expect(LURE_BRANCHES).toContain(t)
    for (const v of Object.values(TRAP_FAMILY_NAME)) expect(LURE_BRANCHES).toContain(v.admin)
  })

  it('갈래로 합쳐도 오답 총수는 그대로', () => {
    expect(TRAPS.reduce((a, t) => a + t.n, 0)).toBe(RAW_TRAPS.reduce((a, t) => a + t.n, 0))
  })

  it('읽기 — 옛 이름 · 코드 · 갈래 · 모르는 이름', () => {
    expect(lureName('반대 진술')).toBe('방향·극성 뒤집기')
    expect(lureBranchOf('diagnosis', 'C7')).toBe('지문 밖에서 끌어오기')
    expect(lureBranchOf('inquiry', 'paraphrase')).toBeNull()
    expect(lureName('한 성분 바꾸기')).toBe('한 성분 바꾸기')
    expect(trapLabel('처음 보는 자유 이름')).toBe('기타')
    expect(trapLabel(null)).toBeNull()
    expect(lureAsk('R-PURPOSE', '한 성분 바꾸기')).toMatch(/\?$/)
  })
})
