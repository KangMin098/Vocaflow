// apps/web/src/components/workspace/SupportGloss.tsx
// 읽기-중 이해 지원 팝오버. RecallCard(학습 인출)와 분리된 수동 gloss — 단어장/SRS 진입 없음.

'use client'

import { Languages, MapPin, ScrollText, User } from 'lucide-react'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { SupportToken } from '@/lib/workspace/support'
import { POPOVER_CARD } from '@/components/ui/tines-kit'

interface SupportGlossProps {
  support: SupportToken | null
  anchorRect: DOMRect | null
  onClose: () => void
}

const GLOSS_WIDTH = 264

const CATEGORY_META = {
  foreign_word: { label: '외국어', tint: 'var(--info)', bg: 'var(--info-light)', Icon: Languages },
  archaic_grammar: { label: '옛 표현', tint: 'var(--warning)', bg: 'var(--warning-light)', Icon: ScrollText },
  proper_noun: { label: '고유명사', tint: 'var(--t2)', bg: 'var(--bg3)', Icon: MapPin },
} as const

export function SupportGloss({ support, anchorRect, onClose }: SupportGlossProps) {
  const ref = useRef<HTMLDivElement>(null)
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null)

  useLayoutEffect(() => {
    if (!anchorRect) {
      setPos(null)
      return
    }
    const margin = 8
    const left = Math.min(
      Math.max(margin, anchorRect.left),
      window.innerWidth - GLOSS_WIDTH - margin,
    )
    setPos({ top: anchorRect.bottom + margin, left })
  }, [anchorRect])

  // 초점 — 도움말 토큰에 초점이 있을 때 연 창은 창으로 초점을 옮긴다(비모달 · 스크롤 없이). 위치가 정해진 뒤 한 번.
  const returnFocusRef = useRef<HTMLElement | null>(null)
  const focusedForRef = useRef<SupportToken | null>(null)
  useEffect(() => {
    if (!support) {
      focusedForRef.current = null
      returnFocusRef.current = null
      return
    }
    if (!pos || focusedForRef.current === support) return
    focusedForRef.current = support
    const active = document.activeElement as HTMLElement | null
    if (active && active.matches('[data-support]')) {
      returnFocusRef.current = active
      ref.current?.focus({ preventScroll: true })
    } else {
      returnFocusRef.current = null
    }
  }, [support, pos])

  useEffect(() => {
    if (!support) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      // 키보드로 연 도움말은 Esc 로 닫으면 연 토큰으로 초점을 돌려준다
      const opener = returnFocusRef.current
      returnFocusRef.current = null
      onClose()
      if (opener) requestAnimationFrame(() => { if (opener.isConnected) opener.focus({ preventScroll: true }) })
    }
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose()
    }
    document.addEventListener('keydown', onKey)
    const t = setTimeout(() => document.addEventListener('mousedown', onDown), 0)
    return () => {
      document.removeEventListener('keydown', onKey)
      clearTimeout(t)
      document.removeEventListener('mousedown', onDown)
    }
  }, [support, onClose])

  if (!support || !pos) return null

  const meta = CATEGORY_META[support.category]
  const isPerson = support.category === 'proper_noun' && support.entityKind === 'person'
  const ChipIcon = isPerson ? User : meta.Icon
  const chipLabel =
    support.category === 'foreign_word' && support.lang
      ? support.lang
      : support.category === 'proper_noun'
        ? isPerson
          ? '인물'
          : support.entityKind === 'place'
            ? '지명'
            : '고유명사'
        : meta.label

  return (
    <div
      ref={ref}
      role="dialog"
      tabIndex={-1}
      aria-label={`${chipLabel} 도움말: ${support.text}`}
      style={{ position: 'fixed', top: pos.top, left: pos.left, width: GLOSS_WIDTH }}
      className={`z-[75] p-4 outline-none focus-visible:ring-2 focus-visible:ring-[var(--p)] ${POPOVER_CARD}`}
    >
      {/* category chip */}
      <div className="mb-2.5 flex items-center justify-between">
        <span
          className="inline-flex items-center gap-2 rounded-[var(--r-full)] px-2 py-1 font-display text-[11px] font-[600] tracking-[0.04em]"
          // 글자는 본문색(작은 글씨 대비 4.5:1) · 갈래 색은 아이콘에만 — 색과 글자 이름이 함께 갈래를 말한다
          style={{ color: 'var(--t1)', background: meta.bg }}
        >
          <ChipIcon size={11} strokeWidth={2} aria-hidden="true" style={{ color: meta.tint }} />
          {chipLabel}
        </span>
        <span className="font-body text-[10px] text-[var(--t2)]">도움말</span>
      </div>

      {/* original surface — Lora (영어) */}
      <p className="mb-1 font-english text-[18px] font-[600] leading-snug text-[var(--t1)]">
        {support.text}
      </p>

      {/* gloss — DM Sans (한글) */}
      <p className="font-body text-[13.5px] leading-relaxed text-[var(--t2)]">{support.gloss}</p>

      {/* footer — 멘탈 모델: 학습 단어 아님 */}
      <p className="mt-3 border-t border-[var(--bd)] pt-2 font-body text-[11px] italic text-[var(--t2)]">
        학습 단어가 아니에요 · 뜻만 참고하고 지나가세요
      </p>
    </div>
  )
}
