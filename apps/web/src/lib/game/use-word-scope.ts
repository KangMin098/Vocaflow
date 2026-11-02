// apps/web/src/lib/game/use-word-scope.ts
//
// 게임 단어 스코프 해석 — 모든 게임(스캐폴드 17종 + 독립 3D wordblitz)의 단일 진입점.
//
// ── 스코프 3단 ────────────────────────────────────────────────────
//   ① explicit : ?set= / ?text= / ?book= (+?chapter=) → 그 자료의 단어
//   ② mine     : 스코프 없음 + 단어가 필요한 게임 → 사용자 due 큐 (아케이드 기본)
//   ③ demo     : ①②로 최소 단어를 못 채움 → 게임 내장 맛보기 풀(wordPool=undefined)
//
// 왜 훅으로 뽑았나:
//   play-scaffold 와 /play/wordblitz/page.tsx 가 같은 스코프 로직을 각자 복제하고 있었고,
//   v07.4 에서 ②를 스캐폴드에만 넣자 카탈로그가 `source:'mine'` 이라 광고한 wordblitz 가
//   정작 내 단어를 안 쓰는 불일치가 생겼다. 한 곳에서 해석해 두 경로가 같이 따라오게 한다.
//
// minWords === 0(내장 뱅크 게임)이면 ②를 시도하지 않는다 — 불필요한 쿼리 차단.

'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'next/navigation'

import type { Word } from '@/components/game/_shared/gamekit'
import { fetchDueGameWords } from '@/lib/game/due-words'
import { createClient } from '@/lib/supabase/client'
import { fetchWordsForContent } from '@/lib/workspace/scoped-words'
import { contentRefFromScope } from '@/lib/content/content-ref'

export type ScopeKind = 'explicit' | 'mine' | 'bank'

export interface WordScope {
  /** 로딩 중(explicit/mine 조회 대기) — 게임 렌더 전 스피너 */
  loading: boolean
  kind: ScopeKind
  /** explicit 인데 minWords 미달 — 호출부가 안내 화면을 띄운다 */
  insufficient: boolean
  /** 맛보기 폴백(내 단어 부족) — 라벨로 반드시 표기 */
  demo: boolean
  /** 게임에 넘길 단어. undefined = 게임 내장 풀 사용 */
  words: Word[] | undefined
  /** ResourceContext 라벨 */
  title: string
  subtitle: string
  /** 원본 쿼리 — 복귀 경로·점수 적재에 필요 */
  set?: string
  text?: string
  /** 큐레이션 도서 — enroll 없이 챕터 단어장으로 논다 (Phase 2 스코프 일반화) */
  book?: string
  from?: string
  chapter: number | null
  /**
   * 이 판의 주인 — 단어를 **실제로 읽은** 브라우저 사용자(로그인 없음 = null). undefined = 아직 모름(로딩).
   * 기록 · 화면 경계(useGameSessionRecorder)가 이 값에 결속한다 — 나중에 따로 읽은 신원으로 자료 주인을 추론하지 않는다.
   * 권한 증명이 아니다(서버 기록은 언제나 서버 getUser · RLS).
   */
  viewerId?: string | null
  /**
   * 단어 읽기 실패(로그인 확인 장애 · 단어 읽기 오류 · 예외) — 「단어가 없다」와 다르다.
   * 소비자는 기존 폴백(맛보기 · 단어 부족 안내)을 그대로 쓰되, 문구는 실패를 사실대로 말한다.
   * WordBlitz 페이지는 이 값으로 읽기 오류 + 수동 재시도를 띄운다.
   */
  readFailed?: boolean
  /** 실패 뒤 수동 재시도 — 새 클라이언트로 getUser → 같은 읽기 한 번. 진행 중이면 무시. 자동 재시도 없음. */
  retry?: () => void
}

/** getUser 결과 중 「세션 없음 확정」(로그아웃) — 이것만 비로그인으로 본다. 그 밖의 오류는 장애. */
function isSessionMissing(error: unknown): boolean {
  return !!error && typeof error === 'object' && (error as { name?: unknown }).name === 'AuthSessionMissingError'
}

interface Loaded {
  kind: 'explicit' | 'mine'
  words: Word[]
  title: string
  subtitle: string
  /** 이 단어를 읽을 때의 사용자 */
  viewerId: string | null
  readFailed: boolean
}

