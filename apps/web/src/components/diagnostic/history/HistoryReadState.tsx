// apps/web/src/components/diagnostic/history/HistoryReadState.tsx
//
// 진단 history 읽기 실패 표시 + 「다시 불러오기」. 다시 불러오기는 서버 읽기(router.refresh)만 한다 —
// 진단을 다시 하거나 무엇을 저장하지 않는다. 기록은 복사해 두지 않고 매번 새 서버 prop(children)을 그린다.
// 페이지의 같은 자리에 늘 있어서, 재시도 뒤 버튼이 사라져도 상태 문장으로 초점을 옮긴다.

'use client'

import { RotateCcw } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState, useTransition, type ReactNode } from 'react'

export function HistoryReadState({ unavailable, children }: { unavailable: boolean; children?: ReactNode }) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [retried, setRetried] = useState(false)
  // 같은 프레임의 두 번째 클릭은 pending 이 그려지기 전이라 막히지 않는다 — 요청은 한 번만.
  const latch = useRef(false)
  const statusRef = useRef<HTMLParagraphElement>(null)

  function retry() {
    if (latch.current) return
    latch.current = true
    setRetried(true)
    startTransition(() => router.refresh())
  }

  useEffect(() => {
    if (pending) return
    latch.current = false
    // 성공으로 바뀌면 버튼이 사라진다 — 초점을 상태 문장으로 옮겨 길을 잃지 않게 한다.
    if (retried && !unavailable) statusRef.current?.focus()
  }, [pending, retried, unavailable])

  if (!unavailable) {
    return (
      <>
        {retried && (
          <p
            ref={statusRef}
            tabIndex={-1}
            role="status"
            data-testid="history-read-status"
            className="rounded-[var(--r-md)] px-1 font-body text-[13px] text-[var(--t2)] [word-break:keep-all]"
          >
            진단 기록을 다시 불러왔어요.
          </p>
        )}
        {children}
      </>
    )
  }

  return (
    <div
      data-testid="history-read-failure"
      className="flex flex-col items-center gap-3 rounded-[var(--r-lg)] border border-[var(--bd)] bg-[var(--bg)] px-6 py-10 text-center"
    >
      <p role="alert" className="font-display text-[15px] font-[700] text-[var(--t1)] [word-break:keep-all]">
        진단 기록을 불러오지 못했어요
      </p>
      <p className="font-body text-[13px] leading-relaxed text-[var(--t2)] [word-break:keep-all]">
        기록이 없다는 뜻은 아니에요. 다시 불러오기는 저장된 기록을 읽기만 하고 진단을 다시 하지 않아요.
      </p>
      <button
        type="button"
        onClick={retry}
        // disabled 대신 aria-disabled — 진행 중에도 초점이 버튼에 남는다(연타는 latch 가 막는다)
        aria-disabled={pending}
        aria-busy={pending}
        data-testid="history-read-retry"
        className="inline-flex min-h-[44px] items-center gap-2 rounded-[var(--r-md)] bg-[var(--ju)] px-4 py-2 font-display text-[13px] font-[700] text-[var(--on-ju)] aria-disabled:opacity-60"
      >
        <RotateCcw size={14} strokeWidth={2.2} className={pending ? 'animate-spin motion-reduce:animate-none' : ''} aria-hidden />
        {pending ? '불러오는 중…' : '다시 불러오기'}
      </button>
      {retried && !pending && (
        <p role="status" className="font-body text-[12px] text-[var(--t2)] [word-break:keep-all]">
          다시 시도했지만 아직 불러오지 못했어요.
        </p>
      )}
    </div>
  )
}
