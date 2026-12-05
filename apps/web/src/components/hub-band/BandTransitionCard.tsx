// apps/web/src/components/hub-band/BandTransitionCard.tsx
// 구간 전환 카드(segment-design 3막 L) — 칸이 구간의 흔한 범위를 넘으면 한 번 묻는다. 강제도 상한도 아니다.
// 「그대로 둘게요」는 이 브라우저에 사용자별로 기억한다(저장소가 막혀 있으면 이번 화면에서만 닫힌다).
'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useState, useTransition } from 'react'

import { acceptBandChange } from '@/app/(main)/hub/band-actions'
import { track } from '@/lib/analytics/client'
import { BAND_NAME_KO } from '@/lib/learner/ladder-ribbon'
import { userDismissKey, type BandTransition } from '@/lib/learner/hub-composition'

const FOCUS =
  'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--p)]'

type From = 'preschool' | 'elementary' | 'middle' | 'high'
type To = 'elementary' | 'middle' | 'high' | 'general'

export function BandTransitionCard({ transition, userId }: { transition: BandTransition; userId: string }) {
  const key = userDismissKey(transition.dismissKey, userId)
  const [hidden, setHidden] = useState(true)
  const [failed, setFailed] = useState(false)
  const [pending, start] = useTransition()
  const router = useRouter()

  useEffect(() => {
    let dismissed = false
    try {
      dismissed = window.localStorage.getItem(key) === '1'
    } catch {
      dismissed = false
    }
    setHidden(dismissed)
  }, [key])

  if (hidden) return null

  const props = { from: transition.from as From, to: transition.to as To }

  const dismiss = () => {
    try {
      window.localStorage.setItem(key, '1')
    } catch {
      /* 저장소가 막혀 있으면 이번 화면에서만 닫는다 */
    }
    track({ name: 'hub_band_transition', props: { ...props, outcome: 'dismissed' } })
    setHidden(true)
  }

  const accept = () =>
    start(async () => {
      const res = await acceptBandChange({ to: transition.to })
      if (res.ok) {
        track({ name: 'hub_band_transition', props: { ...props, outcome: 'accepted' } })
        setHidden(true)
        router.refresh()
      } else {
        track({ name: 'hub_band_transition', props: { ...props, outcome: 'failed' } })
        setFailed(true)
      }
    })

  return (
    <section aria-label="다음 구간 제안" className="rounded-[24px] border-2 border-[var(--p)] p-6">
      <p className="font-mono text-[13px] text-[var(--t3)]">
        {BAND_NAME_KO[transition.from]} → {BAND_NAME_KO[transition.to]} · 지금 V{transition.level}
      </p>
      <h2 className="mt-2 break-keep font-display text-[24px] font-[500] text-[var(--t1)]">다음 구간 화면으로 바꿀까요?</h2>
      <p className="mt-2 break-keep text-[15px] text-[var(--t2)]">
        칸이 {BAND_NAME_KO[transition.from]} 구간에서 흔히 서는 범위를 넘었어요. 바꾸지 않아도 계속 오를 수 있어요.
      </p>
      <div className="mt-5 flex flex-wrap gap-3">
        <button
          type="button"
          onClick={accept}
          disabled={pending}
          className={`min-h-[44px] rounded-full bg-[var(--p)] px-5 text-[15px] text-white disabled:opacity-60 ${FOCUS}`}
        >
          {pending ? '바꾸는 중…' : `${BAND_NAME_KO[transition.to]} 화면으로`}
        </button>
        <button
          type="button"
          onClick={dismiss}
          disabled={pending}
          className={`min-h-[44px] rounded-full border border-[var(--line)] px-5 text-[15px] text-[var(--t1)] ${FOCUS}`}
        >
          그대로 둘게요
        </button>
      </div>
      {failed && (
        <p role="alert" className="mt-3 text-[14px] text-[var(--t2)]">
          지금은 바꾸지 못했어요. 잠시 뒤 다시 눌러 주세요.
        </p>
      )}
    </section>
  )
}
