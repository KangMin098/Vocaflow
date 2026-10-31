// apps/web/src/lib/flashcard/owned-set-words.ts
// 추천 단어장으로 여는 개인 카드: 완전한 정본 표제어 ∩ 본인 단어, 그 뒤 세션 상한.
import 'server-only'

import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@vocaflow/types'
import { isValidContentRef } from '@/lib/content/content-ref'
import { resolveSessionReturnHref, sanitizeInternalPath } from '@/lib/layout/session-return'
import { pagedSelect } from '@/lib/supabase/paged-select'
import { fetchAllStudyVocabulariesOrdered } from '@/lib/wordvault/study-queries'
import { adaptPersonalFlashcardRows } from './hub-words'
import type { FlashcardWord } from '@/types/flashcard'

type OwnedSetQuery = { owned?: unknown; set?: unknown; text?: unknown; chapter?: unknown; limit?: unknown; from?: unknown }
export type OwnedSetScope = { kind: 'none' } | { kind: 'invalid' } | { kind: 'owned'; setId: string; limit: number }

/** owned 파라미터가 있으면 유효한 단일 set 범위만 허용한다. 잘못된 값은 기존 큐로 흘리지 않는다. */
export function parseOwnedSetScope(query?: OwnedSetQuery): OwnedSetScope {
  if (query?.owned === undefined) return { kind: 'none' }
  if (query.owned !== '1' || typeof query.set !== 'string' || !isValidContentRef({ type: 'set', id: query.set }) || query.text !== undefined || query.chapter !== undefined) return { kind: 'invalid' }
  let limit = 40
  if (query.limit !== undefined) {
    if (typeof query.limit !== 'string' || !/^[1-9]\d*$/.test(query.limit)) return { kind: 'invalid' }
    const n = Number(query.limit)
    if (!Number.isSafeInteger(n)) return { kind: 'invalid' }
    limit = Math.min(n, 40)
  }
  return { kind: 'owned', setId: query.set.toLowerCase(), limit }
}

/** 재개할 때도 owned의 불량·중복 값을 유지한다. 알려진 범위와 검증한 내부 from만 싣는다. */
export function ownedSetSessionLinks(query?: OwnedSetQuery): { reopenHref: string; backHref: string } {
  const qs = new URLSearchParams()
  for (const key of ['set', 'owned', 'limit', 'text', 'chapter'] as const) {
    const value = query?.[key]
    if (value === undefined) continue
    const values = Array.isArray(value) ? value : [value]
    if (values.length === 0) qs.append(key, '')
    for (const entry of values) qs.append(key, typeof entry === 'string' ? entry : 'invalid')
  }
  const from = typeof query?.from === 'string' ? query.from : null
  const safeFrom = sanitizeInternalPath(from)
  if (safeFrom) qs.set('from', safeFrom)
  return { reopenHref: `/flashcard/play?${qs.toString()}`, backHref: resolveSessionReturnHref(from, null, '/diagnostic') }
}

/** null 은 게시 여부·조회 실패를 구분해 공개하지 않는 unavailable, 성공한 [] 는 이 세트의 보유 단어 0개다. */
export async function fetchOwnedSetFlashcardWords(
  client: SupabaseClient<Database>,
  userId: string,
  setId: string,
  limit = 40,
): Promise<{ title: string; words: FlashcardWord[] } | null> {
  if (!userId || !isValidContentRef({ type: 'set', id: setId }) || !Number.isSafeInteger(limit) || limit < 1) return null
  try {
    const { data: set, error } = await client.from('shared_word_sets').select('id, title, is_published').eq('id', setId).maybeSingle()
    if (error || !set || set.id !== setId || set.is_published !== true || typeof set.title !== 'string') return null
    const members = await pagedSelect<{ word: string; lemma: string | null }>(async (from, to) => {
      const page = await client.from('shared_words').select('id, word, lemma').eq('set_id', setId).order('id', { ascending: true }).range(from, to)
      if (!page.error && !Array.isArray(page.data)) return { data: null, error: { message: '단어장 목록을 확인하지 못했어요' } }
      return page
    }, 'flashcard owned-set membership')
    const headwords = new Set<string>()
    for (const member of members) {
      if (typeof member.word !== 'string' || (member.lemma !== null && typeof member.lemma !== 'string')) return null
      // subscribeSet 과 같은 원형 우선·대소문자 접기. 개인 행은 복제·정본 뜻으로 덮어쓰지 않는다.
      const headword = (member.lemma?.trim() || member.word).toLowerCase()
      if (!headword) return null
      headwords.add(headword)
    }
    if (headwords.size === 0) return { title: set.title, words: [] }
    const rows = await fetchAllStudyVocabulariesOrdered(client, userId)
    if (rows.some(row => typeof row.word !== 'string')) return null
    const selected = rows.filter(row => headwords.has(row.word.toLowerCase())).slice(0, Math.min(limit, 40))
    return { title: set.title, words: await adaptPersonalFlashcardRows(client, selected) }
  } catch {
    return null
  }
}
