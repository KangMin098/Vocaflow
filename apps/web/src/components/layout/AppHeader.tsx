// apps/web/src/components/layout/AppHeader.tsx
//
// 학습자 셸의 **상단 메뉴**(DD-68 · tines-mapping §27) — 참조 사이트(Tines)의
// 「가운데 알약 다섯 + 옅은 면 한 장짜리 메가메뉴」 골격.
//
// ── 왜 위로 올렸나 ────────────────────────────────────────────────────────
// 사이드바는 1440 화면에서 **가로 240px(17%)** 를 상시 점유하면서 열세 개 주소를 늘 펴 놓고
// 있었다. 읽기·본문 화면은 그만큼 좁아졌는데(우리 학습의 주 화면이 본문이다) 정작 그 목록은
// 화면마다 같은 것을 반복했다. 상단 막대는 같은 IA 를 64px 한 줄에 담고, 깊이는
// **열 때만** 보여 준다(Progressive Disclosure).
//
// ── v08.7 — 「더 보기」를 없앴다 ─────────────────────────────────────────
// 체계·근거는 `top-nav-data.ts` 머리 주석. 여기서는 **모양**만 맡는다:
//   · 막대 = 로고 · 가운데 다섯 칸(오늘 · 과정 ▾ · 서재 ▾ · 연습 ▾ · 기록 ▾ — 미취학은 세 링크)
//            · 오른쪽 「보호자·교사 ↗」 · 내 계정 ▾(설정 · 전체 보기) · 검색. 칸 구성은 구간(`band`)이 정한다.
//   · 패널 = 옅은 면 **한 장**(메뉴마다 색이 다르다) 안에 2~3열, 열 사이 얇은 세로선,
//            첫 열은 큰 블록(제목 + 한 줄 + 그림), 나머지는 선 아이콘 목록(행 사이 얇은 가로선),
//            맨 아래 텍스트 링크 줄(참조 Resources 의 Events · Podcast … 자리).
//   · 2026-12-20 재참조(tines 메가메뉴 캡처 Product · Solutions · Discover): 패널은 막대 아래 **왼쪽에
//     내용 폭만큼** 붙고, 묶음마다 옅은 면 프레임 안에 진한 원색 카드(제목 · 한 줄 · 큰 그림 · ↗)나
//     아이콘 칩 행이 앉는다. 묶음은 열릴 때 차례로 올라온다(hl-stagger — 줄이기는 페이드만).
//
// ── 지킨 것 ──────────────────────────────────────────────────────────────
// · 항목·주소·순서·`owns` 의 정본은 `sidebar-config.ts`(여기서 목록을 새로 적지 않는다).
// · 흐름 다섯 단계의 **번호 = 순서**. 진도도 자격도 잠금도 아니다(LEARNING_FRAMEWORK §4①).
// · 만화는 열 밖 · 번호 밖(하단 링크 줄) — 학습 단계가 아니라 읽는 방식이다.
// · 현재 위치 표식은 화면 전체에 **정확히 하나**(`nav-match.ts` 의 `pickCurrent`).
//
// ── 왜 모바일에는 그리지 않나 ────────────────────────────────────────────
// 사이드바도 `hidden md:flex` 였다. 폰의 셸은 이미 세 줄(유틸리티 바 · 나침반 띠 · 하단 탭)이고,
// 그 위에 메가메뉴 서랍을 더하면 같은 주소가 두 벌이 된다(`MobileUtilityBar` 머리 주석의
// "같은 링크가 두 번" 문제). 폰의 길은 하단 탭 + 유틸리티 바가 그대로 맡는다.

'use client'

import atlas from '@/components/curriculum/atlas.module.css'
import { Sun, Map, Library, Layers, ChartNoAxesColumn, ArrowRight, ArrowUpRight, ChevronDown, type LucideIcon } from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'
import { navigationPrefetch } from './navigation-prefetch'
import { usePathname, useSearchParams } from 'next/navigation'
import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react'

import { CastEntryScene } from '@/components/csat/nav/CastEntryScene'
import { LogoMark } from '@/components/marketing/site/LogoMark'
import { SearchButton } from '@/components/marketing/site/SearchDialog'
import { isFullScreenRoute } from '@/lib/layout/full-screen-routes'
import type { AudienceBand } from '@/lib/learner/audience'


