// scripts/csat/skeleton/cause-model.mjs
//
// 학습지도 뼈대 v5-proposal-2 — 2층 원인 판정 모형(순수 함수 · 제안 · 화면/엔진 미연결).
//   순차 규칙(위에서부터 첫 줄)이 아니라 **근거 세기**로 판정한다. 원인마다 독립으로 세고, 여러 원인이 함께 나올 수 있으며,
//   근거가 모자라면 「판단 불가」가 정식 결과다. 읽기 속성은 서로 보완적으로 작동한다는 문헌(S3 §0-3)에 따라 한 원인이 다른 원인을 가리지 않는다.
//
// 근거 한 건 = { cause, kind, k, n, p0 } : 관찰 n 번 가운데 신호가 k 번, 신호가 우연히 나올 기준 확률 p0.
//   · 함정 선택: k = 그 계열 오답을 고른 횟수, n = 그 계열 오답이 있는 문항에서 틀린 횟수, p0 = **같은 유형 문항에서 실제 응시자가 그 계열 선지를 고른 비율**(오답자 가운데).
//     → 실제 선택률 대비 초과분만 근거가 된다(많이들 고르는 선지를 골랐다는 것만으로는 근거가 아니다).
//   · 근거 문장 불일치 · 요구 수준 초과 문항 오답 등도 같은 꼴(k · n · p0).
//   · 직접 진단(어휘 · 문장 처리 · 속도 · 듣기 기초)은 kind 'direct' — 등급 기대 수준과의 차이를 z 로 준다({ cause, kind: 'direct', z }).
// 세기: 이항 검정의 한쪽 꼬리 확률 p = P(X ≥ k | n, p0). strong p < 0.05 · moderate p < 0.20 · 그 밖 none. n 이 최소 표본에 못 미치면 insufficient.

/** 이항 분포 위쪽 꼬리 P(X ≥ k) */
export function binomTail(k, n, p) {
  if (k <= 0) return 1
  let logC = 0, sum = 0
  for (let i = 0; i <= n; i++) {
    if (i > 0) logC += Math.log(n - i + 1) - Math.log(i)
    if (i >= k) sum += Math.exp(logC + i * Math.log(p) + (n - i) * Math.log(1 - p))
  }
  return Math.min(1, sum)
}

/**
 * 최소 표본 — 기준 확률 p0 에서 p0 + delta 를 한쪽 α 로 검출력 power 로 가려내는 데 필요한 n(정규 근사).
 * 예: p0 0.25 · delta 0.25 · α 0.05 · power 0.8 → 21
 */
export function minSample(p0, delta, { alpha = 0.05, power = 0.8 } = {}) {
  const z = (q) => { // 역정규(Acklam 근사의 간이판 — 0.5 < q < 1)
    const t = Math.sqrt(-2 * Math.log(1 - q))
    return t - (2.515517 + 0.802853 * t + 0.010328 * t * t) / (1 + 1.432788 * t + 0.189269 * t * t + 0.001308 * t ** 3)
  }
  const p1 = Math.min(0.99, p0 + delta)
  return Math.ceil(((z(1 - alpha) * Math.sqrt(p0 * (1 - p0)) + z(power) * Math.sqrt(p1 * (1 - p1))) / (p1 - p0)) ** 2)
}

export const STRENGTH = { strong: 0.05, moderate: 0.2 }
export const DEFAULT_MIN_N = 8

/** 근거 한 건의 세기 */
export function evidenceStrength(e, minN = DEFAULT_MIN_N) {
  if (e.kind === 'direct') { const zc = e.zCut ?? { strong: -1.64, moderate: -0.84 }; return { ...e, strength: e.z <= zc.strong ? 'strong' : e.z <= zc.moderate ? 'moderate' : 'none', p: null } }
  if (!(e.n >= (e.minN ?? minN))) return { ...e, strength: 'insufficient', p: null, excess: e.n ? +(e.k / e.n - e.p0).toFixed(3) : null }
  const p = binomTail(e.k, e.n, e.p0)
  const cut = e.alpha ?? STRENGTH // 근거 종류가 자기 문턱을 가질 수 있다(P · D 는 여러 원인을 한꺼번에 검정하므로 더 엄격)
  const raw = p < cut.strong ? 'strong' : p < cut.moderate ? 'moderate' : 'none'
  // downgrade: 분류 일치도가 통과선에 못 미치는 근거(함정 계열 · 문항 표지)는 세기를 한 단계 낮춘다
  const strength = e.downgrade ? (raw === 'strong' ? 'moderate' : 'none') : raw
  return { ...e, strength, ...(e.downgrade ? { rawStrength: raw } : {}), p: +p.toFixed(4), excess: +(e.k / e.n - e.p0).toFixed(3) }
}

