// scripts/csat/virtual/lib.mjs
//
// 등급별 가상 학습자(V1 기준서) — 순수 함수 모음. DB · 파일 · 시계를 읽지 않는다(전부 인자로 받는다 · 같은 씨앗이면 같은 결과).
//   입력 제한기: 모르는 낱말 가림 · 해석 못 하는 문장 훼손 · 시간 초과 문항 표시
//   보정기: 풀이자의 답을 등급별 흔들림(λ)과 섞어 선지 선택 확률로
//   검증기: V1 정답률 재현 · V2 최다 오답 일치 · V3 등급 정합 · V4 등급 내 다양성
//   응답지 생성기: 보정된 확률에서 개인 편차를 넣어 응답지를 뽑는다
// 합성 자료 전용 — 실제 학습자 기록 · 통계와 섞지 않는다.

import crypto from 'node:crypto'

/** 문자열 씨앗 → [0, 1) 결정적 값(같은 열쇠면 언제나 같은 값) */
export function hash01(...parts) {
  const h = crypto.createHash('sha256').update(parts.join('|')).digest()
  return h.readUInt32BE(0) / 2 ** 32
}

/** 씨앗 난수열(mulberry32) */
export function rng(seedText) {
  let a = crypto.createHash('sha256').update(String(seedText)).digest().readUInt32BE(0)
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32
  }
}

