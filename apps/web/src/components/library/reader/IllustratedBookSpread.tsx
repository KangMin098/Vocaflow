// apps/web/src/components/library/reader/IllustratedBookSpread.tsx
'use client'

import Link from 'next/link'
import { ArrowLeft, ArrowRight, ChevronDown } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { illustratedPageHref, illustratedSceneFocusBox, SCARLET_FIRST_ILLUSTRATED_PAGE, type IllustratedPage } from '@/lib/reader/illustrated-pages'
import styles from './IllustratedBookSpread.module.css'
import { IllustrationMotion } from './IllustrationMotion'
import { SCARLET_LAB_MOTION } from '@/lib/reader/scene-motion'
import type { ChapterNavItem } from '@/app/(main)/text/[id]/text-content-context'

const linkClass = 'inline-flex min-h-11 items-center rounded-full px-4 text-sm font-semibold text-[var(--t2)] hover:bg-[var(--bg2)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--p)] aria-[current=page]:bg-[var(--p-light)] aria-[current=page]:text-[var(--p)]'

type PageTurnDirection = 'previous' | 'next'
let pendingPageTurn: { textId: string; number?: number; direction: PageTurnDirection } | null = null

export function prepareIllustratedPageTurn(textId: string, number: number | undefined, direction: PageTurnDirection) {
  const request = { textId, number, direction }
  pendingPageTurn = request
  window.setTimeout(() => {
    if (pendingPageTurn === request) pendingPageTurn = null
  }, 5000)
}

export function IllustratedBookNav({ textId, pages, currentPage, mode, onSelect, compact = false }: {
  textId: string
  pages: IllustratedPage[]
  currentPage?: IllustratedPage
  mode: 'read' | 'listen'
  onSelect: () => void
  compact?: boolean
}) {
  const index = pages.findIndex(page => page.number === currentPage?.number)
  const previous = index > 0 ? pages[index - 1] : undefined
  const next = index >= 0 ? pages[index + 1] : undefined
  return (
    <nav aria-label="그림 이동" className={compact
      ? 'flex shrink-0 items-center gap-1'
      : 'mx-auto flex max-w-[1200px] flex-wrap gap-2 px-4 pb-2 pt-3 md:px-6'}>
      {pages.length > 0 && [
        { page: previous, label: '이전 장면', Icon: ArrowLeft },
        { page: next, label: '다음 장면', Icon: ArrowRight },
      ].map(({ page, label, Icon }) => page ? (
        <Link key={label} href={illustratedPageHref(textId, page.number, mode)} scroll={false} prefetch={false} onClick={onSelect}
          aria-label={label} className={`${linkClass} gap-2 px-3`}><Icon size={14} aria-hidden /><span className="break-keep text-xs">{label}</span></Link>
      ) : (
        <span key={label} aria-disabled="true" className={`${linkClass} gap-2 px-3 opacity-30`}><Icon size={14} aria-hidden /><span className="break-keep text-xs">{label}</span></span>
      ))}
      {pages.length === 0 && (
        <Link href={illustratedPageHref(textId, SCARLET_FIRST_ILLUSTRATED_PAGE, mode)} prefetch={false} className={linkClass}>
          1장 삽화 보기
        </Link>
      )}
    </nav>
  )
}

