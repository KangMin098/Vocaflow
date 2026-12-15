// apps/web/src/components/dashboard/TodayFocus.tsx
//
// Growth 최상단 — **오늘 할 한 가지**.
//
// 회고 블록이 일곱 개 같은 무게로 서 있어 "그래서 지금 뭘 하지?" 가 화면 어디에도 없었다.
// 여기서 기억 4상태(R(t) 동적 계산 — `fetchGrowthStats().memory`, 셸이 이미 읽은 값 · 추가 조회 0)를
// 한 줄로 보여 주고, 그 분포에서 **주 행동 하나**만 고른다. 다른 버튼은 두지 않는다.
//
// 색만으로 알리지 않는다 — 상태마다 모양(채운 원 · 반원 · 빈 원 · 점선 원)과 이름(`MEMORY_LABEL`)을 함께 쓴다.

'use client'

import { ArrowRight } from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'

import { track } from '@/lib/analytics/client'
import { MEMORY_ATTENTION_LABEL, MEMORY_LABEL, MEMORY_ORDER } from '@/lib/framework/memory-labels'
import type { MemoryState } from '@/lib/srs/types'

export interface TodayMemory {
  stable: number
  shaky: number
  risk: number
  fresh: number
}

export type TodayActionKind = 'review' | 'learn' | 'read'

export interface TodayAction {
  kind: TodayActionKind
  href: string
  /** 버튼 문구 */
  label: string
  /** 왜 이것인가 — 한 문장 */
  why: string
  /** 이 행동이 다루는 단어 수(읽기는 0) */
  count: number
}

/** 분포 → 오늘의 주 행동 하나. 흐려지는 단어 → 새 단어 → 읽기 순. */
export function pickTodayAction(m: TodayMemory): TodayAction {
  const due = m.shaky + m.risk
  if (due > 0) {
    return {
      kind: 'review',
      href: '/flashcard',
      label: `${MEMORY_ATTENTION_LABEL} 단어 ${due.toLocaleString()}개 만나기`,
      why:
        m.risk > 0
          ? `${MEMORY_LABEL.risk.label} 단어 ${m.risk.toLocaleString()}개가 곧 잊힐 수 있어요. 지금 한 번 만나면 다시 오래 버텨요.`
          : '흔들리는 단어를 지금 한 번 만나면 다시 오래 버텨요.',
      count: due,
    }
  }
  if (m.fresh > 0) {
    return {
      kind: 'learn',
      href: '/flashcard',
      label: `새 단어 ${m.fresh.toLocaleString()}개 처음 만나기`,
      why: '담아 둔 단어를 한 번 만나면 그때부터 기억이 기록돼요.',
      count: m.fresh,
    }
  }
  return {
    kind: 'read',
    href: '/library',
    label: '글 한 편 읽고 단어 담기',
    why:
      m.stable > 0
        ? '지금 기억은 모두 안정적이에요. 새 글에서 다음 단어를 만나 보세요.'
        : '글을 읽고 모르는 단어를 담는 것이 첫걸음이에요.',
    count: 0,
  }
}

/** 상태별 모양 — 색이 보이지 않아도 구별된다(채움 정도 = 선명도). */
export function MemoryShape({ state, size = 12 }: { state: MemoryState; size?: number }) {
  const color = `var(${MEMORY_LABEL[state].token})`
  const common = { width: size, height: size, viewBox: '0 0 12 12', 'aria-hidden': true as const, className: 'shrink-0' }
  if (state === 'stable') return <svg {...common} data-shape="filled"><circle cx="6" cy="6" r="5" fill={color} /></svg>
  if (state === 'shaky')
    return (
      <svg {...common} data-shape="half">
        <circle cx="6" cy="6" r="4.5" fill="none" stroke={color} strokeWidth="1.5" />
        <path d="M6 1.5 A4.5 4.5 0 0 1 6 10.5 Z" fill={color} />
      </svg>
    )
  if (state === 'risk')
    return <svg {...common} data-shape="ring"><circle cx="6" cy="6" r="4.5" fill="none" stroke={color} strokeWidth="1.5" /></svg>
  return <svg {...common} data-shape="dashed"><circle cx="6" cy="6" r="4.5" fill="none" stroke={color} strokeWidth="1.5" strokeDasharray="2 2" /></svg>
}

/** 첫 화면에 세울 실제 단어(가장 멀리 온 단어 · 되찾은 단어 표본). 없으면 줄을 세우지 않는다. */
export interface TodayWord {
  word: string
  meaning: string
}

