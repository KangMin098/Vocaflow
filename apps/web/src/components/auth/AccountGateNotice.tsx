// apps/web/src/components/auth/AccountGateNotice.tsx
//
// J02 — 계정이 필요한 동작을 누른 그 자리에서, 무엇이 저장되는지 보여 주고 가입·로그인·「지금은 둘러보기」를 고르게 한다.
//   일반 리다이렉트 대신 쓴다. 열리면 제목으로 초점을 옮기고, 「지금은 둘러보기」는 누른 단추로 초점을 돌려준다(onDismiss 쪽 책임).
'use client'

import Link from 'next/link'
import { useEffect, useId, useRef } from 'react'
import { ACCOUNT_GATE_COPY, accountGateLinks, type AccountGateAction } from '@/lib/auth/account-gate'

const FOCUS = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--p)] focus-visible:ring-offset-2'

export interface AccountGateNoticeProps {
  action: AccountGateAction
  /** 로그인·가입 뒤 돌아올 내부 경로 (안전하지 않으면 기본 착지) */
  returnTo: string
  /** 「지금은 둘러보기」 — 공개 학습 화면에 그대로 머문다 */
  onDismiss: () => void
}

export function AccountGateNotice({ action, returnTo, onDismiss }: AccountGateNoticeProps) {
  const copy = ACCOUNT_GATE_COPY[action]
  const links = accountGateLinks(returnTo)
  const titleId = useId()
  const headingRef = useRef<HTMLHeadingElement>(null)

  useEffect(() => {
    headingRef.current?.focus()
  }, [action])

  return (
    <section
      role="region"
      aria-labelledby={titleId}
      data-account-gate={action}
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          e.stopPropagation()
          onDismiss()
        }
      }}
      className="flex flex-col gap-3 rounded-[var(--r-sm)] border border-[var(--bd)] bg-[var(--bg)] p-4"
    >
      <h2
        id={titleId}
        ref={headingRef}
        tabIndex={-1}
        className={`break-keep font-display text-[14px] font-[700] text-[var(--t1)] ${FOCUS}`}
      >
        {copy.title}
      </h2>
      <p className="break-keep font-body text-[12px] text-[var(--t2)]">계정에 이렇게 남아요 — 다른 기기에서도 이어집니다.</p>
      <ul className="flex list-disc flex-col gap-1 pl-5 font-body text-[13px] text-[var(--t1)]">
        {copy.saves.map((s) => (
          <li key={s} className="break-keep">{s}</li>
        ))}
      </ul>
      <p className="break-keep font-body text-[12px] text-[var(--t2)]">가입하거나 로그인하면 지금 이 화면으로 돌아와요.</p>
      <div className="flex flex-wrap items-center gap-2">
        <Link
          href={links.signupHref}
          prefetch={false}
          className={`inline-flex min-h-[44px] items-center rounded-[var(--r-sm)] bg-[var(--p)] px-5 font-display text-[13px] font-[700] text-[var(--on-p)] hover:bg-[var(--p-hover)] ${FOCUS}`}
        >
          가입하고 담기
        </Link>
        <Link
          href={links.loginHref}
          prefetch={false}
          className={`inline-flex min-h-[44px] items-center rounded-[var(--r-sm)] border border-[var(--bd)] px-5 font-display text-[13px] font-[700] text-[var(--t1)] hover:bg-[var(--bg2)] ${FOCUS}`}
        >
          이미 계정이 있어요 · 로그인
        </Link>
        <button
          type="button"
          onClick={onDismiss}
          className={`inline-flex min-h-[44px] items-center rounded-[var(--r-sm)] px-4 font-display text-[13px] font-[600] text-[var(--t2)] hover:bg-[var(--bg2)] ${FOCUS}`}
        >
          지금은 둘러보기
        </button>
      </div>
    </section>
  )
}
