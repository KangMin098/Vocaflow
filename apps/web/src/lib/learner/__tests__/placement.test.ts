// apps/web/src/lib/learner/__tests__/placement.test.ts
import { describe, expect, it } from 'vitest'

import {
  applyExcerptVerdict,
  excerptLevelFor,
  guardianPlacement,
  nextPlacementStep,
  parsePlacementDraft,
  startHypothesis,
  usesGuardianCheck,
  type PlacementAnswer,
  type PlacementItem,
} from '../placement'

// 실제 base_v_level 은행 모양(2026-12-05 실측): V1·V2 5문항, V3~V8 4, V9 3, V10 2, V11 1
const COUNTS: Record<number, number> = { 1: 5, 2: 5, 3: 4, 4: 4, 5: 4, 6: 4, 7: 4, 8: 4, 9: 3, 10: 2, 11: 1 }
const ITEMS: PlacementItem[] = Object.entries(COUNTS).flatMap(([l, n]) =>
  Array.from({ length: n }, (_, i) => ({
    id: `00000000-0000-0000-0000-${String(Number(l) * 100 + i).padStart(12, '0')}`,
    word: `w${l}_${i}`,
    level: Number(l),
  })),
)

/** 「이 칸까지 다 안다」 학습자로 끝까지 진행 */
function run(start: number, knowsUpTo: number) {
  const answers: PlacementAnswer[] = []
  for (let i = 0; i < 200; i++) {
    const s = nextPlacementStep(ITEMS, answers, start)
    if (s.kind === 'done') return { level: s.level, asked: answers.length }
    answers.push({ id: s.item.id, level: s.item.level, knew: s.item.level <= knowsUpTo })
  }
  throw new Error('끝나지 않음')
}

describe('시작 칸 가설', () => {
  it('구간·학년별 기본 / 영어유치원 경로', () => {
    expect(startHypothesis({ band: 'elementary', grade: 'e1' }, 'basic')).toBe(1)
    expect(startHypothesis({ band: 'elementary', grade: 'e1' }, 'advanced')).toBe(3)
    expect(startHypothesis({ band: 'elementary', grade: 'e5' }, 'basic')).toBe(3)
    expect(startHypothesis({ band: 'middle', grade: 'm2' }, 'basic')).toBe(5)
    expect(startHypothesis({ band: 'high', grade: 'h1' }, 'basic')).toBe(6)
    expect(startHypothesis({ band: 'high', grade: 'h1' }, 'advanced')).toBe(8)
    expect(startHypothesis({ band: 'preschool', age: 5 }, 'basic')).toBe(0)
    expect(startHypothesis({ band: 'general', use: 'work' }, 'basic')).toBe(7)
  })
  it('영어유치원 경로는 기본 경로보다 낮지 않다', () => {
    for (const g of ['e1', 'e2', 'e3', 'e4', 'e5', 'e6', 'm1', 'm2', 'm3', 'h1', 'h2', 'h3', 'n_su'] as const) {
      const band = g.startsWith('e') ? 'elementary' : g.startsWith('m') ? 'middle' : 'high'
      expect(startHypothesis({ band, grade: g }, 'advanced')).toBeGreaterThanOrEqual(
        startHypothesis({ band, grade: g }, 'basic'),
      )
    }
  })
})

describe('적응형 낱말 확인 — 위로 상한 없음', () => {
  it('초1 가설(V1)에서 시작해도 V8 까지 오른다', () => {
    const r = run(1, 8)
    expect(r.level).toBe(8)
  })
  it('전부 알면 은행 맨 위 칸(V11)까지', () => {
    expect(run(1, 11).level).toBe(11)
  })
  it('가설보다 낮으면 내려간다', () => {
    expect(run(6, 3).level).toBe(3)
  })
  it('가장 낮은 칸도 모르면 V0', () => {
    expect(run(2, 0).level).toBe(0)
  })
  it('가설 근처면 문항이 적다', () => {
    const r = run(5, 5)
    expect(r.level).toBe(5)
    expect(r.asked).toBeLessThanOrEqual(20)
  })
  it('같은 문항을 두 번 묻지 않는다', () => {
    const answers: PlacementAnswer[] = []
    for (let i = 0; i < 100; i++) {
      const s = nextPlacementStep(ITEMS, answers, 4)
      if (s.kind === 'done') break
      expect(answers.some((a) => a.id === s.item.id)).toBe(false)
      answers.push({ id: s.item.id, level: s.item.level, knew: s.item.level <= 6 && i % 5 !== 3 })
    }
  })
})

