// apps/web/src/components/library/browse/SavedReadingGoalsEntry.tsx
//
// 서가(스크립트) 위의 「저장한 읽기 목표」 입구 — 서버가 확인한 본인 결속을 받아 실제 SavedReadingGoals(T-0379)를 그린다.
//
// - 포트는 **모듈 수준 서버 액션**만 부른다(RSC 로 함수를 넘기지 않는다). 주인 확인 · 검증 · 저장은 서버 저장소 몫이다.
// - 서버가 인증을 읽지 못했으면(unavailable) 「로그인 안 됨」이나 「목표 없음」으로 바꾸지 않고 그 사실을 말한다.
// - 목표는 아무것도 막지 않는다 — 저장 전 · 멈춤 · 로그아웃이어도 아래 글 목록은 그대로다.
// - 저장이 확인된 뒤에만(서버가 이 계정의 목표를 돌려줬을 때) 아래 글 목록으로 가는 길을 보인다. 수준 · 성취 표시는 없다.

'use client'

import { useMemo, useRef, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'

import {
  appendReadingGoalAction,
  loadReadingGoalsAction,
  readingGoalStatusAction,
} from '@/app/(main)/library/scripts/actions'
import { SavedReadingGoals } from '@/components/library/browse/SavedReadingGoals'
import type { StoryAuthSource } from '@/components/library/story/use-story-auth-guard'
import type { ReadingGoalPort } from '@/lib/learner/reading-goals/types'

/** 서버가 쿠키 세션으로 확인한 본인 — 인증을 읽지 못했으면 unavailable(비로그인과 다르다) */
export type ReadingGoalViewer = { state: 'own'; id: string } | { state: 'signed_out' } | { state: 'unavailable' }

/** 아래 글 목록(page.tsx 의 ScriptsBrowser 감싸개) — 새 주소를 만들지 않고 같은 화면의 자리로 간다 */
export const SCRIPTS_CHOOSER_ID = 'scripts-chooser'

/** 모듈 수준 포트 — 정체성이 바뀌지 않는다(컨트롤러를 다시 만들지 않는다) */
export const readingGoalActionsPort: ReadingGoalPort = {
  load: (expectedOwnerId) => loadReadingGoalsAction(expectedOwnerId),
  append: (expectedOwnerId, req) => appendReadingGoalAction(expectedOwnerId, req),
  statusByRequestKey: (expectedOwnerId, requestKey) => readingGoalStatusAction(expectedOwnerId, requestKey),
}

const P = 'm-0 font-body text-[13px] leading-relaxed text-[var(--t2)] break-keep'
const FOCUS = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--p)] focus-visible:ring-offset-2'
const BTN_SOFT = `inline-flex min-h-[44px] w-fit items-center justify-center rounded-[var(--r-md)] border border-[var(--bd)] bg-[var(--bg)] px-4 font-display text-[13px] font-[700] text-[var(--t2)] transition-colors duration-[var(--dur-normal)] hover:bg-[var(--bg2)] disabled:cursor-not-allowed disabled:opacity-50 motion-reduce:transition-none ${FOCUS}`

interface Props {
  viewer: ReadingGoalViewer
  /** 테스트 · 격리 화면용 — 기본은 모듈 수준 서버 액션 포트 */
  port?: ReadingGoalPort
  authSource?: StoryAuthSource
  newRequestKey?: () => string
}

export function SavedReadingGoalsEntry({ viewer, port = readingGoalActionsPort, authSource, newRequestKey }: Props) {
  if (viewer.state === 'unavailable') return <ViewerUnavailable />
  return <Bound viewerId={viewer.state === 'own' ? viewer.id : null} port={port} authSource={authSource} newRequestKey={newRequestKey} />
}

function ViewerUnavailable() {
  const router = useRouter()
  const [pending, start] = useTransition()
  return (
    <section aria-labelledby="saved-reading-goals-title" className="flex flex-col gap-3 rounded-[var(--r-md)] border border-[var(--bd)] bg-[var(--bg)] p-4" data-reading-goals="viewer_unavailable">
      <h2 id="saved-reading-goals-title" className="m-0 font-display text-[15px] font-[700] text-[var(--t1)] break-keep">
        저장한 읽기 목표
      </h2>
      <div role="status" className="flex flex-col gap-2">
        <p className={P}>로그인 상태를 확인하지 못해 목표를 불러오지 않았어요. 저장한 목표가 없다는 뜻은 아니에요. 아래 글은 그대로 읽을 수 있어요.</p>
        <button type="button" className={BTN_SOFT} disabled={pending} aria-busy={pending || undefined} onClick={() => start(() => router.refresh())}>
          {pending ? '다시 확인하는 중' : '다시 확인하기'}
        </button>
      </div>
    </section>
  )
}

function Bound({
  viewerId,
  port,
  authSource,
  newRequestKey,
}: {
  viewerId: string | null
  port: ReadingGoalPort
  authSource?: StoryAuthSource
  newRequestKey?: () => string
}) {
  // 어느 **수명**에서 저장이 확인됐는가 — 수명은 관찰 포트를 새로 만들 때마다 단조 증가한다(A→B→A 의 새 A 는 새 수명).
  //   계정 id 로만 비교하면 옛 A 수명의 늦은 found 가 새 A 를 확인해 버렸다(Root F02).
  const [ackLife, setAckLife] = useState<number | null>(null)
  const lifeRef = useRef(0)

  // 계정마다 관찰 포트 하나 — 결과는 바꾸지 않고, 이 계정의 확인된 목표가 있는지만 본다
  const observed = useMemo<ReadingGoalPort>(() => {
    const owner = viewerId
    const life = ++lifeRef.current
    const ack = (ownerId: string) => {
      if (owner && ownerId === owner && lifeRef.current === life) setAckLife(life)
    }
    return {
      load: async (expected) => {
        const r = await port.load(expected)
        if (r.state === 'own' && r.goals.length > 0) ack(r.ownerId)
        return r
      },
      append: async (expected, req) => {
        const r = await port.append(expected, req)
        if (r.status === 'appended' || r.status === 'replayed') ack(r.ownerId)
        return r
      },
      statusByRequestKey: async (expected, key) => {
        const r = await port.statusByRequestKey(expected, key)
        // 같은 키가 이 계정에 저장돼 있었다(응답 유실 뒤 확인) — absent · 다른 주인 · 무효가 된 계정은 확인이 아니다
        if (r.status === 'found') ack(r.ownerId)
        return r
      },
    }
  }, [viewerId, port])

  const acknowledged = !!viewerId && ackLife === lifeRef.current
  return (
    <div className="flex flex-col gap-2">
      <SavedReadingGoals viewerId={viewerId} port={observed} authSource={authSource} newRequestKey={newRequestKey} />
      {acknowledged && (
        <a
          href={`#${SCRIPTS_CHOOSER_ID}`}
          className={`inline-flex min-h-[44px] w-fit items-center rounded-[var(--r-md)] px-2 font-display text-[13px] font-[700] text-[var(--p)] underline-offset-4 hover:underline ${FOCUS}`}
        >
          아래 글 목록에서 읽을 글 고르기
        </a>
      )}
    </div>
  )
}
