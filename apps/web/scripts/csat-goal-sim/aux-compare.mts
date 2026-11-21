// apps/web/scripts/csat-goal-sim/aux-compare.mts
//
// S50 — 교재 풀이를 「도달」 의 보조 신호로 쓸 수 있는가(검증 · 실험). 현행 도달 판정 · 칸 상태는 바꾸지 않는다.
//   보조 안내(안): 지도가 아직 도달을 말하지 않았고(칸 ○ ∧ 점수 ○ 가 아님), 최근 응답지 점수는 목표 등급 이상인데,
//   목표 등급의 딱 맞춘 판에서 아직 채울 칸으로 남은 칸(안정 · 안정(문항 적음)이 아닌 것)이 **모두** 교재에서 안정적으로 맞히고 있을 때
//   「교재에서는 남은 칸을 안정적으로 맞히고 있어요 — 다음 응답지로 확인해요」 한 줄을 낸다.
//   교재 근거 = 그 칸에 정확히 맞춘 교재(이웃 교재는 다른 단계 유형이라 근거로 세지 않는다)를 최근 2바퀴에 푼 결과 · 문항 ≥ MIN · 정답률 ≥ 0.75.
// 교재 풀이 결과는 합성이다: long-loop 장부가 그 바퀴에 교재를 놓은 칸이면 다음 회차까지 16문항을 그 칸의 참 정답 확률(trueP)로 푼다고 본다
//   (교재 문항 난이도 = 그 칸의 기출 문항과 같다는 가정 — 실제로는 AI 검수 교재라 다를 수 있다).
// 견주는 것(회차 단위): 보조 안내가 먼저 나온 회차(참 도달 ∧ 지도 미표시) · 참 점수가 목표에 모자란데 나온 회차 · 근거가 모자라 보류한 회차(교재 없음 / 문항 모자람 / 정답률 낮음).
// **합성 · AI 모형이며 실제 학습자가 아니다.**
//   --books all: 가정 — 듣기(L)가 아닌 남은 칸마다 정확 교재가 늘 있다(지금 25권이 아니라 교재가 다 갖춰졌을 때의 위 한도 · 거짓 위험을 재려고)
//   칸 단위 신호(안 둘째): 남은 칸 하나하나에 대해 「교재에서는 이 칸을 안정적으로 맞히고 있어요 — 다음 응답지로 확인해요」 를 낼 때의 정확도도 함께 센다.
//   --score two: 보조 안내의 점수 문도 「두 장 연속 목표 이상」(reach-compare 의 권함과 같은 짝) · 기본은 최근 한 장
//   pnpm --filter web exec tsx scripts/csat-goal-sim/aux-compare.mts [--min 8] [--books all] [--score two] <시드 폴더>...   (폴더마다 long-loop.json · long-loop-judgeable.json — exactLeft 가 있는 판)
import fs from 'node:fs'
import path from 'node:path'

interface Left { cell: string; state: string; n: number; trueP: number | null; book: 'exact' | 'neighbor' | null }
interface Round { round: number; grade: number | null; score: number | null; trueScore: number; exactLeft?: Left[] }
interface Row { basis: string; start: number; target: number; assumption: string; targetCut: number; trueByRound: boolean[]; shownByRound: boolean[]; rounds: Round[] }

const argv = process.argv.slice(2)
const mi = argv.indexOf('--min'), bi = argv.indexOf('--books'), si = argv.indexOf('--score')
const TWO = si >= 0 && argv[si + 1] === 'two'
const MIN = mi >= 0 ? Number(argv[mi + 1]) : 8
const ALL_BOOKS = bi >= 0 && argv[bi + 1] === 'all'
const dirs = argv.filter((a, i) => !a.startsWith('--') && i !== mi + 1 && i !== bi + 1 && i !== si + 1)
if (!dirs.length) throw new Error('시드 폴더를 하나 이상 준다')
const ITEMS_PER_BOOK = 16, STABLE = 0.75

