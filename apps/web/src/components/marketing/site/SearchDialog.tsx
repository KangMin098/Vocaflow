// apps/web/src/components/marketing/site/SearchDialog.tsx
//
// 전역 검색 모달(DD-68 · tines-mapping §10) — 참조 `GlobalSearch`: 전면 대화상자 · 위 입력 · 아래 묶음별 결과.
// 열기: 헤더의 원형 단추 · Ctrl/⌘+K. 닫기: Esc · 바깥 누름 · 닫기 단추 → 포커스는 연 단추로 돌아간다.
// Tab 은 창 안에서만 돈다. 입력은 200ms 뒤에 조회하고, 앞선 요청은 취소한다.

'use client'

import { BookOpen, Compass, Languages, PlayCircle, Search, X } from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'
import { useCallback, useEffect, useId, useRef, useState } from 'react'

import type { SearchGroups, SearchHit } from '@/lib/search/global'

const FOCUS = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--p)]'
const GROUP_LABEL: Record<keyof SearchGroups, string> = { pages: '화면', books: '도서', words: '단어', videos: '영상' }
const GROUP_ORDER: (keyof SearchGroups)[] = ['pages', 'books', 'words', 'videos']
/** 학습자 막대에서 연 창 — 단어 · 책 · 화면 순(SPEC §4 「검색 Ctrl K」) */
const LEARNER_ORDER: (keyof SearchGroups)[] = ['words', 'books', 'pages', 'videos']

type State =
  | { kind: 'idle' }
  | { kind: 'loading' }
  | { kind: 'done'; q: string; groups: SearchGroups; partial: string[] }
  | { kind: 'error'; retrying: boolean }

/**
 * 검색 실패 안내 + 명시적 「다시 검색」(T-0499) — 같은 검색어를 한 번 다시 찾는다. 자동 재시도는 없다.
 * 다시 찾는 동안에도 안내와 단추를 그대로 두어(aria-busy) 초점을 잃지 않는다.
 */
export function SearchErrorRetry({ retrying, onRetry }: { retrying: boolean; onRetry: () => void }) {
  return (
    <div className="flex flex-col items-center gap-3 px-3 py-10 text-center" data-testid="search-error">
      <p className="font-display text-[15px] text-[var(--t1)]">지금 검색을 불러오지 못했어요. 잠시 뒤에 다시 해 보세요.</p>
      <button
        type="button"
        data-testid="search-retry"
        aria-busy={retrying ? 'true' : undefined}
        aria-disabled={retrying ? 'true' : undefined}
        onClick={() => { if (!retrying) onRetry() }}
        className={`inline-flex min-h-[44px] items-center rounded-full border border-[var(--ju)] px-4 font-display text-[14px] font-[700] text-[var(--ju)] aria-disabled:opacity-60 ${FOCUS}`}
      >
        다시 검색
      </button>
    </div>
  )
}

/**
 * 열기 단추. `variant="bar"` = 학습자 상단 막대의 알약(「단어·책 검색 Ctrl K」 · 2026-12-20 리뉴얼 SPEC §4).
 * 공개 화면은 그대로 원형 단추. 둘 다 같은 창 · 같은 API · 같은 Ctrl/⌘+K 다.
 */
export function SearchButton({ variant = 'icon' }: { variant?: 'icon' | 'bar' } = {}) {
  const [open, setOpen] = useState(false)
  const trigger = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setOpen(true) }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [])

  const close = useCallback(() => { setOpen(false); trigger.current?.focus() }, [])

  return (
    <>
      <button
        ref={trigger}
        type="button"
        aria-label="검색 (Ctrl+K)"
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
        className={
          variant === 'bar'
            ? `inline-flex h-11 min-w-11 items-center justify-center gap-2.5 rounded-pill border border-bd-strong bg-bg2 px-3.5 font-display text-fs-15 text-[var(--t2)] transition-colors duration-[var(--dur-quick)] hover:text-[var(--t1)] ${FOCUS}`
            : `inline-flex h-11 w-11 items-center justify-center rounded-full bg-[var(--bg3)] text-[var(--ju)] transition-colors duration-[var(--dur-quick)] hover:bg-[var(--tint-lavender)] ${FOCUS}`
        }
      >
        <Search size={variant === 'bar' ? 16 : 17} aria-hidden />
        {variant === 'bar' && (
          <>
            <span aria-hidden className="hidden xl:inline">단어·책 검색</span>
            <kbd aria-hidden className="hidden rounded-md bg-bg3 px-1.5 py-0.5 font-en text-fs-13 text-[var(--t2)] lg:inline">Ctrl K</kbd>
          </>
        )}
      </button>
      {open && <SearchDialog onClose={close} learner={variant === 'bar'} />}
    </>
  )
}