import { pickCurrent } from './nav-match'
import { ShortcutsHelp } from './ShortcutsHelp'
import { shellBandForPath } from './sidebar-config'
import {
  allEntryItems,
  learnerNav,
  navEntries,
  type MenuPanel,
  type PanelFeature,
  type PanelRow,
  type Step,
  type TopEntry,
} from './top-nav-data'

const ILLO = '/illustrations/tines'
const FOCUS =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--p)] focus-visible:ring-offset-1 focus-visible:ring-offset-[var(--bg)]'
/** 모노 대문자 눈썹 — 참조 「BY TEAM」 자리 */
const EYEBROW = 'font-mono text-[11px] font-[700] uppercase tracking-[0.07em] text-[var(--t1)]'
/** 면 위의 얇은 선 — 열 사이 세로선 · 행 사이 가로선(참조는 면 글자색의 아주 옅은 값) */

export interface AppHeaderProps {
  /** 학습자 구간 — 없으면(미입장·비로그인) 과정 자리가 「커리큘럼」이다 */
  band?: AudienceBand | null
}

export function AppHeader({ band = null }: AppHeaderProps) {
  const pathname = usePathname() ?? ''
  // `/text?view=` 자식의 활성 판정용 — (main) 세그먼트는 레이아웃이 쿠키를 읽어 전부 동적이라
  // 정적 프리렌더 Suspense 요건에 걸리지 않는다.
  const searchParams = useSearchParams()
  const [open, setOpen] = useState<string | null>(null)
  const root = useRef<HTMLElement>(null)
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const baseId = useId()
  // 미취학 놀이 화면은 보는 사람의 구간과 상관없이 세 칸 메뉴(shellBandForPath).
  const shellBand = shellBandForPath(pathname, band)
  const nav = useMemo(() => learnerNav(shellBand), [shellBand])
  const entries = useMemo(() => navEntries(nav), [nav])

  const close = useCallback(() => setOpen(null), [])

  // 사이드바가 쓰던 자리 폭을 0 으로 알린다 — fixed 오버레이(하단 player)가
  // `md:left-[var(--sidebar-w,240px)]` 로 그 값을 읽는다. 안 넣으면 기본값 240px 만큼
  // 화면 왼쪽이 비어 보인다(`components/workspace/FloatingAudioPlayer`).
  useEffect(() => {
    document.documentElement.style.setProperty('--sidebar-w', '0px')
  }, [])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      const trigger = root.current?.querySelector<HTMLButtonElement>(
        'button[aria-expanded="true"][aria-controls]',
      )
      const panelId = trigger?.getAttribute('aria-controls')
      const panel = panelId ? document.getElementById(panelId) : null
      const focusInPanel = panel?.contains(document.activeElement)
      setOpen(null)
      if (focusInPanel) trigger?.focus()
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

  // 학습 세션(풀스크린)에서는 셸을 걷어낸다 — 나침반 띠 · 하단 탭과 **같은 판정**.
  if (isFullScreenRoute(pathname)) return null

  const hoverOpen = (key: string) => {
    if (closeTimer.current) clearTimeout(closeTimer.current)
    setOpen(key)
  }
  // 단추에서 패널로 마우스가 내려가는 사이에 닫히지 않게 조금 기다린다(참조와 같은 140ms).
  const hoverClose = () => {
    closeTimer.current = setTimeout(() => setOpen(null), 140)
  }

  /** 현재 위치를 말할 주소 — 막대·패널을 통틀어 하나만 고른다. */
  const current = pickCurrent(pathname, allEntryItems(entries), searchParams)
  /** 그 주소를 품은 막대 칸(메뉴 포함) */
  const hereKey = entryHolding(entries, current)
  const role = nav.role

  return (
    <header
      ref={root}
      aria-label="주 메뉴"
      onMouseLeave={hoverClose}
      className="sticky top-0 z-40 hidden bg-[var(--bg)] md:block"
    >
      {/* 2026-10-19 재참조(tines.com 1440 실캡처): 막대는 공개 화면 `SiteHeader` 와 같은 틀 —
          1360 · 좌우 40 · 높이 72 · **로고 바로 옆 왼쪽 글자 메뉴**(가운데 알약 묶음 · 네모 「V」 는 참조에 없다) ·
          오른쪽 끝 진한 모노 대문자 알약 + 검색 원 · 아래 가는 선은 틀 폭 안에서만. */}
      <div data-app-nav-row className="mx-auto flex h-[72px] w-full max-w-[1360px] items-center gap-6 border-b border-[color-mix(in_srgb,var(--ju)_16%,transparent)] px-4 lg:px-10">
        <Link
          prefetch={navigationPrefetch(pathname)}
          href="/hub"
          aria-label="everyEn 홈"
          className={`flex min-h-[44px] shrink-0 items-center gap-2 rounded-full transition-opacity duration-[var(--dur-normal)] hover:opacity-90 ${FOCUS}`}
        >
          <LogoMark />
          <span className="font-display text-[22px] font-[500] tracking-[-0.02em] text-[var(--ju)]">everyEn</span>
        </Link>

        {/* 글자 메뉴 — 오늘 · 과정 · 서재 · 연습 · 기록(미취학은 셋). 순서가 곧 화면의 순서다. */}
        <nav
          aria-label="주요 화면 메뉴"
          className="flex min-w-0 flex-1 items-center gap-1"
        >
          {nav.bar.map((e) => (
            <BarEntry
              prefetch={navigationPrefetch(pathname)}
              key={e.key}
              entry={e}
              current={current}
              hereKey={hereKey}
              open={open}
              baseId={baseId}
              onOpen={hoverOpen}
              onToggle={setOpen}
              onNavigate={close}
            />
          ))}
        </nav>

        {/* 오른쪽 — 참조의 「Book a demo」 자리. 학습자 동선이 아니라 역할이 바뀌는 곳이라
            가운데 다섯에 끼우지 않는다. */}
        <div className="flex shrink-0 items-center justify-end gap-3">
          <Link
            prefetch={navigationPrefetch(pathname)}
            href={role.kind === 'link' ? role.item.href : '/teacher'}
            aria-current={role.kind === 'link' && current === role.item.href ? 'page' : undefined}
            aria-label={role.kind === 'link' ? role.item.ariaLabel : undefined}
            onMouseEnter={close}
            /* 학습자 화면의 주 버튼과 경쟁했다(2026-12-14 10회차 3인 공통) — 채움 보라는 화면의 주 행동 하나에만 두고 여기는 외곽선. */
            className={`inline-flex min-h-[44px] shrink-0 items-center gap-1.5 break-keep rounded-full border border-[var(--bd)] px-5 font-display text-[length:var(--fs-13)] font-[700] text-[var(--t1)] transition-colors duration-[var(--dur-quick)] hover:bg-[var(--bg2)] ${FOCUS}`}
          >
            {role.label}
            <ArrowUpRight size={14} aria-hidden className="shrink-0" />
          </Link>
          {/* 프로필 메뉴 — 설정 · 전체 보기. 막대 칸이 아니라 계정의 일이다. */}
          <BarEntry
            prefetch={navigationPrefetch(pathname)}
            entry={nav.profile}
            current={current}
            hereKey={hereKey}
            open={open}
            baseId={baseId}
            onOpen={hoverOpen}
            onToggle={setOpen}
            onNavigate={close}
          />
          {/* 전역 검색 — 참조 헤더 맨 오른쪽 「Open search」 원(tines-ref-recheck 2026-10-18).
              공개 화면과 같은 부품·같은 API(`/api/search`)를 쓴다. 세션 화면은 이 헤더가 통째로
              빠지므로(위 isFullScreenRoute) Ctrl/⌘+K 가 학습 중 단축키를 가로채지 않는다. */}
          <SearchButton />
          <ShortcutsHelp />
        </div>
      </div>

      {/* 메가메뉴 — 막대 바로 아래, 화면 위로 뜬다. 닫혀 있어도 DOM 에 남는다(`hidden`):
          링크가 사라지지 않아야 스크린리더가 목록을 잃지 않고, 회귀 테스트도 주소를 셀 수 있다. */}
      {entries.filter((e) => e.kind === 'menu').map((e) =>
        e.kind === 'menu' ? (
          <div
            key={e.key}
            id={`${baseId}-${e.key}`}
            hidden={open !== e.key}
            onMouseEnter={() => hoverOpen(e.key)}
            className="absolute inset-x-0 top-full mx-auto w-full max-w-[1360px] px-4 pb-6 pt-2 lg:px-10"
          >
            <Panel
              menuKey={e.key}
              panel={e.panel}
              label={e.label}
              says={e.says}
              current={current}
              onNavigate={close}
            />
          </div>
        ) : null,
      )}
    </header>
  )
}

