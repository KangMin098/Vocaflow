// apps/web/src/lib/csat/diagnosis/engine/__tests__/suspect-exclusion-guard.test.ts
// R0 갭 #7(VG-L3-A1-02) — 반례 가드: 의심(suspicious) · 제외(excluded_pending_review) 기록과 비독립 시도(도움 · 시각 불확실 ·
// 해설 뒤 · 도움 수준 미기록)만 있으면 **확정 진단은 0** 이다. 엔진(rule-v1) · 학습 지도 As-Is · 원인 확실성(causeOf) 세 층을 기존 코드 그대로 건다.
// 시각은 고정값만(시계를 읽지 않는다).

import { describe, expect, it } from 'vitest'

import type { FindAttemptRow } from '@/lib/knowledge/find-outcome'

import { asIsMap, type AsIsInput, type AsIsSession, type AxisProxyState } from '../../../map/v4/as-is'
import { DOMAINS, type Domain } from '../../../map/v4/definition'
import { causeOf } from '../../../map/v4/plan'
import { recordQuality } from '../record-quality'
import { diagnose } from '../rule-v1'
import type { EngineInput, EngineSettings, ExamMeta, ItemMeta, KeyRow, ResponseIn, SessionIn } from '../types'

const NOW = new Date('2026-10-01T00:00:00Z')
const SETTINGS: EngineSettings = {
  grade_cuts: [90, 80, 70, 60, 50, 40, 30, 20],
  half_life_days: 60,
  credit: { sure: 1, unsure: 0.7, guess: 0.3, timeout: 0.3 },
  retake_weight: 0.5,
  min_observations: 5,
  listening: { attribute: 'A7', weight: 2 },
  trap: { min_exposure: 5, vulnerable_ratio: 0.3 },
  habits: {
    time_collapse: { from_no: 41, to_no: 45, ratio: 1.5, timeout_count: 2 },
    guessing: { guess_ratio: 0.15, easy_error_rate: 0.2, easy_wrong_count: 2 },
    word_reuse: { family: 'C1', ratio: 0.4 },
    cutline_90: { sessions: 3, lo: 86, hi: 93 },
    ebs: { gap: 0.2 },
    listening: { to_no: 17, wrong_count: 2, consecutive: 2 },
  },
  reference_exam: null,
  scenario_exams: { hard: null, normal: null, easy: null },
  confidence: { high: { exams: 4, responses: 150 }, medium: { exams: 2, responses: 60 } },
  recommend: { weak_attributes: 2, vulnerable_traps: 1, max_lines: 3 },
  diagnostic_test: { size: 20 },
}
/** 정답 = 문항 번호 % 5 + 1 — 같은 번호만 고르면 대부분 틀린다(약점 · 함정 · 습관이 「나올 법한」 반례) */
const KEY: KeyRow[] = Array.from({ length: 45 }, (_, i) => ({ no: i + 1, answers: [(i % 5) + 1], points: 2 }))
function exam(id: string): ExamMeta {
  const items: Record<number, ItemMeta> = {}
  for (let no = 18; no <= 45; no++) items[no] = { itemId: `${id}#${no}`, examId: id, no, errorRate: 0.05, ebsLinked: null, attributes: { A3: 2, A4: 1 }, optionTraps: { 1: 'C1', 2: 'C2' } }
  return { id, ready: true, key: KEY, items }
}
/** 번호 고르기 규칙 → 응답(정오는 정답표로) */
function responses(pick: (no: number) => number, confidence: ResponseIn['confidence'] = 'guess'): ResponseIn[] {
  return KEY.map((k) => {
    const chosen = pick(k.no)
    return { itemNo: k.no, itemId: null, chosen, isCorrect: chosen === k.answers[0], confidence }
  })
}
const session = (id: string, examId: string, takenAt: string, rs: ResponseIn[]): SessionIn => ({ id, examId, mode: 'live', takenAt, rawScore: rs.filter((r) => r.isCorrect).length * 2, responses: rs })
/** 전부 1번 → excluded_pending_review */
const ALL_ONE = responses(() => 1)
/** 1번이 43/45(≥90%) · 다른 번호 섞임 → suspicious */
const DOMINANT = responses((no) => (no === 10 || no === 30 ? 3 : 1))
/** 번호가 고르게 섞인 오답 위주 → trusted(대조군) */
const MIXED = responses((no) => ((no + 2) % 5) + 1)
const input = (sessions: SessionIn[]): EngineInput => ({ now: NOW, settings: SETTINGS, sessions, exams: { X: exam('X'), Y: exam('Y'), Z: exam('Z') }, items: {}, trapFamily: {}, target: null })
const quality = (rs: ResponseIn[]) => recordQuality(rs.map((r) => ({ no: r.itemNo, chosen: r.chosen }))).status

describe('반례 전제 — 품질 판정이 실제로 의심 · 제외로 분류한다', () => {
  it('전부 같은 번호 = excluded_pending_review · 한 번호 90% 이상 = suspicious · 고르게 섞임 = trusted', () => {
    expect(quality(ALL_ONE)).toBe('excluded_pending_review')
    expect(quality(DOMINANT)).toBe('suspicious')
    expect(quality(MIXED)).toBe('trusted')
  })
})