function SearchDialog({ onClose, learner = false }: { onClose: () => void; learner?: boolean }) {
  const order = learner ? LEARNER_ORDER : GROUP_ORDER
  const [q, setQ] = useState('')
  const [state, setState] = useState<State>({ kind: 'idle' })
  const panel = useRef<HTMLDivElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const titleId = useId()

  useEffect(() => { input.current?.focus() }, [])
  // 다시 검색 — 같은 검색어로 한 번 더(검색어가 바뀌지 않으면 효과가 다시 돌지 않으므로 시도 번호를 둔다)
  const [attempt, setAttempt] = useState(0)
  const retryRun = useRef(false)
  const retry = () => {
    if (state.kind !== 'error' || state.retrying) return
    retryRun.current = true
    setState({ kind: 'error', retrying: true })
    setAttempt((n) => n + 1)
  }

  // 조회 — 200ms 모았다가, 앞선 요청은 취소
  useEffect(() => {
    const term = q.trim()
    if (!term) { setState({ kind: 'idle' }); return }
    const ctl = new AbortController()
    const t = setTimeout(async () => {
      // 다시 검색이면 실패 안내 · 단추를 그대로 둔 채(초점 유지) 기다린다. 새 검색어면 기존처럼 「찾는 중」
      if (retryRun.current) {
        retryRun.current = false
      } else {
        setState({ kind: 'loading' })
      }
      try {
        const r = await fetch(`/api/search?q=${encodeURIComponent(term)}`, { signal: ctl.signal })
        if (!r.ok) throw new Error(String(r.status))
        const j = (await r.json()) as { q: string; groups: SearchGroups; partial: string[] }
        setState({ kind: 'done', q: j.q, groups: j.groups, partial: j.partial })
      } catch (e) {
        if ((e as Error).name !== 'AbortError') setState({ kind: 'error', retrying: false })
      }
    }, 200)
    return () => { clearTimeout(t); ctl.abort() }
  }, [q, attempt])

  // Esc 닫기 · Tab 은 창 안에서만
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') { e.stopPropagation(); onClose(); return }
    if (e.key !== 'Tab' || !panel.current) return
    const items = [...panel.current.querySelectorAll<HTMLElement>('a[href], button, input')].filter((x) => !x.hasAttribute('disabled'))
    if (!items.length) return
    const first = items[0], last = items[items.length - 1]
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus() }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus() }
  }

  const total = state.kind === 'done' ? order.reduce((n, g) => n + state.groups[g].length, 0) : 0

  return (
    <div
      data-search-overlay
      // 참조 GlobalSearch: 화면을 검게 덮지 않는다 — 옅은 라벤더 막 + blur, 그 위에 유리 막대(tines-mapping §14)
      className="fixed inset-0 z-[60] flex items-start justify-center bg-[color-mix(in_srgb,var(--tint-lavender)_45%,transparent)] px-4 pt-[12vh] backdrop-blur-[6px] motion-safe:animate-[vf-dropdown-in_var(--dur-slow)_var(--ease-out-quint)_both]"
      onMouseDown={(e) => { if (e.target === e.currentTarget) onClose() }}
    >
      <div
        data-search-panel
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onKeyDown={onKeyDown}
        className="w-full max-w-[900px] overflow-hidden rounded-[14px] border border-[var(--bd)] bg-[color-mix(in_srgb,var(--bg)_88%,transparent)] shadow-[var(--sh-overlay)] backdrop-blur-[12px]"
      >
        <h2 id={titleId} className="sr-only">사이트 검색</h2>
        {/* 포커스 표시는 입력 줄 전체가 맡는다(아래 보라 선) — 입력칸 자체 테두리는 끈다 */}
        <div data-search-input-row className="flex items-center gap-3 border-b border-[var(--bd)] bg-[color-mix(in_srgb,var(--tint-lavender)_80%,transparent)] px-4 focus-within:shadow-[inset_0_-2px_0_var(--ju)]">
          <Search size={18} aria-hidden className="shrink-0 text-[var(--ju)]" />
          <label htmlFor={`${titleId}-q`} className="sr-only">검색어</label>
          <input
            id={`${titleId}-q`}
            ref={input}
            value={q}
            onChange={(e) => { retryRun.current = false; setQ(e.target.value) }}
            onKeyDown={(e) => { if (e.key === 'Enter' && state.kind === 'error') { e.preventDefault(); retry() } }}
            placeholder={learner ? '단어 · 책 · 화면 이름으로 찾기' : '화면 · 도서 · 단어 · 영상 검색'}
            autoComplete="off"
            className="h-14 min-w-0 flex-1 bg-transparent font-display text-[17px] text-[var(--t1)] outline-none placeholder:text-[var(--t2)] focus:outline-none focus-visible:outline-none"
          />
          <button type="button" onClick={onClose} aria-label="검색 닫기" className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[var(--ju)] hover:bg-[var(--bg3)] ${FOCUS}`}>
            <X size={18} aria-hidden />
          </button>
        </div>

        <div className="max-h-[60vh] overflow-y-auto p-3" aria-live="polite">
          {state.kind === 'idle' && <p className="px-3 py-10 text-center font-display text-[15px] text-[var(--t2)]">검색어를 입력하세요.</p>}
          {state.kind === 'loading' && <p className="px-3 py-10 text-center font-display text-[15px] text-[var(--t2)]">찾는 중…</p>}
          {state.kind === 'error' && <SearchErrorRetry retrying={state.retrying} onRetry={retry} />}
          {state.kind === 'done' && total === 0 && (
            <div className="flex flex-col items-center px-3 py-8 text-center">
              <Image src="/illustrations/tines/spot-search.webp" alt="" width={1328} height={1328} className="w-[120px]" />
              <p className="mt-3 break-keep font-serif text-[20px] text-[var(--t1)]">「{state.q}」에 맞는 것이 없어요.</p>
              <p className="mt-2 break-keep font-body text-[14px] text-[var(--t2)]">서가를 둘러보거나, 읽을 지문을 직접 재 볼 수 있어요.</p>
              <div className="mt-4 flex gap-2">
                <Link href="/library/books" onClick={onClose} className={`inline-flex min-h-[44px] items-center rounded-full border border-[var(--ju)] px-4 font-display text-[14px] font-[700] text-[var(--ju)] ${FOCUS}`}>서가 둘러보기</Link>
                <Link href="/fit" onClick={onClose} className={`inline-flex min-h-[44px] items-center rounded-full bg-[var(--ju)] px-4 font-display text-[14px] font-[700] text-[var(--on-ju)] ${FOCUS}`}>지문 재 보기</Link>
              </div>
            </div>
          )}
          {state.kind === 'done' && total > 0 && order.filter((g) => state.groups[g].length > 0).map((g) => (
            <section key={g} className="mb-2">
              <p className="px-3 pb-1 pt-3 font-display text-[12px] font-[700] tracking-[0.06em] text-[var(--ju)]">{GROUP_LABEL[g]}</p>
              <ul>{state.groups[g].map((h) => <Hit key={`${g}-${h.href ?? h.title}`} hit={h} group={g} onNavigate={onClose} />)}</ul>
            </section>
          ))}
          {state.kind === 'done' && state.partial.length > 0 && (
            <p className="px-3 pb-2 pt-3 font-body text-[13px] text-[var(--t1)]">
              {state.partial.map((p) => GROUP_LABEL[p as keyof SearchGroups] ?? p).join(' · ')} 묶음은 지금 불러오지 못했어요.
            </p>
          )}
        </div>
      </div>
    </div>
  )
}

function Hit({ hit, group, onNavigate }: { hit: SearchHit; group: keyof SearchGroups; onNavigate: () => void }) {
  const Icon = { pages: Compass, books: BookOpen, words: Languages, videos: PlayCircle }[group]
  const body = (
    <>
      <span aria-hidden className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] bg-[var(--bg2)] text-[var(--ju)]">
        <Icon size={20} strokeWidth={1.4} />
      </span>
      <span className="min-w-0">
        <span className="block font-display text-[15px] font-[600] text-[var(--t1)]">{hit.title}</span>
        {hit.sub && <span className="mt-0.5 block break-keep font-body text-[13px] text-[var(--t2)]">{hit.sub}</span>}
      </span>
    </>
  )
  return (
    <li>
      {hit.href ? (
        <Link href={hit.href} onClick={onNavigate} className={`flex min-h-11 items-center gap-3 rounded-[var(--r-lg)] px-3 py-2.5 hover:bg-[var(--bg2)] ${FOCUS}`}>{body}</Link>
      ) : (
        <div className="flex min-h-11 items-center gap-3 rounded-[var(--r-lg)] px-3 py-2.5">{body}</div>
      )}
    </li>
  )
}