/** 결정적 난수(시드 문자열마다 같은 값) */
function rng(seed: string) {
  let h = 2166136261
  for (const ch of seed) h = Math.imul(h ^ ch.charCodeAt(0), 16777619)
  return () => { h += 0x6d2b79f5; let t = h; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
}

type Hold = 'no_book' | 'few_items' | 'low_rate'
interface T { learners: number; trueLearners: number; shown: number; aux: number; auxTrue: number; auxShort: number; auxShortFar: number; auxLearners: number; auxBeforeShown: number; auxOnlyLearners: number; held: Record<Hold, number>; heldRounds: number; scoreGateOff: number; evidCells: number; evidWrong: number; leftEmpty: number; lagRounds: number; cellSig: number; cellSigWrong: number; cellSigTrueReach: number }
const blank = (): T => ({ learners: 0, trueLearners: 0, shown: 0, aux: 0, auxTrue: 0, auxShort: 0, auxShortFar: 0, auxLearners: 0, auxBeforeShown: 0, auxOnlyLearners: 0, held: { no_book: 0, few_items: 0, low_rate: 0 }, heldRounds: 0, scoreGateOff: 0, evidCells: 0, evidWrong: 0, leftEmpty: 0, lagRounds: 0, cellSig: 0, cellSigWrong: 0, cellSigTrueReach: 0 })

function run(rows: Row[], tag: string): Record<string, T> {
  const out: Record<string, T> = {}
  for (const r of rows) {
    const t = (out[r.assumption] ??= blank())
    t.learners++
    if (r.trueByRound.some(Boolean)) t.trueLearners++
    const rand = rng(`${tag}|${r.basis}|${r.start}|${r.target}|${r.assumption}`)
    // 칸마다 교재 풀이 기록: [회차, 문항, 맞힘] — 회차 i 에 놓인 교재는 회차 i+1 응답지 전까지 푼다
    const solved: Record<string, { at: number; n: number; right: number }[]> = {}
    let firstAux = -1
    const firstShown = r.shownByRound.indexOf(true)
    r.rounds.forEach((x, i) => {
      if (i > 0) {
        for (const l of r.rounds[i - 1].exactLeft ?? []) {
          if ((ALL_BOOKS ? l.cell.startsWith('L') : l.book !== 'exact') || l.trueP === null) continue
          const now = (x.exactLeft ?? []).find((y) => y.cell === l.cell)?.trueP ?? l.trueP
          const p = (l.trueP + now) / 2 // 두 주 동안 풀며 오른다
          let right = 0
          for (let k = 0; k < ITEMS_PER_BOOK; k++) if (rand() < p) right++
          ;(solved[l.cell] ??= []).push({ at: i, n: ITEMS_PER_BOOK, right })
        }
      }
      if (r.shownByRound[i]) t.shown++
      if (r.shownByRound[i]) return
      const isTrue = r.trueByRound[i]
      if (isTrue) t.lagRounds++
      const met = (y: Round | undefined) => !!y && y.grade !== null && y.grade <= r.target
      const scoreMet = met(x) && (!TWO || met(r.rounds[i - 1]))
      if (!scoreMet) { if (isTrue) t.scoreGateOff++; return }
      const left = (x.exactLeft ?? []).filter((l) => l.state !== 'stable' && l.state !== 'stable_few')
      if (left.length === 0) { t.leftEmpty++; return } // 칸은 다 찼는데 표시가 없는 경우(점수 쪽) — 보조 안내의 몫이 아니다
      let why: Hold | null = null
      for (const l of left) {
        const recent = (solved[l.cell] ?? []).filter((s) => s.at > i - 2 && s.at <= i)
        const n = recent.reduce((a, s) => a + s.n, 0), right = recent.reduce((a, s) => a + s.right, 0)
        const w: Hold | null = recent.length === 0 ? 'no_book' : n < MIN ? 'few_items' : right / n < STABLE ? 'low_rate' : null
        if (!w) { t.cellSig++; if (l.trueP !== null && l.trueP < STABLE) t.cellSigWrong++; if (isTrue) t.cellSigTrueReach++ } // 칸 단위 신호
        if (w && (!why || w === 'no_book')) why = w
      }
      if (why) { if (isTrue) { t.held[why]++; t.heldRounds++ } return }
      t.aux++
      for (const l of left) { t.evidCells++; if (l.trueP !== null && l.trueP < STABLE) t.evidWrong++ }
      if (isTrue) t.auxTrue++
      else { t.auxShort++; if (r.targetCut - x.trueScore > 3) t.auxShortFar++ }
      if (firstAux < 0) firstAux = i
    })
    if (firstAux >= 0) {
      t.auxLearners++
      if (firstShown < 0) t.auxOnlyLearners++
      else if (firstAux < firstShown) t.auxBeforeShown++
    }
  }
  return out
}

const load = (d: string, f: string) => (JSON.parse(fs.readFileSync(path.join(d, f), 'utf8')) as { rows: Row[] }).rows
const out: string[] = [`보조 안내 비교 · 학습자-가정 ${dirs.length * 36}(시드 ${dirs.length}) · 교재 근거 최소 ${MIN}문항 · 정답률 ≥ ${STABLE} · 교재 ${ALL_BOOKS ? '듣기 밖 모든 칸에 있다고 가정' : '열린 25권 장부 그대로'} · 점수 문 ${TWO ? '두 장 연속' : '최근 한 장'}`]
for (const [name, file] of [['정본(now)', 'long-loop.json'], ['judgeable', 'long-loop-judgeable.json']] as const) {
  const rows = dirs.flatMap((d) => load(d, file))
  if (rows.some((r) => r.rounds.some((x) => x.exactLeft === undefined))) throw new Error('exactLeft 가 없다 — long-loop.mts 를 다시 돌린다')
  const res = run(rows, name)
  out.push('', `### 지도 칸 규칙 ${name}`, '| 가정 | 참 닿은 학습자 | 지도 표시 회차 | 참인데 미표시 회차 | 그중 점수 미달(안내 대상 아님) | **보조 안내 회차** | 그중 참 | 그중 목표 미달(3점 넘게) | 안내 받은 학습자 | 표시보다 먼저 | 표시 없이 안내만 | 보류(교재 없음 / 문항 모자람 / 정답률 낮음) | 근거 칸 중 참 정답 확률 < 0.75 | 칸 단위 신호(그중 참 < 0.75 · 그때 참 도달) |', '|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---|---:|---|')
  for (const a of ['optimistic', 'middle', 'pessimistic']) {
    const t = res[a]
    if (!t) continue
    out.push(`| ${a} | ${t.trueLearners}/${t.learners} | ${t.shown} | ${t.lagRounds} | ${t.scoreGateOff} | **${t.aux}** | ${t.auxTrue} | ${t.auxShort}(${t.auxShortFar}) | ${t.auxLearners} | ${t.auxBeforeShown} | ${t.auxOnlyLearners} | ${t.held.no_book} / ${t.held.few_items} / ${t.held.low_rate} | ${t.evidWrong}/${t.evidCells} | ${t.cellSig}(${t.cellSigWrong} · ${t.cellSigTrueReach}) |`)
  }
}
console.log(out.join('\n'))