describe('엔진 rule-v1 — 의심 · 제외 기록만이면 확정 진단 0', () => {
  const r = diagnose(input([session('s1', 'X', '2026-09-01', ALL_ONE), session('s2', 'Y', '2026-09-08', DOMINANT), session('s3', 'Z', '2026-09-15', ALL_ONE)]))
  it('진단 응답 0 · 품질 제외 3 · 기록(점수 추이)은 유지', () => {
    expect(r.evidence.diagnosedResponses).toBe(0)
    expect(r.evidence.qualityExcludedSessions).toBe(3)
    expect(r.trend).toHaveLength(3)
  })
  it('역량 · 함정 · 습관 · 추천 어느 것도 확정되지 않는다', () => {
    for (const m of Object.values(r.attributeMastery)) expect(m).toMatchObject({ status: 'insufficient', value: null })
    expect(Object.values(r.trapVulnerability).filter((t) => t.vulnerable)).toEqual([])
    expect(r.habitFlags).toEqual([])
    expect(r.recommendedLines).toEqual([])
    expect(r.confidence).toBe('low')
  })
  it('대조군 — 같은 시험의 신뢰 기록이면 진단이 나온다(0 은 품질 가드 때문)', () => {
    const ok = diagnose(input([session('s1', 'X', '2026-09-01', MIXED), session('s2', 'Y', '2026-09-08', MIXED)]))
    expect(ok.evidence.diagnosedResponses).toBeGreaterThan(0)
    expect(Object.values(ok.attributeMastery).some((m) => m.status === 'ok')).toBe(true)
  })
  it('의심 기록이 신뢰 기록에 섞여도 진단 응답은 신뢰 기록 것만', () => {
    const m = diagnose(input([session('s1', 'X', '2026-09-01', MIXED), session('s2', 'Y', '2026-09-08', DOMINANT)]))
    expect(m.evidence.qualityExcludedSessions).toBe(1)
    expect(m.evidence.diagnosedResponses).toBe(diagnose(input([session('s1', 'X', '2026-09-01', MIXED)])).evidence.diagnosedResponses)
  })
})

describe('학습 지도 As-Is — 제외 기록 · 비독립 시도로 확정 진단(verified_need · resolved) 0', () => {
  const AS_OF = '2026-10-11T09:00:00.000Z'
  const CHECK_KEY = 'claim-support'
  const ITEMS = ['i1', 'i2', 'i3', 'i4', 'i5']
  const proxy = (s: AxisProxyState) => ({ state: Object.fromEntries(DOMAINS.map((d) => [d, s])) as Record<Domain, AxisProxyState>, contributions: Object.fromEntries(DOMAINS.map((d) => [d, 3])) as Record<Domain, number> })
  const sess = (diagnosable: boolean): AsIsSession => ({ id: 's1', examId: 'E', examLabel: 'E', takenAt: '2026-09-01', enteredAt: '2026-09-02T00:00:00Z', raw: 40, grade: 6, diagnosable, examReady: true })
  const wrong = (itemRef: string, at: string, o: Partial<FindAttemptRow> = {}): FindAttemptRow => ({ userId: 'u', itemRef, taskKey: CHECK_KEY, phase: 'practice', isCorrect: false, synthetic: false, helpLevel: 'independent', afterViewedFirst: false, afterExplanation: false, timingUncertain: false, answeredAt: at, activity: 'theater', sessionId: 'fixture-session', contentHash: 'current', expectedContentHash: 'current', ...o })
  const map = (o: Partial<AsIsInput>) => asIsMap({ asOf: AS_OF, sessions: [sess(true)], axisProxy: proxy('check_first'), checks: [{ taskKey: CHECK_KEY, items: ITEMS }], attempts: [], ...o })
  const confirmed = (m: ReturnType<typeof map>) => Object.values(m.tasks).filter((t) => causeOf(t.status).state === 'confirmed').map((t) => t.id)

  it('품질 제외 시험 기록만 — 기록은 남고(not_diagnosable) 축 관찰조차 붙지 않는다 · 확정 0', () => {
    const m = map({ sessions: [sess(false)], axisProxy: proxy('observed') })
    expect(m.sessions.map((s) => s.excluded)).toEqual(['not_diagnosable'])
    expect(Object.values(m.tasks).some((t) => t.status === 'observed' || t.status === 'check_first')).toBe(false)
    expect(confirmed(m)).toEqual([])
  })
  it.each([
    ['먼저 보기 뒤 시도', { helpLevel: 'viewed_first', afterViewedFirst: true }],
    ['해설 뒤 시도', { afterExplanation: true }],
    ['시각 불확실 시도', { timingUncertain: true }],
    ['도움 수준 미기록', { helpLevel: null }],
  ] as [string, Partial<FindAttemptRow>][])('%s 로 두 번 틀려도 확정 진단 0(직접 확인 확정 아님)', (_, o) => {
    const m = map({ attempts: [wrong('i1', '2026-09-10T00:00:00Z', o), wrong('i2', '2026-09-11T00:00:00Z', o)] })
    expect(confirmed(m)).toEqual([])
    expect(m.tasks['r.central_meaning'].status).not.toBe('verified_need')
  })
  it('합성 표시는 의심 기록이 아니다 — 본인 판정에는 독립 첫 시도로 남고(skill-diagnosis 2026-10-10 결정) 집단 통계 수에서만 따로 센다', () => {
    const m = map({ attempts: [wrong('i1', '2026-09-10T00:00:00Z', { synthetic: true }), wrong('i2', '2026-09-11T00:00:00Z', { synthetic: true })] })
    expect(m.tasks['r.central_meaning'].status).toBe('verified_need')
    expect(m.excluded.syntheticAttempts).toBe(2)
  })
  it('대조군 — 같은 두 오답이 독립 첫 시도면 확정(verified_need)이 나온다', () => {
    const m = map({ attempts: [wrong('i1', '2026-09-10T00:00:00Z'), wrong('i2', '2026-09-11T00:00:00Z')] })
    expect(m.tasks['r.central_meaning'].status).toBe('verified_need')
    expect(confirmed(m)).toContain('r.central_meaning')
  })
})
