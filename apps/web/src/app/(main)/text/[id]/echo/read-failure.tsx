// apps/web/src/app/(main)/text/[id]/echo/read-failure.tsx
//
// T-0407 — 따라읽기 본문을 읽지 못했을 때. 「페이지 없음」 · 「연습할 문장이 없어요」 로 말하지 않는다.
// 다시 불러오기는 이 페이지의 서버 읽기(router.refresh)만 한 번 한다 — 자동 재시도 없음 · 녹음 · 점수 · 저장 없음.

'use client'

import { ArrowLeft, RotateCcw } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState, useTransition } from 'react'

export function EchoReadFailure({ textId }: { textId: string }) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [retried, setRetried] = useState(false)
  // 같은 프레임의 두 번째 클릭은 pending 이 그려지기 전이라 막히지 않는다 — 요청은 한 번만
  const latch = useRef(false)

  function retry() {
    if (latch.current) return
    latch.current = true
    setRetried(true)
    startTransition(() => router.refresh())
  }
  useEffect(() => {
    if (!pending) latch.current = false
  }, [pending])

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-4 px-6 py-6">
      <Link
        href={`/text/${textId}?mode=read`}
        className="inline-flex min-h-11 items-center gap-2 self-start rounded-[var(--r-md)] pr-2 font-body text-[12px] font-[500] text-[var(--t2)] transition-colors hover:text-[var(--p)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--p)]"
      >
        <ArrowLeft size={14} aria-hidden />
        본문으로
      </Link>
      <section
        data-testid="echo-read-failure"
        className="flex flex-col items-start gap-3 rounded-[var(--r-lg)] border border-[var(--bd)] bg-[var(--bg)] p-5"
      >
        <p role="alert" className="break-keep font-display text-[15px] font-[700] text-[var(--t1)]">
          따라읽기 본문을 불러오지 못했어요
        </p>
        <p className="break-keep font-body text-[13px] leading-relaxed text-[var(--t2)]">
          문장이 없다는 뜻은 아니에요. 다시 불러오기는 본문을 다시 읽기만 하고 녹음하거나 기록하지 않아요.
        </p>
        <button
          type="button"
          onClick={retry}
          // disabled 대신 aria-disabled — 진행 중에도 키보드 초점이 버튼에 남는다(연타는 latch 가 막는다)
          aria-disabled={pending}
          aria-busy={pending}
          data-testid="echo-read-retry"
          className="inline-flex min-h-[44px] items-center gap-2 rounded-[var(--r-md)] bg-[var(--p)] px-4 font-display text-[13px] font-[600] text-[var(--on-p)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--p)] aria-disabled:opacity-60"
        >
          <RotateCcw size={14} className={pending ? 'animate-spin motion-reduce:animate-none' : ''} aria-hidden />
          {pending ? '불러오는 중…' : '다시 불러오기'}
        </button>
        {retried && !pending && (
          <p role="status" className="break-keep font-body text-[12px] text-[var(--t2)]">
            다시 시도했지만 아직 불러오지 못했어요.
          </p>
        )}
      </section>
    </div>
  )
}
