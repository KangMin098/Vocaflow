// apps/web/src/components/layout/AppHeader.tsx
// ai-slop-ok: 굵기 양 끝(로고 every 300 · En 800, 복습 수 800)은 「굵기 = 기억」 표식이다(SPEC §2 · 시안 TopBar).
//
// 학습자 셸의 **상단 메뉴 「바로 보기」**(docs/design/renewal-20261220/SPEC.md §4 · proto/TopBar.dc.html).
//
//   everyEn · 오늘 · 과정 · 서재 · 단어 · 연습 · 기록 ｜ 검색(Ctrl K) · 이어 읽기 · 복습 N · 계정(V단계)
//
// · 막대 68px. 지금 칸은 **형광 밑칠**(`hl-mark` — 화면이 바뀌면 다시 그어진다) + 굵게.
// · 칸을 누르면 그 칸의 대표 화면으로 바로 간다. 패널은 올려놓기 · 포커스로 열리고(`hl-pop`),
//   막대에서 마우스가 나가면 닫힌다. Escape · 바깥 누름으로도 닫히고, 패널 안에서 Esc 면 칸으로 포커스가 돌아간다.
// · 패널은 칸 링크 **바로 뒤**에 있다 — 칸에 포커스하면 열리고, Tab 한 번이면 패널 안으로 들어간다.
// · 패널 세 칸: ① 지금(`menu-now.ts`) ② 바로 가기 ③ 칸별 보조 목록. 닫힌 패널도 DOM 에 남는다(`hidden`).
// · 오른쪽 칩: 이어 읽기(마지막 본문 + 진행 고리) · 복습 N(0 이면 숨김). 「어휘 단계」 12칸 띠는 없다 —
//   단계는 계정 단추의 `V4` 와 기록 화면이 말한다.
// · 1024px 미만: 가운데 칸 · 계정은 숨고(하단 탭 · 유틸리티 줄이 맡는다) 로고 · 검색 · 이어 읽기 · 복습만 남는다.
//
// 지킨 것: 항목·주소·순서·`owns` 의 정본은 `sidebar-config.ts`. 현재 위치 표식(`aria-current`)은
// 화면 전체에 정확히 하나(`nav-match.ts` 의 `pickCurrent`). 학습 세션(풀스크린)에서는 셸을 걷어낸다.

'use client'

import Link from 'next/link'
import { usePathname, useSearchParams } from 'next/navigation'
import { useCallback, useEffect, useId, useMemo, useRef, useState, type CSSProperties } from 'react'

import { MEMORY_SURFACE_VAR } from '@/components/ui/MemoryWord'
import { SearchButton } from '@/components/marketing/site/SearchDialog'
import { isFullScreenRoute } from '@/lib/layout/full-screen-routes'
import type { AudienceBand } from '@/lib/learner/audience'
import type { ShellNow } from '@/lib/learner/shell-now'
import { cn } from '@/lib/utils/cn'

import { nowCard, type NowBar, type NowCard } from './menu-now'
import { pickCurrent } from './nav-match'
import { ShortcutsHelp } from './ShortcutsHelp'
import { SHELL_ACTIONS, shellBandForPath, type NavItem } from './sidebar-config'
import { allEntryItems, entryHolding, learnerNav, type MenuPanel, type TopEntry } from './top-nav-data'

const FOCUS =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--t1)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg)]'

export interface AppHeaderProps {
  /** 학습자 구간 — 없으면(미입장·비로그인) 과정 자리가 「커리큘럼」이다 */
  band?: AudienceBand | null
  /** 「지금」 — 칩 · 패널 첫 칸 · 계정 단계. 비로그인이면 null(첫 행동을 말한다) */
  now?: ShellNow | null
}

