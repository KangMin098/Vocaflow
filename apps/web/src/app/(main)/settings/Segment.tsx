// apps/web/src/app/(main)/settings/Segment.tsx
//
// 설정 세그먼트 — role="radiogroup" 이므로 WAI-ARIA APG 라디오 패턴을 따른다(T-0441).
//   · 탭 정지는 그룹당 하나(선택된 항목, 없으면 첫 항목) — 나머지는 tabIndex=-1
//   · ← ↑ 이전 · → ↓ 다음(끝에서 돌아간다) · Home 처음 · End 끝 — 초점과 선택을 함께 옮기고 onChange 를 한 번 부른다
//   · Tab · Enter · Space 는 이 처리기에서 선택을 바꾸지 않는다(Space/Enter 는 버튼 기본 클릭 그대로)
// 모양 · 44px · 클릭 동작은 예전 그대로다.

import type { KeyboardEvent } from 'react'
import type { LucideIcon } from 'lucide-react'

export interface SegmentProps<T extends string> {
  value: T
  options: { value: T; label: string; icon?: LucideIcon }[]
  onChange: (v: T) => void
  ariaLabel: string
}

/** 키에 따른 다음 항목 위치 — 해당 없는 키는 null */
export function nextSegmentIndex(key: string, index: number, count: number): number | null {
  if (count <= 0) return null
  switch (key) {
    case 'ArrowRight':
    case 'ArrowDown':
      return (index + 1) % count
    case 'ArrowLeft':
    case 'ArrowUp':
      return (index - 1 + count) % count
    case 'Home':
      return 0
    case 'End':
      return count - 1
    default:
      return null
  }
}

export function Segment<T extends string>({ value, options, onChange, ariaLabel }: SegmentProps<T>) {
  const checkedIdx = options.findIndex((o) => o.value === value)
  const tabStop = checkedIdx >= 0 ? checkedIdx : 0
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const from = (e.target as HTMLElement).closest<HTMLElement>('[data-idx]')
    const idx = from ? Number(from.dataset.idx) : tabStop
    const next = nextSegmentIndex(e.key, idx, options.length)
    if (next === null) return
    e.preventDefault()
    e.currentTarget.querySelectorAll<HTMLButtonElement>('[role="radio"]')[next]?.focus()
    onChange(options[next].value)
  }
  return (
    <div
      role="radiogroup"
      aria-label={ariaLabel}
      onKeyDown={onKeyDown}
      className="inline-flex items-center gap-1 rounded-[var(--r-md)] border border-[var(--bd)] bg-[var(--bg2)] p-1"
    >
      {options.map((opt, i) => {
        const Icon = opt.icon
        const active = value === opt.value
        return (
          <button
            key={opt.value}
            type="button"
            role="radio"
            aria-checked={active}
            tabIndex={i === tabStop ? 0 : -1}
            data-idx={i}
            onClick={() => onChange(opt.value)}
            // 44px 하한 — 실측 87x30 이었다(a11y 스윕 17회차). 세그먼트는 좁은 화면에서
            // 나란히 서므로 높이만 올린다(너비는 라벨이 정한다).
            className={`inline-flex min-h-[44px] items-center gap-2 rounded-[var(--r-sm)] px-3 py-2 font-display text-[12px] font-[600] transition-all duration-[var(--dur-normal)] ${
              active
                ? 'bg-[var(--bg)] text-[var(--t1)] shadow-[var(--sh-xs)]'
                : 'text-[var(--t2)] hover:text-[var(--t1)]'
            }`}
          >
            {Icon && <Icon size={13} strokeWidth={2} aria-hidden />}
            {opt.label}
          </button>
        )
      })}
    </div>
  )
}
