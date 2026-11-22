// scripts/source-genre/_seed.mjs
//
// 씨앗 원천 · 씨앗 카드 드레인(설계 ★ 19:25 · ★★ 19:28 · 19:40 ④) — 닫힌 값 · 줄 검사. 순수 함수만(DB · 파일 없음).
// 씨앗 카드에는 원문 문장을 넣지 않는다. 원문을 받지 않으므로 「원문 연속 8낱말」 은 꼴로 막는다:
//   한 칸 안에 끊김(쉼표 · 쌍반점 · 쌍점 · 가운뎃점 · 괄호 · 줄표 · 빗금) 없이 이어진 낱말이 8개 이상이면 거부 · 문장 끝 부호(. ! ?)가 2개 이상이면 거부.

import { GENRE_VALUES } from './_genre.mjs'
import { classifyHost } from './_host-class.mjs'
import { ORIGIN_VALUES } from './_origins.mjs'

export const PUBLIC_SCOPES = ['publisher_preview', 'author_open', 'open_access', 'none']
export const RIGHTS_BUNDLES = ['A', 'B', 'C']
export const SKELETON_ROLES = ['claim', 'evidence', 'example', 'counter', 'conclusion']
export const MAX_RUN_WORDS = 7 // 8 낱말 이상 이어지면 거부
export const LIMITS = { topic: 120, term: 40, terms: 20, kind: 80, skeleton: 8 }

const str = (v) => (typeof v === 'string' ? v.trim() : '')
const authorsOf = (v) => (Array.isArray(v) ? v : str(v).split(/\s*;\s*/)).map((a) => str(a)).filter(Boolean)
const intOrNull = (v) => (Number.isInteger(v) ? v : /^\d{4}$/.test(String(v ?? '')) ? Number(v) : null)

/** 같은 원천 판단 키 — 제목(소문자 · 공백 · 부호 정리) + 저자 성(정렬). */
export function originKey(title, authors) {
  const t = str(title).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
  const a = authorsOf(authors).map((x) => x.toLowerCase().replace(/[^\p{L}\p{N} ]+/gu, '').trim().split(/\s+/).pop()).sort().join('|')
  return `${t}#${a}`
}