export function useGameWordScope({
  label,
  minWords,
}: {
  /** 게임 표시명 — 폴백 라벨 */
  label: string
  /** 이 게임이 필요로 하는 최소 단어 수. 0 = 내장 뱅크 게임 */
  minWords: number
}): WordScope {
  const searchParams = useSearchParams()
  const set = searchParams.get('set') ?? undefined
  const text = searchParams.get('text') ?? undefined
  const book = searchParams.get('book') ?? undefined
  const from = searchParams.get('from') ?? undefined
  const chapterNum = Number(searchParams.get('chapter'))
  const chapter = Number.isInteger(chapterNum) && chapterNum > 0 ? chapterNum : null

  const explicit = !!(set || text || book)
  const needsWords = minWords > 0
  const useMine = !explicit && needsWords
  const loadsPool = explicit || useMine

  const [loaded, setLoaded] = useState<Loaded | null>(null)
  // 수동 재시도 — attempt 가 바뀌면 같은 읽기를 한 번 더. inflight 는 연타 잠금, generation 은 늦은 옛 응답 차단.
  const [attempt, setAttempt] = useState(0)
  const inflightRef = useRef(false)
  const generationRef = useRef(0)
  // 내장 뱅크 게임도 기록(scores)은 남긴다 — 그 판의 주인은 시작 때의 사용자
  const [bankViewer, setBankViewer] = useState<string | null | undefined>(undefined)
  useEffect(() => {
    if (loadsPool) return
    let mounted = true
    void createClient()
      .auth.getUser()
      .then(({ data: { user } }) => {
        if (mounted) setBankViewer(user?.id ?? null)
      })
      .catch(() => {
        if (mounted) setBankViewer(null)
      })
    return () => {
      mounted = false
    }
  }, [loadsPool])

  useEffect(() => {
    if (!loadsPool) return
    let mounted = true
    const generation = ++generationRef.current
    const live = () => mounted && generation === generationRef.current
    const finish = (next: Loaded) => {
      if (!live()) return
      inflightRef.current = false
      setLoaded(next)
    }
    void (async () => {
      let viewerId: string | null = null
      try {
        const client = createClient()
        const {
          data: { user },
          error: authError,
        } = await client.auth.getUser()
        viewerId = user?.id ?? null

        if (explicit) {
          // 표현을 ContentRef 하나로 — 유형이 늘어도 어댑터 한 곳만 는다(Phase 2).
          const ref = contentRefFromScope({ set, text, book, chapter })
          const res = await fetchWordsForContent(client, ref, user?.id ?? null)
          finish({
            kind: 'explicit',
            words: (res?.words ?? []).map((w) => ({
              en: w.word,
              ko: w.meaning,
              pron: w.pronunciation || undefined,
              example: w.example || undefined,
              pos: w.pos || undefined,
              inflected: w.inflectedForms && w.inflectedForms.length > 0 ? w.inflectedForms : undefined,
            })),
            title: res?.title ?? label,
            subtitle: res?.subtitle ?? '',
            viewerId,
            readFailed: false,
          })
          return
        }

        // mine — 로그인이 없으면 빈 맛보기로 degrade 한다.
        //
        // ⚠️ 이 분기는 **평소에는 닿지 않는다** (실측 2026-09-05). `/play/*` 는 보호 라우트라
        //    미들웨어가 로그인 폼으로 먼저 보낸다(`lib/auth/protected-routes.ts`). 남겨 두는 이유는
        //    세션이 게임 도중 만료되는 경우 하나뿐이다 — 그때 빈 화면 대신 맛보기가 뜬다.
        //    단 「세션 없음 확정」만 비로그인이다 — 그 밖의 getUser 오류(네트워크 등)는 읽기 실패다.
        if (!user) {
          const failed = !!authError && !isSessionMissing(authError)
          finish({ kind: 'mine', words: [], title: label, subtitle: '', viewerId: null, readFailed: failed })
          return
        }
        const due = await fetchDueGameWords(client, user.id)
        finish({
          kind: 'mine',
          words: due.words,
          title: '내 복습 단어',
          subtitle: `${due.words.length}개 · 복습 임박순`,
          viewerId: user.id,
          readFailed: due.failed === true,
        })
      } catch {
        // 예외(거부된 요청)로 끝없이 로딩하지 않는다 — 실패로 끝낸다.
        finish({ kind: explicit ? 'explicit' : 'mine', words: [], title: label, subtitle: '', viewerId, readFailed: true })
      }
    })()
    return () => {
      mounted = false
    }
  }, [loadsPool, explicit, set, text, book, chapter, label, attempt])

  const failedNow = loaded?.readFailed === true
  const retry = useCallback(() => {
    if (!failedNow || inflightRef.current) return
    inflightRef.current = true
    setLoaded(null)
    setAttempt((n) => n + 1)
  }, [failedNow])

  if (!loadsPool) {
    return {
      loading: false,
      kind: 'bank',
      insufficient: false,
      demo: false,
      words: undefined,
      title: label,
      subtitle: '큐레이션 세계',
      set,
      text,
      book,
      from,
      chapter,
      viewerId: bankViewer,
    }
  }

  if (loaded === null) {
    return {
      loading: true,
      kind: explicit ? 'explicit' : 'mine',
      insufficient: false,
      demo: false,
      words: undefined,
      title: label,
      subtitle: '',
      set,
      text,
      book,
      from,
      chapter,
    }
  }

  const enough = loaded.words.length >= minWords
  // explicit 은 사용자가 "이 자료로"를 명시했으므로 몰래 다른 단어로 바꿔치지 않고 안내한다.
  // mine 은 막지 않고 맛보기로 degrade — 단, demo=true 로 라벨에 명시.
  const insufficient = loaded.kind === 'explicit' && !enough
  const demo = loaded.kind === 'mine' && !enough
  const readFailed = loaded.readFailed

  return {
    loading: false,
    kind: loaded.kind,
    insufficient,
    demo,
    words: enough ? loaded.words : undefined,
    title: demo ? '맛보기 단어' : loaded.title,
    subtitle: demo
      ? readFailed
        ? '내 단어를 불러오지 못해 맛보기 단어로 진행해요'
        : '내 단어장이 채워지면 내 단어로 바뀌어요'
      : loaded.subtitle,
    set,
    text,
    book,
    from,
    chapter,
    viewerId: loaded.viewerId,
    readFailed,
    ...(readFailed ? { retry } : {}),
  }
}
