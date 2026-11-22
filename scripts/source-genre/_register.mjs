// scripts/source-genre/_register.mjs
//
// 원장 구간 register 다시 붙이기(source_span_register) — 순수 함수만.

import crypto from 'node:crypto'

export const REGISTER_RUBRIC = 'register-judge-1'
export const REGISTERS = ['academic', 'essay', 'news', 'story', 'notice']
export const LEGAL_LICENSES = ['public_domain', 'cc0', 'cc_by', 'cc_by_sa']
export const POP_BANDS = ['hak1', 'hak2', 'top']

/** 모집단 한 구간인가(ledger-sample-export 와 같은 조건) — 아니면 빠지는 까닭. */
export function populationProblem({ band, span, ledger, article }) {
  if (!span || span.span_content_sha256 !== band.span_content_sha256) return 'hash_mismatch'
  if (!span.passage) return 'not_passage'
  if (!ledger || !['use', 'adapt'].includes(ledger.decision)) return 'decision'
  if (!article || article.display_only === true || article.copyright_safe_in_kr !== true || !LEGAL_LICENSES.includes(article.license_class)) return 'rights'
  return null
}

/** 고정 순서 — sha256(seed \0 span_id). */
export const rankOf = (seed, id) => crypto.createHash('sha256').update(`${seed}\0${id}`).digest('hex')

/**
 * 재판정 한 줄을 지금 행에 어떻게 반영할지(register-rejudge import).
 *   now = DB 의 지금 행 { span_id, span_content_sha256, register, reason_ko, run_id } · chunkSha = 청크에 낸 구간 해시.
 *   값이 다르면 register 를 바꾸고 reason_ko 앞에 「[이전 X]」 · 같으면 run_id 만 바꿔 다시 봤음을 남긴다. 행은 지우지 않는다.
 * @returns { skip } | { kind: 'changed' | 'same', patch }
 */
export function rejudgePatch(now, judged, chunkSha, run) {
  if (!now) return { skip: 'row_gone' }
  if (now.span_content_sha256 !== chunkSha) return { skip: 'row_hash_changed' }
  if (now.run_id === run) return { skip: 'already_rejudged' }
  if (now.register === judged.register) return { kind: 'same', patch: { run_id: run } }
  return { kind: 'changed', patch: { register: judged.register, reason_ko: `[이전 ${now.register}] ${judged.reason_ko.trim()}`, run_id: run } }
}

/** 판정 한 줄의 문제(없으면 null). want = 청크에 낸 { item_id → sha } · current = 지금 DB 구간 해시. */
export function registerRowProblem(row, want, current) {
  if (!row || typeof row.item_id !== 'string' || !want.has(row.item_id)) return 'not_in_chunk'
  if (!REGISTERS.includes(row.register)) return row.register ? 'bad_register' : 'empty_register'
  if (typeof row.reason_ko !== 'string' || !/[가-힣]/.test(row.reason_ko)) return 'no_korean_reason'
  const sha = current.get(row.item_id)
  if (!sha) return 'span_gone'
  if (sha !== want.get(row.item_id)) return 'hash_changed'
  return null
}