export function AppHeader({ band = null, now = null }: AppHeaderProps) {
  const pathname = usePathname() ?? ''
  // `/text?view=` 자식의 활성 판정용 — (main) 세그먼트는 레이아웃이 쿠키를 읽어 전부 동적이다.
  const searchParams = useSearchParams()
  const [open, setOpen] = useState<string | null>(null)
  const root = useRef<HTMLElement>(null)
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const baseId = useId()
  // 미취학 놀이 화면은 보는 사람의 구간과 상관없이 세 칸 메뉴(shellBandForPath).
  const shellBand = shellBandForPath(pathname, band)
  const nav = useMemo(() => learnerNav(shellBand), [shellBand])
  const preschool = shellBand === 'preschool'

  const close = useCallback(() => setOpen(null), [])

  // 사이드바가 쓰던 자리 폭을 0 으로 알린다 — fixed 오버레이(하단 player)가 그 값을 읽는다.
  useEffect(() => {
    document.documentElement.style.setProperty('--sidebar-w', '0px')
  }, [])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      const host = root.current?.querySelector<HTMLElement>('[aria-expanded="true"][aria-controls]')
      const panelId = host?.getAttribute('aria-controls')
      const panel = panelId ? document.getElementById(panelId) : null
      const focusInPanel = panel?.contains(document.activeElement)
      setOpen(null)
      if (focusInPanel) host?.focus()
    }
    const onDown = (e: MouseEvent) => {
      if (root.current && !root.current.contains(e.target as Node)) setOpen(null)
    }
    document.addEventListener('keydown', onKey)
    document.addEventListener('mousedown', onDown)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('mousedown', onDown)
    }
  }, [])

  // 화면을 옮기면 닫는다 — 열린 채로 남으면 다음 화면 위에 패널이 떠 있다.
  useEffect(() => {
    setOpen(null)
  }, [pathname])

  // 학습 세션(풀스크린)에서는 셸을 걷어낸다 — 하단 탭 · 유틸리티 줄과 **같은 판정**.
  if (isFullScreenRoute(pathname)) return null

  const hoverOpen = (key: string | null) => {
    if (closeTimer.current) clearTimeout(closeTimer.current)
    setOpen(key)
  }
  // 칸에서 패널로 마우스가 내려가는 사이에 닫히지 않게 조금 기다린다(140ms).
  const hoverClose = () => {
    closeTimer.current = setTimeout(() => setOpen(null), 140)
  }

  /** 현재 위치를 말할 주소 — 막대 · 패널 · 계정 메뉴를 통틀어 하나만 고른다. */
  const current = pickCurrent(pathname, allEntryItems(nav.bar, nav.account), searchParams)
  /** 그 주소를 품은 막대 칸 */
  const hereKey = entryHolding(nav.bar, current)
  const due = now?.due ?? 0

  return (
    <header
      ref={root}
      aria-label="주 메뉴"
      data-learner-topbar
      onMouseLeave={hoverClose}
      onBlur={(e) => {
        // 포커스가 막대 밖으로 나가면 닫는다(키보드로 패널을 지나간 뒤 남지 않게).
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOpen(null)
      }}
      className="sticky top-0 z-40 bg-[var(--bg)]"
    >
      <div className="relative mx-auto flex h-[68px] w-full max-w-[1264px] items-center gap-4 px-4 lg:gap-7 lg:px-8">
        <Link
          href="/hub"
          aria-label="everyEn 홈"
          onMouseEnter={() => hoverOpen(null)}
          className={`inline-flex min-h-[44px] shrink-0 items-center rounded-pill font-en text-fs-24 tracking-[-0.02em] text-[var(--t1)] ${FOCUS}`}
        >
          <span className="font-light">every</span>
          <span className="font-extrabold">En</span>
        </Link>

        {/* 가운데 칸 — 오늘 · 과정 · 서재 · 단어 · 연습 · 기록(미취학 셋). 1024 미만은 하단 탭이 맡는다. */}
        <nav aria-label="주요 화면 메뉴" className="hidden min-w-0 flex-1 items-center gap-0.5 lg:flex">
          {nav.bar.map((e) => (
            <Slot
              key={e.key}
              entry={e}
              current={current}
              here={hereKey === e.key}
              open={open === e.key}
              panelId={`${baseId}-${e.key}`}
              now={now}
              band={shellBand}
              pathname={pathname}
              onOpen={hoverOpen}
              onNavigate={close}
            />
          ))}
        </nav>

        <div className="ml-auto flex shrink-0 items-center gap-2">
          {!preschool && <SearchButton variant="bar" />}
          {!preschool && now?.reading && <ResumeChip reading={now.reading} />}
          {!preschool && due > 0 && (
            <Link
              href={SHELL_ACTIONS.review}
              aria-label={`복습 — 오늘 다시 볼 단어 ${due}개`}
              onMouseEnter={() => hoverOpen(null)}
              className={`inline-flex h-11 items-center gap-2 rounded-pill bg-hl px-4 font-display text-fs-15 font-semibold text-hl-ink ${FOCUS}`}
            >
              복습
              <span className="font-en text-fs-17 font-extrabold tabular-nums">{due}</span>
            </Link>
          )}
          <Account
            items={nav.account}
            current={current}
            vLevel={now?.vLevel ?? null}
            open={open === 'profile'}
            panelId={`${baseId}-profile`}
            onToggle={() => hoverOpen(open === 'profile' ? null : 'profile')}
            onNavigate={close}
          />
          <ShortcutsHelp />
        </div>
      </div>
    </header>
  )
}

