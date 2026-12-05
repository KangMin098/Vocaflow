// apps/web/src/lib/learner/placement.ts
// `/start` 배치(지시함 ⑫)의 순수 로직 — DB·시계를 읽지 않는다.
//
// 1. 시작 칸 가설: 학년/나이 × 경로(기본 / 영어유치원·학원) → 칸. 표는 `vocaflow_levels.kr_reality_line`·`kr_advanced_line`
//    (docs/V_LEVEL_KR_BASELINES.md, 2026-12-05 실측 값)을 학년 단위로 옮긴 것이다. 가설은 출발점일 뿐 상한이 아니다.
// 2. 적응형 낱말 확인: 기존 `/diagnostic` 문항(`vrl_diagnostic_questions`, base_v_level)과 같은 채점 규칙
//    (`analyze_diagnostic_result` — 칸별 정답률 ≥ 0.70 인 가장 높은 칸)을 칸 단위로 적용한다. 위로 상한 없음.
// 3. 미취학: 보호자 체크 5개 → V0/V1.
// 4. 확인 토막 「벅차요」 → 한 칸 내림(0 아래로는 내리지 않는다).

import type { AudienceBand, SchoolGrade } from './audience'

export const MAX_RUNG = 11
/** 기존 진단 엔진과 같은 통과 기준(analyze_diagnostic_result) */
export const PASS_ACCURACY = 0.7

export type PlacementPath = 'basic' | 'advanced'

/** 미취학 나이 선택지(세는나이 아님 — 화면 문구 「n살」) */
export type PreschoolAge = 4 | 5 | 6 | 7
/** 일반(성인)의 두 번째 누르기 — 학년 대신 영어를 쓰는 정도 */
export type GeneralUse = 'school' | 'work'

export type Background =
  | { band: 'preschool'; age: PreschoolAge }
  | { band: 'elementary' | 'middle' | 'high'; grade: SchoolGrade }
  | { band: 'general'; use: GeneralUse }

/** 학년 → [기본 경로 칸, 영어유치원 경로 칸] — kr_reality_line / kr_advanced_line 을 학년으로 편 표 */
const GRADE_RUNG: Record<SchoolGrade, readonly [number, number]> = {
  e1: [1, 3],
  e2: [2, 3],
  e3: [2, 4],
  e4: [3, 4],
  e5: [3, 5],
  e6: [4, 5],
  m1: [4, 6],
  m2: [5, 7],
  m3: [5, 7],
  h1: [6, 8],
  h2: [7, 8],
  h3: [7, 8],
  n_su: [7, 8],
}

const AGE_RUNG: Record<PreschoolAge, readonly [number, number]> = {
  4: [0, 0],
  5: [0, 0],
  6: [0, 1],
  7: [1, 2],
}

const GENERAL_RUNG: Record<GeneralUse, readonly [number, number]> = {
  school: [5, 6],
  work: [7, 8],
}

export const GRADES_BY_BAND: Record<'elementary' | 'middle' | 'high', readonly SchoolGrade[]> = {
  elementary: ['e1', 'e2', 'e3', 'e4', 'e5', 'e6'],
  middle: ['m1', 'm2', 'm3'],
  high: ['h1', 'h2', 'h3', 'n_su'],
}

export const GRADE_LABEL: Record<SchoolGrade, string> = {
  e1: '1학년', e2: '2학년', e3: '3학년', e4: '4학년', e5: '5학년', e6: '6학년',
  m1: '1학년', m2: '2학년', m3: '3학년',
  h1: '1학년', h2: '2학년', h3: '3학년', n_su: 'N수',
}

const clampRung = (n: number) => Math.max(0, Math.min(MAX_RUNG, Math.trunc(n)))

/** 시작 칸 가설 */
export function startHypothesis(bg: Background, path: PlacementPath): number {
  const i = path === 'advanced' ? 1 : 0
  if (bg.band === 'preschool') return AGE_RUNG[bg.age][i]
  if (bg.band === 'general') return GENERAL_RUNG[bg.use][i]
  return GRADE_RUNG[bg.grade][i]
}

/** 미취학은 낱말 확인 대신 보호자 체크 */
export function usesGuardianCheck(band: AudienceBand): boolean {
  return band === 'preschool'
}