/**
 * 원인 판정 — 원인마다 근거를 모아 등급을 낸다.
 *   confirmed : strong 근거 1건 이상 + (다른 종류의 moderate 이상 1건 더 또는 직접 진단 strong)
 *   likely    : strong 1건, 또는 서로 다른 종류의 moderate 2건
 *   possible  : moderate 1건
 *   undetermined(판단 불가) : 근거가 전부 insufficient 이거나 근거 수단이 없다
 *   not_indicated : 표본은 충분한데 신호가 없다
 * 결과는 원인 전부를 돌려준다(하나만 고르지 않는다). 정렬은 등급 → 초과분.
 */
export function judgeCauses(evidence, causes, minN = DEFAULT_MIN_N) {
  const scored = evidence.filter((e) => !e.auxiliary).map((e) => evidenceStrength(e, minN)) // auxiliary = 보조 근거(판정에 넣지 않는다)
  const rank = { confirmed: 0, likely: 1, possible: 2, not_indicated: 3, undetermined: 4 }
  return causes.map((cause) => {
    const mine = scored.filter((e) => e.cause === cause)
    const strong = mine.filter((e) => e.strength === 'strong'), moderate = mine.filter((e) => e.strength === 'moderate')
    const kinds = (list) => new Set(list.map((e) => e.kind)).size
    let verdict
    if (!mine.length || mine.every((e) => e.strength === 'insufficient')) verdict = 'undetermined'
    else if (strong.length && (kinds([...strong, ...moderate]) >= 2 || strong.some((e) => e.kind === 'direct'))) verdict = 'confirmed'
    else if (strong.length || kinds(moderate) >= 2) verdict = 'likely'
    else if (moderate.length) verdict = 'possible'
    else verdict = 'not_indicated'
    return { cause, verdict, evidence: mine }
  }).sort((a, b) => rank[a.verdict] - rank[b.verdict] || Math.max(0, ...b.evidence.map((e) => e.excess ?? 0)) - Math.max(0, ...a.evidence.map((e) => e.excess ?? 0)))
}

// ── 함정 계열 근거(v5-proposal-3 §6 · 트랙 A 재대응 결과 반영) ──
// 계열 분류의 판정자 일치도가 통과선에 못 미친다(Fleiss κ 0.619 · 원인 단위 0.639). 그래서
//   ① 세 판정자가 전원 일치한 선지만 센다  ② 전원 일치 0.12 · 0.11 · 0.06 인 「무관」 · 「국소 맞춤」 · 「기타」 는 뺀다
//   ③ 그렇게 센 근거도 세기를 한 단계 낮춘다(강함 → 중간 · 중간 → 없음) — 함정 근거 하나만으로는 「가능성 있음」 까지만 나온다.
export const FAMILY_CAUSE = {
  OPPOSITE: 'J3', WORD_OVERLAP: 'J2', WORD_MEANING: 'K2', PARTIAL: 'J1', OUTSIDE: 'J4', SCOPE_OVER: 'J3', SCOPE_UNDER: 'D3',
  ROLE_SWAP: 'D1', CAUSAL_ORDER: 'D2', NUMERIC: 'J3', REF_BREAK: 'D1', CONNECTIVE: 'D2', STRUCTURE: 'D3', CHAIN_BREAK: 'D2',
  GRAMMAR_ATTRACT: 'K3', SPEAKER: 'D1',
}
export const TRAP_EXCLUDED = ['IRRELEVANT', 'LOCAL_FIT', 'OTHER']
export const TRAP_CAUSES = [...new Set(Object.values(FAMILY_CAUSE))].sort()
export const trapEligible = (o) => o?.agreement === '3of3' && !TRAP_EXCLUDED.includes(o.family) && o.family in FAMILY_CAUSE

/**
 * 틀린 답들 → 함정 근거 목록.
 * @param wrongAnswers [{ type, chosen, options: [{ no, family, agreement }] }] — 문항 유형 · 고른 오답 번호 · 그 문항의 오답 선지들
 * @param baseline { [type]: { [family]: share } } — 같은 유형에서 실제 오답자가 그 계열 선지를 고른 비율(없으면 defaultP0)
 * @param opts.byType true 면 (원인 · 유형)마다 따로, false 면 원인마다 유형을 합쳐 센다(기준은 어느 쪽이든 관찰마다 그 유형의 값)
 * 한 번의 관찰 = 「그 원인으로 가는 적격 선지가 있는 문항을 틀린 것」. k = 그 적격 선지를 고른 횟수. p0 = 관찰마다의 기준(적격 선지 share 의 합)의 평균.
 */