export function TodayFocus({ memory, words = [] }: { memory: TodayMemory; words?: TodayWord[] }) {
  const action = pickTodayAction(memory)
  const counts: Record<MemoryState, number> = {
    stable: memory.stable,
    shaky: memory.shaky,
    risk: memory.risk,
    new: memory.fresh,
  }
  const total = memory.stable + memory.shaky + memory.risk + memory.fresh

  return (
    <section
      aria-labelledby="today-focus-title"
      data-testid="dashboard-today-focus"
      data-action={action.kind}
      className="rounded-[var(--r-2xl)] border border-[var(--bd)] bg-[var(--bg)] px-5 py-6 shadow-[var(--sh-sm)] md:px-8 md:py-7"
    >
      <div data-slot="action" className="min-w-0">
      {/* 감성 — 수채 원화 한 점(장식, alt 없음). PC 넓은 띠에서만, 글 흐름 옆에 띄운다. */}
      <Image src="/art/review-done.webp" alt="" width={480} height={480} sizes="128px" data-testid="dashboard-today-art" className="float-right ml-6 hidden h-32 w-32 select-none rounded-[var(--r-xl)] object-cover lg:block" />
      <p className="font-display text-[13px] font-[700] tracking-[0.04em] text-[var(--ju)]">오늘 할 일</p>
      <h2
        id="today-focus-title"
        className="mt-2 break-keep font-display text-[24px] font-[600] leading-[1.25] tracking-[-0.02em] text-[var(--t1)] md:text-[30px]"
      >
        {action.label}
      </h2>
      <p className="mt-2 max-w-[56ch] break-keep font-body text-[14px] leading-[1.7] text-[var(--t2)]">{action.why}</p>

      <Link
        href={action.href}
        data-testid="dashboard-today-primary"
        onClick={() => track({ name: 'growth_today_action', props: { action: action.kind, count: action.count } })}
        className="group mt-5 inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-[var(--r-md)] bg-[var(--p)] px-6 font-display text-[15px] font-[700] text-[var(--on-p)] no-underline transition-colors duration-[var(--dur-normal)] hover:bg-[var(--p-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--p)] focus-visible:ring-offset-2 sm:w-fit"
      >
        {action.kind === 'review' ? '지금 시작' : action.kind === 'learn' ? '처음 만나기' : '읽을 글 고르기'}
        <ArrowRight size={16} aria-hidden className="motion-safe:transition-transform motion-safe:group-hover:translate-x-0.5" />
      </Link>
      </div>

      {(total > 0 || words.length > 0) && (
      <div data-slot="memory" className="min-w-0">
      {/* 기억 4상태 — 모양 + 이름 + 수. 단어가 없으면 범례를 세우지 않는다(0 네 개는 정보가 아니다). */}
      {total > 0 && (
        <ul aria-label="지금 기억 상태" className="mt-6 grid grid-cols-2 gap-x-4 gap-y-3 border-t border-[var(--bd)] pt-4 sm:grid-cols-4">
          {MEMORY_ORDER.map((state) => (
            <li key={state} data-memory={state} className="flex min-w-0 items-center gap-2">
              <MemoryShape state={state} />
              <span className="break-keep font-display text-[13px] font-[700] text-[var(--t2)]">{MEMORY_LABEL[state].label}</span>
              <span className={`ml-auto font-display text-[17px] font-[800] tabular-nums sm:ml-1 ${counts[state] > 0 ? 'text-[var(--t1)]' : 'text-[var(--t3)]'}`}>
                {counts[state].toLocaleString()}
              </span>
            </li>
          ))}
        </ul>
      )}

      {/* 실제 단어 — 수치만 있고 단어가 없는 회고를 피한다. 표본이 없으면 세우지 않는다. */}
      {words.length > 0 && (
        <ul aria-label="내 단어" data-testid="dashboard-today-words" className="mt-4 flex flex-wrap gap-2">
          {words.map((w) => (
            <li key={w.word} className="flex min-w-0 items-baseline gap-2 rounded-[var(--r-md)] bg-[var(--bg2)] px-3 py-2">
              <span className="font-editorial text-[16px] font-[500] text-[var(--t1)]">{w.word}</span>
              <span className="max-w-[20ch] break-keep lg:max-w-[12ch] lg:truncate font-body text-[12px] text-[var(--t2)]">{w.meaning}</span>
            </li>
          ))}
        </ul>
      )}
      </div>
      )}
    </section>
  )
}
