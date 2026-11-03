// apps/web/src/app/(main)/practice/receipt/[attemptId]/ReceiptContinueLinks.tsx
//
// RECEIPT-LEARNING-CONTINUE-20261103 — 지난 기록에서 학습을 이어 가는 보조 링크(내 글 다시 읽기 · 이 글 단어 목록).
// 기록 화면의 ReceiptViewerGate 안에서만 그린다(같은 사람으로 확인된 동안만). 미리 가져오기 없음.

import Link from 'next/link'

import type { ReceiptContinuation } from '@/lib/learner/receipt-continue.server'

const LINK =
  'inline-flex min-h-[44px] w-fit items-center gap-1 rounded-[var(--r-md)] border border-[var(--bd)] bg-[var(--bg)] px-4 font-display text-[13px] font-[700] text-[var(--t2)] no-underline transition-colors duration-[var(--dur-normal)] hover:border-[var(--p)] hover:text-[var(--p)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--p)]'

export function ReceiptContinueLinks({ next }: { next: ReceiptContinuation | null }) {
  if (!next) return null
  return (
    <>
      <Link href={next.textHref} prefetch={false} className={LINK} data-testid="receipt-read-text">
        내 글 다시 읽기
      </Link>
      {next.wordsHref && (
        <Link href={next.wordsHref} prefetch={false} className={LINK} data-testid="receipt-scope-words">
          이 글의 단어 보기
        </Link>
      )}
    </>
  )
}
