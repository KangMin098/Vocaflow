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
  if (e.kind === 'direct') return { ...e, strength: e.z <= -1.64 ? 'strong' : e.z <= -0.84 ? 'moderate' : 'none', p: null }
  if (!(e.n >= minN)) return { ...e, strength: 'insufficient', p: null, excess: e.n ? +(e.k / e.n - e.p0).toFixed(3) : null }
  const p = binomTail(e.k, e.n, e.p0)
  return { ...e, strength: p < STRENGTH.strong ? 'strong' : p < STRENGTH.moderate ? 'moderate' : 'none', p: +p.toFixed(4), excess: +(e.k / e.n - e.p0).toFixed(3) }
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
  const scored = evidence.map((e) => evidenceStrength(e, minN))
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