/** 지금 위치를 품은 막대 칸의 key — 메뉴 칸은 **자기 패널 안의 주소까지** 자기 것으로 센다. */
function entryHolding(entries: readonly TopEntry[], current: string | null): string | null {
  if (!current) return null
  for (const e of entries) {
    if (e.kind === 'link') {
      if (e.item.href === current) return e.key
      continue
    }
    if (allEntryItems([e]).some((i) => i.href === current)) return e.key
  }
  return null
}

// ── 막대 한 칸 — 링크이거나, 패널을 여는 단추이거나 ─────────────────────────
interface BarEntryProps {
  prefetch: false | undefined
  entry: TopEntry
  current: string | null
  hereKey: string | null
  open: string | null
  baseId: string
  onOpen: (key: string) => void
  onToggle: (fn: (prev: string | null) => string | null) => void
  onNavigate: () => void
}

const sectionIcons: Partial<Record<string, LucideIcon>> = {
  today: Sun, course: Map, library: Library, practice: Layers, records: ChartNoAxesColumn,
}

function BarEntry({
  prefetch,
  entry,
  current,
  hereKey,
  open,
  baseId,
  onOpen,
  onToggle,
  onNavigate,
}: BarEntryProps) {
  const Icon = sectionIcons[entry.key]
  const here = hereKey === entry.key
  // 지금 있는 구역은 **면**이 찬다(참조도 고른 알약만 면을 갖는다). 색만으로 알리지 않으므로
  // 글자도 굵어지고, 메뉴 칸에는 sr-only 「(현재 구역)」 이 붙는다.
  // 참조 막대 글자 메뉴: 면 없는 보라 글자 14/600 · 호버에만 옅은 면. 현재 구역은 색만으로 알리지 않게 밑줄 + 굵게.
  const base = `inline-flex min-h-[44px] shrink-0 items-center gap-1 rounded-full px-3.5 font-display text-[13.5px] tracking-[-0.005em] text-[var(--p)] transition-colors duration-[var(--dur-quick)] hover:bg-[color-mix(in_srgb,var(--p)_10%,transparent)] aria-expanded:bg-[color-mix(in_srgb,var(--p)_14%,transparent)] ${
    here ? 'bg-[color-mix(in_srgb,var(--p)_12%,transparent)] font-[700]' : 'font-[600]'
  } ${FOCUS}`

  if (entry.kind === 'link') {
    return (
      <Link
        prefetch={prefetch}
        href={entry.item.href}
        aria-current={current === entry.item.href ? 'page' : undefined}
        aria-label={entry.item.ariaLabel ?? entry.label}
        title={entry.says}
        onMouseEnter={() => onToggle(() => null)}
        onClick={onNavigate}
        className={base + " " + atlas.navItem}
        data-active={here}
      >
        {Icon && <Icon size={17} aria-hidden />}
        {entry.label}
      </Link>
    )
  }

  const expanded = open === entry.key
  return (
    <button
      type="button"
      aria-expanded={expanded}
      aria-controls={`${baseId}-${entry.key}`}
      onMouseEnter={() => onOpen(entry.key)}
      onClick={() => onToggle((o) => (o === entry.key ? null : entry.key))}
      className={base + " " + atlas.navItem}
      data-active={here}
    >
      {Icon && <Icon size={17} aria-hidden />}
      {entry.label}
      {here && <span className="sr-only">(현재 구역)</span>}
      <ChevronDown
        size={13}
        aria-hidden
        className={`shrink-0 transition-transform duration-[var(--dur-quick)] ${
          expanded ? 'rotate-180' : ''
        }`}
      />
    </button>
  )
}

