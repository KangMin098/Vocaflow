// apps/web/src/components/library/reader/IllustratedBookSpread.tsx
'use client'

import Link from 'next/link'
import { ArrowLeft, ArrowRight, Eye, RotateCcw } from 'lucide-react'
import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { illustratedPageHref, illustratedSceneFocusBox, SCARLET_FIRST_ILLUSTRATED_PAGE, type IllustratedPage } from '@/lib/reader/illustrated-pages'
import styles from './IllustratedBookSpread.module.css'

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

function SceneFocus({ page, motionOff, onFindScene }: { page: IllustratedPage; motionOff: boolean; onFindScene: () => void }) {
  const curiosityId = useId()
  const root = useRef<HTMLDivElement>(null)
  const [box, setBox] = useState<ReturnType<typeof illustratedSceneFocusBox>>(null)
  const [reveal, setReveal] = useState({ count: 0, animate: false })
  useEffect(() => {
    const element = root.current
    if (!element) return
    const measure = () => setBox(illustratedSceneFocusBox(page, element.clientWidth, element.clientHeight))
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
    const settle = () => {
      if (reducedMotion.matches) setReveal(previous => previous.animate ? { ...previous, animate: false } : previous)
    }
    reducedMotion.addEventListener('change', settle)
    return () => {
      observer.disconnect()
      reducedMotion.removeEventListener('change', settle)
    }
  }, [page])
  return (
    <div ref={root} className={`pointer-events-none absolute inset-0 ${reveal.animate && !motionOff ? styles.reveal : ''}`} data-scene-focus>
      {reveal.count > 0 && box && <span key={reveal.count} aria-hidden="true" data-scene-cue
        style={box} className={styles.cue}>
        <span className={styles.halo} />
        <span className={styles.glass}>
          <span data-scene-glint className={styles.glint} />
          <span data-scene-glint className={styles.glint} />
          <span data-scene-glint className={styles.glint} />
        </span>
      </span>}
      <div className="absolute left-3 right-3 top-3 flex flex-wrap items-start gap-2">
        <button type="button" aria-label={reveal.count > 0 ? '시험관 다시 보기' : '시험관 보기'} aria-describedby={reveal.count === 0 ? curiosityId : undefined}
          onClick={event => setReveal(previous => ({ count: previous.count + 1,
          animate: event.detail > 0 && !window.matchMedia('(prefers-reduced-motion: reduce)').matches }))}
          className="pointer-events-auto inline-flex min-h-11 max-w-full items-center gap-2 rounded-full border border-[var(--bd)] bg-[var(--reading-bg)] px-3 py-1 text-xs font-semibold text-[var(--t1)] shadow-[var(--sh-sm)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--p)]">
          {reveal.count > 0 ? <RotateCcw size={14} aria-hidden="true" /> : <Eye size={14} aria-hidden="true" />}
          <span className="flex min-w-0 flex-col items-start break-keep">
            {reveal.count === 0 && <span id={curiosityId} data-scene-curiosity className="font-normal leading-4">홈스는 뭘 찾았을까?</span>}
            <span className="leading-4">{reveal.count > 0 ? '시험관 다시 보기' : '시험관 보기'}</span>
          </span>
        </button>
        {reveal.count > 0 && <button type="button" onClick={onFindScene} data-scene-source aria-label="홈스의 발견을 원문에서 확인"
          className="pointer-events-auto flex min-h-11 w-[164px] max-w-full flex-col items-center justify-center rounded-2xl border border-[var(--bd)] bg-[var(--reading-bg)] px-3 py-1 text-[var(--t1)] shadow-[var(--sh-sm)] hover:bg-[var(--bg2)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--p)]">
          <span key={reveal.count} aria-hidden="true" data-scene-quote className={`${styles.caption} font-editorial text-sm italic leading-4`}>
            {"“I've found it!”"}
          </span>
          <span className="inline-flex min-h-4 items-center gap-1 break-keep text-xs leading-4">원문에서 확인<ArrowRight size={12} aria-hidden="true" /></span>
        </button>}
      </div>
      <span role="status" className="sr-only">{reveal.count > 0 ? '홈스가 손에 든 시험관을 그림에서 강조했어요. 원문에서 확인하면 이 장면의 문장으로 이동해요.' : ''}</span>
    </div>
  )
}

export function IllustratedBookSpread({ page, children, fullscreen = false, onFindScene, sceneMotionOff = false }: {
  page: IllustratedPage
  children: ReactNode
  fullscreen?: boolean
  onFindScene: () => void
  sceneMotionOff?: boolean
}) {
  return (
    <div data-illustrated-book className={fullscreen ? 'min-h-0 min-w-0 flex-1 p-2 lg:px-4' : 'mx-auto max-w-[1200px] px-4 pb-8 md:px-6'}>
      <div className={`grid overflow-hidden rounded-[var(--r-lg)] border border-[var(--bd)] bg-[var(--reading-bg)] lg:grid-cols-2 ${
        fullscreen ? 'h-full grid-cols-2 shadow-[var(--sh-sm)]' : 'lg:h-[clamp(560px,calc(100dvh-210px),800px)]'
      }`}>
        <figure className={`relative m-0 overflow-hidden bg-[var(--bg2)] ${fullscreen ? 'min-h-0' : 'aspect-[2/3] lg:aspect-auto lg:min-h-0'}`}>
          {/* Pre-encoded WebP variants are served directly so the browser fetches just one asset. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`${page.imageBase}-480.webp`} srcSet={`${page.imageBase}-480.webp 480w, ${page.imageBase}-720.webp 720w`}
            sizes={fullscreen ? '50vw' : '(min-width: 1200px) 576px, (min-width: 1024px) calc(50vw - 24px), calc(100vw - 32px)'}
            alt={page.alt} width={480} height={720} style={{ objectPosition: page.imagePosition }}
            className="absolute inset-0 size-full object-cover" />
          {page.sceneFocus && <SceneFocus key={page.imageBase} page={page} motionOff={sceneMotionOff} onFindScene={onFindScene} />}
        </figure>
        <div key={page.number} role="region" aria-label="삽화 본문" tabIndex={0} data-reader-text-scroll data-illustration={page.number}
          className={`min-h-0 min-w-0 overscroll-y-contain border-[var(--bd)] focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--p)] ${fullscreen ? 'overflow-y-auto border-l shadow-[inset_10px_0_20px_-20px_rgba(0,0,0,0.4)]' : 'border-t lg:overflow-y-auto lg:border-l lg:border-t-0'}`}>
          <div className="px-6 pt-2 md:px-8">
            <button type="button" onClick={onFindScene}
              className={`${linkClass} -ml-4 text-[var(--p)]`}>
              그림 속 장면을 원문에서 찾기
            </button>
          </div>
          {children}
        </div>
      </div>
    </div>
  )
}