export const GUARDIAN_CHECKS = [
  { key: 'alphabet_names', label: '알파벳 이름을 말해요' },
  { key: 'letter_sounds', label: '글자 소리를 내요' },
  { key: 'first_words', label: '첫 단어를 듣고 짚어요' },
  { key: 'echo_line', label: '한 줄을 따라 읽어요' },
  { key: 'page_turn', label: '그림책을 혼자 넘겨요' },
] as const
export type GuardianCheckKey = (typeof GUARDIAN_CHECKS)[number]['key']

/** 보호자 체크 5개 → V0/V1. 넷 이상이면 V1. */
export function guardianPlacement(checked: readonly GuardianCheckKey[]): 0 | 1 {
  const n = new Set(checked.filter((k) => GUARDIAN_CHECKS.some((c) => c.key === k))).size
  return n >= 4 ? 1 : 0
}

// ─── 적응형 낱말 확인 ─────────────────────────────────────────

export interface PlacementItem {
  id: string
  word: string
  level: number
}

export interface PlacementAnswer {
  id: string
  level: number
  knew: boolean
}

export type RungVerdict = 'pass' | 'fail' | 'pending'

/** 문항 은행의 칸별 묶음(표시 순서 유지) */
export function itemsByLevel(items: readonly PlacementItem[]): Map<number, PlacementItem[]> {
  const m = new Map<number, PlacementItem[]>()
  for (const it of items) {
    if (!Number.isInteger(it.level) || it.level < 0 || it.level > MAX_RUNG) continue
    const arr = m.get(it.level) ?? []
    arr.push(it)
    m.set(it.level, arr)
  }
  return m
}

/**
 * 한 칸의 판정. 오르는 중(아직 틀린 낱말 없음)에는 두 개를 모두 알면 통과(빠른 오르기).
 * 그 밖에는 그 칸 문항 전체 기준 정답률 0.70 — 남은 문항을 다 알아도 못 닿으면 바로 실패, 이미 닿았으면 바로 통과.
 */
export function rungVerdict(answers: readonly PlacementAnswer[], poolSize: number, climbing: boolean): RungVerdict {
  const known = answers.filter((a) => a.knew).length
  const unknown = answers.length - known
  if (poolSize <= 0) return 'fail'
  if (climbing && unknown === 0 && known >= Math.min(2, poolSize)) return 'pass'
  if (known / poolSize >= PASS_ACCURACY) return 'pass'
  if ((known + (poolSize - answers.length)) / poolSize < PASS_ACCURACY) return 'fail'
  if (answers.length >= poolSize) return known / poolSize >= PASS_ACCURACY ? 'pass' : 'fail'
  return 'pending'
}

export type PlacementStep =
  | { kind: 'ask'; item: PlacementItem }
  | { kind: 'done'; level: number }

/**
 * 다음 할 일. 가설 칸에서 출발 — 통과하면 한 칸 위, 실패하면 한 칸 아래.
 * 끝: 통과한 칸 바로 위가 실패했거나 문항이 없으면 그 통과 칸. 가장 낮은 문항 칸도 실패면 그 아래 칸(최소 0).
 * 위로 상한 없음 — 문항 은행이 있는 칸까지 계속 오른다.
 */
export function nextPlacementStep(
  items: readonly PlacementItem[],
  answers: readonly PlacementAnswer[],
  start: number,
): PlacementStep {
  const pool = itemsByLevel(items)
  const levels = [...pool.keys()].sort((a, b) => a - b)
  if (levels.length === 0) return { kind: 'done', level: clampRung(start) }
  const lo = levels[0]!
  const hi = levels[levels.length - 1]!

  const verdicts = new Map<number, RungVerdict>()
  const climbing = answers.every((a) => a.knew)
  for (const l of levels) {
    const a = answers.filter((x) => x.level === l)
    if (a.length > 0) verdicts.set(l, rungVerdict(a, pool.get(l)!.length, climbing))
  }

  let cur = Math.max(lo, Math.min(hi, Math.trunc(start)))
  // 같은 칸을 두 번 지나지 않게 걸음 수를 칸 수로 묶는다
  for (let guard = 0; guard <= levels.length * 2 + 2; guard++) {
    if (!pool.has(cur)) {
      // 문항 없는 칸 — 위로 가던 중이면 끝(그 아래 통과 칸), 아래로 가던 중이면 더 내려간다
      const below = levels.filter((l) => l < cur)
      cur = below.length ? below[below.length - 1]! : lo
      continue
    }
    const v = verdicts.get(cur) ?? 'pending'
    if (v === 'pending') {
      const asked = new Set(answers.map((a) => a.id))
      const item = pool.get(cur)!.find((it) => !asked.has(it.id))
      if (item) return { kind: 'ask', item }
      return { kind: 'done', level: cur }
    }
    if (v === 'pass') {
      const up = levels.find((l) => l > cur)
      if (up === undefined) return { kind: 'done', level: cur }
      if (verdicts.get(up) === 'fail') return { kind: 'done', level: cur }
      cur = up
      continue
    }
    // fail
    const down = [...levels].reverse().find((l) => l < cur)
    if (down === undefined) return { kind: 'done', level: Math.max(0, cur - 1) }
    if (verdicts.get(down) === 'pass') return { kind: 'done', level: down }
    cur = down
  }
  return { kind: 'done', level: cur }
}

