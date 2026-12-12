// scripts/compose/original-gates-core.mjs
//
// 교재 원작(source='original' · written_by='claude_code_drain') 게이트 O1~O6 의 순수 부분 —
//   DB·파일 접근 없음. 정의 정본: docs/curriculum/ORIGINAL_GATES.md.
//
// 원칙: 재료·검수 파일이 없는 검사는 **FAIL(미실행)** 이다. 통과로 적지 않는다.
//   NA(해당 없음)는 O2 에서만, 독립 검수 파일이 사유와 함께 적었을 때만 쓴다.
//
// 해시: 트리거 trg_require_compose_gates 는 게이트 행의 content_hash 를
//   library_articles.content_hash 와 비교한다. 그 값이 sha256(content) 와 다르면 멈춘다.
//   검수 파일도 같은 content_hash 에 묶인다 — 본문이 바뀐 뒤의 검수는 낡은 검수다.

import crypto from 'node:crypto'

export const sha256 = (s) => crypto.createHash('sha256').update(s ?? '', 'utf8').digest('hex')

export const ORIGINAL_INVARIANTS = [
  'O1 저작·라이선스',
  'O2 사실 주장',
  'O3 유사도',
  'O4 연령 적합성',
  'O5 읽히는 칸 일치',
  'O6 문법·자연스러움',
]
const [O1, O2, O3, O4, O5, O6] = ORIGINAL_INVARIANTS

export const ORIGINAL_LICENSE = 'CC0-1.0 (Vocaflow Original)'
export const ORIGINAL_WRITER = 'claude_code_drain'
/** 트랙별 허용 age_band (docs/curriculum/AGE_BAND_CRITERIA.md 의 값) */
export const AGE_FIT = {
  low_rung_reading: ['kids', 'all'],
  csat_korean: ['all', 'teen'],
}
export const RUNG_TOLERANCE = 1

const res = (invariant, verdict, detail) => ({ invariant, severity: 'critical', verdict, detail })
const notRun = (invariant, why) => res(invariant, 'FAIL', `미실행 — ${why}. 재료 없이 이 검사를 통과로 적지 않는다.`)

/** 교재 원작인지(트리거의 분류와 같은 조건 — 소스·사실 원장 유무는 실행기가 따로 넘긴다). */
export function isTextbookOriginal(a, { hasSources = false, hasFacts = false } = {}) {
  return (
    a.source === 'original' &&
    !a.adapted_from_id &&
    a.composed_spec?.written_by === ORIGINAL_WRITER &&
    !!a.compose_batch_id &&
    !hasSources &&
    !hasFacts
  )
}

export function checkO1(a) {
  const miss = []
  if (a.source !== 'original') miss.push(`source=${a.source}`)
  if (a.license !== ORIGINAL_LICENSE) miss.push(`license=${a.license ?? '없음'}`)
  if (a.composed_spec?.written_by !== ORIGINAL_WRITER) miss.push(`written_by=${a.composed_spec?.written_by ?? '없음'}`)
  if (!a.compose_batch_id) miss.push('compose_batch_id 없음')
  if (a.adapted_from_id) miss.push('adapted_from_id 있음(적응 글)')
  if (miss.length) return res(O1, 'FAIL', `저작·라이선스 기록 불완전 — ${miss.join(' · ')}`)
  return res(O1, 'PASS', `자작 ${ORIGINAL_LICENSE} · 생성 경로 ${ORIGINAL_WRITER} · 배치 ${a.compose_batch_id}`)
}

/** O3 — checkShelfDuplication(I17 정의)을 대조군에 돌린 결과를 O3 로 옮긴다. */
export function checkO3(shelfResult, shelfSize) {
  if (!shelfResult) return notRun(O3, '유사도 정의가 결과를 내지 않았다')
  if (!shelfSize) return notRun(O3, '대조군 0편')
  return res(O3, shelfResult.verdict, `대조군 ${shelfSize}편 · ${shelfResult.detail}`)
}