// ── 패널 — 묶음 프레임들이 막대 아래 왼쪽에 나란히(참조 Product · Solutions · Discover 공통 골격) ──
function Panel({
  menuKey,
  panel,
  label,
  current,
  onNavigate,
}: {
  menuKey: string
  panel: MenuPanel
  label: string
  says?: string
  current: string | null
  onNavigate: () => void
}) {
  const last = panel.columns.length - 1
  return (
    <div
      data-learner-megamenu={menuKey}
      className={`hl-stagger flex w-fit max-w-full items-start gap-2 ${
        panel.align === 'end' ? 'ml-auto' : ''
      } motion-safe:animate-[vf-dropdown-in_var(--dur-slow)_var(--ease-out-quint)_both]`}
    >
      {panel.columns.map((c, i) => (
        <section
          key={c.eyebrow}
          aria-label={`${label} · ${c.eyebrow}`}
          className={`${c.frame ?? panel.tone} min-w-0 rounded-[20px] border border-[color-mix(in_srgb,var(--t1)_12%,transparent)] p-2 shadow-[0_18px_40px_-28px_color-mix(in_srgb,var(--t1)_55%,transparent)]`}
        >
          <p className={`${EYEBROW} flex items-center gap-1.5 px-2 pb-2 pt-1.5 opacity-80`}>
            {c.step && <StepBadge step={c.step} />}
            {c.eyebrow}
            {/* 묶음만 훑는 스크린리더가 어느 메뉴 안인지 잃지 않게 — 화면에는 나오지 않는다. */}
            <span className="sr-only">{` — ${label}`}</span>
          </p>
          {c.features.length > 0 && (
            <div className="flex gap-2">
              {c.features.map((f) => (
                <Feature key={f.item.href} feature={f} current={current} onNavigate={onNavigate} />
              ))}
            </div>
          )}
          {c.rows.length > 0 && (
            <ul className="flex w-[288px] flex-col gap-0.5">
              {c.rows.map((r) => (
                <li key={r.item.href}>
                  <Row row={r} current={current} onNavigate={onNavigate} />
                </li>
              ))}
            </ul>
          )}
          {/* 하단 링크 줄 — 마지막 묶음 아래. 열 밖 · 번호 밖이라 흐름 단계로 읽히지 않는다(만화 · 다음 구간). */}
          {i === last && panel.links && (
            <div className="mt-2 border-t border-[color-mix(in_srgb,var(--t1)_14%,transparent)] px-2 pt-2">
              <p className={`${EYEBROW} opacity-70`}>{panel.links.eyebrow}</p>
              <div className="flex flex-wrap gap-x-1">
                {panel.links.items.map((item) => (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-current={current === item.href ? 'page' : undefined}
                    aria-label={item.ariaLabel ?? item.label}
                    onClick={onNavigate}
                    className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-full px-2 font-display text-[13.5px] text-[var(--t1)] transition-colors hover:bg-[color-mix(in_srgb,var(--t1)_10%,transparent)] ${
                      current === item.href ? 'font-[700]' : 'font-[500]'
                    } ${FOCUS}`}
                  >
                    {item.label}
                    <ArrowRight size={13} aria-hidden className="shrink-0 opacity-70" />
                  </Link>
                ))}
              </div>
            </div>
          )}
        </section>
      ))}
    </div>
  )
}

/** 흐름 번호 — 순서이지 진도가 아니다. 화면에선 배지가, 스크린리더에선 문장이 말한다. */
function StepBadge({ step }: { step: Step }) {
  const accent = `var(--menu-step-ink, ${step.accent})`
  return (
    <>
      <span
        aria-hidden="true"
        className="inline-flex h-[17px] w-[17px] shrink-0 items-center justify-center rounded-full border font-mono text-[9.5px] font-[700] tabular-nums"
        style={{
          borderColor: `color-mix(in srgb, ${accent} 60%, transparent)`,
          color: accent,
          backgroundColor: `color-mix(in srgb, ${accent} 12%, transparent)`,
        }}
      >
        {step.n}
      </span>
      {/* 「잠김/불가」 류 어휘를 쓰지 않는다 — 막는 것이 아니라 순서다. */}
      <span className="sr-only">{`흐름 ${step.n}번째 · ${step.stage} · `}</span>
    </>
  )
}

/** 카드 — 진한 원색 면 · 제목 · 한 줄 · 아래 왼쪽 큰 그림 · 아래 오른쪽 화살표(참조 Solutions 의 IT · Security). */
function Feature({
  feature,
  current,
  onNavigate,
}: {
  feature: PanelFeature
  current: string | null
  onNavigate: () => void
}) {
  const isCurrent = current === feature.item.href
  const Arrow = feature.arrow === 'out' ? ArrowUpRight : ArrowRight
  return (
    <Link
      href={feature.item.href}
      aria-current={isCurrent ? 'page' : undefined}
      aria-label={feature.item.ariaLabel ?? feature.title}
      onClick={onNavigate}
      className={`${feature.deep} group relative flex h-[244px] [--menu-step-ink:var(--t1)] w-[222px] shrink-0 flex-col overflow-hidden rounded-[14px] p-4 text-[var(--t1)] transition-[filter] duration-[var(--dur-quick)] hover:brightness-[1.06] ${FOCUS}`}
    >
      {(feature.step || feature.tag || isCurrent) && (
        <span className="mb-1.5 flex items-center gap-1.5">
          {feature.step && <StepBadge step={feature.step} />}
          {feature.tag && (
            <span className="inline-flex h-[20px] items-center rounded-full bg-[color-mix(in_srgb,var(--t1)_18%,transparent)] px-2 font-mono text-[10px] font-[700] uppercase tracking-[0.04em]">
              {feature.tag}
            </span>
          )}
          {isCurrent && (
            <span className="inline-flex h-[20px] items-center rounded-full bg-[color-mix(in_srgb,var(--t1)_18%,transparent)] px-2 font-mono text-[10px] font-[700] uppercase tracking-[0.04em]">
              지금
            </span>
          )}
        </span>
      )}
      <span className="break-keep font-display text-[22px] font-[500] leading-[1.15] tracking-[-0.01em]">
        {feature.title}
      </span>
      <span className="mt-1.5 block break-keep font-body text-[12.5px] leading-snug opacity-90">{feature.body}</span>
      {feature.item.href === '/csat' ? (
        <CastEntryScene />
      ) : feature.art && (
        <Image
          loading="eager"
          src={`${ILLO}/${feature.art}.webp`}
          alt=""
          width={1024}
          height={1024}
          className="pointer-events-none absolute bottom-2 left-2 w-[108px] select-none transition-transform duration-[var(--dur-normal)] ease-out group-hover:-translate-y-1 motion-reduce:transition-none"
        />
      )}
      <Arrow
        size={18}
        aria-hidden
        className="absolute bottom-4 right-4 transition-transform duration-[var(--dur-quick)] group-hover:translate-x-0.5 motion-reduce:transition-none"
      />
    </Link>
  )
}

/** 행 — 아이콘 칩 + 제목 + 한 줄(참조 BY INDUSTRY). 누르는 자리 44px. */
function Row({
  row,
  current,
  onNavigate,
}: {
  row: PanelRow
  current: string | null
  onNavigate: () => void
}) {
  const isCurrent = current === row.item.href
  const Icon: LucideIcon = row.item.icon
  return (
    <Link
      href={row.item.href}
      aria-current={isCurrent ? 'page' : undefined}
      aria-label={row.item.ariaLabel ?? row.title}
      onClick={onNavigate}
      className={`flex min-h-[44px] items-start gap-3 rounded-[12px] px-2 py-2 text-[var(--t1)] transition-colors hover:bg-[color-mix(in_srgb,var(--t1)_9%,transparent)] ${
        isCurrent ? 'bg-[color-mix(in_srgb,var(--t1)_11%,transparent)]' : ''
      } ${FOCUS}`}
    >
      <span className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[9px] bg-[color-mix(in_srgb,var(--t1)_12%,transparent)]">
        {row.step ? <StepBadge step={row.step} /> : <Icon size={16} strokeWidth={1.75} aria-hidden />}
      </span>
      <span className="min-w-0">
        <span className={`flex items-center gap-1.5 font-display text-[14px] leading-tight ${isCurrent ? 'font-[700]' : 'font-[600]'}`}>
          {row.title}
          {row.tag && (
            <span className="inline-flex h-[18px] items-center rounded-full border border-[color-mix(in_srgb,var(--t1)_40%,transparent)] px-1.5 font-mono text-[9.5px] font-[700] uppercase tracking-[0.04em]">
              {row.tag}
            </span>
          )}
          {isCurrent && <span className="sr-only"> (현재 화면)</span>}
        </span>
        {row.body && (
          <span className="mt-0.5 block break-keep font-body text-[12.5px] leading-snug opacity-80">{row.body}</span>
        )}
      </span>
    </Link>
  )
}