export function trapEvidence(wrongAnswers, baseline = {}, { defaultP0 = 0.25, byType = false } = {}) {
  const acc = new Map()
  for (const w of wrongAnswers) {
    const byCause = new Map()
    for (const o of w.options) {
      if (!trapEligible(o)) continue
      const c = FAMILY_CAUSE[o.family], cur = byCause.get(c) ?? { p0: 0, hit: false }
      cur.p0 += baseline[w.type]?.[o.family] ?? defaultP0
      if (o.no === w.chosen) cur.hit = true
      byCause.set(c, cur)
    }
    for (const [cause, v] of byCause) {
      const key = byType ? `${cause}|${w.type}` : cause
      const a = acc.get(key) ?? { cause, type: byType ? w.type : null, k: 0, n: 0, p0: 0 }
      a.n++; a.p0 += Math.min(0.95, v.p0); if (v.hit) a.k++
      acc.set(key, a)
    }
  }
  return [...acc.values()].map((a) => ({ cause: a.cause, kind: 'trap', ...(a.type ? { type: a.type } : {}), k: a.k, n: a.n, p0: +(a.p0 / a.n).toFixed(4), downgrade: true }))
}

// ── P: 오답 후속 확인 근거(v5-proposal-4 §3 · S4) ──
// 기록 한 건 = 틀린 문항 하나에 대한 오답 확인: { confidence: 'sure' | 'half' | 'guess', skipped, late,
//   minis: { vocab: { ok, deep }, sentence: { ok, grammar }, locus: { ok }, contrast: { ok, mode } }, hint: { solvedAt: 1..5 | null, relation } }
//   · 찍음(guess) · 건너뜀(skipped)은 원인 근거에서 뺀다(그 문항은 판단 불가 쪽).
//   · 미니 문항: 그 원인이 없는 학습자도 실수로 틀릴 확률(slip)을 기준으로 이항 검정. 표본 하한 4(기준이 낮아 4번 중 3번이면 꼬리 확률 0.012).
//   · 힌트: 「어느 단계에서 풀렸나」 — 단계마다 대응 원인 하나. 기준은 단계가 고르게 걸릴 때의 0.2.
//   · 대조 미니 문항은 틀렸을 때 고른 오답의 「틀린 방식」(mode)으로 J3 과 J2/J4 를 가른다 — mode 는 판정자 일치 κ 0.715 로 통과한 칸이다(300선지 시험).
// 문턱: P · D 는 한 번에 원인 열 개 안팎을 함께 검정한다. 원인마다 0.20 을 쓰면 신호가 없는 학습자 셋 중 둘에게 「가능성 있음」 이 하나씩 뜬다(합성 확인 68%).
//   → 강함 0.01 · 중간 0.05(원인 10개를 함께 볼 때 「가능성 높음」 이상 오경보가 10% 아래가 되도록).
// **잠정값** — 합성 응답지에서 정했다. 실제 학습자 응답이 모이면 다시 정한다(기준 0.15 · 0.20 도 같다).
export const PD_ALPHA = { strong: 0.01, moderate: 0.05 }
// 화면 기준(2026-11-15 사용자 확정): 「가능성 높음」 이상만 학습자에게 원인으로 낸다. 근거는 회차를 넘어 누적한다(한 번의 오답 확인으로 판정하지 않는다).
export const SCREEN_VERDICTS = ['confirmed', 'likely']
// 직접 진단을 P · D 와 함께 쓸 때의 문턱(잠정) — 진단 다섯 개를 한꺼번에 보므로 강함 z ≤ −2.33(0.01) · 중간 z ≤ −1.64(0.05)
export const DIRECT_Z_STRICT = { strong: -2.33, moderate: -1.64 }
export const P_DEFAULTS = { slip: 0.15, hintBase: 0.2, miniMinN: 4, hintMinN: 3, confMinN: 5 }
export const HINT_CAUSE = { 1: 'X3', 2: 'J1', 3: 'K1', 4: 'P1' } // 5단계는 relation 으로: logic → D2 · main → D3 · abstract → D4
// 대조 문항을 틀렸을 때, 고른 오답의 「틀린 방식」(트랙 A trap-families-2 의 mode 칸)이 가리키는 원인.
//   지문에 없는 내용(UNSUPPORTED)에 끌린 까닭이 낱말 겹침(J2)인지 상식(J4)인지는 틀린 방식만으로 가를 수 없다 → 둘 다에 올리고, 가르는 일은 설계형 문항(D)이 한다.
//   PARTIAL · UNDER · SWAPPED · MISPLACED · FORM 은 대조 문항에서 원인 근거로 쓰지 않는다.
export const MODE_CAUSE = { OPPOSITE: ['J3'], OVER: ['J3'], UNSUPPORTED: ['J2', 'J4'] }
const CONTRAST_CAUSES = ['J2', 'J3', 'J4']
export function followupEvidence(records, opts = {}) {
  const o = { ...P_DEFAULTS, ...opts }
  const acc = new Map()
  const add = (cause, kind, hit, p0, minN) => { const key = `${cause}|${kind}`; const a = acc.get(key) ?? { cause, kind, k: 0, n: 0, p0, minN, alpha: PD_ALPHA }; a.n++; if (hit) a.k++; acc.set(key, a) }
  let used = 0, guessed = 0, skipped = 0, lateWrong = 0, lateGuess = 0, earlyWrong = 0, earlyGuess = 0
  for (const r of records) {
    if (r.late) { lateWrong++; if (r.confidence === 'guess') lateGuess++ } else { earlyWrong++; if (r.confidence === 'guess') earlyGuess++ }
    if (r.skipped) { skipped++; continue }
    if (r.confidence === 'guess') { guessed++; continue }
    used++
    const m = r.minis ?? {}
    if (m.vocab) add(m.vocab.deep ? 'K2' : 'K1', 'p_mini', !m.vocab.ok, o.slip, o.miniMinN)
    if (m.sentence) { add('P1', 'p_mini', !m.sentence.ok, o.slip, o.miniMinN); if (m.sentence.grammar) add('K3', 'p_mini', !m.sentence.ok, o.slip, o.miniMinN) }
    if (m.locus) add('J1', 'p_mini', !m.locus.ok, o.slip, o.miniMinN)
    if (m.ref) add('D1', 'p_mini', !m.ref.ok, o.slip, o.miniMinN) // 지칭 미니 문항(MINI_SPEC_ref-stem)
    if (m.stem) add('X1', 'p_mini', !m.stem.ok, o.slip, o.miniMinN) // 발문 미니 문항
    if (m.contrast) for (const cause of CONTRAST_CAUSES) add(cause, 'p_mini', !m.contrast.ok && (MODE_CAUSE[m.contrast.mode] ?? []).includes(cause), o.slip / 2, o.miniMinN)
    if (r.hint) {
      const last = r.hint.relation === 'main' ? 'D3' : r.hint.relation === 'abstract' ? 'D4' : 'D2'
      for (const [step, cause] of [...Object.entries(HINT_CAUSE), ['5', last]]) add(cause, 'p_hint', r.hint.solvedAt === Number(step), o.hintBase, o.hintMinN)
    }
  }
  const out = [...acc.values()]
  // 시간 배분: 시험 뒤쪽 오답에서 「찍음」 이 앞쪽보다 많은가(앞쪽 찍음 비율이 기준 · 하한 0.1)
  if (lateWrong) out.push({ cause: 'X2', kind: 'p_conf', k: lateGuess, n: lateWrong, p0: Math.max(0.1, earlyWrong ? earlyGuess / earlyWrong : 0.1), minN: o.confMinN, alpha: PD_ALPHA })
  return { evidence: out, used, guessed, skipped }
}

