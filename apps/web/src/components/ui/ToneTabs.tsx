// apps/web/src/components/ui/ToneTabs.tsx
//
// 색 탭(DD-68 · tines-mapping §14) — 참조 홈 `HomeUseCasesSection`: 탭 하나하나가 **다른 원색 카드**(초록 · 보라 · 청록 ·
// 주황 · 파랑, 모서리 14, 크림 글자)이고, 고른 탭의 색이 아래 패널로 이어진다. 실측 ui-kit-summary 「탭」.
//
// 접근성: role=tablist/tab/tabpanel · aria-selected · aria-controls · 방향키(←→ · Home · End)로 옮기고
// 옮긴 탭이 곧 선택된다(자동 활성). 선택되지 않은 탭은 tabIndex=-1 — Tab 키는 목록에서 패널로 바로 간다.
// 색만으로 선택을 알리지 않는다 — 선택된 탭은 아래 모서리가 패널과 이어지고 제목 밑줄이 생긴다.

'use client'

import { useId, useRef, useState } from 'react'

import type { Deep } from '@/lib/design/tone'

/** 탭 패널 면 — 진한 원색 대신 형광의 옅은 짝(위 글자 먹). 모듈 정체는 이름이 말한다. */
const TONE_SURFACE: Record<Deep, string> = {
  green: 'bg-hl-mint-soft',
  orange: 'bg-hl-amber-soft',
  magenta: 'bg-hl-pink-soft',
  purple: 'bg-hl-soft',
  ink: 'bg-hl-sky-soft',
  charcoal: 'bg-hl-sky-soft',
}

export type ToneTab = {
  id: string
  label: string
  /** 탭 카드 안 한 줄 */
  summary: string
  tone: Deep
  /** 탭 카드 구석 소품 — 슬러그면 `public/illustrations/tines/<spot>.webp`, `/`로 시작하면 그 경로 그대로 */
  spot?: string
  /** 패널 — 서버에서 만든 노드를 그대로 받는다 */
  panel: React.ReactNode
}

/**
 * `quiet` — 고르지 않은 탭은 중립 면(바탕 · 테두리), 고른 탭과 패널만 그 모듈 색.
 * 여러 진한 색 블록이 한 줄에 늘어서 강조색이 흩어지는 것을 막는다(대문 · 2026-12-17).
 */
export function ToneTabs({ items, label, quiet = false }: { items: ToneTab[]; label: string; quiet?: boolean }) {
  const [active, setActive] = useState(0)
  const base = useId()
  const refs = useRef<(HTMLButtonElement | null)[]>([])

  const move = (to: number) => {
    const n = (to + items.length) % items.length
    setActive(n)
    refs.current[n]?.focus()
  }
  const onKey = (e: React.KeyboardEvent, i: number) => {
    if (e.key === 'ArrowRight') { e.preventDefault(); move(i + 1) }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); move(i - 1) }
    else if (e.key === 'Home') { e.preventDefault(); move(0) }
    else if (e.key === 'End') { e.preventDefault(); move(items.length - 1) }
  }
  const cur = items[active]

  return (
    <div>
      {/* 2026-12-20 리뉴얼(SPEC §3) — 알약 탭: 옅은 홈 안에 알약들, 고른 알약만 흰 면 + 굵게.
          색만으로 선택을 알리지 않는다(면 + 굵기 + aria-selected). 탭의 그림(spot)은 그리지 않는다 — 제목이 머리다. */}
      <div
        role="tablist"
        aria-label={label}
        className="inline-flex max-w-full flex-wrap gap-1.5 rounded-pill bg-bg3 p-1.5"
      >
        {items.map((t, i) => {
          const on = i === active
          return (
            <button
              key={t.id}
              ref={(el) => { refs.current[i] = el }}
              role="tab"
              type="button"
              id={`${base}-tab-${t.id}`}
              aria-selected={on}
              aria-controls={`${base}-panel`}
              tabIndex={on ? 0 : -1}
              title={t.summary}
              onClick={() => setActive(i)}
              onKeyDown={(e) => onKey(e, i)}
              data-shape="keep"
              className={`inline-flex min-h-[44px] items-center rounded-pill px-5 font-display text-fs-15 text-[var(--t1)] transition-colors duration-[var(--dur-quick)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--t1)] ${
                on ? 'bg-bg2 font-bold' : `font-semibold ${quiet ? 'hover:bg-bg2/60' : 'hover:bg-bg2/70'}`
              }`}
            >
              {t.label}
            </button>
          )
        })}
      </div>
      <div
        role="tabpanel"
        id={`${base}-panel`}
        aria-labelledby={`${base}-tab-${cur.id}`}
        tabIndex={0}
        className={`${TONE_SURFACE[cur.tone]} mt-4 rounded-card p-6 text-hl-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--t1)] md:p-10`}
      >
        <p className="mb-4 break-keep font-display text-fs-15 text-hl-ink-2">{cur.summary}</p>
        {cur.panel}
      </div>
    </div>
  )
}
