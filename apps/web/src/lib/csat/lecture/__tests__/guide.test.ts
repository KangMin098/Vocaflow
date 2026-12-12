// apps/web/src/lib/csat/lecture/__tests__/guide.test.ts
//
// 길 강의(학습지도) — 화면에 없는 대상이면 거부 · 문장마다 경계(예상 점수 · 원인 확정 · 효과 우열) · 학습자 값이 없을 때 04 의 대체 문장.
import { describe, expect, it } from 'vitest'

import { koSentences } from '../speakable'
import { guideTargetKeys, lectureL1, lectureL2, lectureL3, lectureL0, lectureL4, lectureL5, lectureL7, type L3Values } from '../guide-scripts'
import { judgmentRoute } from '@/components/csat/goal/v2/judgment-routes'
import { isValidTarget } from '../targets'
import { GUIDE_BOUNDARY, GUIDE_WORDS, validateGuideLecture } from '../validate'
import type { GuideLecture } from '../types'

const BASE: L3Values = { stable: 6, missing: 13, cellId: 'blank-3', cellName: '빈칸 · 함축 추론 · 난도 3', sheets: 3, n: 5, correct: 0, short: false, points: 4, recentCorrect: null }
const PRESENT = (v: L3Values) => ['goal:path', 'goal:rows', `goal:cell:${v.cellId}`, 'goal:points', 'goal:next']

/** 모든 대체 문장 갈래 */
export const L3_VARIANTS: L3Values[] = [
  BASE,
  { ...BASE, missing: 1 },
  { ...BASE, sheets: 1 },
  { ...BASE, short: true, n: 2, correct: 2 },
  { ...BASE, points: null },
  { ...BASE, recentCorrect: 2 },
]

export const sentencesOf = (lec: GuideLecture) => lec.cues.flatMap((c) => c.segments.flatMap((g) => koSentences(g.text)))

describe('길 강의 대상 — 기존 해설 대상과 섞이지 않는다', () => {
  it('guide 키가 있어야만 통과 · 해설 대상 검사는 그대로', () => {
    const set = { analysis: ['head'], anchor: [], useMap: false, guide: ['goal:path'] }
    expect(isValidTarget(set, { kind: 'goal', id: 'path' })).toBe(true)
    expect(isValidTarget(set, { kind: 'goal', id: 'next' })).toBe(false)
    expect(isValidTarget({ analysis: ['head'], anchor: [], useMap: false }, { kind: 'goal', id: 'path' })).toBe(false)
    expect(isValidTarget(set, { kind: 'analysis', id: 'head' })).toBe(true)
  })
})

describe('L3 — 왜 이 자리가 먼저인가', () => {
  it('모든 갈래가 검사를 통과 · 100초 안(읽는 속도 어림은 초당 4음절 — 04 의 52초는 5~6음절 어림)', () => {
    for (const v of L3_VARIANTS) {
      const r = validateGuideLecture(lectureL3(v), PRESENT(v))
      expect(r.issues).toEqual([])
      expect(r.totalSec).toBeLessThanOrEqual(100)
    }
  })
  it('화면에 없는 대상을 가리키면 거부된다(강의 단추를 그리지 않는다)', () => {
    const v = BASE
    for (const drop of PRESENT(v)) {
      const r = validateGuideLecture(lectureL3(v), PRESENT(v).filter((k) => k !== drop))
      expect(r.ok).toBe(false)
      expect(r.issues.some((i) => i.code === 'target')).toBe(true)
    }
  })
  it('세 단계를 차례로 가리키고(응답 → 까닭 → 꼭지) 다음 한 걸음에서 끝난다', () => {
    const keys = lectureL3(BASE).cues.map((c) => `${c.target.kind}:${c.target.id}`)
    expect(keys).toEqual(['goal:path', 'goal:path', 'goal:cell:blank-3', 'goal:rows', 'goal:points', 'goal:next'])
    expect(guideTargetKeys(lectureL3(BASE))).toHaveLength(5)
  })
  it('채운 · 남은 자리 수는 넘긴 수 그대로(길 그림의 수)', () => {
    expect(lectureL3(BASE).cues[0].segments[0].text).toBe('길 나왔죠. 채운 자리 6개, 남은 자리 13개.')
  })
  it('대체 문장 — 04 §5-3 그대로', () => {
    const t = (v: L3Values, i: number) => lectureL3(v).cues[i].segments[0].text
    expect(t({ ...BASE, missing: 1 }, 1)).toContain('한 자리 남았어요.')
    expect(t({ ...BASE, sheets: 1 }, 3)).toContain('지난 시험에서 이 자리 문제가 5개 나왔는데 0개 맞혔어요.')
    expect(t({ ...BASE, short: true, n: 2 }, 3)).toContain('아직 문제를 2개밖에 못 봤어요')
    expect(t({ ...BASE, points: null }, 4)).toContain('시험에서 차지하는 몫이 제일 커')
    expect(lectureL3({ ...BASE, recentCorrect: 2 }).cues[4].segments[0].text).toContain('최근에는 2개 맞혔어요.')
  })
})

