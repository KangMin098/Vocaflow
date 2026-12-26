// apps/web/src/lib/csat/method/__tests__/lure-names.test.ts
//
// 함정 이름 한 벌 — 6벌의 옛 체계가 모두 원장 오답 갈래로만 읽힌다(INBOX 18:15 ⓑ#7).
import { describe, expect, it } from 'vitest'

import table from '../ledger/lure-names.json'
import ledger from '../ledger/criteria.json'
import sayTable from '../lure-say.json'
import { LURE_BRANCHES, lureBranchOf, lureName, lureKeysOf, trapLabel, lureAsk, lureAskAny, lureSay } from '../lure-names'
import { RAW_TRAPS, TRAPS } from '../../trap-atlas'
import { POSITION_TRAPS, PROPOSITION_TRAPS } from '../../understanding-check'
import { TRAP_FAMILY_NAME } from '../../diagnosis/labels'

describe('함정 이름 한 벌', () => {
  it('대응표의 값은 모두 갈래 목록 안이다(또는 null = 함정 아님)', () => {
    for (const [sys, map] of Object.entries(table.systems)) {
      for (const [k, v] of Object.entries(map)) if (v !== null) expect(LURE_BRANCHES, `${sys}.${k}`).toContain(v)
    }
  })

  it('갈래 이름은 원장 lure_questions.group 에 있거나, 거르는 물음과 함께 따로 올린 이름이다(기타 제외)', () => {
    const groups = new Set(Object.values(ledger.types as Record<string, { lure_questions?: { group?: string }[] }>).flatMap((t) => (t.lure_questions ?? []).map((q) => q.group)))
    const added = Object.keys(table.added)
    for (const b of LURE_BRANCHES) if (b !== '기타') expect(groups.has(b) || added.includes(b), b).toBe(true)
    for (const b of added) {
      expect(LURE_BRANCHES).toContain(b)
      expect(groups.has(b), `${b} — 원장에 생겼으면 added 에서 지운다`).toBe(false)
      expect(lureAskAny(b)).toMatch(/\?$/)
    }
  })

  it('갈래마다 부르는 말이 있고 서로 다르다', () => {
    for (const b of LURE_BRANCHES) expect(Object.keys(sayTable.say), b).toContain(b)
    const says = LURE_BRANCHES.map(lureSay)
    expect(new Set(says).size).toBe(says.length)
  })

  it('구운 오답 지도의 이름은 이미 갈래다 — 굽는 쪽이 화면과 같은 순서(overlay → DB → 갈래)로 읽는다', () => {
    expect(lureKeysOf('atlas').length).toBeGreaterThan(0)
    for (const t of RAW_TRAPS) expect(LURE_BRANCHES, t.key).toContain(t.key)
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
    expect(lureName('범위 과소')).toBe('전체를 부분으로 줄이기')
    expect(lureName('범위 과대')).toBe('부분을 전체로 올리기')
    expect(lureBranchOf('diagnosis', 'C7')).toBe('지문 밖에서 끌어오기')
    expect(lureBranchOf('inquiry', 'paraphrase')).toBeNull()
    expect(lureName('한 성분 바꾸기')).toBe('한 성분 바꾸기')
    expect(lureName('지문에 없는 개념')).toBe('없는 서술 얹기')
    // 뒤에 괄호 설명이 붙어도 같은 이름이다
    expect(lureName('지시어 선행사 절단 (this area)')).toBe(lureName('지시어 선행사 절단'))
    expect(trapLabel('처음 보는 자유 이름 (설명)')).toBe('기타')
    expect(trapLabel('처음 보는 자유 이름')).toBe('기타')
    expect(trapLabel(null)).toBeNull()
    expect(lureAsk('R-PURPOSE', '한 성분 바꾸기')).toMatch(/\?$/)
  })
})
