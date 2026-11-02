// apps/web/src/app/(main)/practice/receipt/[attemptId]/ReceiptViewerGate.tsx
//
// T-0503 F04 — 지난 기록(ready · legacy_summary)은 **그 기록을 읽은 서버 신원과 지금 브라우저 신원이 같다고 확인된 동안만** 보인다.
// 다른 탭에서 로그아웃하거나 다른 계정으로 바꾸면 이미 그려 둔 문항 · 답 · 해설을 곧바로 숨긴다(요청 없이도).
// 확인 전(checking) · 바뀜(changed) · 다른 신원을 가리키는 낡은 props 에서도 숨긴다. 기존 계정 경계(useStoryAuthGuard)를 그대로 쓴다.
// uid 는 비교에만 쓰고 화면 · 주소에 내지 않는다.

'use client'

import Link from 'next/link'
import type { ReactNode } from 'react'

import { useStoryAuthGuard } from '@/components/library/story/use-story-auth-guard'

const BOX = 'flex flex-col gap-3 rounded-[var(--r-lg)] border border-[var(--bd)] bg-[var(--bg)] p-5'
const LINK =
  'inline-flex min-h-[44px] w-fit items-center rounded-[var(--r-md)] border border-[var(--bd)] bg-[var(--bg)] px-4 font-display text-[13px] font-[700] text-[var(--t1)] no-underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--p)]'

export function ReceiptViewerGate({ viewerId, children }: { viewerId: string; children: ReactNode }) {
  const { status } = useStoryAuthGuard(viewerId)
  if (status === 'same') return <>{children}</>
  return (
    <div className={BOX} role="status" data-testid="receipt-viewer-hidden" data-viewer={status}>
      <p className="break-keep font-body text-[13.5px] leading-relaxed text-[var(--t1)]">
        {status === 'checking' ? '로그인 상태를 확인하고 있어요.' : '로그인 상태가 바뀌어 이 기록을 숨겼어요. 지금 계정으로 다시 열어 주세요.'}
      </p>
      {status === 'changed' && (
        <Link href="/library/scripts" className={LINK}>
          글 목록으로
        </Link>
      )}
    </div>
  )
}
