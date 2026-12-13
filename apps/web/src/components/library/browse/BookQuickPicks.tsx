// apps/web/src/components/library/browse/BookQuickPicks.tsx
//
// "빠른 선택" — 한 클릭 의사결정 프리셋 (필터+정렬 조합을 즉시 적용).
// 선택을 적극 지원: 진단 사용자는 "나에게 맞는/도전", 모두에게 "가볍게/오디오북/인기".
// 현재 상태와 일치하면 pressed 표시(토글처럼 보이되 실제로는 조합 적용).

'use client'

import { EMPTY_FILTERS, type BookFilters, type BookSort } from './BookFilterBar'

interface Preset {
  id: string
  label: string
  emoji: string
  needsDiag?: boolean
  needsAudio?: boolean
  needsComic?: boolean
  patch: Partial<BookFilters>
  sort: BookSort
}

const PRESETS: Preset[] = [
  { id: 'forme', label: '나에게 맞는', emoji: '🎯', needsDiag: true, patch: { fit: 'ideal' }, sort: 'recommended' },
  { id: 'challenge', label: '도전', emoji: '🔥', needsDiag: true, patch: { fit: 'challenge' }, sort: 'recommended' },
  { id: 'light', label: '가볍게', emoji: '☕', patch: { length: 'short' }, sort: 'short' },
  { id: 'comic', label: '만화로', emoji: '🎞️', needsComic: true, patch: { comicOnly: true }, sort: 'recommended' },
  { id: 'audio', label: '오디오북', emoji: '🔊', needsAudio: true, patch: { audioOnly: true }, sort: 'recommended' },
  { id: 'popular', label: '인기', emoji: '⭐', patch: {}, sort: 'popular' },
]

interface Props {
  filters: BookFilters
  sort: BookSort
  diagnosed: boolean
  hasAudio: boolean
  hasComic: boolean
  onApply: (filters: BookFilters, sort: BookSort) => void
}

function targetOf(p: Preset): { filters: BookFilters; sort: BookSort } {
  return { filters: { ...EMPTY_FILTERS, ...p.patch }, sort: p.sort }
}

export function BookQuickPicks({ filters, sort, diagnosed, hasAudio, hasComic, onApply }: Props) {
  const visible = PRESETS.filter(
    (p) =>
      (!p.needsDiag || diagnosed) && (!p.needsAudio || hasAudio) && (!p.needsComic || hasComic),
  )
  if (visible.length === 0) return null

  return (
    <div className="book-quick-picks flex flex-wrap items-center gap-2" role="group" aria-label="빠른 선택">
      <span className="book-quick-picks__label break-keep font-display text-[12px] font-[700] text-[var(--t1)]" aria-hidden>
        빠른 선택
      </span>
      {visible.map((p) => {
        const t = targetOf(p)
        const active =
          sort === t.sort && JSON.stringify(filters) === JSON.stringify(t.filters)
        return (
          <button
            key={p.id}
            type="button"
            aria-pressed={active}
            onClick={() => onApply(t.filters, t.sort)}
            className={`inline-flex min-h-11 items-center gap-2 rounded-[var(--r-full)] border px-3 py-2 font-display text-[12.5px] font-[700] break-keep whitespace-nowrap transition-all active:scale-[0.97] focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[var(--p)] ${
              active
                ? 'border-[var(--p)] bg-[var(--p)] text-[var(--on-p)] shadow-[var(--sh-sm)]'
                : 'border-[var(--bd)] bg-[var(--bg)] text-[var(--t1)] hover:border-[var(--p)] hover:bg-[var(--p-light)]'
            }`}
          >
            {p.label}
          </button>
        )
      })}
    </div>
  )
}
