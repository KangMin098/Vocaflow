// apps/web/src/lib/csat/method/__tests__/roots-transfer.test.ts
//
// 뿌리 화면 · 전이 연결(INBOX 2026-12-06 18:15 ⓑ #6) — 빌드본 꼴 · 연결 규칙 · 정답 누설 0.
import { describe, expect, it } from 'vitest'

import rootsBuilt from '../ledger/roots.json'
import transferBuilt from '../ledger/transfer.json'
import { ACTIVE_LEDGER, getCriteria } from '../ledger'
import { ROOTS, linkOf, parseRoots, typesOfRoot } from '../roots'
import { parseTransfer, transferFor } from '../transfer'
import { getBundle } from '../../bundles/load'

const HOLDOUT = ['2026', 'M2706', 'M2609', '2019', 'M2106']

describe('뿌리 빌드본', () => {
  it('뿌리 넷 · 원장 유형 모두 본 뿌리가 있다', () => {
    expect(ROOTS.roots.map((r) => r.id)).toEqual(['R1', 'R2', 'R3', 'R4'])
    expect(Object.keys(ROOTS.types).sort()).toEqual(Object.keys(ACTIVE_LEDGER!.types).sort())
  })

  it('M2 와 같게 잇는다 — 순서는 R3 본 · R2 낌, 어휘는 R2 본, 안내문은 R4 만', () => {
    expect(linkOf('R-ORDER', 'R3')).toBe('home')
    expect(linkOf('R-ORDER', 'R2')).toBe('also')
    expect(linkOf('R-VOCAB', 'R2')).toBe('home')
    expect(linkOf('R-NOTICE', 'R4')).toBe('home')
    expect(linkOf('R-NOTICE', 'R1')).toBe('none')
    expect(linkOf('R-NOTICE', null)).toBeNull()
    const r2 = typesOfRoot('R2')
    // R2 는 가로축 — 다른 뿌리 안에 끼는 유형이 본 유형보다 많다
    expect(r2.also.length).toBeGreaterThan(r2.home.length)
    expect(typesOfRoot('R4', ROOTS, new Set(['R-NOTICE', 'R-BLANK']))).toEqual({ home: ['R-NOTICE'], also: [] })
  })

  it('학습자 칸에 수치 · 문항 id 가 없다', () => {
    expect(JSON.stringify(rootsBuilt.roots)).not.toMatch(/\d{4}#\d+|\d+\s*\/\s*\d+|%|받침|반례/)
  })

  it('꼴이 틀리면 빈 값', () => {
    expect(parseRoots(null).roots).toEqual([])
    expect(parseRoots({ roots: [{ id: 'R1', name: 'a', act: 'b' }], types: {} }).roots).toEqual([])
  })
})

describe('전이 빌드본', () => {
  const map = parseTransfer(transferBuilt)

  it('모든 연결이 같은 유형 · 다른 회차(또는 같은 유형 묶음)이고 정답 칸이 없다', () => {
    expect(Object.keys(map).length).toBeGreaterThan(300)
    // 빌드본의 모든 항목이 해석된다(꼴이 틀려 조용히 빠지는 연결 0)
    expect(Object.keys(map).length).toBe(Object.keys(transferBuilt.items).length)
    for (const [from, e] of Object.entries(map)) {
      if (e.to) {
        expect(e.to.split('#')[0]).not.toBe(from.split('#')[0])
        if (map[e.to]) expect(map[e.to].type).toBe(e.type)
      } else {
        const b = getBundle(e.bundle!)
        expect(b, `${from} → ${e.bundle}`).not.toBeNull()
        expect(b!.typeId).toBe(e.type)
      }
    }
    expect(JSON.stringify(transferBuilt.items)).not.toMatch(/answer|correct|정답|choice|option/i)
    for (const v of Object.values(transferBuilt.items as Record<string, object>)) {
      const keys = Object.keys(v).sort()
      expect([['lure', 'step', 'to', 'type'], ['bundle', 'lure', 'step', 'type']]).toContainEqual(keys)
    }
  })

  it('짝 없는 13문항(INBOX 19:00 ⓐ)도 모두 이어진다 — 같은 걸음 문항 10 · 묶음 3', () => {
    const near = ['2014B#36', '2015#23', '2017#20', 'M1809#42', 'M2109#23', 'M2309#22', 'M2309#24', 'M2506#44', 'M2509#22', 'M2606#21']
    for (const id of near) {
      expect(map[id]?.to, id).toBeTruthy()
      const to = map[id].to!
      // 같은 유형 · 같은 굵은 걸음
      if (map[to]) {
        expect(map[to].type).toBe(map[id].type)
        expect(map[to].step).toBe(map[id].step)
      }
    }
    expect(map['2014A#42']).toMatchObject({ bundle: 'xblank-01', type: 'X-BLANK' })
    expect(map['2025#21']).toMatchObject({ bundle: 'imply-02', type: 'R-IMPLY' })
    expect(map['2025#36']).toMatchObject({ bundle: 'order-02', type: 'R-ORDER' })
    const got = transferFor('2025#21', 'R-IMPLY')
    expect(got).toMatchObject({ to: null, bundle: 'imply-02' })
  })

  it('1차 holdout 회차는 출발 · 도착에 없다(자료 밖)', () => {
    for (const [from, e] of Object.entries(map)) {
      expect(HOLDOUT).not.toContain(from.split('#')[0])
      if (e.to) expect(HOLDOUT).not.toContain(e.to.split('#')[0])
    }
  })

  it('transferFor 는 원장 걸음 · 물음 글을 순번으로 읽고, 유형이 다르면 null', () => {
    const [from, e] = Object.entries(map)[0]
    const got = transferFor(from, e.type)
    expect(got).not.toBeNull()
    expect(got!.to).toBe(e.to)
    const c = getCriteria(e.type)!
    expect(got!.step).toBe(c.method[e.step].step)
    expect(got!.ask).toBe(c.lure_questions[e.lure].ask)
    expect(got!.root).toBe(ROOTS.types[e.type].home)
    expect(transferFor(from, e.type === 'R-NOTICE' ? 'R-BLANK' : 'R-NOTICE')).toBeNull()
    expect(transferFor('2026#31', 'R-BLANK')).toBeNull()
    expect(transferFor(from, null)).toBeNull()
  })

  it('같은 회차로 가는 연결 · 틀린 id 는 걸러진다', () => {
    const bad = parseTransfer({
      items: {
        '2015#18': { to: '2015#19', type: 'R-GIST', step: 0, lure: 0 },
        x: { to: '2016#1', type: 'R-GIST', step: 0, lure: 0 },
        '2015#20': { bundle: 'Not a bundle', type: 'R-GIST', step: 0, lure: 0 },
      },
    })
    expect(bad).toEqual({})
    expect(parseTransfer({ items: { '2015#20': { bundle: 'gist-01', type: 'R-GIST', step: 0, lure: 0 } } })).toEqual({
      '2015#20': { bundle: 'gist-01', type: 'R-GIST', step: 0, lure: 0 },
    })
  })
})