describe('내림 견고성', () => {
  /** 응답 함수로 끝까지 진행 */
  function runWith(start: number, knew: (item: PlacementItem, i: number) => boolean) {
    const answers: PlacementAnswer[] = []
    for (let i = 0; i < 200; i++) {
      const s = nextPlacementStep(ITEMS, answers, start)
      if (s.kind === 'done') return { level: s.level, answers }
      answers.push({ id: s.item.id, level: s.item.level, knew: knew(s.item, i) })
    }
    throw new Error('끝나지 않음')
  }
  it('번갈아 답하면(고1 가설 V6) 가설±1, V0 이 아니다', () => {
    const h = startHypothesis({ band: 'high', grade: 'h1' }, 'basic')
    for (const first of [true, false]) {
      const r = runWith(h, (_, i) => (i % 2 === 0) === first)
      expect(Math.abs(r.level - h)).toBeLessThanOrEqual(1)
    }
  })
  it('첫 낱말 하나 「몰라요」로 칸이 판정되지 않는다', () => {
    const answers: PlacementAnswer[] = []
    const s = nextPlacementStep(ITEMS, answers, 1)
    expect(s.kind).toBe('ask')
    if (s.kind !== 'ask') return
    answers.push({ id: s.item.id, level: s.item.level, knew: false })
    expect(nextPlacementStep(ITEMS, answers, 1).kind).toBe('ask')
  })
  it('V1 기능어 하나만 모르고 나머지는 알면 V0 으로 떨어지지 않는다', () => {
    const r = runWith(1, (it, i) => (i === 0 ? false : it.level <= 4))
    expect(r.level).toBeGreaterThanOrEqual(3)
  })
  it('칸마다 최소 3문항(칸 문항이 더 적으면 그 수)을 물은 뒤에만 판정', () => {
    const r = runWith(6, (it) => it.level <= 3)
    const byLevel = new Map<number, number>()
    for (const a of r.answers) byLevel.set(a.level, (byLevel.get(a.level) ?? 0) + 1)
    for (const [, n] of byLevel) expect(n).toBeGreaterThanOrEqual(3)
  })
  it('실패 한 번에 두 칸 이상 내리지 않는다 — 아래 칸 문항이 없으면 그 칸에서 멈춤', () => {
    const gap = ITEMS.filter((i) => i.level !== 5)
    const answers: PlacementAnswer[] = []
    for (let i = 0; i < 50; i++) {
      const s = nextPlacementStep(gap, answers, 6)
      if (s.kind === 'done') {
        expect(s.level).toBe(5)
        return
      }
      answers.push({ id: s.item.id, level: s.item.level, knew: false })
    }
    throw new Error('끝나지 않음')
  })
})

describe('미취학 보호자 체크', () => {
  it('미취학만 체크 경로', () => {
    expect(usesGuardianCheck('preschool')).toBe(true)
    expect(usesGuardianCheck('elementary')).toBe(false)
  })
  it('넷 이상이면 V1, 아니면 V0', () => {
    expect(guardianPlacement([])).toBe(0)
    expect(guardianPlacement(['alphabet_names', 'letter_sounds', 'first_words'])).toBe(0)
    expect(guardianPlacement(['alphabet_names', 'letter_sounds', 'first_words', 'echo_line'])).toBe(1)
    expect(guardianPlacement(['alphabet_names', 'alphabet_names', 'alphabet_names', 'alphabet_names'])).toBe(0)
  })
})

describe('확인 토막', () => {
  it('벅차면 한 칸 내림, 0 아래로는 안 내림', () => {
    expect(applyExcerptVerdict(5, 'hard')).toBe(4)
    expect(applyExcerptVerdict(5, 'readable')).toBe(5)
    expect(applyExcerptVerdict(0, 'hard')).toBe(0)
  })
  it('토막 칸 고르기 — 같은 칸 → 아래 → 위', () => {
    expect(excerptLevelFor(4, [2, 4, 6])).toBe(4)
    expect(excerptLevelFor(5, [2, 4, 6])).toBe(4)
    expect(excerptLevelFor(1, [3, 6])).toBe(3)
    expect(excerptLevelFor(1, [])).toBeNull()
  })
})

describe('이어 받기 초안 검사', () => {
  const ok = {
    v: 1, band: 'elementary', path: 'basic', hypothesis: 2, measured: 5, final: 4, excerpt: 'hard', guardian: false,
    answers: [{ id: ITEMS[0]!.id, level: 1, knew: true }],
  }
  it('정상 초안', () => {
    expect(parsePlacementDraft(ok)?.final).toBe(4)
  })
  it('벅참보다 더 내린 최종 칸은 거부', () => {
    expect(parsePlacementDraft({ ...ok, final: 2 })).toBeNull()
  })
  it('모양이 틀리면 거부', () => {
    expect(parsePlacementDraft({ ...ok, band: 'x' })).toBeNull()
    expect(parsePlacementDraft({ ...ok, answers: [{ id: 'nope', level: 1, knew: true }] })).toBeNull()
    expect(parsePlacementDraft(null)).toBeNull()
  })
})
