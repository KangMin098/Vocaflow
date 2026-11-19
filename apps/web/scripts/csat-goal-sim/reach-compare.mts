// apps/web/scripts/csat-goal-sim/reach-compare.mts
//
// 목표 도달 판정 비교(MANUAL_ORDER_B 20261119 ③ · NEXT_B 1) — long-loop.mts 결과(같은 입력 · 같은 시드로 칸 규칙만 바꾼 둘)를 읽어
// 칸 조건(정본 now · judgeable) × 점수 조건(최근 한 장 = 정본 · 최근 두 장 평균 · 두 장 연속 목표 이상)을 견준다.
//   점수 조건은 응답지마다의 관찰 점수(rounds[].score · grade)만으로 다시 셀 수 있어 엔진을 바꾸지 않고 잰다 — 칸 조건은 그 규칙으로 돌린 결과의 cellsByRound.
//   「표시」 = 칸 ○ 그리고 점수 ○ · 「참」 = 참 기대 점수 ≥ 목표 등급 하한 · 「거짓」 = 표시 ∧ ¬참 · 「놓침」 = 참 ∧ ¬표시(회차 단위).
// **합성 · AI 모형이며 실제 학습자가 아니다.** 정본 · 화면은 바꾸지 않는다(실험).
//   pnpm --filter web exec tsx scripts/csat-goal-sim/reach-compare.mts <시드 폴더>... (폴더마다 long-loop.json · long-loop-judgeable.json)
import fs from 'node:fs'
import path from 'node:path'

interface Round { round: number; grade: number | null; score: number | null }
interface Row { basis: string; start: number; target: number; assumption: string; targetCut: number; trueByRound: boolean[]; cellsByRound: boolean[]; rounds: Round[] }
type ScoreRule = 'last' | 'avg2' | 'two_in_row'
export const SCORE_RULES: Record<ScoreRule, string> = { last: '최근 한 장(정본)', avg2: '최근 두 장 평균', two_in_row: '두 장 연속 목표 이상' }

/** 회차 i 에서 점수 조건이 서는가 — 응답지 점수가 없으면 서지 않는다 */
export function scoreMet(rule: ScoreRule, rounds: Round[], i: number, target: number, cut: number): boolean {
  const met = (r: Round | undefined) => !!r && r.grade !== null && r.grade <= target
  if (rule === 'last') return met(rounds[i])
  if (i < 1) return false
  if (rule === 'two_in_row') return met(rounds[i]) && met(rounds[i - 1])
  const a = rounds[i].score, b = rounds[i - 1].score
  return a !== null && b !== null && (a + b) / 2 >= cut
}

interface Tally { learners: number; trueLearners: number; shownLearners: number; falseLearners: number; trueRounds: number; shown: number; falseRounds: number; missed: number; firstDelay: number[] }
function tally(rows: Row[], cellsOf: (r: Row) => boolean[], rule: ScoreRule): Tally {
  const t: Tally = { learners: 0, trueLearners: 0, shownLearners: 0, falseLearners: 0, trueRounds: 0, shown: 0, falseRounds: 0, missed: 0, firstDelay: [] }
  for (const r of rows) {
    t.learners++
    const cells = cellsOf(r)
    const shown = r.rounds.map((_, i) => cells[i] && scoreMet(rule, r.rounds, i, r.target, r.targetCut))
    const firstTrue = r.trueByRound.indexOf(true), firstShown = shown.indexOf(true)
    if (firstTrue >= 0) t.trueLearners++
    if (firstShown >= 0) t.shownLearners++
    if (shown.some((s, i) => s && !r.trueByRound[i])) t.falseLearners++
    if (firstTrue >= 0 && firstShown >= firstTrue) t.firstDelay.push(firstShown - firstTrue)
    shown.forEach((s, i) => { const tr = r.trueByRound[i]; if (tr) t.trueRounds++; if (s) t.shown++; if (s && !tr) t.falseRounds++; if (tr && !s) t.missed++ })
  }
  return t
}

const dirs = process.argv.slice(2)
if (!dirs.length) throw new Error('시드 폴더를 하나 이상 준다')
const key = (r: Row) => `${r.basis}|${r.start}|${r.target}|${r.assumption}`
const now: Row[] = [], judge: Row[] = []
for (const d of dirs) {
  const a = JSON.parse(fs.readFileSync(path.join(d, 'long-loop.json'), 'utf8')) as { rows: Row[] }
  const b = JSON.parse(fs.readFileSync(path.join(d, 'long-loop-judgeable.json'), 'utf8')) as { rows: Row[] }
  const byKey = new Map(b.rows.map((r) => [key(r), r]))
  for (const r of a.rows) {
    const j = byKey.get(key(r))
    if (!j) throw new Error(`짝 없음 ${key(r)}`)
    // 같은 입력인지 — 칸 규칙은 표시만 바꾸므로 응답지 점수 · 참 점수가 같아야 한다
    if (JSON.stringify(j.rounds.map((x) => x.score)) !== JSON.stringify(r.rounds.map((x) => x.score)) || JSON.stringify(j.trueByRound) !== JSON.stringify(r.trueByRound)) throw new Error(`입력이 다름 ${d} ${key(r)}`)
    if (r.rounds.some((x) => x.score === undefined)) throw new Error('rounds[].score 가 없다 — long-loop.mts 를 다시 돌린다')
    now.push(r); judge.push(j)
  }
}
const out: string[] = []
out.push(`학습자-가정 ${now.length}(시드 ${dirs.length} × 12명 × 3가정) · 바퀴 ${now[0]?.rounds.length ?? 0}`)
out.push('| 칸 조건 | 점수 조건 | 가정 | 참 닿은 학습자 | 표시 학습자 | 거짓 학습자 | 거짓 회차 | 놓침 회차(참 회차) | 첫 표시까지 늦음(바퀴 · 평균) |')
out.push('|---|---|---|---:|---:|---:|---:|---:|---:|')
for (const [cname, rows] of [['정본', now], ['judgeable', judge]] as const) {
  for (const rule of Object.keys(SCORE_RULES) as ScoreRule[]) {
    for (const a of ['optimistic', 'middle', 'pessimistic']) {
      const sub = rows.filter((r) => r.assumption === a)
      const t = tally(sub, (r) => r.cellsByRound, rule)
      const delay = t.firstDelay.length ? (t.firstDelay.reduce((x, y) => x + y, 0) / t.firstDelay.length).toFixed(2) : '-'
      out.push(`| ${cname} | ${SCORE_RULES[rule]} | ${a} | ${t.trueLearners} | ${t.shownLearners} | ${t.falseLearners} | ${t.falseRounds} | ${t.missed}(${t.trueRounds}) | ${delay} |`)
    }
  }
}
console.log(out.join('\n'))
