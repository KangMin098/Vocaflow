// apps/web/src/components/lineart/LineArtControls.tsx
// 작업 L — 「라인아트 보기」 붙이개(작은 청크). 스펙이 있는 장에서만 page.tsx 가 React.lazy 로 불러온다 — 스펙 없는 글은 이 코드를 받지 않는다.
//   · LineArtSpread — 본문(ReadingUniverse)을 감싼다. 끔: 감싸개 두 겹뿐(스타일 없음)이라 화면이 지금과 같다.
//                     켬: PC 는 왼쪽 그림(고정) + 오른쪽 본문 두 단, 좁은 화면은 그림이 위에 붙는다. 그림 코드는 켤 때만 받는다.
//   · LineArtChip   — 플레이어 옵션 줄의 「라인아트」 칩(브라우저 음성/원어민 성우 옆).
//   · 본문 위 스위치 — 펼침 안에 하나.
// 켬/끔은 lineart-pref(localStorage, try/catch). 토글에는 data-lineart-toggle — OFF 화면 비교에서 이 요소만 가린다.
'use client'

import dynamic from 'next/dynamic'
import { useEffect, useRef, type ReactNode } from 'react'
import { Image as ImageIcon } from 'lucide-react'

import { useLineArtPref } from './lineart-pref'

const LineArtPanel = dynamic(() => import('./LineArtPanel'), {
  ssr: false,
  loading: () => (
    <div className="aspect-[4/3] w-full rounded-[var(--r-lg)] border border-[var(--bd)] bg-[var(--bg2)]" data-lineart-panel="chunk" />
  ),
})

const RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--p)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--reading-bg)]'

type SpreadProps = {
  textId: string
  sentenceId: number | null
  playing: boolean
  children: ReactNode
}

export function LineArtSpread({ textId, sentenceId, playing, children }: SpreadProps) {
  const [on] = useLineArtPref()
  const rootRef = useRef<HTMLDivElement>(null)

  // 그림을 고정 머리(UnifiedHeader) 바로 아래에 붙인다 — 머리 높이는 화면마다 달라 재서 쓴다
  useEffect(() => {
    if (!on) return
    const root = rootRef.current
    const header = document.querySelector<HTMLElement>('header[role="banner"].sticky')
    if (!root) return
    const apply = () => root.style.setProperty('--la-top', `${Math.round(header?.getBoundingClientRect().height ?? 0)}px`)
    apply()
    const ro = header && typeof ResizeObserver !== 'undefined' ? new ResizeObserver(apply) : null
    if (header) ro?.observe(header)
    return () => ro?.disconnect()
  }, [on])

  return (
    <div
      ref={rootRef}
      data-lineart-spread={on ? 'on' : 'off'}
      className={on ? 'lg:mx-auto lg:grid lg:max-w-[1360px] lg:grid-cols-[minmax(0,1fr)_minmax(0,680px)] lg:items-start lg:gap-4 lg:px-6' : undefined}
    >
      {on && (
        <aside
          aria-label="라인아트 그림"
          className="sticky top-[var(--la-top,0px)] z-20 bg-[var(--reading-bg)] px-4 pb-2 pt-3 lg:top-[calc(var(--la-top,0px)+16px)] lg:px-0 lg:pb-0 lg:pt-6"
        >
          <div className="mx-auto w-full max-w-[min(100%,calc(36dvh*4/3))] lg:max-w-[640px]">
            <LineArtPanel textId={textId} sentenceId={sentenceId} playing={playing} />
          </div>
        </aside>
      )}
      <div className="relative min-w-0">
        <div className="pointer-events-none absolute inset-x-0 top-0 z-10 mx-auto max-w-[680px]">
          <div className="pointer-events-auto absolute right-6 top-[78px] md:right-8 md:top-[86px]">
            <LineArtSwitch />
          </div>
        </div>
        {children}
      </div>
    </div>
  )
}

/** 본문 위 스위치 — role="switch" */
export function LineArtSwitch() {
  const [on, setOn] = useLineArtPref()
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      data-lineart-toggle="switch"
      onClick={() => setOn(!on)}
      className={`inline-flex min-h-11 items-center gap-2 rounded-full px-2 font-body text-[12.5px] text-[var(--t2)] transition-colors hover:text-[var(--p)] ${RING}`}
    >
      <span className="break-keep">라인아트 보기</span>
      <span
        aria-hidden
        className={`relative inline-block h-5 w-9 rounded-full border transition-colors duration-[var(--dur-fast,150ms)] ${
          on ? 'border-[var(--p)] bg-[var(--p)]' : 'border-[var(--bd)] bg-[var(--bg2)]'
        }`}
      >
        <span
          className={`absolute top-1/2 h-3.5 w-3.5 -translate-y-1/2 rounded-full bg-white shadow-[var(--sh-sm)] transition-[left] duration-[var(--dur-fast,150ms)] ${
            on ? 'left-[18px]' : 'left-[2px]'
          }`}
        />
      </span>
    </button>
  )
}

/** 플레이어 옵션 칩 — aria-pressed 토글 */
export function LineArtChip() {
  const [on, setOn] = useLineArtPref()
  return (
    <button
      type="button"
      aria-pressed={on}
      data-lineart-toggle="chip"
      onClick={() => setOn(!on)}
      title="본문 옆에 문장을 따라 움직이는 선 그림을 보여 줘요"
      className={`inline-flex min-h-11 items-center gap-1.5 rounded-full border px-3 font-body text-[12px] font-[600] transition-colors ${RING} ${
        on
          ? 'border-[var(--p)] bg-[var(--p)] text-white'
          : 'border-[var(--bd)] bg-[var(--bg)] text-[var(--t2)] hover:border-[var(--p)] hover:text-[var(--p)]'
      }`}
    >
      <ImageIcon size={12} aria-hidden />
      <span className="break-keep">라인아트</span>
    </button>
  )
}