export function checkO4(a) {
  const track = a.composed_spec?.track
  const allowed = AGE_FIT[track]
  if (!a.age_band) return notRun(O4, 'age_band 본문 판정 없음')
  if (!allowed) return notRun(O4, `트랙 ${track ?? '없음'} 의 허용 age_band 정의 없음`)
  if (!allowed.includes(a.age_band)) return res(O4, 'FAIL', `age_band=${a.age_band} — 트랙 ${track} 허용(${allowed.join('/')}) 밖`)
  return res(O4, 'PASS', `age_band=${a.age_band} — 트랙 ${track} 허용(${allowed.join('/')})`)
}

/**
 * O5 — 서가에 내는 칸 = 자가 잰 칸(readable_from_v)인지.
 *   서가 칸 = retargeted_v_level(있으면) · 없으면 목표 칸(composed_spec.target_v_level)으로 낸다고 본다.
 *   - 다시 정한 칸이 있고 readable_from_v 와 같으면 PASS(목표와의 차이는 detail).
 *   - 다시 정한 칸이 readable_from_v 와 다르면 FAIL(서가 칸 ≠ 잰 칸).
 *   - 다시 정한 칸이 없을 때: 잰 칸 − 목표 ≤ RUNG_TOLERANCE 면 PASS, ≥ 2 면 목표 칸으로 내려는 것이므로 FAIL.
 */
export function checkO5(a) {
  const target = Number(a.composed_spec?.target_v_level)
  const rv = a.readable_from_v
  if (!Number.isFinite(target) || a.composed_spec?.target_v_level == null) return notRun(O5, 'composed_spec.target_v_level 없음')
  if (rv == null) return notRun(O5, 'readable_from_v(DB 자) 없음')
  const d = rv - target
  const gap = `목표 V${target} 와 차이 ${d >= 0 ? '+' : ''}${d}`
  const re = a.retargeted_v_level
  if (re != null) {
    if (Number(re) !== rv) return res(O5, 'FAIL', `서가 칸(retargeted) V${re} ≠ DB 읽히는 칸 V${rv} — ${gap}`)
    return res(O5, 'PASS', `서가 칸(retargeted) V${re} = DB 읽히는 칸 V${rv} — ${gap}`)
  }
  if (d > RUNG_TOLERANCE) return res(O5, 'FAIL', `목표 칸 V${target} 로 내려 함 · DB 읽히는 칸 V${rv} (차이 ${d} > ${RUNG_TOLERANCE}) — retargeted_v_level=V${rv} 기록 또는 다시 쓰기`)
  return res(O5, 'PASS', `서가 칸 = DB 읽히는 칸 V${rv} — ${gap} ≤ ${RUNG_TOLERANCE}`)
}

/**
 * 검수 파일 → Map<`${article_id}|${gate}`, review[]>.
 * 파일 형식(docs/curriculum/ORIGINAL_GATES.md §검수 파일):
 *   { reviewer, model, reviewed_at, chunk?, reviews: [{ article_id, content_hash, gate:'O2'|'O6',
 *     verdict:'PASS'|'FAIL'|'NA', reason, evidence?:[...] }] }
 * 형식이 틀린 항목은 버리고 errors 에 적는다(버린 항목은 미실행으로 남는다).
 */
export function indexReviews(files) {
  const map = new Map()
  const errors = []
  for (const { name, doc } of files) {
    if (!doc || !Array.isArray(doc.reviews)) { errors.push(`${name}: reviews 배열 없음`); continue }
    if (!doc.reviewer || !doc.model) { errors.push(`${name}: reviewer·model 없음`); continue }
    for (const [i, r] of doc.reviews.entries()) {
      const bad =
        !r?.article_id ? 'article_id 없음'
        : !/^[0-9a-f]{64}$/.test(r.content_hash ?? '') ? 'content_hash 형식'
        : !['O2', 'O6'].includes(r.gate) ? `gate=${r.gate}`
        : !['PASS', 'FAIL', 'NA'].includes(r.verdict) ? `verdict=${r.verdict}`
        : r.gate === 'O6' && r.verdict === 'NA' ? 'O6 는 NA 불가'
        : !String(r.reason ?? '').trim() ? 'reason 없음'
        : null
      if (bad) { errors.push(`${name}#${i}: ${bad}`); continue }
      const k = `${r.article_id}|${r.gate}`
      if (!map.has(k)) map.set(k, [])
      map.get(k).push({ ...r, reviewer: doc.reviewer, model: doc.model, file: name })
    }
  }
  return { map, errors }
}