/** 주소의 호스트 갈래 — 비공식 사본이면 { blocked: true, rule }. 주소가 없거나 못 읽으면 { blocked: false, missing }. */
export function urlBlock(url, sourceKind = null) {
  if (!str(url)) return { blocked: false, missing: true }
  if (!/^https?:\/\//.test(url)) return { blocked: true, rule: 'bad_url' }
  const c = classifyHost(url, '', sourceKind)
  if (!c) return { blocked: true, rule: 'bad_url' }
  return c.host_class === 'unofficial_copy' ? { blocked: true, rule: c.rule } : { blocked: false, host_class: c.host_class, needs_review: !!c.needs_review }
}

/** 조사 파일 한 줄 → source_seed_origin 행. { row } 또는 { problem }. */
export function originRow(raw, run) {
  const title = str(raw?.title)
  if (!title || title.length > 500) return { problem: 'no_title' }
  const url = str(raw.url ?? raw.source_url ?? raw.evidence_url) || null
  // 공개 범위를 모르면 넣지 않는다(PUBLIC_SCOPES 에 unknown 을 두지 않음 · 건너뛴 수로만 — src-scout 보고 2026-11-22)
  if (raw.public_scope === 'unknown') return { problem: 'public_scope_unknown' }
  const block = urlBlock(url, ORIGIN_VALUES.source_kind.includes(raw.source_kind) ? raw.source_kind : null)
  if (block.blocked) return { problem: `unofficial_url:${block.rule}` }
  const pick = (k, list) => (raw[k] == null || raw[k] === '' ? null : list.includes(raw[k]) ? raw[k] : undefined)
  const field = pick('field', ORIGIN_VALUES.field)
  const source_kind = pick('source_kind', ORIGIN_VALUES.source_kind)
  const audience_level = pick('audience_level', ORIGIN_VALUES.audience_level)
  for (const [k, v] of Object.entries({ field, source_kind, audience_level })) if (v === undefined) return { problem: `bad_${k}` }
  const closeness = raw.closeness
  if (!Number.isInteger(closeness) || closeness < 0 || closeness > 5) return { problem: 'bad_closeness' }
  const tier = raw.closeness_tier ?? null
  if (tier != null && !(Number.isInteger(tier) && tier >= 1 && tier <= 4)) return { problem: 'bad_closeness_tier' }
  const public_scope = raw.public_scope ?? (url ? null : 'none')
  if (!PUBLIC_SCOPES.includes(public_scope)) return { problem: 'bad_public_scope' }
  const rights_bundle = raw.rights_bundle ?? 'C' // 모르면 가장 좁게(재작업 길만)
  if (!RIGHTS_BUNDLES.includes(rights_bundle)) return { problem: 'bad_rights_bundle' }
  const from = raw.from_origin_id ?? null
  if (from != null && !/^[a-f0-9]{64}$/.test(from)) return { problem: 'bad_from_origin_id' }
  return {
    row: {
      title, authors: authorsOf(raw.authors), publisher: str(raw.publisher) || null, year: intOrNull(raw.year), series: str(raw.series) || null,
      source_url: url, field, source_kind, audience_level, closeness_tier: tier, closeness, public_scope, rights_bundle,
      from_origin_id: from, basis: str(raw.basis ?? raw.note).slice(0, 500) || null, picked_by: run,
    },
  }
}

/** 이어진 낱말의 가장 긴 길이 — 끊김 부호에서 끊는다. */
export function longestRun(text) {
  let best = 0
  // 라틴 문자 낱말만 센다 — 한국어 어절 · 그 밖 문자는 끊는 자리(원문 보호 대상은 영어 원문)
  for (const part of str(text).split(/[,;:·•()[\]{}–—/|"“”]+|\s-\s/)) {
    let n = 0
    for (const w of part.split(/\s+/).filter(Boolean)) {
      if (/^[\p{Script=Latin}\p{N}'’.!?-]*\p{Script=Latin}[\p{Script=Latin}\p{N}'’.!?-]*$/u.test(w)) { n++; if (n > best) best = n }
      else if (/[\p{L}]/u.test(w)) n = 0
    }
  }
  return best
}
const sentenceEnds = (text) => (str(text).match(/[.!?](\s|$)/g) ?? []).length

/** 원문 같아 보이는 칸이면 까닭(없으면 null). */
export function textProblem(name, text, max) {
  const t = str(text)
  if (!t) return `empty_${name}`
  if (t.length > max) return `long_${name}`
  if (longestRun(t) > MAX_RUN_WORDS) return `run8_${name}`
  if (sentenceEnds(t) >= 2) return `sentences_${name}`
  return null
}

/** 카드 한 장의 문제(없으면 null). origin = DB 의 source_seed_origin 행. */
export function cardProblem(card, origin) {
  if (!card || typeof card !== 'object') return 'not_object'
  if (!origin) return 'origin_missing'
  if (origin.public_scope === 'none') return 'origin_not_public'
  const url = str(card.source_url) || origin.source_url
  const block = urlBlock(url, origin.source_kind ?? null)
  if (block.missing) return 'no_source_url'
  if (block.blocked) return `unofficial_url:${block.rule}`
  if (block.needs_review) return 'url_needs_review'
  let p = textProblem('topic', card.topic, LIMITS.topic)
  if (p) return p
  if (!Array.isArray(card.key_terms) || card.key_terms.length < 1 || card.key_terms.length > LIMITS.terms) return 'bad_key_terms'
  for (const t of card.key_terms) if ((p = textProblem('term', t, LIMITS.term))) return p
  const sk = card.thesis_skeleton
  if (!Array.isArray(sk) || sk.length < 1 || sk.length > LIMITS.skeleton) return 'bad_skeleton'
  for (const s of sk) {
    if (!s || Object.keys(s).length !== 2 || !SKELETON_ROLES.includes(s.role)) return 'bad_skeleton_role'
    if ((p = textProblem('kind', s.kind, LIMITS.kind))) return p
  }
  for (const k of ['mode', 'register', 'field']) if (card[k] != null && !GENRE_VALUES[k].includes(card[k])) return `bad_${k}`
  if (!Number.isInteger(card.closeness) || card.closeness < 0 || card.closeness > 5) return 'bad_closeness'
  return null
}

/**
 * 원천 없이 만든 카드(origin_id 없음 · from_origin_id + source_url)의 원천 잇기 계획 — 순수 함수.
 * cards: 카드 목록 · batch: next-batch.json items · existing: DB source_seed_origin 행(from_origin_id · source_url 포함).
 * 키 = from_origin_id + source_url(같은 기출 출처에서 주소가 다른 원천이 있을 수 있다).
 * 카드가 0장인 원천은 넣지 않는다(원천과 주소가 다른 저작이던 자리 등). 넣을 원천은 originRow 로 다시 거르고(막힘 · 확인 필요면 원천 · 카드 모두 건너뜀).
 * → { insert: [{ key, row }], link: Map(key → 기존 원천 id | null(새로 넣을 것)), skip: { key: 까닭 } }
 */
export const bookKey = (fromOriginId, url) => `${fromOriginId}|${str(url)}`
export function planBookOrigins(cards, batch, existing, run) {
  const used = new Set(cards.filter((c) => c?.from_origin_id).map((c) => bookKey(c.from_origin_id, c.source_url)))
  const have = new Map(existing.filter((o) => o.from_origin_id).map((o) => [bookKey(o.from_origin_id, o.source_url), o.id]))
  const inBatch = new Map(batch.filter((b) => b?.from_origin_id).map((b) => [bookKey(b.from_origin_id, b.url ?? b.source_url), b]))
  const insert = [], link = new Map(), skip = {}
  for (const key of used) {
    if (have.has(key)) { link.set(key, have.get(key)); continue }
    const raw = inBatch.get(key)
    if (!raw) { skip[key] = 'origin_not_in_batch'; continue }
    const kind = ORIGIN_VALUES.source_kind.includes(raw.source_kind) ? raw.source_kind : null
    const url = str(raw.url ?? raw.source_url)
    if (url && urlBlock(url, kind).needs_review) { skip[key] = 'origin_needs_review'; continue }
    const { row, problem } = originRow(raw, run)
    if (problem) { skip[key] = `origin_${problem}`; continue }
    insert.push({ key, row })
    link.set(key, null)
  }
  return { insert, link, skip }
}

/** 카드 → source_seed_card 행(검사를 통과한 것만). */
export function cardRow(card, origin, run) {
  return {
    origin_ref: origin.id, source_url: str(card.source_url) || origin.source_url, rights_bundle: origin.rights_bundle,
    topic: str(card.topic), key_terms: card.key_terms.map(str), thesis_skeleton: card.thesis_skeleton.map((s) => ({ role: s.role, kind: str(s.kind) })),
    mode: card.mode ?? null, register: card.register ?? null, field: card.field ?? null, closeness: card.closeness, picked_by: run,
  }
}
