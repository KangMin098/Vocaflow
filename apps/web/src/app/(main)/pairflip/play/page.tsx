// apps/web/src/app/(main)/pairflip/play/page.tsx
// 풀스크린 라우트 (*/play) — Sidebar/FlowNav 자동 숨김.
//   · 일반: sessionStorage 의 config(레벨/모드) 필요 — 없으면 /pairflip redirect.
//   · 계획 launch: ?set=/?text= 있으면 그 자료 단어로(default Normal config, scoped-pairs). 로그인 없이도 그 자료로 논다.
//   · 읽기가 실패하면(getUser 장애 · 단어 읽기 거부) 게임을 띄우지 않고 읽기 오류 + 같은 설정 · 같은 자료 수동 재시도.
//     예전에는 실패를 「로그인 안 됨 + 빈 판」으로 접어서, 판 화면이 null 주인과 실제 사용자를 비교해 「계정이 바뀌었다」고
//     잘못 알리거나 mock 판으로 넘어갔다. 일반 큐는 T-0391 에서 고쳤고, 계획 launch 경로는 같은 접기가 남아 있어
//     로그인한 학습자의 세트 읽기가 한 번 끊기면 「로그인 상태가 바뀌었어요」 가 떴다 — 같은 읽기 오류 경로로 합친다.
//     세션 없음으로 확정된 로그아웃 · 진짜 빈 결과는 예전 정책 그대로다.

'use client'