export function IllustratedBookPlayerNav({ chapters, chapterIdx, position, count, previous, next, onChapter, onScene }: {
  chapters: readonly ChapterNavItem[]
  chapterIdx: number | null
  position: number
  count: number
  previous?: string
  next?: string
  onChapter: (textId: string) => void
  onScene: (direction: PageTurnDirection) => void
}) {
  return (
    <nav aria-label="장과 장면 이동" className="grid min-w-0 grid-cols-[1fr_auto_1fr] items-center gap-1.5 sm:gap-3">
      {[{ href: previous, label: '이전 장면', Icon: ArrowLeft }, { href: next, label: '다음 장면', Icon: ArrowRight }].map(({ href, label, Icon }, index) => {
        const className = `inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-[var(--r-md)] px-2 text-xs font-semibold text-[var(--t1)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--p)] sm:px-3 ${index === 0 ? 'col-start-1 row-start-1 justify-self-start' : 'col-start-3 row-start-1 flex-row-reverse justify-self-end'}`
        return href ? (
          <Link key={label} href={href} scroll={false} prefetch={false} onClick={event => {
            if (!event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) onScene(index === 0 ? 'previous' : 'next')
          }} className={`${className} bg-[var(--bg2)] hover:text-[var(--p)]`}>
            <Icon size={16} aria-hidden /><span className="break-keep">{label}</span>
          </Link>
        ) : (
          <span key={label} aria-disabled="true" className={`${className} opacity-40`}><Icon size={16} aria-hidden /><span className="break-keep">{label}</span></span>
        )
      })}
      <div className="col-start-2 row-start-1 min-w-0">
        {chapterIdx != null && chapters.length > 1 ? (
          <label className="relative flex min-h-11 items-center justify-center gap-2 rounded-[var(--r-md)] border border-[var(--bd)] px-2.5 text-xs focus-within:ring-2 focus-within:ring-[var(--p)] sm:px-3">
            <span aria-hidden className="shrink-0 font-bold tabular-nums text-[var(--t1)]">{chapterIdx}장</span>
            <span aria-hidden className="shrink-0 tabular-nums text-[var(--t2)]">장면 {position}/{count}</span>
            <ChevronDown size={14} className="shrink-0 text-[var(--t2)]" aria-hidden />
            <select aria-label="장 선택" value={chapters.find(chapter => chapter.chapterIdx === chapterIdx)?.textId ?? ''}
              onChange={event => onChapter(event.target.value)} className="absolute inset-0 h-full w-full cursor-pointer opacity-0">
              {chapters.map(chapter => <option key={chapter.textId} value={chapter.textId}>{`${chapter.chapterIdx}장${chapter.chapterTitle ? ` · ${chapter.chapterTitle}` : ''}`}</option>)}
            </select>
          </label>
        ) : <span className="text-xs tabular-nums text-[var(--t2)]">장면 {position}/{count}</span>}
      </div>
    </nav>
  )
}

function SceneFocus({ page, motionOff, imageRef }: { page: IllustratedPage; motionOff: boolean; imageRef: React.RefObject<HTMLImageElement> }) {
  const root = useRef<HTMLDivElement>(null)
  const [box, setBox] = useState<ReturnType<typeof illustratedSceneFocusBox>>(null)
  useEffect(() => {
    const element = root.current
    if (!element) return
    const measure = () => setBox(illustratedSceneFocusBox(page, element.clientWidth, element.clientHeight, 'contain'))
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    return () => {
      observer.disconnect()
    }
  }, [page])
  return (
    <div ref={root} className="pointer-events-none absolute inset-0" data-scene-focus>
      <IllustrationMotion imageRef={imageRef} spec={SCARLET_LAB_MOTION} fit="contain" position="center" motionOff={motionOff}
        stillCue={box && <span aria-hidden="true" data-scene-cue style={box} className={styles.cue}><span className={styles.halo} /><span className={styles.glass} /></span>} />
    </div>
  )
}

