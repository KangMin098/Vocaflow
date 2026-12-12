// apps/web/src/components/hub-band/HubBandParts.tsx
// 오늘(/hub) 구간별 구성의 조각들 — 큰 카드 · 읽을 책 한 권 · 「다음 칸까지」 띠 · 목적 트랙 입구.
// 숫자는 서버가 읽은 실측만 받는다(못 읽으면 그 줄을 뺀다). 준비 중인 화면은 「준비 중」이라 적는다.
'use client'

import { ArrowRight, BookOpen } from 'lucide-react'
import Link from 'next/link'
import { useEffect } from 'react'

import { track } from '@/lib/analytics/client'
import type { HubCard, HubMode, LadderStrip } from '@/lib/learner/hub-composition'

import type { HubBook } from './load'

const FOCUS =
  'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--p)]'

export function HubBandViewed({ mode, transition }: { mode: HubMode; transition: boolean }) {
  useEffect(() => {
    track({ name: 'hub_band_viewed', props: { mode, transition } })
  }, [mode, transition])
  return null
}

export function BigCards({ cards, size }: { cards: HubCard[]; size: 'xl' | 'lg' }) {
  const box =
    size === 'xl'
      ? 'min-h-[180px] md:min-h-[240px] text-[32px] md:text-[40px]'
      : 'min-h-[140px] md:min-h-[180px] text-[26px] md:text-[30px]'
  return (
    <ul className="grid gap-4 md:grid-cols-3" aria-label="오늘 할 것">
      {cards.map((c, i) => {
        const inner = (
          <>
            <span className="font-mono text-[13px] text-[var(--t3)]">{String(i + 1).padStart(2, '0')}</span>
            <span className="mt-2 break-keep font-display font-[500] leading-tight text-[var(--t1)]">{c.title}</span>
            <span className="mt-3 break-keep text-[16px] text-[var(--t2)]">{c.action}</span>
            {!c.ready && (
              <span className="mt-4 inline-flex w-fit rounded-full border border-[var(--line)] px-3 py-1 text-[13px] text-[var(--t2)]">
                준비 중
              </span>
            )}
          </>
        )
        const cls = `flex h-full flex-col rounded-[24px] border border-[var(--line)] bg-[var(--surface,var(--bg))] p-6 ${box}`
        return (
          <li key={c.key}>
            {c.href ? (
              <Link
                href={c.href}
                className={`${cls} transition-colors duration-[var(--dur-quick)] hover:border-[var(--p)] ${FOCUS}`}
                onClick={() => track({ name: 'hub_band_card_clicked', props: { card: c.key, ready: c.ready } })}
              >
                {inner}
              </Link>
            ) : (
              <div className={`${cls} opacity-80`} aria-disabled="true">
                {inner}
              </div>
            )}
          </li>
        )
      })}
    </ul>
  )
}

export function OneBook({ book }: { book: HubBook | null }) {
  if (!book) {
    return (
      <section aria-label="읽을 책" className="rounded-[24px] border border-dashed border-[var(--line)] p-6">
        <p className="break-keep text-[16px] text-[var(--t2)]">이 구간 서가에 지금 읽히는 책은 준비 중이에요.</p>
      </section>
    )
  }
  return (
    <section aria-label="읽을 책">
      <Link
        href={`/library/books/${book.id}`}
        onClick={() => track({ name: 'hub_band_card_clicked', props: { card: 'book', ready: true } })}
        className={`flex min-h-[88px] items-center gap-4 rounded-[24px] border border-[var(--line)] p-6 transition-colors duration-[var(--dur-quick)] hover:border-[var(--p)] ${FOCUS}`}
      >
        <BookOpen size={28} aria-hidden className="shrink-0 text-[var(--ju)]" />
        <span className="flex min-w-0 flex-col">
          <span className="text-[13px] text-[var(--t3)]">읽을 책 한 권 · V{book.level}</span>
          <span className="break-keep font-display text-[22px] font-[500] text-[var(--t1)]">{book.title}</span>
          {book.author && <span className="text-[14px] text-[var(--t2)]">{book.author}</span>}
        </span>
        <ArrowRight size={18} aria-hidden className="ml-auto shrink-0 text-[var(--t2)]" />
      </Link>
    </section>
  )
}

export function NextRungStrip({ ladder }: { ladder: LadderStrip & { nextBooks: number | null } }) {
  const passed = new Set(ladder.passed)
  return (
    <section aria-label="다음 칸까지" className="rounded-[20px] border border-[var(--line)] p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-display text-[18px] font-[500] text-[var(--t1)]">다음 칸까지</h2>
        <Link
          href="/curriculum"
          onClick={() => track({ name: 'hub_band_card_clicked', props: { card: 'ladder', ready: true } })}
          className={`inline-flex min-h-[44px] items-center gap-1 text-[14px] text-[var(--ju)] ${FOCUS}`}
        >
          사다리 전체 <ArrowRight size={14} aria-hidden />
        </Link>
      </div>
      <ol className="mt-3 grid grid-cols-12 gap-1" aria-label={`지금 V${ladder.current}${ladder.next !== null ? `, 다음 V${ladder.next}` : ''}`}>
        {Array.from({ length: 12 }, (_, l) => {
          const mine = l === ladder.current
          const next = l === ladder.next
          const tone = mine
            ? 'bg-[var(--p)] text-white'
            : passed.has(l)
              ? 'bg-[var(--tint-lavender)] text-[var(--t1)]'
              : next
                ? 'border-2 border-dashed border-[var(--p)] text-[var(--t1)]'
                : 'border border-[var(--line)] text-[var(--t3)]'
          return (
            <li key={l} className={`flex h-9 items-center justify-center rounded-md font-mono text-[11px] ${tone}`} aria-current={mine ? 'step' : undefined}>
              V{l}
            </li>
          )
        })}
      </ol>
      {ladder.next !== null && ladder.nextBooks !== null && ladder.nextBooks > 0 && (
        <p className="mt-3 break-keep text-[14px] text-[var(--t2)]">
          V{ladder.next} 에 오르면 이 구간 서가에서 새로 읽히는 책 {ladder.nextBooks.toLocaleString('ko-KR')}권
        </p>
      )}
    </section>
  )
}

export function TrackEntry({ ready }: { ready: boolean }) {
  return (
    <section aria-label="목적 트랙">
      <Link
        href="/track"
        onClick={() => track({ name: 'hub_band_card_clicked', props: { card: 'track', ready } })}
        className={`flex min-h-[96px] items-center gap-4 rounded-[24px] border border-[var(--line)] p-6 transition-colors duration-[var(--dur-quick)] hover:border-[var(--p)] ${FOCUS}`}
      >
        <span className="flex flex-col">
          <span className="break-keep font-display text-[24px] font-[500] text-[var(--t1)]">목적부터 고르기</span>
          <span className="break-keep text-[15px] text-[var(--t2)]">시험 · 업무 · 여행 · 원서 읽기</span>
        </span>
        {!ready && <span className="rounded-full border border-[var(--line)] px-3 py-1 text-[13px] text-[var(--t2)]">준비 중</span>}
        <ArrowRight size={20} aria-hidden className="ml-auto shrink-0 text-[var(--t2)]" />
      </Link>
    </section>
  )
}
