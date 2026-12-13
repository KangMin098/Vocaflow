// apps/web/src/components/layout/LadderRibbon.tsx
//
// 셸 둘째 줄 — **12칸 사다리 띠**(segment-design ⑤-5). 이전 `CompassRibbon` 자리다.
//
// 띠가 말하는 것은 셋뿐이다:
//   ① 사다리 열두 칸(V0~V11)과 내 구간이 흔히 서는 범위(겹치는 범위 — 상한이 아니다)
//   ② 내 칸의 점 — 구간 범위 밖이어도 찍힌다
//   ③ 한 줄 「초등 · V2 · 할 수 있는 것」 — 모르는 부분은 빼고, 지어내지 않는다
// 띠 전체가 지도(`/curriculum`)로 가는 링크다. 진단 전에는 점 대신 「내 위치 찾기」(`/diagnostic`).
//
// 칸은 색만으로 구분하지 않는다 — 구간 범위는 면 + 위쪽 굵은 선, 내 칸은 점(형태)으로 말한다.

'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useMemo } from 'react'

import { isFullScreenRoute } from '@/lib/layout/full-screen-routes'
import { buildLadder, type ShellBand } from '@/lib/learner/ladder-ribbon'

const FOCUS =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--p)] focus-visible:ring-offset-1 focus-visible:ring-offset-[var(--bg)]'

export interface LadderRibbonProps {
  /** 비로그인이면 null — 띠를 그리지 않는다 */
  data: ShellBand | null
}

export function LadderRibbon({ data }: LadderRibbonProps) {
  const pathname = usePathname() ?? ''
  const model = useMemo(
    () =>
      data
        ? buildLadder({
            band: data.band,
            diagnosed: data.diagnosed,
            vLevel: data.vLevel,
            capabilityName: data.capabilityName,
          })
        : null,
    [data],
  )

  // 학습 세션(풀스크린)에서는 셸을 걷어낸다 — 상단 막대 · 하단 탭과 같은 판정.
  if (!model || isFullScreenRoute(pathname)) return null

  return (
    <div data-ladder-ribbon className="bg-[var(--bg)]">
      <div className="mx-auto flex w-full max-w-[1360px] flex-wrap items-center gap-x-4 gap-y-1 px-4 py-2 lg:px-10">
        <Link
          href="/curriculum"
          aria-label={`${model.label} — 지도 열기`}
          className={`group flex min-h-11 min-w-0 flex-1 items-center gap-3 rounded-[var(--r-md)] px-1.5 transition-colors duration-[var(--dur-normal)] hover:bg-[var(--bg2)] ${FOCUS}`}
        >
          {/* 칸만 있으면 무엇의 칸인지 읽히지 않았다(2026-12-14 3인 채점 공통) — 이름을 먼저 말한다. */}
          <span aria-hidden className="shrink-0 break-keep font-display text-[length:var(--fs-13)] font-[700] text-[var(--t2)]">
            어휘 단계
          </span>
          <span aria-hidden className="flex shrink-0 items-end gap-[3px]">
            {model.cells.map((c) => (
              <span
                key={c.level}
                data-ladder-cell={c.level}
                data-in-band={c.inBand ? 'true' : undefined}
                className="relative flex h-[18px] w-[14px] items-center justify-center rounded-[3px] sm:w-[18px]"
                style={{
                  background: c.inBand
                    ? 'color-mix(in srgb, var(--p) 22%, var(--bg2))'
                    : 'var(--bg2)',
                  borderTop: c.inBand ? '3px solid var(--p)' : '3px solid transparent',
                  // 바탕(--bg)과 --bg2 가 거의 같아 구간 밖 칸이 「깨진 회색 띠」로 보였다 — 얇은 테두리로 열두 칸을 사다리로 읽히게 한다.
                  boxShadow: 'inset 0 0 0 1px color-mix(in srgb, var(--p) 28%, transparent)',
                }}
              >
                {c.mine && (
                  <span
                    data-ladder-mine
                    className="h-[8px] w-[8px] rounded-full"
                    style={{ background: 'var(--ju)', boxShadow: '0 0 0 2px var(--bg)' }}
                  />
                )}
              </span>
            ))}
          </span>
          {model.line && (
            <span className="min-w-0 truncate break-keep font-display text-[length:var(--fs-15)] font-[600] text-[var(--ju)]">
              {model.line}
            </span>
          )}
        </Link>

        {model.needsDiagnosis && (
          <Link
            href="/diagnostic"
            className={`inline-flex min-h-11 shrink-0 items-center gap-1 break-keep rounded-full px-2 font-display text-[length:var(--fs-15)] font-[700] text-[var(--p)] underline-offset-4 hover:underline ${FOCUS}`}
          >
            내 위치 찾기
            <span aria-hidden>→</span>
          </Link>
        )}
      </div>
    </div>
  )
}