// ── D: 설계형 진단 문항 근거(오답 선지 하나 = 원인 하나) ──
// responses = [{ roles: ['K2','P1','J4'], chosen: 'answer' | 원인 코드 }]. 틀린 문항만 관찰: 그 원인의 선지가 있는 문항을 틀린 n 번 가운데 그 선지를 고른 k 번, 기준 1/3.
// 선지-원인 일치도가 통과선(κ 0.70)에 못 미친 문항 묶음이면 downgrade 를 켠다.
export const D_MIN_N = 6
export function designedEvidence(responses, { downgrade = false } = {}) {
  const acc = new Map()
  for (const r of responses) {
    if (r.chosen === 'answer') continue
    for (const cause of r.roles) { const a = acc.get(cause) ?? { cause, kind: 'd_item', k: 0, n: 0, p0: 1 / 3, minN: D_MIN_N, alpha: PD_ALPHA, ...(downgrade ? { downgrade: true } : {}) }; a.n++; if (r.chosen === cause) a.k++; acc.set(cause, a) }
  }
  return [...acc.values()]
}
/** 설계형 문항 — 원인 하나를 판정하는 데 필요한 문항 수: 오답 n 건이 필요하고(minSample), 그 원인의 선지가 든 문항을 틀릴 확률이 wrongRate 일 때 */
export const designedItemsNeeded = (pickShare, wrongRate, opts) => Math.ceil(Math.max(D_MIN_N, minSample(1 / 3, pickShare - 1 / 3, { alpha: PD_ALPHA.strong, ...opts })) / wrongRate)
