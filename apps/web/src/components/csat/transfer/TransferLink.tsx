// apps/web/src/components/csat/transfer/TransferLink.tsx
'use client'

//
// **전이 연결**(INBOX 2026-12-06 18:15 ⓑ #6) — 문항 끝 「같은 방식으로 나온 다른 문항」 하나.
// 같은 유형 · 원장의 같은 굵은 걸음 · 같은 오답 갈래 · 다른 회차(빌드본 `lib/csat/method/ledger/transfer.json`).
// 링크가 말하는 것은 「무엇이 같은가」(걸음 한 문장 · 거르는 물음 한 문장)뿐 — 정답 · 정답률 · 점수 없음.
// 44px · 보이는 초점 · break-keep. 누르면 csat_transfer_link_opened(뿌리 닫힌 값만).
import Link from 'next/link'
import { ArrowRight } from 'lucide-react'

import { track } from '@/lib/analytics/client'
import type { RootId } from '@/lib/csat/method/roots'

export function TransferLink({ href, label, step, ask, root }: { href: string; label: string; step: string; ask: string; root: RootId | null }) {
  return (
    <section className="mx-auto my-6 max-w-3xl break-keep px-4" aria-labelledby="transfer-link-title" data-testid="transfer-link">
      <h2 id="transfer-link-title" className="text-base font-bold">
        같은 방식으로 나온 다른 문항
      </h2>
      <dl className="mt-2 grid gap-1 text-sm leading-relaxed text-[var(--t2)]">
        <div className="flex flex-wrap gap-x-2">
          <dt className="font-semibold text-[var(--t1)]">같은 걸음</dt>
          <dd className="m-0">{step}</dd>
        </div>
        <div className="flex flex-wrap gap-x-2">
          <dt className="font-semibold text-[var(--t1)]">같은 오답 거르기</dt>
          <dd className="m-0">{ask}</dd>
        </div>
      </dl>
      <Link
        href={href}
        className="mt-3 inline-flex min-h-11 items-center gap-2 rounded-lg border border-[var(--bd)] px-4 font-semibold underline-offset-4 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--p)]"
        onClick={() => track({ name: 'csat_transfer_link_opened', props: { root: root ?? 'none' } })}
        data-testid="transfer-link-open"
      >
        {label}에서 같은 걸음으로 풀어 보기
        <ArrowRight size={16} aria-hidden="true" />
      </Link>
    </section>
  )
}
