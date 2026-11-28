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
  onScene: () => void
}) {
  return (
    <nav aria-label="장과 장면 이동" className="grid min-w-0 grid-cols-[1fr_auto_1fr] items-center gap-1.5 sm:gap-3">
      {[{ href: previous, label: '이전 장면', Icon: ArrowLeft }, { href: next, label: '다음 장면', Icon: ArrowRight }].map(({ href, label, Icon }, index) => {
        const className = `inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-[var(--r-md)] px-2 text-xs font-semibold text-[var(--t1)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--p)] sm:px-3 ${index === 0 ? 'col-start-1 row-start-1 justify-self-start' : 'col-start-3 row-start-1 flex-row-reverse justify-self-end'}`
        return href ? (
          <Link key={label} href={href} scroll={false} prefetch={false} onClick={event => {
            if (!event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) onScene()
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

function SceneFocus({ page, motionOff, fit, imageRef }: { page: IllustratedPage; motionOff: boolean; fit: 'cover' | 'contain'; imageRef: React.RefObject<HTMLImageElement> }) {
  const root = useRef<HTMLDivElement>(null)
  const [box, setBox] = useState<ReturnType<typeof illustratedSceneFocusBox>>(null)
  useEffect(() => {
    const element = root.current
    if (!element) return
    const measure = () => setBox(illustratedSceneFocusBox(page, element.clientWidth, element.clientHeight, fit))
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    return () => {
      observer.disconnect()
    }
  }, [page, fit])
  return (
    <div ref={root} className="pointer-events-none absolute inset-0" data-scene-focus>
      <IllustrationMotion imageRef={imageRef} spec={SCARLET_LAB_MOTION} fit={fit} position={fit === 'contain' ? 'center' : page.imagePosition} motionOff={motionOff}
        stillCue={box && <span aria-hidden="true" data-scene-cue style={box} className={styles.cue}><span className={styles.halo} /><span className={styles.glass} /></span>} />
    </div>
  )
}

export function IllustratedBookSpread({ page, children, fullscreen = false, onFindScene, sceneMotionOff = false }: {
  page: IllustratedPage
  children: ReactNode
  fullscreen?: boolean
  onFindScene?: () => void
  sceneMotionOff?: boolean
}) {
  const imageRef = useRef<HTMLImageElement>(null)
  return (
    <div data-illustrated-book className={fullscreen ? `${styles.fullscreen} min-h-0 min-w-0 flex-1 p-2 lg:px-4` : 'mx-auto max-w-[1200px] px-4 pb-8 md:px-6'}>
      <div className={`${styles.spread} mx-auto grid w-full max-w-[1200px] overflow-hidden rounded-[var(--r-lg)] border border-[color-mix(in_srgb,var(--t1)_14%,transparent)] bg-[var(--reading-bg)] ${
        fullscreen ? 'h-full grid-cols-2 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] shadow-[var(--sh-sm)]' : 'lg:grid-cols-2 lg:h-[clamp(480px,calc(100dvh-220px),900px)]'
      }`}>
        <figure className={`relative m-0 overflow-hidden bg-[var(--bg2)] ${fullscreen ? 'min-h-0' : 'aspect-[2/3] lg:aspect-auto lg:min-h-0'}`}>
          {/* Pre-encoded WebP variants are served directly so the browser fetches just one asset. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img ref={imageRef} src={`${page.imageBase}-480.webp`} srcSet={`${page.imageBase}-480.webp 480w, ${page.imageBase}-720.webp 720w`}
            sizes={fullscreen ? '(min-width: 1280px) 545px, (min-width: 1024px) 45vw, 50vw' : '(min-width: 1200px) 576px, (min-width: 1024px) calc(50vw - 24px), calc(100vw - 32px)'}
            alt={page.alt} width={480} height={720} style={{ objectPosition: fullscreen ? 'center' : page.imagePosition }}
            className={`absolute inset-0 size-full ${fullscreen ? 'object-contain' : 'object-cover'}`} />
          {page.sceneFocus && <SceneFocus key={page.imageBase} imageRef={imageRef} page={page} motionOff={sceneMotionOff} fit={fullscreen ? 'contain' : 'cover'} />}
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