// ── 막대 한 칸 — 링크 + (메뉴면) 바로 뒤의 패널 ───────────────────────────────
interface SlotProps {
  entry: TopEntry
  current: string | null
  here: boolean
  open: boolean
  panelId: string
  now: ShellNow | null
  band: AudienceBand | null
  pathname: string
  onOpen: (key: string | null) => void
  onNavigate: () => void
}

function Slot({ entry, current, here, open, panelId, now, band, pathname, onOpen, onNavigate }: SlotProps) {
  const isMenu = entry.kind === 'menu'
  const exact = current === entry.item.href
  const enter = () => onOpen(isMenu ? entry.key : null)
  return (
    <>
      <Link
        href={entry.item.href}
        aria-current={exact ? 'page' : undefined}
        aria-controls={isMenu ? panelId : undefined}
        aria-expanded={isMenu ? open : undefined}
        title={entry.says}
        data-slot={entry.key}
        onMouseEnter={enter}
        onFocus={enter}
        onClick={onNavigate}
        className={cn(
          'inline-flex min-h-[44px] shrink-0 items-center rounded-pill px-4 font-display text-fs-17 text-[var(--t1)] transition-colors duration-[var(--dur-quick)]',
          open ? 'bg-bg3' : 'hover:bg-bg3',
          here ? 'font-bold' : 'font-medium',
          FOCUS,
        )}
      >
        {/* 화면이 바뀌면 key 가 바뀌어 형광이 다시 그어진다(mark). 색만으로 말하지 않게 굵기도 바뀐다. */}
        <span key={here ? pathname : 'idle'} className={here ? 'hl-mark' : undefined}>
          {entry.label}
        </span>
        {here && !exact && <span className="sr-only"> (현재 구역)</span>}
      </Link>
      {entry.kind === 'menu' && (
        <div
          id={panelId}
          hidden={!open}
          data-learner-megamenu={entry.key}
          onMouseEnter={() => onOpen(entry.key)}
          className="absolute inset-x-0 top-full z-10 px-4 pt-1 lg:px-8"
        >
          <Panel
            entry={entry}
            panel={entry.panel}
            card={nowCard(entry.key, now, band, entry.item.href)}
            now={now}
            current={current}
            onNavigate={onNavigate}
          />
        </div>
      )}
    </>
  )
}