export function IllustratedBookSpread({ textId, page, children, fullscreen = false, onFindScene, sceneMotionOff = false }: {
  textId: string
  page: IllustratedPage
  children: ReactNode
  fullscreen?: boolean
  onFindScene?: () => void
  sceneMotionOff?: boolean
}) {
  const imageRef = useRef<HTMLImageElement>(null)
  const paintingRef = useRef<HTMLDivElement>(null)
  const spreadRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const request = pendingPageTurn
    const painting = paintingRef.current
    const image = imageRef.current
    if (!request || request.textId !== textId || (request.number !== undefined && request.number !== page.number)) return
    if (!painting || !image || sceneMotionOff) {
      pendingPageTurn = null
      return
    }
    let frame = 0
    const turn = () => {
      frame = requestAnimationFrame(() => {
        if (pendingPageTurn !== request) return
        pendingPageTurn = null
        painting.dataset.pageTurn = request.direction
      })
    }
    const clear = (event: AnimationEvent) => {
      if (event.target === painting && !event.pseudoElement) delete painting.dataset.pageTurn
    }
    painting.addEventListener('animationend', clear)
    if (image.complete && image.naturalWidth) turn()
    else image.addEventListener('load', turn, { once: true })
    return () => {
      cancelAnimationFrame(frame)
      image.removeEventListener('load', turn)
      painting.removeEventListener('animationend', clear)
      delete painting.dataset.pageTurn
    }
  }, [page.number, sceneMotionOff, textId])
  useEffect(() => {
    const spread = spreadRef.current
    if (fullscreen || !spread) return
    const workspace = spread.closest<HTMLElement>('[data-reader-workspace]')
    const player = workspace?.querySelector<HTMLElement>('[data-reader-audio-player]')
    const header = workspace?.querySelector('header')
    const measure = () => {
      const top = spread.getBoundingClientRect().top + window.scrollY
      const playerHeight = player?.offsetHeight ?? 0
      const dockInset = player ? Number.parseFloat(getComputedStyle(player).bottom) || 0 : 0
      const height = window.innerHeight - top - playerHeight - dockInset - 8
      spread.style.setProperty('--spread-available-height', `${height}px`)
      workspace?.style.setProperty('--illustrated-player-height', `${playerHeight}px`)
    }
    measure()
    const observer = new ResizeObserver(measure)
    if (header) observer.observe(header)
    if (player) observer.observe(player)
    window.addEventListener('resize', measure)
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', measure)
      workspace?.style.removeProperty('--illustrated-player-height')
    }
  }, [fullscreen])
  return (
    <div ref={spreadRef} data-illustrated-book className={fullscreen ? `${styles.fullscreen} min-h-0 min-w-0 flex-1 p-2 lg:px-4` : `${styles.regular} mx-auto max-w-[1200px] px-4 md:px-6`}>
      <div className={`${styles.spread} mx-auto grid w-full max-w-[1200px] overflow-hidden rounded-[var(--r-lg)] border border-[color-mix(in_srgb,var(--t1)_14%,transparent)] bg-[var(--reading-bg)] ${
        fullscreen ? 'h-full grid-cols-2 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] shadow-[var(--sh-sm)]' : ''
      }`}>
        <figure className={`${styles.figure} relative m-0 overflow-hidden bg-[var(--bg2)] ${fullscreen ? 'min-h-0' : 'aspect-[2/3] lg:aspect-auto lg:min-h-0'}`}>
          <div key={page.imageBase} ref={paintingRef} className={`${styles.painting} absolute inset-0`}>
            {/* Pre-encoded WebP variants are served directly so the browser fetches just one asset. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img ref={imageRef} src={`${page.imageBase}-480.webp`} srcSet={`${page.imageBase}-480.webp 480w, ${page.imageBase}-720.webp 720w`}
              sizes={fullscreen ? '(min-width: 1280px) 545px, (min-width: 1024px) 45vw, 50vw' : '(min-width: 1024px) min(50vw, calc(66.67dvh - 100px), 576px), calc(100vw - 32px)'}
              alt={page.alt} width={480} height={720} className="absolute inset-0 size-full object-contain" />
            {page.sceneFocus && <SceneFocus imageRef={imageRef} page={page} motionOff={sceneMotionOff} />}
          </div>
        </figure>
        <div key={page.number} role="region" aria-label="삽화 본문" tabIndex={0} data-reader-text-scroll data-illustration={page.number}
          className={`min-h-0 min-w-0 overscroll-y-contain border-[color-mix(in_srgb,var(--t1)_14%,transparent)] focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--p)] ${fullscreen ? 'overflow-y-auto border-l shadow-[inset_10px_0_20px_-20px_rgba(0,0,0,0.4)]' : 'border-t lg:overflow-y-auto lg:border-l lg:border-t-0'}`}>
          {onFindScene && <div className="px-6 pt-2 md:px-8">
            <button type="button" onClick={onFindScene}
              className={`${linkClass} -ml-4 text-[var(--p)]`}>
              그림 속 장면을 원문에서 찾기
            </button>
          </div>}
          {children}
        </div>
      </div>
    </div>
  )
}