export const MASK = '▒▒▒'
const WORD = /[A-Za-z][A-Za-z'’-]*/g
const SUBORDINATORS = new Set(['that', 'which', 'who', 'whom', 'whose', 'when', 'while', 'because', 'although', 'though', 'if', 'unless', 'since', 'whereas', 'where', 'what', 'how', 'whether', 'as'])
const MARKER = /[①-⑤]|\([A-E]\)|\([a-e]\)|_{3,}/g

/** 표면형 → 사전 표제어 후보(간이 굴절 제거) */
export function lemmaCandidates(word) {
  const w = word.toLowerCase().replace(/[’']s$/, '').replace(/[’']/g, '')
  const out = [w]
  for (const [suf, rep] of [['ies', 'y'], ['es', ''], ['s', ''], ['ied', 'y'], ['ed', ''], ['ed', 'e'], ['ing', ''], ['ing', 'e'], ['ly', ''], ['er', ''], ['est', '']]) {
    if (w.length > suf.length + 2 && w.endsWith(suf)) out.push(w.slice(0, -suf.length) + rep)
  }
  return out
}

/** 낱말 수준(V-Level 1~11 · 사전 RPC textfit_resolve_levels) → 대역 0~3(≤3 · ≤5 · ≤7 · 그 위). 수준을 모르면 3 */
export const bandOf = (level) => (level == null ? 3 : level <= 3 ? 0 : level <= 5 ? 1 : level <= 7 ? 2 : 3)

/** 이 학습자가 이 낱말을 아는가 — 낱말마다 한 번 정해져 모든 문항에서 같다 */
export function knowsWord(word, { seed, vocabKnown, rankOf, sentenceInitial = false }) {
  if (word.length <= 2) return true
  const cands = lemmaCandidates(word)
  let rank = null
  for (const c of cands) { const r = rankOf(c); if (r != null) { rank = r; break } }
  // 문장 첫머리가 아닌 대문자 시작 낱말로 사전에 없으면 고유명사 — 가리지 않는다
  if (rank == null && /^[A-Z]/.test(word) && !sentenceInitial) return true
  return hash01(seed, 'w', cands[cands.length > 1 && rank != null ? cands.findIndex((c) => rankOf(c) != null) : 0]) < vocabKnown[bandOf(rank)]
}

export function splitSentences(text) {
  return text.split(/(?<=[.!?]["”’)]?)\s+(?=[A-Z"“(①-⑤])/).filter((s) => s.length > 0)
}

/** 문장 수준 1~4 — 낱말 수 + 6 × 종속 표지 수(수준표의 sentence_level_rule) */
export function sentenceLevel(sentence, cuts = [14, 24, 36]) {
  const words = sentence.match(WORD) ?? []
  const sub = words.filter((w) => SUBORDINATORS.has(w.toLowerCase())).length
  const score = words.length + 6 * sub
  return score < cuts[0] ? 1 : score < cuts[1] ? 2 : score < cuts[2] ? 3 : 4
}

/** 해석 못 한 문장 — 첫 절만 남기고 나머지는 [...] · 문항 표지(①~⑤ · (A) · 빈칸)는 잃지 않는다 */
export function degradeSentence(sentence) {
  const words = [...sentence.matchAll(WORD)]
  let cut = -1
  for (let i = 4; i < words.length; i++) {
    const w = words[i]
    const before = sentence.slice(0, w.index)
    if (SUBORDINATORS.has(w[0].toLowerCase()) || /[,;:—–]\s*$/.test(before)) { cut = w.index; break }
  }
  if (cut < 0) cut = words.length > 6 ? words[6].index : sentence.length
  const kept = sentence.slice(0, cut).trimEnd()
  const lost = (sentence.slice(cut).match(MARKER) ?? []).join(' ')
  return kept === sentence.trimEnd() ? sentence : `${kept} [...]${lost ? ' ' + lost : ''}`
}

/** 글 하나에 낱말 가림을 적용 */
export function maskText(text, ctx) {
  let sentenceStart = true
  return text.replace(/[A-Za-z][A-Za-z'’-]*|[.!?]\s+/g, (tok) => {
    if (/^[.!?]/.test(tok)) { sentenceStart = true; return tok }
    const initial = sentenceStart
    sentenceStart = false
    return knowsWord(tok, { ...ctx, sentenceInitial: initial }) ? tok : MASK
  })
}

/**
 * 문항 하나의 입력 제한 — 지문은 문장별 해석 여부 → 가림, 선지는 가림만.
 * @returns {{ stem, passage, choices, stats: { words, masked, sentences, degraded } }}
 */
export function limitItem(item, learner) {
  const { seed, vocabKnown, parseOk, rankOf, cuts } = learner
  const ctx = { seed, vocabKnown, rankOf }
  let degraded = 0
  const sentences = splitSentences(item.passage)
  const passage = sentences.map((s, idx) => {
    const ok = hash01(seed, 's', item.item_id, idx) < parseOk[sentenceLevel(s, cuts) - 1]
    if (!ok) degraded++
    return maskText(ok ? s : degradeSentence(s), ctx)
  }).join(' ')
  const choices = item.choices.map((c) => maskText(String(c), ctx))
  const count = (t) => (t.match(WORD) ?? []).length
  const words = count(item.passage) + item.choices.reduce((n, c) => n + count(String(c)), 0)
  const masked = (passage.match(/▒▒▒/g) ?? []).length + choices.reduce((n, c) => n + (c.match(/▒▒▒/g) ?? []).length, 0)
  return { stem: item.stem, passage, choices, stats: { words, masked, sentences: sentences.length, degraded } }
}

/** 시간 계획 — 시험 순서대로 읽기 시간을 쌓아 예산을 넘긴 문항부터 시간 없음 */
export function timePlan(items, { wpm, overheadSec, budgetMin }) {
  let used = 0
  return items.map((it) => {
    const words = ((it.passage + ' ' + it.choices.join(' ')).match(WORD) ?? []).length
    used += (words / wpm) * 60 + overheadSec
    return { item_id: it.item_id, timeout: used > budgetMin * 60 }
  })
}

/** 수준표에서 학습자 인스턴스의 매개변수를 꺼낸다(등급 × 유형) */
export function learnerParams(profile, grade, type, seed) {
  const g = profile.grades[grade]
  if (!g) throw new Error(`등급 ${grade} 없음`)
  const t = g.types[type]
  if (!t) throw new Error(`유형 ${type} 없음`)
  return {
    grade: Number(grade), type, seed: String(seed),
    vocabKnown: t.vocab_known_by_band, parseOk: t.parse_ok_by_sentence_level, cuts: profile.sentence_level_rule.cuts,
    wpm: g.reading_wpm.value, overheadSec: g.item_overhead_sec.value, budgetMin: g.reading_budget_min.value, slip: g.careless_slip.value,
  }
}

/** 시간 초과 · 풀이자 무응답 문항의 찍기(씨앗 결정) */
export const guessChoice = (seed, itemId, n = 5) => 1 + Math.floor(hash01(seed, 'g', itemId) * n)

// ── 보정 · 검증 ─────────────────────────────────────────────

/** 풀이자 답 하나 + 흔들림 λ → 선지 선택 확률(λ 만큼은 균등 찍기) */
export function choiceProbs(choice, lambda, n = 5) {
  return Array.from({ length: n }, (_, k) => (1 - lambda) * (k + 1 === choice ? 1 : 0) + lambda / n)
}

/**
 * 문항별 섞인 분포 — rows: [{ item_id, grade, choice }] (등급 안 여러 유형 · 반복은 평균)
 * @param lambdaOf 등급 → λ   @param mix 등급 → 비율(합 1 아니어도 정규화)
 */
export function mixtureByItem(rows, lambdaOf, mix, n = 5) {
  const byItem = new Map()
  for (const r of rows) {
    const g = byItem.get(r.item_id) ?? new Map()
    const list = g.get(r.grade) ?? []
    list.push(choiceProbs(r.choice, lambdaOf(r.grade), n))
    g.set(r.grade, list)
    byItem.set(r.item_id, g)
  }
  const out = new Map()
  for (const [item, grades] of byItem) {
    const total = [...grades.keys()].reduce((s, g) => s + (mix[g] ?? 0), 0)
    const p = Array(n).fill(0)
    for (const [g, list] of grades) {
      const w = (mix[g] ?? 0) / total
      for (let k = 0; k < n; k++) p[k] += w * list.reduce((s, x) => s + x[k], 0) / list.length
    }
    out.set(item, p)
  }
  return out
}

/** λ_g = base + step × (g − 1) 격자 탐색 — 보정 회차의 정답률 제곱 오차 최소 */
export function fitLambda(rows, real, mix, grid = { base: [0, 0.05, 0.1, 0.15, 0.2, 0.3], step: [0, 0.03, 0.06, 0.1, 0.15] }) {
  let best = null
  for (const base of grid.base) for (const step of grid.step) {
    const lambdaOf = (g) => Math.min(0.95, base + step * (g - 1))
    const m = mixtureByItem(rows, lambdaOf, mix)
    let se = 0, k = 0
    for (const [item, p] of m) { const r = real.get(item); if (!r) continue; se += (p[r.answer - 1] - r.rates[r.answer - 1]) ** 2; k++ }
    const mse = se / Math.max(1, k)
    if (!best || mse < best.mse) best = { base, step, mse, n: k }
  }
  return best
}

export function pearson(xs, ys) {
  const n = xs.length, mx = xs.reduce((a, b) => a + b, 0) / n, my = ys.reduce((a, b) => a + b, 0) / n
  let sxy = 0, sxx = 0, syy = 0
  for (let i = 0; i < n; i++) { sxy += (xs[i] - mx) * (ys[i] - my); sxx += (xs[i] - mx) ** 2; syy += (ys[i] - my) ** 2 }
  return sxx && syy ? sxy / Math.sqrt(sxx * syy) : 0
}

/** V1 · V2 — 섞인 분포 vs 실제 선지 선택 분포 */
export function validateMixture(mixture, real) {
  const sim = [], obs = []
  let topHit = 0, topN = 0
  for (const [item, p] of mixture) {
    const r = real.get(item)
    if (!r) continue
    sim.push(p[r.answer - 1]); obs.push(r.rates[r.answer - 1])
    const wrongTop = (v) => v.map((x, k) => [x, k]).filter(([, k]) => k !== r.answer - 1).sort((a, b) => b[0] - a[0])[0]
    const [rv, rk] = wrongTop(r.rates)
    if (rv >= 0.05) { topN++; if (wrongTop(p)[1] === rk) topHit++ }
  }
  const mae = sim.reduce((s, x, i) => s + Math.abs(x - obs[i]), 0) / Math.max(1, sim.length)
  return { n: sim.length, corr: +pearson(sim, obs).toFixed(3), mae: +mae.toFixed(3), simMean: +(sim.reduce((a, b) => a + b, 0) / sim.length).toFixed(3), obsMean: +(obs.reduce((a, b) => a + b, 0) / obs.length).toFixed(3), topWrongMatch: topN ? +(topHit / topN).toFixed(3) : null, topWrongN: topN }
}

/**
 * 응답지 생성 — 학습자 한 명의 시험 한 회.
 * @param solved 그 등급 · 유형의 풀이 결과 Map(item_id → choice)   @param lambda 등급 λ
 * 개인 편차: 사람마다 λ 에 ±jitter(한 사람 안에서는 고정) — 한 사람 안의 일관성
 */
export function generateSheet({ seed, items, solved, lambda, jitter = 0.05, n = 5 }) {
  const personal = Math.min(0.95, Math.max(0, lambda + (hash01(seed, 'p') - 0.5) * 2 * jitter))
  return items.map((it) => {
    const base = solved.get(it.item_id) ?? guessChoice(seed, it.item_id, n)
    const waver = hash01(seed, 'v', it.item_id) < personal
    return { item_id: it.item_id, choice: waver ? guessChoice(seed + '#', it.item_id, n) : base }
  })
}

export const scoreSheet = (sheet, key) => sheet.reduce((s, r) => s + (key.get(r.item_id)?.answer === r.choice ? key.get(r.item_id).points : 0), 0)
export const median = (xs) => { const s = [...xs].sort((a, b) => a - b); return s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2 }

/** V4 — 같은 등급 유형들의 틀린 문항 집합이 얼마나 겹치나(자카드 평균 · 낮을수록 다르다) */
export function typeDiversity(wrongSets) {
  const keys = Object.keys(wrongSets)
  let sum = 0, k = 0
  for (let i = 0; i < keys.length; i++) for (let j = i + 1; j < keys.length; j++) {
    const a = wrongSets[keys[i]], b = wrongSets[keys[j]]
    const u = new Set([...a, ...b]).size
    sum += u ? [...a].filter((x) => b.has(x)).length / u : 1
    k++
  }
  return k ? +(sum / k).toFixed(3) : null
}

/** V6 — 수준표의 모든 값에 출처가 있는가(없는 경로 목록) */
export function missingSources(profile) {
  const miss = []
  const allowed = /관측에서 유도|보정으로 맞춤|가정/
  for (const [g, row] of Object.entries(profile.grades)) {
    for (const [k, v] of Object.entries(row)) {
      if (k === 'types') { for (const [t, tv] of Object.entries(v)) if (!allowed.test(tv.source ?? '')) miss.push(`${g}.types.${t}`) } else if (!allowed.test(v.source ?? '')) miss.push(`${g}.${k}`)
    }
  }
  if (profile.synthetic !== true) miss.push('synthetic')
  return miss
}