/** O2·O6 — 현재 해시에 묶인 검수만 센다. 하나라도 FAIL 이면 FAIL. 없으면 FAIL(미실행). */
export function checkReviewed(invariant, gate, articleId, hash, reviewMap) {
  const all = reviewMap.get(`${articleId}|${gate}`) ?? []
  const cur = all.filter((r) => r.content_hash === hash)
  if (!cur.length) {
    return notRun(invariant, all.length ? `독립 검수가 다른 본문 해시에 대한 것(${all.length}건) — 다시 검수` : '독립 검수 파일 없음')
  }
  const who = [...new Set(cur.map((r) => `${r.reviewer}/${r.model}`))].join(', ')
  const failed = cur.find((r) => r.verdict === 'FAIL')
  if (failed) return res(invariant, 'FAIL', `검수 ${who} — ${failed.reason}`)
  const na = cur.find((r) => r.verdict === 'NA')
  if (na && cur.every((r) => r.verdict === 'NA')) return res(invariant, 'NA', `해당 없음 — ${na.reason} (검수 ${who})`)
  const p = cur.find((r) => r.verdict === 'PASS') ?? na
  const ev = Array.isArray(p.evidence) && p.evidence.length ? ` · 근거 ${p.evidence.length}건` : ''
  return res(invariant, 'PASS', `검수 ${who} — ${p.reason}${ev}`)
}

/**
 * 한 글의 O1~O6 판정.
 * @param {object} p
 * @param {object} p.article  library_articles 행(id,source,license,content,content_hash,composed_spec,compose_batch_id,adapted_from_id,age_band,readable_from_v)
 * @param {{verdict:string,detail:string}|null} p.shelfResult  checkShelfDuplication 결과
 * @param {number} p.shelfSize
 * @param {Map} p.reviewMap   indexReviews(...).map
 */
export function planOriginalGates({ article, shelfResult, shelfSize, reviewMap }) {
  const computed = sha256(article.content ?? '')
  if (!article.content_hash) return { ok: false, error: 'library_articles.content_hash 가 비어 있다 — 트리거가 비교할 값이 없다.' }
  if (article.content_hash !== computed) {
    return { ok: false, error: `content_hash 불일치(저장 ${article.content_hash.slice(0, 12)}… · 본문 ${computed.slice(0, 12)}…) — 본문과 해시를 먼저 맞춘다.` }
  }
  const h = article.content_hash
  const rm = reviewMap ?? new Map()
  const results = [
    checkO1(article),
    checkReviewed(O2, 'O2', article.id, h, rm),
    checkO3(shelfResult, shelfSize),
    checkO4(article),
    checkO5(article),
    checkReviewed(O6, 'O6', article.id, h, rm),
  ]
  return { ok: true, hash: h, results }
}

export const passesCritical = (results) => !results.some((r) => r.severity === 'critical' && r.verdict === 'FAIL')

export function toRows(articleId, hash, results) {
  return results.map((g) => ({ article_id: articleId, invariant: g.invariant, severity: g.severity, verdict: g.verdict, detail: g.detail, content_hash: hash }))
}

/** O2·O6 검수 청크 — 글을 n 개 묶음으로 고르게 나눈다. */
export function makeReviewChunks(articles, n) {
  const size = Math.ceil(articles.length / n)
  const out = []
  for (let i = 0; i < articles.length; i += size) {
    out.push(articles.slice(i, i + size).map((a) => ({
      article_id: a.id,
      content_hash: a.content_hash,
      title: a.title,
      track: a.composed_spec?.track ?? null,
      target_v_level: a.composed_spec?.target_v_level ?? null,
      age_band: a.age_band ?? null,
      body: a.content,
    })))
  }
  return out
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