import { useRouter } from 'next/navigation'
import { useCallback, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { Loader2 } from 'lucide-react'

import { STORAGE_KEYS } from '@/components/pairflip/constants'
import type { PairFlipMockWord } from '@/components/pairflip/mock-data'
import { PairFlipGameScreen } from '@/components/pairflip/PairFlipGameScreen'
import type { PairFlipConfig } from '@/components/pairflip/types'
import { contentRefFromScope, type ContentRef } from '@/lib/content/content-ref'
import { fetchDuePairs, PAIRFLIP_MAX_PAIRS } from '@/lib/pairflip/due-pairs'
import { fetchScopedPairs } from '@/lib/pairflip/scoped-pairs'
import { createClient } from '@/lib/supabase/client'

/** 계획 launch(scoped) 진입 default — 사전 config 없이 바로 시작. */
const SCOPED_CONFIG: PairFlipConfig = { level: 'normal', mode: 'word_meaning' }

/** 계획 launch 의 자료 — 재시도가 같은 자료를 다시 읽는다 */
type ScopedLaunch = { set?: string; text?: string; chapter: number | null }

/** supabase-js 는 세션 쿠키가 없으면 { user: null, error: AuthSessionMissingError } — 로그아웃 확정이지 장애가 아니다 */
function isSessionMissing(error: unknown): boolean {
  return typeof error === 'object' && error !== null && (error as { name?: unknown }).name === 'AuthSessionMissingError'
}

export default function PairFlipPlayPage() {
  const router = useRouter()
  const [config, setConfig] = useState<PairFlipConfig | null>(null)
  // undefined = 로딩 중, PairFlipMockWord[] = 로드 완료(빈/부족이면 hook 이 mock 폴백)
  const [pairs, setPairs] = useState<PairFlipMockWord[] | undefined>(undefined)
  // 무엇으로 학습했나 — scores.content_ref 로 적재된다. 스코프는 이미 이 라우트가
  // 읽고 있었지만 점수 적재에는 전달되지 않아 PairFlip 기록만 자료 미상으로 남았다.
  const [content, setContent] = useState<ContentRef | null>(null)
  // 짝 단어를 읽은 사용자 — 판의 주인(PairFlipGameScreen 의 화면 · 기록 경계). undefined = 아직 모름
  const [viewerId, setViewerId] = useState<string | null | undefined>(undefined)
  // 읽기 실패(일반 복습 큐 · 계획 launch 자료) — 게임 대신 읽기 오류 화면(같은 설정 · 같은 자료로 수동 재시도)
  const [readError, setReadError] = useState(false)
  // 계획 launch 의 자료(null = 일반 진입) — 재시도가 같은 읽기를 반복하게 한다
  const scopeRef = useRef<ScopedLaunch | null>(null)
  // 세대 — 언마운트 · 새 읽기 뒤에 도착한 옛 응답은 버린다(옛 사용자의 판을 다시 쓰지 않는다)
  const generation = useRef(0)
  // 같은 프레임의 재시도 연타 · Enter 반복은 읽기 하나로
  const reading = useRef(false)

  /** 읽기 — 새 클라이언트로 현재 사용자를 확인하고 같은 읽기를 한 번(일반: 내 복습 큐 · 계획 launch: 그 자료 단어) */
  const load = useCallback(async (scoped: ScopedLaunch | null) => {
    const gen = ++generation.current
    reading.current = true
    setReadError(false)
    setViewerId(undefined)
    setPairs(undefined)
    const fail = () => {
      if (gen !== generation.current) return
      reading.current = false
      setReadError(true)
    }
    try {
      const client = createClient()
      const { data, error } = await client.auth.getUser()
      if (gen !== generation.current) return
      const user = data?.user ?? null
      // getUser 장애는 「로그인 안 됨」이 아니다 — 확정되지 않았으므로 읽기 오류
      if (error && !isSessionMissing(error)) return fail()
      if (scoped) {
        // 계획 launch 는 로그인 없이도 그 자료 단어로 논다(userId null). 읽기 실패는 아래 catch → 읽기 오류:
        //   null 주인 + 빈 판으로 접으면 판 화면이 실제 사용자와 비교해 「로그인 상태가 바뀌었어요」 를 잘못 띄운다.
        const got = await fetchScopedPairs(client, { ...scoped, userId: user?.id ?? null })
        if (gen !== generation.current) return
        reading.current = false
        setViewerId(user?.id ?? null)
        setPairs(got)
        return
      }
      if (!user) {
        reading.current = false
        setViewerId(null)
        setPairs([])
        return
      }
      const got = await fetchDuePairs(client, user.id, PAIRFLIP_MAX_PAIRS)
      if (gen !== generation.current) return
      reading.current = false
      setViewerId(user.id)
      setPairs(got)
    } catch {
      fail()
    }
  }, [])

  const retry = () => {
    if (reading.current) return
    void load(scopeRef.current)
  }

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const set = params.get('set') ?? undefined
    const text = params.get('text') ?? undefined
    const chapterNum = Number(params.get('chapter'))
    const chapter = Number.isInteger(chapterNum) && chapterNum > 0 ? chapterNum : null
    const scoped = !!(set || text)
    // 스코프가 없으면 어댑터가 '내 복습 큐' 를 돌려준다 — 필드 이름을 여기서 쓰지 않는다.
    setContent(contentRefFromScope({ set, text, chapter }))

    if (scoped) {
      // 계획 launch — 그 자료 단어로(사전 config 불요, default 사용). 실패는 읽기 오류 + 같은 자료 재시도(load)
      scopeRef.current = { set, text, chapter }
      setConfig(SCOPED_CONFIG)
    } else {
      // 일반 진입 — sessionStorage config 필요
      scopeRef.current = null
      let parsed: PairFlipConfig | null = null
      try {
        const raw = sessionStorage.getItem(STORAGE_KEYS.config)
        if (raw) parsed = JSON.parse(raw) as PairFlipConfig
      } catch {
        parsed = null
      }
      if (!parsed) {
        router.replace('/pairflip')
        return
      }
      setConfig(parsed)
    }

    // 일반: 사용자 SRS 큐 due 단어 — 부족하면 빈 배열(→ hook mock 폴백 + 영속화 skip) · 계획 launch: 그 자료 단어. 실패는 읽기 오류(load)
    void load(scopeRef.current)
    return () => {
      // 언마운트(그리고 StrictMode 이중 effect) — 진행 중이던 읽기의 결과는 버린다
      generation.current += 1
      reading.current = false
    }
  }, [router, load])

  if (readError && config) {
    return (
      <div className="mx-auto flex min-h-[60vh] max-w-[440px] flex-col items-center justify-center gap-4 px-6 text-center">
        <p role="alert" className="break-keep font-body text-[14px] leading-relaxed text-[var(--t1)]">
          {scopeRef.current
            ? '이 자료의 단어를 불러오지 못했어요. 같은 자료로 다시 불러올 수 있어요.'
            : '복습 단어를 불러오지 못했어요. 같은 설정으로 다시 불러올 수 있어요.'}
        </p>
        <div className="flex flex-wrap items-center justify-center gap-2">
          <button
            type="button"
            onClick={retry}
            className="inline-flex min-h-[44px] items-center justify-center rounded-[var(--r-md)] bg-[var(--p)] px-5 font-display text-[13px] font-[700] text-[var(--on-p)] transition-colors hover:bg-[var(--p-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--p)] focus-visible:ring-offset-2"
          >
            다시 불러오기
          </button>
          <Link
            href="/pairflip"
            className="inline-flex min-h-[44px] items-center justify-center rounded-[var(--r-md)] border border-[var(--bd)] px-5 font-display text-[13px] font-[600] text-[var(--t2)] transition-colors hover:bg-[var(--bg2)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--p)] focus-visible:ring-offset-2"
          >
            설정으로 돌아가기
          </Link>
        </div>
      </div>
    )
  }

  // config + pairs 둘 다 준비될 때까지 게임(=hook) 마운트 보류 — 실 페어를 mount 시점에 주입.
  if (!config || pairs === undefined || viewerId === undefined) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center gap-2 text-[var(--t2)]">
        <Loader2 size={16} className="animate-spin" aria-hidden />
        <p className="font-body text-[14px]">세션을 준비하고 있어요</p>
      </div>
    )
  }

  return <PairFlipGameScreen config={config} pairs={pairs} content={content ?? undefined} viewerId={viewerId} />
}