describe('L1 — 왜 응답지인가', () => {
  const P = ['goal:head', 'goal:path', 'goal:next']
  it('등급 · 필요 자리 수 있음/없음 모두 통과', () => {
    for (const [g, n] of [[2, 19], [3, null]] as const) expect(validateGuideLecture(lectureL1(g, n), P).issues).toEqual([])
    expect(lectureL1(2, 19).cues[1].segments[0].text).toContain('2등급에 필요한 자리가 19개예요.')
    expect(lectureL1(3, null).cues[1].segments[0].text).toBe('이 등급에 필요한 자리가 정해져 있어요. 이 중에 이미 채운 자리가 있어요.')
  })
  it('등급이 없으면 첫 큐(대체 문장)만 · 「들음」으로 기억하지 않는 앞부분', () => {
    const l = lectureL1(null, null)
    expect(l.cues).toHaveLength(1)
    expect(l.partial).toBe(true)
    expect(l.cues[0].segments[0].text).toBe('몇 등급까지 갈지, 위에서 먼저 골라 봐요.')
    expect(validateGuideLecture(l, P).ok).toBe(true)
  })
  it('끝 큐는 「응답지 넣기」 줄(goal:next)', () => {
    expect(lectureL1(2, 19).cues.at(-1)!.target).toEqual({ kind: 'goal', id: 'next' })
  })
})

describe('L2 — 찍은 건 왜 안 세나', () => {
  it('입력 창(길이 가려짐): 모든 큐가 「찍음」 줄 · 통과 / 길이 보이면 4번 큐는 길', () => {
    expect(validateGuideLecture(lectureL2(), ['sheet:guess']).issues).toEqual([])
    expect(lectureL2(true).cues[3].target).toEqual({ kind: 'goal', id: 'path' })
    expect(validateGuideLecture(lectureL2(true), ['sheet:guess']).ok).toBe(false)
  })
})

describe('L4 — 풀었는데 왜 그대로인가', () => {
  const P = ['lesson:done', 'goal:cell-steps', 'goal:cell-checks', 'goal:next']
  it('점수 있음 · 없음 모두 통과 · 걸음 줄 → 확인 줄 → 길로', () => {
    for (const sc of [{ total: 4, correct: 3 }, null]) expect(validateGuideLecture(lectureL4(sc), P).issues).toEqual([])
    expect(lectureL4(null).cues[0].segments[0].text).toBe('한 꼭지 끝냈어요. 근데 지도 가 보면 그 자리 아직 안 채워져 있을 거예요.')
    expect(lectureL4({ total: 4, correct: 3 }).cues[0].segments[0].text.startsWith('4문제 중에 3개.')).toBe(true)
    expect(lectureL4(null).cues.map((c) => c.target.id)).toEqual(['done', 'done', 'cell-steps', 'cell-checks', 'cell-checks', 'cell-checks', 'next'])
  })
  it('확인 줄이 없으면(자리를 못 찾음) 거부', () => {
    expect(validateGuideLecture(lectureL4(null), P.filter((k) => k !== 'goal:cell-checks')).ok).toBe(false)
  })
})

describe('L0 — 필름 내레이션 자막 큐', () => {
  it('8장면 · 통과 · 얘들아 없음 · 장면이 하나라도 없으면 거부', () => {
    const P = [1, 2, 3, 4, 5, 6, 7, 8].map((n) => `film:scene:${n}`)
    expect(validateGuideLecture(lectureL0(), P).issues).toEqual([])
    expect(lectureL0().cues).toHaveLength(8)
    expect(validateGuideLecture(lectureL0(), P.slice(1)).ok).toBe(false)
  })
})

