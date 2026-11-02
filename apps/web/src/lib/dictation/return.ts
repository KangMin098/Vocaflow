// apps/web/src/lib/dictation/return.ts
//
// 받아쓰기 설정 → 세션 → 결과 → 같은 자료 재시도 동안 **들어온 자리(?from=)** 를 잃지 않게 잇는다.
// 읽던 글에서 시작한 받아쓰기(ModePills `/dictate/setup?text=…&from=…`)가 세션 · 결과로 넘어가며 from 을 버려,
// 세션 틀의 닫기/Esc 와 결과 화면에서 읽던 글로 돌아갈 길이 없었다.
//
// ⚠️ from 은 권한 증명이 아니다 — 목적지는 자기 권한 검사를 그대로 한다. 검사는 기존 sanitizeInternalPath(내부 경로만) 하나다.

import { sanitizeInternalPath } from '@/lib/layout/session-return'
import { wordVaultSearchHref } from '@/lib/dictation/word-vault-link'

/**
 * 안전한 내부 from 만 — 아니면 null(링크 · 쿼리에 쓰지 않는다).
 * 받아쓰기 자신(/dictate · /dictate/…)도 버린다 — 「하던 학습으로」가 받아쓰기 안을 맴돌고, 홈은 따로 버튼이 있다(리뷰 P3).
 */
export function dictationFrom(raw: string | null | undefined): string | null {
  const safe = sanitizeInternalPath(raw)
  if (!safe || /^\/dictate(?:[/?#]|$)/.test(safe)) return null
  return safe
}

/** href 에 안전한 from 을 덧붙인다. from 이 없거나 불량이면 href 그대로. */
export function withDictationFrom(href: string, from: string | null | undefined): string {
  const safe = dictationFrom(from)
  if (!safe) return href
  return `${href}${href.includes('?') ? '&' : '?'}from=${encodeURIComponent(safe)}`
}

export interface DictationRetrySource {
  textId?: string | null
  sharedSetId?: string | null
  chapterIdx?: number | null
}

/**
 * 같은 자료로 되돌아가는 링크.
 * 붙여넣은 글(custom)은 저장하지 않으므로 되돌아갈 자료가 없고,
 * 오늘의 받아쓰기(daily)는 내일 다시 조립되는 것이라 허브가 옳은 목적지다 — 그 갈래에는 from 도 붙이지 않는다.
 */
export function dictationRetryHref(s: DictationRetrySource, from?: string | null): string {
  if (s.textId) return withDictationFrom(`/dictate/setup?text=${s.textId}`, from)
  if (s.sharedSetId) {
    const ch = s.chapterIdx ? `&chapter=${s.chapterIdx}` : ''
    return withDictationFrom(`/dictate/setup?set=${s.sharedSetId}${ch}`, from)
  }
  return '/dictate'
}

/**
 * 확인된 결과 화면 경로 — sessionId 는 인코딩하고, 원래 from 은 기존 withDictationFrom(안전한 내부 경로 · 받아쓰기 자신 제외)만 잇는다.
 * 호출하는 쪽이 「지금 요청한 세션과 같고 주인이 확인된」 결과의 id 만 넘긴다 — 이 함수는 권한을 증명하지 않는다(결과 화면이 다시 확인한다).
 */
export function dictationResultHref(sessionId: string, from?: string | null): string {
  return withDictationFrom(`/dictate/results?sessionId=${encodeURIComponent(sessionId)}`, from)
}

/**
 * 놓친 낱말 → WordVault 검색 + 같은 결과로 돌아올 from(T-0394). WordVault 의 기존 SessionFrame 닫기/Esc 가 이 from 으로 돌아온다.
 * 확인된 세션 id 가 없거나(빈 값 · 로컬 세션) 결과 경로가 내부 경로 검사에 걸리면 새 복귀를 만들지 않고 기존 검색 링크 그대로다.
 * URL 에는 낱말 · 세션 id · 원래 경로만 — UID · 입력문 · 답은 싣지 않는다. 스크롤 · 펼친 카드 보존은 약속하지 않는다.
 */
export function missedWordLookupHref(word: string, verifiedSessionId: string | null | undefined, from?: string | null): string | null {
  const base = wordVaultSearchHref(word)
  if (!base || !verifiedSessionId || verifiedSessionId.startsWith('local-')) return base
  const back = sanitizeInternalPath(dictationResultHref(verifiedSessionId, from))
  if (!back) return base
  return `${base}&${new URLSearchParams({ from: back }).toString()}`
}