// ── 패널 — ① 지금 ② 바로 가기 ③ 보조 목록 ──────────────────────────────────
function Panel({
  entry,
  panel,
  card,
  now,
  current,
  onNavigate,
}: {
  entry: Extract<TopEntry, { kind: 'menu' }>
  panel: MenuPanel
  card: NowCard | null
  now: ShellNow | null
  current: string | null
  onNavigate: () => void
}) {
  return (
    <div
      role="group"
      aria-label={`${entry.label} 메뉴`}
      className="hl-pop mx-auto grid max-w-[1200px] grid-cols-[repeat(auto-fit,minmax(min(300px,100%),1fr))] gap-3 rounded-card border border-bd bg-bg2 p-3 shadow-panel"
    >
      {card && <NowCell card={card} surface={panel.surface} onNavigate={onNavigate} />}

      <div className="flex flex-col px-1 py-2">
        <p className="px-3 pb-2 pt-1.5 font-display text-fs-13 font-semibold text-[var(--t3)]">바로 가기</p>
        <ul>
          {panel.rows.map((r) => (
            <li key={r.item.href}>
              <ItemLink item={r.item} current={current} onNavigate={onNavigate} className="items-baseline">
                <span className="whitespace-nowrap font-display text-fs-15 font-semibold">{r.title}</span>
                <span className="min-w-0 flex-1 break-keep font-display text-fs-13 text-[var(--t3)]">{r.body}</span>
              </ItemLink>
            </li>
          ))}
        </ul>
      </div>

      {panel.side && (
        <div className="flex flex-col px-1 py-2">
          <p className="px-3 pb-2 pt-1.5 font-display text-fs-13 font-semibold text-[var(--t3)]">{panel.side.title}</p>
          <ul>
            {panel.side.items.map((i) => (
              <li key={i.href}>
                <ItemLink item={i} current={current} onNavigate={onNavigate} className="items-center">
                  <span
                    aria-hidden
                    className="h-2.5 w-2.5 shrink-0 rounded-sm"
                    style={{ background: i.memoryState ? MEMORY_SURFACE_VAR[i.memoryState] : 'var(--bd-strong)' }}
                  />
                  <span className="min-w-0 flex-1 break-keep font-display text-fs-15 font-medium">{i.label}</span>
                  {i.memoryState && now && (
                    <span className="font-en text-fs-15 font-semibold tabular-nums text-[var(--t2)]">
                      {countOf(now.memory, i.memoryState)}
                    </span>
                  )}
                </ItemLink>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}

const countOf = (m: ShellNow['memory'], s: NonNullable<NavItem['memoryState']>) =>
  s === 'new' ? m.fresh : m[s]

function ItemLink({
  item,
  current,
  onNavigate,
  className,
  children,
}: {
  item: NavItem
  current: string | null
  onNavigate: () => void
  className?: string
  children: React.ReactNode
}) {
  const here = current === item.href
  return (
    <Link
      href={item.href}
      aria-current={here ? 'page' : undefined}
      aria-label={item.ariaLabel}
      onClick={onNavigate}
      className={cn(
        'flex min-h-[44px] gap-3 rounded-xl px-3 py-2.5 text-[var(--t1)] transition-colors duration-[var(--dur-quick)] hover:bg-bg3',
        here && 'bg-bg3',
        FOCUS,
        className,
      )}
    >
      {children}
    </Link>
  )
}

/** ① 지금 — 형광 옅은 면 위 눈썹 · 제목 · 설명 · 막대 하나 · 주 버튼 하나. 면 위 글자는 언제나 먹. */
function NowCell({ card, surface, onNavigate }: { card: NowCard; surface: string; onNavigate: () => void }) {
  return (
    <div data-menu-now className="flex flex-col gap-2.5 rounded-card-sm p-6 text-hl-ink" style={{ background: surface }}>
      <p className="font-display text-fs-13 font-semibold text-hl-ink-2">{card.eyebrow}</p>
      <p className="break-keep font-display text-fs-24 font-bold leading-snug tracking-[-0.01em] [text-wrap:balance]">
        {card.title}
      </p>
      <p className="break-keep font-display text-fs-15 text-hl-ink-2">{card.sub}</p>
      {card.bar && <NowBarView bar={card.bar} />}
      <Link
        href={card.cta.href}
        onClick={onNavigate}
        className={`mt-1 inline-flex h-11 items-center gap-2 self-start rounded-pill bg-hl-ink px-5 font-display text-fs-15 font-semibold text-[var(--hl-soft)] ${FOCUS}`}
      >
        {card.cta.label}
        <span aria-hidden>→</span>
      </Link>
    </div>
  )
}

function NowBarView({ bar }: { bar: NowBar }) {
  const cls = 'my-1.5 flex h-2.5 gap-1'
  if (bar.kind === 'cells') {
    return (
      <div role="img" aria-label={bar.label} className={cls}>
        {bar.cells.map((on, i) => (
          <span key={i} className={cn('hl-grow flex-1 rounded-sm', on ? 'bg-hl-ink' : 'bg-[color-mix(in_srgb,var(--hl-ink)_15%,transparent)]')} />
        ))}
      </div>
    )
  }
  if (bar.kind === 'progress') {
    return (
      <div role="img" aria-label={bar.label} className={cls}>
        <span className="hl-grow rounded-sm bg-hl-ink" style={{ flex: Math.max(bar.percent, 2) }} />
        <span className="rounded-sm bg-[color-mix(in_srgb,var(--hl-ink)_15%,transparent)]" style={{ flex: Math.max(100 - bar.percent, 0) }} />
      </div>
    )
  }
  const parts = bar.parts.filter((p) => p.value > 0)
  return (
    <div role="img" aria-label={bar.label} className={cls}>
      {parts.map((p) => (
        <span
          key={p.state}
          className="hl-grow rounded-sm border border-[color-mix(in_srgb,var(--hl-ink)_10%,transparent)]"
          style={{ flex: p.value, background: MEMORY_SURFACE_VAR[p.state] } as CSSProperties}
        />
      ))}
    </div>
  )
}

// ── 오른쪽 칩 · 계정 ───────────────────────────────────────────────────────
function ResumeChip({ reading }: { reading: NonNullable<ShellNow['reading']> }) {
  const p = reading.percent
  return (
    <Link
      href={reading.href}
      aria-label={`이어 읽기 — ${reading.title}, ${p}% 읽음`}
      className={`inline-flex h-11 max-w-[280px] items-center gap-2.5 rounded-pill border border-bd-strong bg-bg2 pl-2 pr-4 font-display text-fs-15 text-[var(--t1)] ${FOCUS}`}
    >
      {/* 진행 고리 — 먹 채움 + 남은 칸(선 색) */}
      <span
        aria-hidden
        className="grid h-7 w-7 shrink-0 place-items-center rounded-full"
        style={{ background: `conic-gradient(var(--t1) 0 ${p}%, var(--bd) ${p}% 100%)` }}
      >
        <span className="h-5 w-5 rounded-full bg-bg2" />
      </span>
      <span aria-hidden className="whitespace-nowrap">이어 읽기</span>
      <span aria-hidden className="hidden min-w-0 truncate font-en font-semibold xl:inline">
        {reading.title}
      </span>
    </Link>
  )
}

function Account({
  items,
  current,
  vLevel,
  open,
  panelId,
  onToggle,
  onNavigate,
}: {
  items: NavItem[]
  current: string | null
  vLevel: number | null
  open: boolean
  panelId: string
  onToggle: () => void
  onNavigate: () => void
}) {
  const here = items.some((i) => i.href === current)
  return (
    <div className="relative hidden lg:block">
      <button
        type="button"
        aria-label={vLevel != null ? `내 계정 — 단계 V${vLevel}` : '내 계정'}
        aria-controls={panelId}
        aria-expanded={open}
        onClick={onToggle}
        className={cn(
          'grid h-11 w-11 place-items-center rounded-full bg-[var(--t1)] font-en text-fs-15 font-bold text-[var(--bg)]',
          here && 'ring-2 ring-hl ring-offset-2 ring-offset-[var(--bg)]',
          FOCUS,
        )}
      >
        {vLevel != null ? `V${vLevel}` : '나'}
      </button>
      <div
        id={panelId}
        hidden={!open}
        data-learner-megamenu="profile"
        className="hl-pop absolute right-0 top-full mt-2 w-72 rounded-card-sm border border-bd bg-bg2 p-2 shadow-panel"
      >
        <p className="px-3 pb-2 pt-2 font-display text-fs-13 font-semibold text-[var(--t3)]">
          {vLevel != null ? `지금 단계 V${vLevel}` : '단계 점검 전이에요'}
        </p>
        <ul>
          {items.map((i) => (
            <li key={i.href}>
              <ItemLink item={i} current={current} onNavigate={onNavigate} className="items-center">
                <span className="min-w-0 flex-1 font-display text-fs-15 font-medium">{i.label}</span>
              </ItemLink>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}

