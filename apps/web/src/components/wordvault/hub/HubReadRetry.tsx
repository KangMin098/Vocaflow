// apps/web/src/components/wordvault/hub/HubReadRetry.tsx
// 허브를 세지 못했을 때(state=error)만 붙는 「다시 불러오기」.
//
// 학습자가 새로 고침 단축키를 몰라도 같은 서버 조회를 다시 받게 한다 — 기존 `router.refresh()` 하나뿐이다.
//   · 저절로 다시 부르지 않는다(effect · 타이머 없음). 학습자가 누를 때만 부른다.
//   · 「불러왔어요」라고 말하지 않는다. 성공은 새 서버 props 가 준비 상태를 그릴 때 이 구성 요소가 사라지는 것으로만 드러난다.
//     다시 실패하면 같은 자리에 남아 「아직 세지 못했다」고 말하고, 같은 단추로 다시 누를 수 있다.
//   · 대기 중 두 번째 눌림은 버린다 — 새로 고침을 겹쳐 쌓지 않는다.
//   · 대기 중에도 단추를 DOM 에 두고 `disabled` 대신 `aria-disabled` 로 막는다 — 초점이 사라지지 않게.

'use client'

import { RotateCcw } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useRef, useState, useTransition } from 'react'

export function HubReadRetry() {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  // 같은 프레임의 두 번째 눌림은 `pending` 이 아직 false 다 — ref 로 먼저 막는다.
  const inFlight = useRef(false)
  const [attempts, setAttempts] = useState(0)

  if (!pending) inFlight.current = false

  const retry = () => {
    if (inFlight.current || pending) return
    inFlight.current = true
    setAttempts((n) => n + 1)
    startTransition(() => {
      router.refresh()
    })
  }

  const status = pending
    ? '다시 불러오는 중이에요…'
    : attempts > 0
      ? '다시 불러왔지만 아직 세지 못했어요. 잠시 뒤 한 번 더 눌러 주세요.'
      : ''

  return (
    <div className="mt-4 flex flex-col items-center gap-2">
      <button
        type="button"
        onClick={retry}
        aria-disabled={pending}
        aria-busy={pending}
        className="inline-flex min-h-[44px] min-w-[44px] items-center gap-2 rounded-ios-pill bg-[var(--p)] px-5 py-2 font-body text-[13.5px] font-semibold text-[var(--on-p)] shadow-ios-1 transition-opacity duration-fast hover:opacity-90 aria-disabled:cursor-progress aria-disabled:opacity-60"
      >
        <RotateCcw size={14} aria-hidden className={pending ? 'motion-safe:animate-spin' : undefined} />
        <span>{pending ? '불러오는 중' : '다시 불러오기'}</span>
      </button>
      <p role="status" aria-live="polite" className="min-h-[1.5em] font-body text-[12.5px] text-[var(--t2)] [word-break:keep-all]">
        {status}
      </p>
    </div>
  )
}
