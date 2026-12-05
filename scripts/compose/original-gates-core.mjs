// scripts/compose/original-gates-core.mjs
//
// 원작(source='original') 글 게이트 실행기의 순수 부분 — DB·파일 접근 없음.
//
// 검사 정의는 새로 만들지 않는다. 재저작 6게이트(I12~I17, packages/library-pipeline
//   compose/gates.ts 의 runComposeGates)를 그대로 쓰고, 재료가 없어 돌릴 수 없는 검사는
//   **FAIL(미실행)** 으로 적는다. 빈 입력을 넣으면 I12·I13·I16 이 "0건 전부 통과" 로
//   공허하게 PASS 가 나오므로, 재료 유무를 먼저 판정해 그 경우를 PASS 로 쓰지 않는다.
//
// 해시: 트리거 trg_require_compose_gates 는 게이트 행의 content_hash 를
//   library_articles.content_hash 와 비교한다. 그 값이 sha256(content) 와 다르면
//   (본문을 고치고 해시를 안 바꾼 행) 쓰지 않고 멈춘다.

import crypto from 'node:crypto'

export const sha256 = (s) => crypto.createHash('sha256').update(s ?? '', 'utf8').digest('hex')

/** 재저작 게이트 6종 — runComposeGates 출력과 같은 invariant 문자열. */
export const COMPOSE_INVARIANTS = [
  'I15 발행 지연',
  'I16 인용 정책',
  'I12 출처 독립성',
  'I14 구조 독립성',
  'I13 표현 독립성',
  'I17 서가 중복',
]

/**
 * 각 검사에 필요한 재료가 있는지. 없으면 그 이유 문자열, 있으면 null.
 *   I15 — 사건 시각(없으면 정의상 주제글 → 정의가 판정한다, 재료 부족 아님)
 *   I17 — 서가 대조군(비어 있으면 정의가 "대조할 글 없음" 으로 판정)
 *   I12·I14·I16 — composed_spec.fact_order + 사실 원장
 *   I13 — 취재 소스 지문
 */
export function missingInputs({ factOrder, facts, sources }) {
  const out = {}
  const noOrder = !Array.isArray(factOrder) || factOrder.length === 0
  const noFacts = !Array.isArray(facts) || facts.length === 0
  const noSources = !Array.isArray(sources) || sources.length === 0
  const factReason = noOrder
    ? 'composed_spec.fact_order 없음'
    : noFacts
      ? '사실 원장(article_fact_ledger) 0건'
      : null
  if (factReason) {
    out['I12 출처 독립성'] = factReason
    out['I14 구조 독립성'] = factReason
    out['I16 인용 정책'] = factReason
  }
  if (noSources) {
    out['I13 표현 독립성'] = '취재 소스(article_compose_sources) 0건'
    if (!factReason) {
      out['I12 출처 독립성'] = '취재 소스(article_compose_sources) 0건'
      out['I14 구조 독립성'] = '취재 소스(article_compose_sources) 0건'
    }
  }
  return out
}

/**
 * 한 글의 게이트 판정을 만든다.
 * @param {object} p
 * @param {{id:string,content:string,content_hash:string|null,composed_spec:any}} p.article
 * @param {string|null} p.eventOccurredAt
 * @param {any[]} p.facts
 * @param {any[]} p.sources
 * @param {any[]} p.shelf   — shelfRecordFrom 으로 만든 대조군
 * @param {(input:any)=>any[]} p.runComposeGates — 정의(주입: 테스트는 가짜를 넘긴다)
 * @param {Date} p.now
 * @returns {{ ok:boolean, error?:string, hash?:string, results?:any[] }}
 */
export function planOriginalGates({ article, text, eventOccurredAt, facts, sources, shelf, runComposeGates, now }) {
  const computed = sha256(article.content ?? '')
  if (!article.content_hash) return { ok: false, error: 'library_articles.content_hash 가 비어 있다 — 트리거가 비교할 값이 없다.' }
  if (article.content_hash !== computed) {
    return { ok: false, error: `content_hash 불일치(저장 ${article.content_hash.slice(0, 12)}… · 본문 ${computed.slice(0, 12)}…) — 본문과 해시를 먼저 맞춘다.` }
  }
  const factOrder = article.composed_spec?.fact_order ?? null
  const missing = missingInputs({ factOrder, facts, sources })
  const res = runComposeGates({
    draft: { text: text ?? article.content ?? '', fact_order: Array.isArray(factOrder) ? factOrder : [], event_occurred_at: eventOccurredAt ?? null },
    facts: facts ?? [],
    sources: sources ?? [],
    shelf: shelf ?? [],
    now,
  })
  const byInv = new Map(res.map((g) => [g.invariant, g]))
  const results = COMPOSE_INVARIANTS.map((inv) => {
    if (missing[inv]) {
      return { invariant: inv, severity: 'critical', verdict: 'FAIL', detail: `미실행 — ${missing[inv]}. 재료 없이 이 검사를 통과로 적지 않는다.` }
    }
    const g = byInv.get(inv)
    if (!g) return { invariant: inv, severity: 'critical', verdict: 'FAIL', detail: '미실행 — 정의가 이 검사 결과를 내지 않았다.' }
    return { invariant: g.invariant, severity: g.severity, verdict: g.verdict, detail: g.detail }
  })
  return { ok: true, hash: article.content_hash, results }
}

export const passesCritical = (results) => !results.some((r) => r.severity === 'critical' && r.verdict === 'FAIL')

export function toRows(articleId, hash, results) {
  return results.map((g) => ({ article_id: articleId, invariant: g.invariant, severity: g.severity, verdict: g.verdict, detail: g.detail, content_hash: hash }))
}

/** --ids a,b,c 또는 --from-plan <path> 의 items[].id */
export function parseIds(argv, readJson) {
  const i = argv.indexOf('--ids')
  if (i >= 0) return String(argv[i + 1] ?? '').split(',').map((s) => s.trim()).filter(Boolean)
  const p = argv.indexOf('--from-plan')
  if (p >= 0) {
    const doc = readJson(argv[p + 1])
    const items = Array.isArray(doc) ? doc : doc.items
    return (items ?? []).map((x) => x.id).filter(Boolean)
  }
  return []
}
