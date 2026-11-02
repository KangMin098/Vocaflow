// apps/web/src/components/dashboard/ManageReadRetry.tsx
// T-0396 — 「학습 관리」 카드를 읽지 못했을 때 학습자가 직접 누르는 「다시 불러오기」 하나.
//   서버 컴포넌트 화면을 router.refresh() 로 한 번 다시 그린다. 자동 재시도 없음 · 진행 중 연타 무시.
'use client'

import { useRef, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { RotateCcw } from 'lucide-react'

/** 진행 중에는 다시 부르지 않는 잠금 — 끝나면(release) 다시 누를 수 있다. 순수 로직이라 시험이 직접 부른다 */
export function makeRefreshGuard() {
  let busy = false
  return {
    trigger(refresh: () => void): boolean {
      if (busy) return false
      busy = true
      try {
        refresh()
      } catch (e) {
        busy = false
        throw e
      }
      return true
    },
    release() {
      busy = false
    },
  }
}

export function ManageReadRetry() {
  const router = useRouter()
  const guard = useRef(makeRefreshGuard())
  const [pending, startTransition] = useTransition()
  // 전환이 끝나면 다음 클릭을 받는다(새 서버 렌더가 오면 이 단추는 성공 시 사라진다)
  if (!pending) guard.current.release()
  return (
    <button
      type="button"
      data-testid="manage-read-retry"
      disabled={pending}
      aria-busy={pending}
      onClick={() => {
        guard.current.trigger(() => startTransition(() => router.refresh()))
      }}
      className="inline-flex min-h-11 items-center gap-2 self-start rounded-[var(--r-md)] border border-[var(--bd)] bg-[var(--bg)] px-4 font-display text-[13px] font-[700] text-[var(--t1)] transition-colors hover:border-[var(--p)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--p)] disabled:cursor-wait disabled:opacity-60"
    >
      <RotateCcw size={14} strokeWidth={2} aria-hidden />
      {pending ? '다시 불러오는 중…' : '다시 불러오기'}
    </button>
  )
}
