// scripts/csat/virtual/model.mjs
//
// 등급별 가상 학습자 2판 — 통계 기반 문항반응 모형(순수 함수 · 씨앗 결정 · DB/파일/시계 접근 없음).
//   문항 정답 확률  P(θ; b) = c + (1 − c) / (1 + exp(−a(θ − b)))      a = 공통 변별도 · c = 찍기 바닥 · b = 문항 난도
//   전체 응시자     θ ~ N(0, 1)        응답 통계 모집단(채점 서비스 이용자)  θ ~ N(μ, σ²)   — μ > 0 이면 상위권 치우침
//   문항 난도 b     응답 통계 정답률 p_rs 가 N(μ, σ²) 에서의 기대 정답률과 같아지는 값(이분법)
//   등급             100점 만점 총점(듣기 포함) 90 · 80 · … · 20 절대 등급
// a · c · μ · σ 는 보정 회차의 **실제 등급 비율**에 맞춘다(보정으로 맞춤). 보류 회차의 등급 비율 재현(G1)이 모형의 시험이다.
// 합성 자료 전용.

import { hash01, rng } from './lib.mjs'

export const NODES = Array.from({ length: 41 }, (_, i) => -4 + i * 0.2)
const phi = (z) => Math.exp(-0.5 * z * z)
/** 정규 가중(평균 m · 표준편차 s) — NODES 위에서 합 1 */
export function weights(m = 0, s = 1) {
  const w = NODES.map((z) => phi((z - m) / s))
  const t = w.reduce((a, b) => a + b, 0)
  return w.map((x) => x / t)
}
export const pCorrect = (theta, b, a, c) => c + (1 - c) / (1 + Math.exp(-a * (theta - b)))

/** 목표 정답률 p 가 가중 w 모집단의 기대 정답률이 되는 b(이분법) */
export function solveB(p, a, c, w) {
  const target = Math.min(0.995, Math.max(c + 0.01, p))
  let lo = -8, hi = 8
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2
    let e = 0
    for (let j = 0; j < NODES.length; j++) e += w[j] * pCorrect(NODES[j], mid, a, c)
    if (e > target) lo = mid; else hi = mid
  }
  return (lo + hi) / 2
}

/** 모집단 기대 정답률 */
export function expected(b, a, c, w) {
  let e = 0
  for (let j = 0; j < NODES.length; j++) e += w[j] * pCorrect(NODES[j], b, a, c)
  return e
}

/** θ 노드마다 총점 분포(0~만점) — 동적 계획 */
export function scoreDistByNode(items, a, c) {
  const max = items.reduce((s, it) => s + it.points, 0)
  return NODES.map((z) => {
    let d = new Float64Array(max + 1)
    d[0] = 1
    for (const it of items) {
      const p = pCorrect(z, it.b, it.a ?? a, c)
      const n = new Float64Array(max + 1)
      for (let s = 0; s <= max; s++) {
        if (!d[s]) continue
        n[s] += d[s] * (1 - p)
        n[s + it.points] += d[s] * p
      }
      d = n
    }
    return d
  })
}

export const GRADE_CUTS = [90, 80, 70, 60, 50, 40, 30, 20]
export const gradeOf = (score, max = 100) => { const s = (score / max) * 100; const i = GRADE_CUTS.findIndex((cut) => s >= cut); return i < 0 ? 9 : i + 1 }

/** 전체 응시자(N(0,1))의 등급 비율(%) 9개 */
export function gradeRatios(items, a, c) {
  const max = items.reduce((s, it) => s + it.points, 0)
  const w = weights(0, 1), dist = scoreDistByNode(items, a, c)
  const out = Array(9).fill(0)
  for (let j = 0; j < NODES.length; j++) for (let s = 0; s <= max; s++) out[gradeOf(s, max) - 1] += w[j] * dist[j][s]
  return out.map((x) => x * 100)
}

/** 문항에 b 를 붙인다 — prs = 응답 통계 정답률(문항별 또는 대체값) */
export function withB(items, params) {
  const w = weights(params.mu, params.sigma)
  // 유형(과제 9 + 듣기)별 변별도 params.aByGroup 이 있으면 그 값을 문항에 싣는다(없으면 공통 a)
  return items.map((it) => { const a = params.aByGroup?.[groupOf(it)] ?? params.a; return { ...it, a, b: solveB(it.prs, a, params.c, w) } })
}

