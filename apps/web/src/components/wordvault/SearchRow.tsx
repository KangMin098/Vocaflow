// apps/web/src/components/wordvault/SearchRow.tsx
// 검색 + 필터 한 줄

'use client'

import { Search } from 'lucide-react'
import { useState } from 'react'

export interface SearchRowProps {
  /** URL(`?q=`)로 들어온 검색어 — 목록은 걸러졌는데 입력칸이 비어 있으면 화면이 거짓말을 한다. */
  initialQuery?: string
  /** URL(`?level=`)로 들어온 난이도 묶음. 낱개 CEFR 은 호출부가 묶음으로 환산해 넘긴다. */
  initialLevel?: string
  onSearchChange?: (query: string) => void
  onLevelChange?: (level: string) => void
  onSortChange?: (sort: string) => void
  /** 현재 정렬 — 주소(?sort=)에서 복원된 값을 셀렉트가 그대로 보이게(없으면 비제어) */
  sort?: string
}

export function SearchRow({
  initialQuery = '',
  initialLevel = 'all',
  onSearchChange,
  onLevelChange,
  onSortChange,
  sort,
}: SearchRowProps) {
  const [query, setQuery] = useState(initialQuery)

  const handleQuery = (v: string) => {
    setQuery(v)
    onSearchChange?.(v)
  }

  return (
    <div className="flex flex-wrap items-center gap-s-2 sm:flex-nowrap">
      <div className="relative min-w-[200px] flex-1">
        <Search size={13} className="absolute left-[13px] top-1/2 -translate-y-1/2 text-t3" />
        <input
          type="text"
          value={query}
          onChange={(e) => handleQuery(e.target.value)}
          placeholder="단어 또는 의미로 검색..."
          // placeholder 는 이름이 아니다 — 입력이 시작되면 사라진다(CLAUDE.md 절대 금지 항목).
          aria-label="단어 검색"
          className="h-11 w-full rounded-md border border-bd bg-bg pl-[40px] pr-s-4 font-body text-sm text-t1 transition-all duration-fast placeholder:text-t3 focus:border-bdf focus:shadow-[0_0_0_4px_color-mix(in_srgb,var(--p)_15%,transparent)] focus:outline-none"
        />
      </div>

      <select
        defaultValue={initialLevel}
        onChange={(e) => onLevelChange?.(e.target.value)}
        className="h-11 cursor-pointer appearance-none rounded-md border border-bd bg-bg bg-[url('data:image/svg+xml;charset=UTF-8,%3Csvg%20xmlns=%22http://www.w3.org/2000/svg%22%20width=%2210%22%20height=%2210%22%20viewBox=%220%200%2024%2024%22%20fill=%22none%22%20stroke=%22%23A1A1AA%22%20stroke-width=%222.5%22%3E%3Cpolyline%20points=%226%209%2012%2015%2018%209%22/%3E%3C/svg%3E')] bg-[right_11px_center] bg-no-repeat pl-[12px] pr-[32px] font-display text-[13px] font-semibold tracking-[-0.01em] text-t2 focus:border-bdf focus:outline-none"
      >
        <option value="all">난이도: 전체</option>
        <option value="a">A1 ~ A2 · 기초</option>
        <option value="b">B1 ~ B2 · 중급</option>
        <option value="c">C1 ~ C2 · 고급</option>
      </select>

      <select
        aria-label="정렬"
        {...(sort !== undefined ? { value: sort } : {})}
        onChange={(e) => onSortChange?.(e.target.value)}
        className="h-11 cursor-pointer appearance-none rounded-md border border-bd bg-bg bg-[url('data:image/svg+xml;charset=UTF-8,%3Csvg%20xmlns=%22http://www.w3.org/2000/svg%22%20width=%2210%22%20height=%2210%22%20viewBox=%220%200%2024%2024%22%20fill=%22none%22%20stroke=%22%23A1A1AA%22%20stroke-width=%222.5%22%3E%3Cpolyline%20points=%226%209%2012%2015%2018%209%22/%3E%3C/svg%3E')] bg-[right_11px_center] bg-no-repeat pl-[12px] pr-[32px] font-display text-[13px] font-semibold tracking-[-0.01em] text-t2 focus:border-bdf focus:outline-none"
      >
        <option value="recent">최근 추가</option>
        <option value="alpha">알파벳 순</option>
        <option value="mastery">마스터 낮은 순</option>
      </select>
    </div>
  )
}
