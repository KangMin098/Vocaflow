// apps/web/src/components/ui/MemoryWord.tsx
//
// **글자 굵기 = 기억의 단단함**(docs/design/renewal-20261220/SPEC.md §2 · §3 「기억 굵기」).
//
// 새 단어는 가늘고(220), 흐릿함 340 · 흔들림 540 · 단단함 780 으로 복습할수록 굵어진다.
// 가변 글꼴(Bricolage Grotesque, wght 200–800)의 굵기 축이 기억 상태를 그대로 보여 준다.
// 단어가 보이는 모든 곳(오늘 · 단어 · 카드 · 책 본문 강조 · 메뉴 패널)이 이 부품 하나를 쓴다.
//
// 색만으로 상태를 말하지 않는다 — 굵기 + (선택) 상태 칩의 이름 + 면 색 셋이 같이 말한다.
// 스크린리더에는 굵기가 들리지 않으므로 `announce` 가 켜져 있으면 상태 이름을 단어 뒤에 읽힌다.
//
// 모션: `motion="settle"` — 가는 굵기에서 제 굵기로 자리 잡는다(처음 보일 때 한 번).
//       `motion="thicken"` — 상태가 바뀌면(복습 응답 직후) 굵기가 전환된다.
//       둘 다 끝 상태가 기본 스타일이라 줄이기에서는 그냥 제 굵기로 보인다.

import type { CSSProperties, ElementType } from 'react'

import type { MemoryState } from '@/lib/srs/types'
import { MEMORY_LABEL } from '@/lib/framework/memory-labels'
import { cn } from '@/lib/utils/cn'

export type MemoryWordSize = 'sm' | 'md' | 'lg' | 'xl' | 'display'

const SIZE: Record<MemoryWordSize, string> = {
  sm: 'text-fs-17 leading-tight',
  md: 'text-fs-24 leading-tight',
  lg: 'text-fs-44 leading-[1.18] tracking-[-0.02em]',
  xl: 'text-fs-56 leading-[1.1] tracking-[-0.02em]',
  display: 'text-fs-120 leading-none tracking-[-0.03em]',
}

/** 상태별 굵기 토큰 — 이름은 tokens.css `--wght-*` */
export const MEMORY_WGHT_VAR: Record<MemoryState, string> = {
  new: 'var(--wght-new)',
  risk: 'var(--wght-risk)',
  shaky: 'var(--wght-shaky)',
  stable: 'var(--wght-stable)',
}

/** 상태별 면 — 칩 · 막대 · 큰 카드 면 */
export const MEMORY_SURFACE_VAR: Record<MemoryState, string> = {
  new: 'var(--memory-new-surface)',
  risk: 'var(--memory-risk-surface)',
  shaky: 'var(--memory-shaky-surface)',
  stable: 'var(--memory-stable-surface)',
}

export interface MemoryWordProps {
  word: string
  state: MemoryState
  size?: MemoryWordSize
  motion?: 'none' | 'settle' | 'thicken'
  /** 스크린리더가 단어 뒤에 상태 이름을 읽는다(기본 켬). 옆에 상태 칩이 이미 있으면 끈다. */
  announce?: boolean
  as?: ElementType
  className?: string
  /** 영어 단어 — 기본 lang="en" */
  lang?: string
}

export function MemoryWord({
  word,
  state,
  size = 'md',
  motion = 'none',
  announce = true,
  as: Tag = 'span',
  className,
  lang = 'en',
}: MemoryWordProps) {
  const style = { fontWeight: MEMORY_WGHT_VAR[state] } as CSSProperties
  return (
    <Tag
      lang={lang}
      data-memory-word={state}
      className={cn(
        'font-en text-[var(--t1)] [font-optical-sizing:auto]',
        SIZE[size],
        motion === 'settle' && 'hl-settle',
        motion === 'thicken' && 'hl-thicken',
        className,
      )}
      style={style}
    >
      {word}
      {announce && <span className="sr-only">{` · ${MEMORY_LABEL[state].label}`}</span>}
    </Tag>
  )
}

/** 상태 칩 — 형광 면 + 이름. 위 글자는 언제나 먹(--hl-ink). */
export function MemoryChip({ state, className }: { state: MemoryState; className?: string }) {
  return (
    <span
      data-memory-chip={state}
      className={cn(
        'inline-flex min-w-[64px] items-center justify-center rounded-pill px-2.5 py-1 font-display text-fs-13 font-semibold text-hl-ink',
        className,
      )}
      style={{ background: MEMORY_SURFACE_VAR[state] }}
    >
      {MEMORY_LABEL[state].label}
    </span>
  )
}

/** 굵기 범례 — 「글자가 굵을수록 단단하게 기억하는 단어예요」. 장식이 아니라 읽는 법이다. */
export function MemoryWeightLegend({ className }: { className?: string }) {
  return (
    <p className={cn('flex items-center gap-3 font-display text-fs-13 text-[var(--t2)]', className)}>
      <span aria-hidden="true" className="font-en text-fs-20 text-[var(--t1)]">
        <span style={{ fontWeight: 'var(--wght-new)' } as CSSProperties}>a</span>
        <span style={{ fontWeight: 'var(--wght-risk)' } as CSSProperties}>a</span>
        <span style={{ fontWeight: 'var(--wght-shaky)' } as CSSProperties}>a</span>
        <span style={{ fontWeight: 'var(--wght-stable)' } as CSSProperties}>a</span>
      </span>
      <span className="break-keep">글자가 굵을수록 단단하게 기억하는 단어예요.</span>
    </p>
  )
}