/** 변별도 묶음 — 1층 과제 9개 + 듣기 */
export const groupOf = (it) => it.task ?? (it.section === 'listening' ? 'LISTEN' : 'OTHER')

export const ratioError = (pred, actual) => pred.reduce((s, x, i) => s + Math.abs(x - actual[i]), 0) / 9

/** 격자 탐색 — 보정 회차들의 등급 비율 평균 절대차(%p) 최소 */
export function fitParams(exams, grid) {
  let best = null
  for (const a of grid.a) for (const c of grid.c) for (const mu of grid.mu) for (const sigma of grid.sigma) {
    const params = { a, c, mu, sigma }
    let err = 0
    for (const ex of exams) err += ratioError(gradeRatios(withB(ex.items, params), a, c), ex.ratios)
    err /= exams.length
    if (!best || err < best.err) best = { ...params, err }
  }
  return best
}

// ── 등급 내 유형 — 과제별 능력 차이(θ 에 더한다 · 전부 가정) ──
export const TYPE_OFFSETS = {
  balanced: {},
  vocab_weak: { V2: -0.6, R4: -0.2, _other: 0.1 },
  syntax_weak: { S2: -0.6, R2: -0.3, R1: -0.1, _other: 0.1 },
  inference_weak: { R4: -0.5, R3: -0.3, R6: -0.2, _other: 0.15 },
}
export const offsetOf = (type, task) => { const o = TYPE_OFFSETS[type] ?? {}; return task && task in o ? o[task] : task ? o._other ?? 0 : 0 }

/** 한 사람의 응답지 — 틀릴 때 선지는 실제 오답 분포 비율(tilt > 0 이면 능력이 낮을수록 최다 오답 쪽으로) */
export function drawSheet(items, theta, type, rand, { a, c, tilt = 0 }) {
  return items.map((it) => {
    const p = pCorrect(theta + offsetOf(type, it.task), it.b, it.a ?? a, c)
    if (rand() < p) return it.answer
    const power = 1 + tilt * Math.max(0, -theta)
    const wts = it.rates.map((r, k) => (k + 1 === it.answer ? 0 : Math.max(r, 0.002) ** power))
    let u = rand() * wts.reduce((s, x) => s + x, 0)
    for (let k = 0; k < wts.length; k++) { u -= wts[k]; if (u <= 0) return k + 1 }
    return it.answer === 5 ? 4 : 5
  })
}
export const scoreOf = (items, choices) => items.reduce((s, it, i) => s + (choices[i] === it.answer ? it.points : 0), 0)

/**
 * 등급을 지정해 응답지를 뽑는다 — θ 는 「그 등급일 확률 × 모집단 밀도」에서 뽑고, 뽑힌 응답지의 총점이 그 등급일 때만 채택(같은 씨앗 = 같은 결과).
 * @returns {{ theta, choices, score, tries }[]}
 */
export function generateGrade({ items, grade, n, seed, type = 'balanced', params }) {
  const max = items.reduce((s, it) => s + it.points, 0)
  const w = weights(0, 1), dist = scoreDistByNode(items, params.a, params.c)
  const post = NODES.map((_, j) => { let p = 0; for (let s = 0; s <= max; s++) if (gradeOf(s, max) === grade) p += dist[j][s]; return w[j] * p })
  const total = post.reduce((s, x) => s + x, 0)
  const out = []
  for (let i = 0; i < n; i++) {
    const rand = rng(`${seed}|g${grade}|${type}|${i}`)
    let sheet = null
    for (let tries = 1; tries <= 400 && !sheet; tries++) {
      let u = rand() * total, j = 0
      for (; j < NODES.length - 1; j++) { u -= post[j]; if (u <= 0) break }
      const theta = NODES[j] + (rand() - 0.5) * 0.2
      const choices = drawSheet(items, theta, type, rand, params)
      const score = scoreOf(items, choices)
      if (gradeOf(score, max) === grade) sheet = { theta: +theta.toFixed(3), choices, score, tries }
    }
    if (sheet) out.push(sheet)
  }
  return out
}

export { hash01 }
