// apps/web/src/lib/text-viewer/bookmark.ts
//
// 지문 워크스페이스의 북마크(별) — `texts.is_bookmarked` 영속화.
//
// 왜 이 파일이 생겼나: 헤더 버튼과 `B` 단축키가 로컬 state 만 뒤집고 있었다.
// 새로고침 한 번에 사라지는데 화면은 "B 키로 추가할 수 있어요" 라고 **가르치고** 있었고,
// `/text` 허브(`useTexts`)는 이미 `is_bookmarked` 를 읽어 카드에 별을 그리고 있었다 —
// 읽는 쪽만 있고 쓰는 쪽이 없었다. 컬럼도 인덱스도(`idx_texts_user_bookmark`) 이미 있으므로
// 마이그레이션 없이 쓰기만 연결한다.
//
// RLS: `texts` 는 auth.uid() = user_id 로 격리된다 — 남의 행은 0행 갱신으로 조용히 실패하지
// 않도록 `select('id')` 로 되받아 **갱신된 행이 있었는지**까지 확인한다.
//
// T-0398 — 읽기 상태를 셋으로 나눈다: loading · known · unavailable.
//   조회 실패를 「북마크 안 됨(false)」으로 접지 않는다(그러면 별을 누르는 순간 저장된 북마크를 지운다).
//   쓰기는 known 일 때만 — 모르는 상태에서는 짧은 안내만 하고 아무것도 보내지 않는다(자동 재시도 없음).
//   사용자가 이미 누른 뒤 도착한 늦은 읽기는 세대(ref) 비교로 버린다. 거부된 쓰기는 되돌리고 안내한다.

import { useCallback, useEffect, useRef, useState } from 'react'

import { createClient } from '@/lib/supabase/client'

/** 이 텍스트가 북마크돼 있는지. 행 없음 → false, 조회 실패 · 예외 → null(모름 — false 로 접지 않는다). */
export async function fetchBookmarked(textId: string): Promise<boolean | null> {
  try {
    const supabase = createClient()
    const { data, error } = await supabase
      .from('texts')
      .select('is_bookmarked')
      .eq('id', textId)
      .maybeSingle()
    if (error) return null
    if (!data) return false
    return (data as { is_bookmarked: boolean | null }).is_bookmarked === true
  } catch {
    return null
  }
}

/**
 * 북마크 저장. 성공 여부를 반드시 돌려준다 —
 * 호출부가 실패 시 낙관적 표시를 되돌릴 수 있어야 한다.
 */
export async function setBookmarked(
  textId: string,
  value: boolean,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const supabase = createClient()
  const { data, error } = await supabase
    .from('texts')
    .update({ is_bookmarked: value })
    .eq('id', textId)
    .select('id')
  if (error) return { ok: false, error: error.message }
  if (!data || data.length === 0) {
    return { ok: false, error: '이 글에 북마크를 저장할 권한이 없어요' }
  }
  return { ok: true }
}

export type BookmarkState = { state: 'loading' } | { state: 'known'; value: boolean } | { state: 'unavailable' }

export type BookmarkNotice =
  | { kind: 'not_ready'; state: 'loading' | 'unavailable' }
  | { kind: 'save_failed'; error: string }

export interface BookmarkDeps {
  fetch: (textId: string) => Promise<boolean | null>
  save: (textId: string, value: boolean) => Promise<{ ok: true } | { ok: false; error: string }>
}

const DEFAULT_DEPS: BookmarkDeps = { fetch: fetchBookmarked, save: setBookmarked }

/**
 * 지문 화면의 북마크 상태 — 읽기 · 토글 · 되돌림 · 안내.
 * @param onNotice 모르는 상태에서 누름 · 저장 거부 때 한 번 부른다(화면이 토스트로 보인다)
 */
export function useTextBookmark(textId: string, onNotice: (n: BookmarkNotice) => void, deps: BookmarkDeps = DEFAULT_DEPS) {
  const [bookmark, setBookmark] = useState<BookmarkState>({ state: 'loading' })
  const [saving, setSaving] = useState(false)
  /** 사용자 토글 · 글 바뀜마다 증가 — 그 전에 시작된 읽기 결과는 적용하지 않는다 */
  const gen = useRef(0)
  const savingRef = useRef(false)
  const stateRef = useRef<BookmarkState>(bookmark)
  stateRef.current = bookmark
  const depsRef = useRef(deps)
  depsRef.current = deps
  const noticeRef = useRef(onNotice)
  noticeRef.current = onNotice

  useEffect(() => {
    const my = ++gen.current
    setBookmark({ state: 'loading' })
    let alive = true
    depsRef.current
      .fetch(textId)
      .catch(() => null)
      .then((v) => {
        if (!alive || gen.current !== my) return
        setBookmark(v === null ? { state: 'unavailable' } : { state: 'known', value: v })
      })
    return () => {
      alive = false
    }
  }, [textId])

  const toggle = useCallback(() => {
    const cur = stateRef.current
    if (cur.state !== 'known') {
      noticeRef.current({ kind: 'not_ready', state: cur.state })
      return
    }
    if (savingRef.current) return
    const prev = cur.value
    const next = !prev
    const my = ++gen.current // 진행 중인 늦은 읽기가 이 토글을 덮지 못하게
    savingRef.current = true
    setSaving(true)
    setBookmark({ state: 'known', value: next })
    depsRef.current
      .save(textId, next)
      .catch((e: unknown) => ({ ok: false as const, error: e instanceof Error ? e.message : '연결이 끊겼어요' }))
      .then((res) => {
        if (!res.ok && gen.current === my) {
          // 낙관적 표시를 되돌린다 — 저장 안 된 별을 저장된 것처럼 두지 않는다.
          setBookmark({ state: 'known', value: prev })
          noticeRef.current({ kind: 'save_failed', error: res.error })
        }
      })
      .finally(() => {
        savingRef.current = false
        setSaving(false)
      })
  }, [textId])

  return { bookmark, isBookmarked: bookmark.state === 'known' && bookmark.value, saving, toggle }
}