/** 확인 토막 판단 — 벅차면 한 칸 내림 */
export function applyExcerptVerdict(level: number, verdict: 'readable' | 'hard'): number {
  const l = clampRung(level)
  return verdict === 'hard' ? Math.max(0, l - 1) : l
}

/**
 * 토막을 보일 칸 — 그 칸 토막이 없으면 아래로 가장 가까운 칸, 그래도 없으면 위로 가장 가까운 칸.
 * 다른 칸 토막이면 화면이 그 사실을 표시해야 한다(정직 표기).
 */
export function excerptLevelFor(level: number, available: readonly number[]): number | null {
  if (available.includes(level)) return level
  const below = available.filter((l) => l < level).sort((a, b) => b - a)
  if (below.length) return below[0]!
  const above = available.filter((l) => l > level).sort((a, b) => a - b)
  return above[0] ?? null
}

// ─── 로그인 전 결과 이어 받기(/fit 방식: 로그인 → 돌아와서 명시 버튼으로 저장) ───

export interface PlacementDraft {
  v: 1
  band: AudienceBand
  path: PlacementPath
  hypothesis: number
  measured: number
  final: number
  excerpt: 'readable' | 'hard' | null
  guardian: boolean
  answers: PlacementAnswer[]
}

const BANDS: readonly AudienceBand[] = ['preschool', 'elementary', 'middle', 'high', 'general']
const isRung = (n: unknown): n is number => typeof n === 'number' && Number.isInteger(n) && n >= 0 && n <= MAX_RUNG

/** 저장소·요청에서 온 값 검사 — 모양이 하나라도 틀리면 null */
export function parsePlacementDraft(raw: unknown): PlacementDraft | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null
  const r = raw as Record<string, unknown>
  if (r['v'] !== 1) return null
  if (!BANDS.includes(r['band'] as AudienceBand)) return null
  if (r['path'] !== 'basic' && r['path'] !== 'advanced') return null
  if (!isRung(r['hypothesis']) || !isRung(r['measured']) || !isRung(r['final'])) return null
  if (r['excerpt'] !== 'readable' && r['excerpt'] !== 'hard' && r['excerpt'] !== null) return null
  if (typeof r['guardian'] !== 'boolean') return null
  const ans = r['answers']
  if (!Array.isArray(ans) || ans.length > 60) return null
  const answers: PlacementAnswer[] = []
  for (const a of ans) {
    if (!a || typeof a !== 'object') return null
    const x = a as Record<string, unknown>
    if (typeof x['id'] !== 'string' || !/^[0-9a-f-]{36}$/i.test(x['id']) || !isRung(x['level']) || typeof x['knew'] !== 'boolean') {
      return null
    }
    answers.push({ id: x['id'], level: x['level'], knew: x['knew'] })
  }
  // 최종 칸은 측정 칸이거나 그 한 칸 아래뿐이다(벅참)
  if (r['final'] !== r['measured'] && r['final'] !== Math.max(0, (r['measured'] as number) - 1)) return null
  return {
    v: 1,
    band: r['band'] as AudienceBand,
    path: r['path'] as PlacementPath,
    hypothesis: r['hypothesis'] as number,
    measured: r['measured'] as number,
    final: r['final'] as number,
    excerpt: r['excerpt'] as PlacementDraft['excerpt'],
    guardian: r['guardian'] as boolean,
    answers,
  }
}

export const PLACEMENT_DRAFT_KEY = 'vf.placement.draft.v1'
