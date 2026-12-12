// apps/web/src/app/admin/vocabulary/VocabularyBrowserClient.tsx
//
// 'use client' wrapper — search input + filter dropdowns + URL sync.

'use client'

import { useRouter, useSearchParams } from 'next/navigation'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Search, X } from 'lucide-react'

import type {
  DictSearchFacets,
  DictSearchResult,
  DictWordDetail,
} from '@/lib/admin/dict/word-search'

import { VocabularyTable } from './VocabularyTable'
import { VocabularyDetailPanel } from './VocabularyDetailPanel'

interface CurrentFilters {
  q: string
  v: string
  cefr: string
  pos: string
  source: string
  verified: string
  kidsafe: string
  picture: string
  audio: string
  exam: string
  page: number
  selected: string
}

interface VocabularyBrowserClientProps {
  result: DictSearchResult
  facets: DictSearchFacets
  selectedDetail: DictWordDetail | null
  currentFilters: CurrentFilters
}

export function VocabularyBrowserClient({
  result,
  facets,
  selectedDetail,
  currentFilters,
}: VocabularyBrowserClientProps) {
  const router = useRouter()
  const searchParams = useSearchParams()

  // 검색 input 로컬 state (debounced URL sync)
  const [qLocal, setQLocal] = useState(currentFilters.q)
  useEffect(() => {
    setQLocal(currentFilters.q)
  }, [currentFilters.q])

  // URL 갱신 helper — 특정 param 만 변경
  const setParam = useCallback(
    (updates: Record<string, string | null>) => {
      const sp = new URLSearchParams(searchParams.toString())
      for (const [k, v] of Object.entries(updates)) {
        if (v == null || v === '') sp.delete(k)
        else sp.set(k, v)
      }
      // 필터 변경 시 page 리셋 (selected 제외)
      const filterChanged = Object.keys(updates).some(
        (k) => !['page', 'selected'].includes(k),
      )
      if (filterChanged) sp.delete('page')

      router.replace(`/admin/vocabulary?${sp.toString()}`, { scroll: false })
    },
    [router, searchParams],
  )

  // q 디바운스 (350ms)
  useEffect(() => {
    if (qLocal === currentFilters.q) return
    const handle = setTimeout(() => {
      setParam({ q: qLocal.trim().length >= 2 ? qLocal.trim() : null })
    }, 350)
    return () => clearTimeout(handle)
  }, [qLocal, currentFilters.q, setParam])

  const onClear = () => {
    setQLocal('')
    setParam({
      q: null,
      v: null,
      cefr: null,
      pos: null,
      source: null,
      verified: null,
      kidsafe: null,
      picture: null,
      audio: null,
      exam: null,
    })
  }

  const onSelectWord = (word: string) => setParam({ selected: word })
  const onCloseDetail = () => setParam({ selected: null })

  // V-Level options (0-11 + null)
  const vLevelOptions = useMemo(
    () => [
      { value: '', label: 'V-Level (전체)' },
      { value: 'null', label: 'V-Level NULL' },
      ...Array.from({ length: 12 }, (_, i) => ({
        value: String(i),
        label: `V${i}`,
      })),
    ],
    [],
  )

  const filterDirty =
    currentFilters.q !== '' ||
    currentFilters.v !== '' ||
    currentFilters.cefr !== '' ||
    currentFilters.pos !== '' ||
    currentFilters.source !== '' ||
    currentFilters.verified !== '' ||
    currentFilters.kidsafe !== '' ||
    currentFilters.picture !== '' ||
    currentFilters.audio !== '' ||
    currentFilters.exam !== ''

  return (
    <div className="flex flex-col gap-4">
      {/* ── KPI 띠 ── */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--r-md)] border border-[var(--bd)] bg-[var(--bg2)] px-4 py-2">
        <p className="font-mono text-[11px] text-[var(--t2)]">
          <span className="font-display font-[700] text-[var(--t1)]">
            {result.total.toLocaleString()}
          </span>{' '}
          words{result.totalIsLowerBound ? '+ (앞에서부터 찾은 수)' : ''} · page{' '}
          <span className="font-display font-[700] text-[var(--t1)]">{result.page}</span> ·
          {result.limit} / page
        </p>
        {filterDirty && (
          <button
            type="button"
            onClick={onClear}
            className="min-h-[44px] inline-flex items-center gap-1 rounded-[var(--r-sm)] border border-[var(--bd)] bg-[var(--bg)] px-2 py-1 font-display text-[10px] font-[600] text-[var(--t2)] hover:bg-[var(--bg3)]"
          >
            <X size={11} aria-hidden /> Reset filters
          </button>
        )}
      </div>

      {/* ── Toolbar — search + filters ── */}
      <div className="flex flex-col gap-2 rounded-[var(--r-lg)] border border-[var(--bd)] bg-[var(--bg)] p-3 shadow-[var(--sh-sm)]">
        <div className="relative">
          <Search
            size={14}
            strokeWidth={2}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--t2)]"
            aria-hidden
          />
          <input
            type="search"
            aria-label="사전 단어·뜻·분류 검색"
            value={qLocal}
            onChange={(e) => setQLocal(e.target.value)}
            placeholder="word · meaning_ko · lemma_band 검색 (2자 이상)"
            className="min-h-[44px] w-full rounded-[var(--r-md)] border border-[var(--bd)] bg-[var(--bg2)] py-2 pl-9 pr-3 font-body text-[13px] text-[var(--t1)] placeholder:text-[var(--t2)] focus:border-[var(--p)] focus:outline-none focus:ring-2 focus:ring-[color-mix(in_srgb,var(--p)_30%,transparent)]"
          />
        </div>

        <div className="grid grid-cols-2 gap-2 md:grid-cols-5">
          <FilterSelect
            label="V-Level"
            value={currentFilters.v}
            options={vLevelOptions}
            onChange={(v) => setParam({ v })}
          />
          <FilterSelect
            label="CEFR"
            value={currentFilters.cefr}
            options={[
              { value: '', label: 'CEFR (전체)' },
              ...facets.cefrLevels.map((c) => ({ value: c, label: c })),
            ]}
            onChange={(v) => setParam({ cefr: v })}
          />
          <FilterSelect
            label="품사"
            value={currentFilters.pos}
            options={[
              { value: '', label: 'POS (전체)' },
              ...facets.primaryPosList.map((p) => ({ value: p, label: p })),
            ]}
            onChange={(v) => setParam({ pos: v })}
          />
          <FilterSelect
            label="출처"
            value={currentFilters.source}
            options={[
              { value: '', label: 'Source (전체)' },
              ...facets.sourceList.map((s) => ({ value: s, label: s })),
            ]}
            onChange={(v) => setParam({ source: v })}
          />
          <FilterSelect
            label="검증 상태"
            value={currentFilters.verified}
            options={[
              { value: '', label: 'Verified (전체)' },
              { value: 'true', label: '✓ verified' },
              { value: 'false', label: '✗ unverified' },
            ]}
            onChange={(v) => setParam({ verified: v })}
          />
        </div>

        {/* 지시함 ④-6 — 시험 출현 · 어린이 적합 · 그림 · 음성 */}
        <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
          <FilterSelect
            label="시험 출현"
            value={currentFilters.exam}
            options={[
              { value: '', label: '시험 출현 (전체)' },
              { value: 'any', label: '시험 출현 있음' },
              { value: 'none', label: '시험 출현 없음' },
              { value: 'hakpyeong', label: '학평에 나옴' },
              { value: 'mock', label: '모평에 나옴' },
              { value: 'suneung', label: '수능에 나옴' },
            ]}
            onChange={(v) => setParam({ exam: v })}
          />
          <FilterSelect
            label="어린이 적합"
            value={currentFilters.kidsafe}
            options={[
              { value: '', label: '어린이 적합 (전체)' },
              { value: 'yes', label: '예' },
              { value: 'no', label: '아니오' },
              { value: 'unknown', label: '미판정' },
            ]}
            onChange={(v) => setParam({ kidsafe: v })}
          />
          <FilterSelect
            label="그림"
            value={currentFilters.picture}
            options={[
              { value: '', label: '그림 (전체)' },
              { value: 'has', label: '그림 있음' },
              { value: 'none', label: '그림 없음' },
            ]}
            onChange={(v) => setParam({ picture: v })}
          />
          <FilterSelect
            label="음성"
            value={currentFilters.audio}
            options={[
              { value: '', label: '음성 (전체)' },
              { value: 'has', label: '음성 있음' },
              { value: 'none', label: '음성 없음' },
            ]}
            onChange={(v) => setParam({ audio: v })}
          />
        </div>
      </div>

      {result.examFilterFailed && (
        <p role="alert" className="rounded-[var(--r-md)] border border-[var(--bd)] bg-[var(--bg2)] px-4 py-2 font-body text-[12px] text-[var(--t1)] break-keep">
          시험 출현 집계를 읽지 못해 「시험 출현」 필터를 적용하지 못했습니다. 아래 목록은 그 필터 없이 보입니다.
        </p>
      )}

      {/* ── Main: Table + Detail panel ── */}
      <div className="flex gap-4">
        <div className={selectedDetail ? 'min-w-0 flex-1 hidden lg:block' : 'min-w-0 flex-1'}>
          <VocabularyTable
            rows={result.rows}
            currentPage={result.page}
            hasNext={result.hasNext}
            selectedWord={currentFilters.selected}
            onSelect={onSelectWord}
            onPageChange={(p) => setParam({ page: p > 1 ? String(p) : null })}
          />
        </div>

        {selectedDetail && (
          <aside
            aria-label="word detail"
            className="sticky top-0 max-h-[calc(100vh-3rem)] w-full overflow-y-auto rounded-[var(--r-xl)] border border-[var(--bd)] bg-[var(--bg)] shadow-[var(--sh-md)] lg:w-[420px] lg:max-w-[420px] lg:shrink-0"
          >
            <VocabularyDetailPanel detail={selectedDetail} onClose={onCloseDetail} />
          </aside>
        )}
      </div>
    </div>
  )
}

function FilterSelect({
  label,
  value,
  options,
  onChange,
}: {
  label: string
  value: string
  options: Array<{ value: string; label: string }>
  onChange: (v: string) => void
}) {
  return (
    <select
      aria-label={label}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="min-h-[44px] w-full rounded-[var(--r-md)] border border-[var(--bd)] bg-[var(--bg2)] px-2 py-2 font-mono text-[11px] text-[var(--t1)] focus:border-[var(--p)] focus:outline-none focus:ring-2 focus:ring-[color-mix(in_srgb,var(--p)_30%,transparent)]"
    >
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  )
}