describe('L5 — 유형별 판단 순서', () => {
  const P = ['lesson:route:1', 'lesson:route:2', 'lesson:route:3']
  it('삽입은 04 그대로(얘들아 뺌) · 모든 판단 순서 유형이 같은 틀로 통과', () => {
    const ins = lectureL5('insert', null)!
    expect(validateGuideLecture(ins, P).issues).toEqual([])
    expect(ins.cues[1].segments[0].text.startsWith('될 때도 있어요. 근데 어색하다는')).toBe(true)
    for (const t of ['refer', 'long_reference', 'order', 'blank', 'implication', 'irrelevant', 'purpose', 'mood', 'content_match', 'claim', 'main_point', 'topic', 'title', 'summary', 'vocab_choice', 'grammar_choice']) {
      const route = judgmentRoute(t)!
      // 원장 판단 걸음이 3보다 적은 유형(R-TOPIC 2걸음)은 화면 단추도 그만큼이라 강의를 내지 않는다(새 문장을 짓지 않는다)
      if (route.detail.length < 3) { expect(lectureL5(t, route), t).toBeNull(); continue }
      const l = lectureL5(t, route)!
      expect(validateGuideLecture(l, P).issues, t).toEqual([])
      expect(l.cues.map((c) => c.segments[0].text)).toEqual(judgmentRoute(t)!.detail)
    }
    expect(lectureL5('x', null)).toBeNull()
    expect(validateGuideLecture(ins, P.slice(0, 2)).ok).toBe(false)
  })
})

describe('L7 —다 채웠는데 왜 아직인가', () => {
  it('연속 두 번 · 연속 조건 없음 모두 통과 · 모두 목적지 줄', () => {
    for (const r of ['two_in_row', null] as const) expect(validateGuideLecture(lectureL7(r), ['goal:dest']).issues).toEqual([])
    expect(lectureL7(null).cues[2].segments[0].text).toBe('둘 다 돼야 내 거예요.')
    expect(validateGuideLecture(lectureL7(null), []).ok).toBe(false)
  })
  it('세 번 연속은 새 문장 없이 목적지 줄의 글을 그대로 읽는다', () => {
    const dest = '◆ 자리는 다 채웠어요. 남은 건 시험 등급 — 세 번 이어서 2등급 이상이 나와야 해요.'
    const l = lectureL7('three_in_row', dest)
    expect(l.cues[2].segments.map((s) => s.text).join('')).toBe(dest)
    expect(validateGuideLecture(l, ['goal:dest']).issues).toEqual([])
  })
})

describe('경계 검사 자체 — 단정 꼴은 잡고 부정 꼴은 놓아준다', () => {
  const hit = (s: string) => GUIDE_BOUNDARY.filter((b) => b.re.test(s)).map((b) => b.code)
  it('잡는다', () => {
    expect(hit('이걸 하면 점수가 오를 거예요.')).toContain('score-promise')
    expect(hit('등급이 올라요.')).toContain('score-promise')
    expect(hit('이 선지 때문에 틀렸어요.')).toContain('cause-claim')
    expect(hit('이 방법이 더 좋아요.')).toContain('effect-rank')
    expect(hit('이 교재가 효과가 더 커요.')).toContain('effect-rank')
  })
  it('놓아준다', () => {
    expect(hit('4점 오른다는 얘기가 아니에요.')).toEqual([])
    expect(hit('점수가 오른다는 얘기가 아니에요.')).toEqual([])
    expect(hit('뭐가 더 좋다고 내가 정해 줄 수 없어요.')).toEqual([])
  })
  it('화면 낱말 — 「얘들아」 · 「칸」 · 지시문 낱말', () => {
    for (const w of ['얘들아', '칸', '엔진', '여유 판', '필수', '묶음']) expect(GUIDE_WORDS.test(`여기 ${w} 봐요`)).toBe(true)
    const bad = lectureL3(BASE)
    bad.cues[0].segments[0].text = '근데 얘들아, 길 나왔죠.'
    expect(validateGuideLecture(bad, PRESENT(BASE)).issues.map((i) => i.code)).toContain('words')
  })
})
