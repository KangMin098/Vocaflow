// apps/web/src/components/layout/FlowNextBand.tsx
//
// 다음 흐름 띠 — 화면 끝에서 학습 흐름의 **다음 단계** 하나를 진한 보라 면으로 건넨다.
// 참조: tines.com 제품 페이지의 진한 보라 띠(눈썹 → 굵기 섞인 큰 제목 → 알약 짝)와 홈 USP 면 아래 꽃밭.
// 내용 기반: 흐름(Read → Words → Practice → 확인 → 완성)은 sidebar-config 의 순서 그대로 읽고, 문구는 새로 짓지 않는다
// (각 단계의 `says`). 기록 · 오늘 화면처럼 흐름 밖이면 첫 단계(Read)로, 마지막 단계면 기록으로 잇는다.
//
// 모션(MOTION_BY_CONTENT §그림): 다음 단계 그림이 화면에 들어오는 만큼 도착하고(`vf-illo-view`),
// 꽃밭이 아래에서 자라 오른다(`vf-bed`). 둘 다 장식이라 alt="" · aria-hidden.

'use client'

import Image from 'next/image'
import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import { usePathname } from 'next/navigation'

import { NAV_GROUPS } from '@/components/layout/sidebar-config'
import { routeArt } from '@/lib/design/route-art'
import { isFullScreenRoute } from '@/lib/layout/full-screen-routes'

/**
 * 띠를 두는 화면 — 학습 허브 · 서가 · 기록처럼 「여기서 다음으로 넘어가는」 화면만.
 * 세션 · 게임 플레이 · 읽기 작업 공간 · 상세 화면은 그 안에서 할 일이 끝나지 않았으므로 두지 않는다.
 */
const BAND_ROUTES = [
  /^\/(hub|curriculum|practice|arcade|scriptquiz|dictate|dashboard|diagnostic|plan|reports|wordvault|flashcard|spellforge|pairflip|wordblitz|my)$/,
  /^\/library(\/(books|scripts|vocab|textbooks|stories))?$/,
]
/**
 * 본문이 1440 전체 폭(좌우 40px)으로 깔리는 화면 — 띠도 같은 시작선에 선다.
 * 실측 2026-12-21(1440 폭 h1 왼쪽 끝): 서가 · 도서 · WordVault · 연습 · 기록 = 40px, 오늘 · 계획 · 리포트 = 80px.
 */
const WIDE_ROUTES = /^\/(library(\/books)?|wordvault|practice|dashboard)$/
export const bandIsWide = (pathname: string) => WIDE_ROUTES.test(pathname)

export const wantsFlowBand = (pathname: string) => !isFullScreenRoute(pathname) && BAND_ROUTES.some((re) => re.test(pathname))

type Next = { step: number; total: number; label: string; item: string; href: string; says: string }

/** 지금 경로의 다음 흐름 단계. 띠를 그리지 않을 경로면 null. */
export function nextFlow(pathname: string): Next | null {
  const hit = (href: string) => pathname === href || pathname.startsWith(href + '/')
  const at = NAV_GROUPS.findIndex((g) => g.items.some((it) => hit(it.href) || it.children?.some((c) => hit(c.href))))
  const total = NAV_GROUPS.length
  if (at === total - 1) {
    return { step: total, total, label: '기록', item: '기록', href: '/dashboard', says: '여기까지 온 길을 한눈에 봐요' }
  }
  const g = NAV_GROUPS[at + 1] // 흐름 밖(at = -1)이면 첫 단계
  const first = g.items[0]
  return { step: at + 2, total, label: g.label, item: first.label, href: first.href, says: g.says }
}

export function FlowNextBand() {
  const pathname = usePathname() ?? ''
  if (!wantsFlowBand(pathname)) return null
  const next = nextFlow(pathname)
  if (!next) return null
  const art = routeArt(next.href)
  return (
    <section
      aria-labelledby="flow-next-title"
      data-flow-next={next.href}
      className={`mx-auto mt-16 w-full px-4 pb-10 ${bandIsWide(pathname) ? 'max-w-[1440px] md:px-10' : 'max-w-[1360px] lg:px-10'}`}
    >
      <div className="relative isolate overflow-hidden rounded-[28px] bg-[var(--p)] text-[var(--on-p)]">
        <div className="relative z-10 grid gap-8 px-6 pb-[200px] pt-10 md:grid-cols-[1fr_auto] md:px-12 md:pb-[250px] md:pt-14">
          <div className="min-w-0">
            <p className="font-mono text-[12px] font-[700] uppercase tracking-[0.08em] opacity-80">
              Next in flow · {String(next.step).padStart(2, '0')} / {String(next.total).padStart(2, '0')}
            </p>
            <h2
              id="flow-next-title"
              className="mt-4 break-keep font-serif text-[34px] font-[400] leading-[1.08] tracking-[-0.01em] md:text-[44px]"
            >
              다음은 <span className="font-display font-[800]">{next.label}</span>
              <br />
              {next.says}
            </h2>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link href={next.href} className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full bg-[var(--bg)] px-5 font-display text-[14px] font-[700] text-[var(--p)] no-underline transition-opacity hover:opacity-90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--on-p)]">
                {next.item}
                <ArrowRight size={16} aria-hidden />
              </Link>
              <Link
                href="/curriculum"
                className="inline-flex min-h-[44px] items-center justify-center rounded-full border border-[color-mix(in_srgb,var(--on-p)_55%,transparent)] px-5 font-display text-[14px] font-[700] text-[var(--on-p)] no-underline transition-colors hover:bg-[color-mix(in_srgb,var(--on-p)_12%,transparent)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--on-p)]"
              >
                학습 지도
              </Link>
            </div>
          </div>
          {art && (
            <Image
              src={`/illustrations/tines/${art.tile}.webp`}
              alt=""
              aria-hidden
              width={1328}
              height={1328}
              sizes="220px"
              className="vf-illo-view pointer-events-none hidden h-auto w-[200px] select-none self-center rounded-[20px] md:block lg:w-[220px]"
            />
          )}
        </div>
        <Image
          src="/illustrations/tines/bed-flowers.webp"
          alt=""
          aria-hidden
          width={1664}
          height={928}
          // 꽃밭은 왼쪽 아래에만 — 글자 아래 여백(pb) 안에서만 자라 알약과 겹치지 않고, 오른쪽 끝은 마스크로 스며 사라진다(잘린 단면 방지).
          // 높이는 글자 아래 여백(pb 200/250)보다 낮게 고정 — 띠 폭이 넓어져도 꽃이 알약까지 오르지 않는다(object-bottom — 그림 위쪽은 빈 하늘이라 꽃이 빽빽한 아래를 남긴다).
          sizes="(min-width: 1024px) 900px, 100vw"
          className="vf-bed pointer-events-none absolute bottom-0 left-0 z-0 h-[190px] w-full select-none object-cover object-bottom [mask-image:linear-gradient(to_right,black_72%,transparent),linear-gradient(to_bottom,transparent,black_45%)] [mask-composite:intersect] md:h-[240px] md:w-[78%]"
        />
      </div>
    </section>
  )
}
