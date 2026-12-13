// apps/web/src/components/library/reader/IllustratedBookSpread.tsx
'use client'

import Link from 'next/link'
import { ArrowLeft, ArrowRight, ChevronDown, Volume2, VolumeX } from 'lucide-react'
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { illustratedPageHref, illustratedSceneFocusBox, SCARLET_FIRST_ILLUSTRATED_PAGE, type IllustratedPage } from '@/lib/reader/illustrated-pages'
import styles from './IllustratedBookSpread.module.css'
import { pageTurnTiming, playPaperSound, reducedPageMotion, type PageTurnDirection } from '@/lib/reader/page-turn'
import { IllustrationMotion } from './IllustrationMotion'
import { SCARLET_LAB_MOTION } from '@/lib/reader/scene-motion'
import type { ChapterNavItem } from '@/app/(main)/text/[id]/text-content-context'

const linkClass = 'inline-flex min-h-11 items-center rounded-full px-4 text-sm font-semibold text-[var(--t2)] hover:bg-[var(--bg2)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--p)] aria-[current=page]:bg-[var(--p-light)] aria-[current=page]:text-[var(--p)]'

let pendingPageTurn: { textId: string; number?: number; direction: PageTurnDirection } | null = null
type SpreadSnapshot = { key: string; number: number; painting: HTMLElement; prose: HTMLElement }
let departingSpread: SpreadSnapshot | undefined

export function prepareIllustratedPageTurn(textId: string, number: number | undefined, direction: PageTurnDirection) {
  const request = { textId, number, direction }
  pendingPageTurn = request
  window.setTimeout(() => {
    if (pendingPageTurn === request) { pendingPageTurn = null; departingSpread = undefined }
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

export function IllustratedBookPlayerNav({ chapters, chapterIdx, position, count, previous, next, onChapter, onScene, pages, currentPage, onPage }: {
  chapters: readonly ChapterNavItem[]
  chapterIdx: number | null
  position: number
  count: number
  previous?: string
  next?: string
  onChapter: (textId: string) => void
  onScene: (direction: PageTurnDirection) => void
  pages?: IllustratedPage[]
  currentPage?: number
  onPage?: (number: number) => void
}) {
  return (
    <div className="flex min-w-0 items-center gap-1 sm:gap-3">
      <nav aria-label="장과 장면 이동" className="grid min-w-0 flex-1 grid-cols-[1fr_auto_1fr] items-center gap-1.5 sm:gap-3">
        {[{ href: previous, label: '이전 장면', Icon: ArrowLeft }, { href: next, label: '다음 장면', Icon: ArrowRight }].map(({ href, label, Icon }, index) => {
          const className = `inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-[var(--r-md)] px-2 text-xs font-semibold text-[var(--t1)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--p)] sm:px-3 ${index === 0 ? 'col-start-1 row-start-1 justify-self-start' : 'col-start-3 row-start-1 flex-row-reverse justify-self-end'}`
          return href ? (
            <Link key={label} href={href} scroll={false} prefetch={false} onClick={event => {
              if (!event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) { event.preventDefault(); onScene(index === 0 ? 'previous' : 'next') }
            }} className={`${className} bg-[var(--bg2)] hover:text-[var(--p)]`}>
              <Icon size={16} aria-hidden /><span className="break-keep">{label}</span>
            </Link>
          ) : (
            <span key={label} aria-disabled="true" className={`${className} opacity-40`}><Icon size={16} aria-hidden /><span className="break-keep">{label}</span></span>
          )
        })}
        <div className="col-start-2 row-start-1 min-w-0">
          <div className="flex min-w-0 items-center justify-center gap-1.5 sm:gap-2">
            {chapterIdx != null && chapters.length > 1 && (
              <label className="relative flex min-h-11 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-[var(--r-md)] border border-[var(--bd)] px-2.5 text-xs focus-within:ring-2 focus-within:ring-[var(--p)] sm:px-3">
                <span aria-hidden className="font-bold tabular-nums text-[var(--t1)]">{chapterIdx}장</span>
                <ChevronDown size={14} className="text-[var(--t2)]" aria-hidden />
                <select aria-label="장 선택" value={chapters.find(chapter => chapter.chapterIdx === chapterIdx)?.textId ?? ''}
                  onChange={event => onChapter(event.target.value)} className="absolute inset-0 h-full w-full cursor-pointer opacity-0">
                  {chapters.map(chapter => <option key={chapter.textId} value={chapter.textId}>{`${chapter.chapterIdx}장${chapter.chapterTitle ? ` · ${chapter.chapterTitle}` : ''}`}</option>)}
                </select>
              </label>
            )}
            {pages && pages.length > 1 && onPage ? (
              <label className="relative flex min-h-11 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-[var(--r-md)] border border-[var(--bd)] px-2.5 text-xs text-[var(--t1)] focus-within:ring-2 focus-within:ring-[var(--p)] sm:px-3">
                <span aria-hidden className="tabular-nums">장면 {position}/{count}</span>
                <ChevronDown size={14} className="text-[var(--t2)]" aria-hidden />
                <select aria-label="장면 선택" value={currentPage} onChange={event => onPage(Number(event.target.value))}
                  className="absolute inset-0 h-full w-full cursor-pointer opacity-0">
                  {pages.map((page, i) => <option key={page.number} value={page.number}>{i + 1} / {pages.length}</option>)}
                </select>
              </label>
            ) : <span className="text-xs tabular-nums text-[var(--t2)]">장면 {position}/{count}</span>}
          </div>
        </div>
      </nav>
      <PaperSoundToggle />
    </div>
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

export function PaperSoundToggle() {
  const [muted, setMuted] = useState(false)
  useEffect(() => {
    try { setMuted(localStorage.getItem('vocaflow:paper-muted') === '1') } catch { /* device storage optional */ }
  }, [])
  return <button type="button" aria-label="종이 넘김 소리" aria-pressed={!muted}
    className="inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-full px-3 text-xs text-[var(--t2)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--p)]"
    onClick={() => { const next = !muted; setMuted(next); try { localStorage.setItem('vocaflow:paper-muted', next ? '1' : '0') } catch { /* optional */ } }}>
    {muted ? <VolumeX size={15} aria-hidden /> : <Volume2 size={15} aria-hidden />}<span className="hidden break-keep sm:inline">종이 소리 {muted ? '끔' : '켬'}</span>
  </button>
}

function leafCopy(element: HTMLElement) {
  const copy = element.cloneNode(true) as HTMLElement
  copy.removeAttribute('id')
  copy.querySelectorAll('[id]').forEach(node => node.removeAttribute('id'))
  copy.style.cssText = 'width:100%;height:100%;margin:0;overflow:hidden;position:relative;'
  return copy
}

/** Vertical strips chained hinge-outward; each strip bends a little so the sheet curls like paper. */
const LEAF_STRIPS = 6

function stripFace(source: HTMLElement, className: string, offset: number, width: number, height: number, scroll: number, scrolled: [HTMLElement, number][]) {
  const face = document.createElement('div')
  face.className = className
  const copy = source.cloneNode(true) as HTMLElement
  copy.removeAttribute('id')
  copy.querySelectorAll('[id]').forEach(node => node.removeAttribute('id'))
  copy.style.cssText = `position:absolute;top:0;left:${-offset}px;width:${width}px;height:${height}px;margin:0;overflow:hidden;`
  face.append(copy)
  if (scroll) scrolled.push([copy, scroll])
  return face
}

function buildCurledLeaf(leaf: HTMLElement, front: HTMLElement, back: HTMLElement, direction: PageTurnDirection, width: number, height: number, frontScroll: number, strips: number) {
  const span = width / strips
  const scrolled: [HTMLElement, number][] = []
  let parent = leaf
  for (let i = 0; i < strips; i++) {
    const strip = document.createElement('div')
    strip.className = i === 0 ? styles.strip : `${styles.strip} ${styles.bend}`
    strip.style.width = `${span}px`
    // `next` hinges on the strip's left edge (gutter), `previous` on its right edge.
    strip.style.left = direction === 'next' ? (i === 0 ? '0px' : `${span}px`) : (i === 0 ? `${width - span}px` : `${-span}px`)
    strip.style.setProperty('--k', String(strips === 1 ? 1 : i / (strips - 1)))
    const frontOffset = direction === 'next' ? i * span : width - (i + 1) * span
    const backOffset = direction === 'next' ? width - (i + 1) * span : i * span
    strip.append(
      stripFace(front, styles.leafFront, frontOffset, width, height, frontScroll, scrolled),
      stripFace(back, styles.leafBack, backOffset, width, height, 0, scrolled),
    )
    parent.append(strip)
    parent = strip
  }
  return () => scrolled.forEach(([node, top]) => { node.scrollTop = top })
}

function restartAnimations(leaf: HTMLElement) {
  const animations = typeof leaf.getAnimations === 'function' ? leaf.getAnimations({ subtree: true }) : []
  if (animations.length) { animations.forEach(animation => { animation.cancel(); animation.play() }); return }
  leaf.style.animation = 'none'
  void leaf.offsetWidth
  leaf.style.animation = ''
}

const COVER_OPEN_MS = 1200
/** ChatGPT-generated surfaces (scripts/library/book-skin); passed as variables so CSS bundlers never resolve them. */
const BOOK_SKIN = {
  '--book-skin-leather': "url('/library/book-skin/leather.webp')",
  '--book-skin-mat': "url('/library/book-skin/desk-mat.webp')",
  '--book-skin-shade': "url('/library/book-skin/leaf-shade.webp')",
} as CSSProperties

/** Closed hardcover that swings open once on arrival; its inside face carries the left page. */
function openCover(book: HTMLElement, host: HTMLElement, painting: HTMLElement, prose: HTMLElement, cover: { title: string; author?: string | null }) {
  const rootRect = book.getBoundingClientRect()
  const rect = prose.getBoundingClientRect()
  const left = painting.getBoundingClientRect()
  const board = document.createElement('div')
  board.className = styles.cover
  Object.assign(board.style, { left: `${rect.left - rootRect.left}px`, top: `${rect.top - rootRect.top}px`, width: `${rect.width}px`, height: `${rect.height}px` })
  board.style.setProperty('--cover-open', `${COVER_OPEN_MS}ms`)
  const front = document.createElement('div')
  front.className = styles.coverFront
  const title = document.createElement('p')
  title.className = styles.coverTitle
  title.textContent = cover.title
  front.append(title)
  if (cover.author) {
    const author = document.createElement('p')
    author.className = styles.coverAuthor
    author.textContent = cover.author
    front.append(author)
  }
  const band = document.createElement('span')
  band.className = styles.coverBand
  front.append(band)
  const inside = document.createElement('div')
  inside.className = styles.coverInside
  const copy = leafCopy(painting)
  copy.style.width = `${left.width}px`
  inside.append(copy)
  board.append(front, inside)
  host.append(board)
  book.dataset.intro = 'closed'
  book.style.setProperty('--cover-open', `${COVER_OPEN_MS}ms`)
  const finish = () => { clearTimeout(timer); board.remove(); delete book.dataset.intro; book.style.removeProperty('--cover-open') }
  const timer = setTimeout(finish, COVER_OPEN_MS + 40)
  return finish
}

export function IllustratedBookSpread({ textId, page, children, fullscreen = false, sceneMotionOff = false, cover }: {
  textId: string
  page: IllustratedPage
  children: ReactNode
  fullscreen?: boolean
  sceneMotionOff?: boolean
  /** Preview only: lay the book on the desk and open its closed cover once. */
  cover?: { title: string; author?: string | null }
}) {
  const imageRef = useRef<HTMLImageElement>(null)
  const paintingRef = useRef<HTMLDivElement>(null)
  const spreadRef = useRef<HTMLDivElement>(null)
  const leafHost = useRef<HTMLDivElement>(null)
  const snapshot = useRef<SpreadSnapshot>()
  const cancelTurn = useRef<() => void>(() => {})
  const cancelIntro = useRef<() => void>(() => {})
  useEffect(() => {
    const book = spreadRef.current?.querySelector<HTMLElement>('[data-book-spread]')
    const prose = book?.querySelector<HTMLElement>('[data-reader-text-scroll]')
    const painting = paintingRef.current?.parentElement
    const host = leafHost.current
    if (!cover || !book || !prose || !painting || !host || sceneMotionOff || reducedPageMotion()) return
    if (!window.matchMedia('(min-width: 1024px)').matches) return
    cancelIntro.current = openCover(book, host, painting, prose, cover)
    return () => { cancelIntro.current(); cancelIntro.current = () => {} }
    // The cover opens once per mounted preview, not on every page.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  useLayoutEffect(() => {
    if (page.imageBase === null) {
      cancelTurn.current()
      snapshot.current = undefined
      departingSpread = undefined
      pendingPageTurn = null
      return
    }
    const book = spreadRef.current?.querySelector<HTMLElement>('[data-book-spread]')
    const prose = book?.querySelector<HTMLElement>('[data-reader-text-scroll]')
    const painting = paintingRef.current?.parentElement
    const host = leafHost.current
    if (!book || !prose || !painting || !host) return
    const key = `${textId}:${page.number}`
    // TTS, lookup and toolbar updates on the same page must not copy the full DOM again.
    if (snapshot.current?.key === key) return
    const request = pendingPageTurn
    const matches = request?.textId === textId && (request.number === undefined || request.number === page.number)
    const old = snapshot.current ?? (matches ? departingSpread : undefined)
    if (matches) { pendingPageTurn = null; departingSpread = undefined }
    snapshot.current = { key, number: page.number, painting: leafCopy(painting), prose: leafCopy(prose) }
    if (!old || old.key === key) return
    cancelIntro.current()
    cancelTurn.current()
    const oldScroll = prose.scrollTop
    prose.scrollTop = 0
    if (prose.contains(document.activeElement)) prose.focus({ preventScroll: true })
    const direction = matches ? request.direction : page.number < old.number ? 'previous' : 'next'
    const reduced = sceneMotionOff || reducedPageMotion()
    const { leaves, duration } = pageTurnTiming(Math.abs(page.number - old.number), reduced)
    const mobile = window.matchMedia('(max-width: 1023px)').matches
    const leaf = document.createElement('div')
    leaf.className = styles.leaf
    leaf.dataset.direction = direction
    leaf.dataset.reduced = String(reduced)
    leaf.setAttribute('aria-hidden', 'true')
    leaf.setAttribute('inert', '')
    leaf.style.setProperty('--paper-turn-duration', `${duration}ms`)
    const rect = (mobile ? painting : direction === 'next' ? prose : painting).getBoundingClientRect()
    const rootRect = book.getBoundingClientRect()
    Object.assign(leaf.style, { left: `${rect.left - rootRect.left}px`, top: `${rect.top - rootRect.top}px`, width: `${rect.width}px`, height: `${rect.height}px` })
    const frontSource = mobile ? old.painting : direction === 'next' ? old.prose : old.painting
    const backSource = mobile ? painting : direction === 'next' ? painting : prose
    const restoreScroll = buildCurledLeaf(leaf, frontSource, backSource, direction, rect.width, rect.height,
      !mobile && direction === 'next' ? oldScroll : 0, reduced ? 1 : LEAF_STRIPS)
    // The page being uncovered sits in the lifting sheet's shadow; the facing page darkens as the sheet lands.
    const casts = reduced ? [] : [mobile ? null : 'land', 'under'].filter(Boolean).map(kind => {
      const cast = document.createElement('div')
      cast.className = `${styles.cast} ${kind === 'under' ? styles.castUnder : styles.castLand} ${(kind === 'under') === (direction === 'next') ? styles.castFromLeft : styles.castFromRight}`
      const target = kind === 'under' ? rect : (direction === 'next' ? painting : prose).getBoundingClientRect()
      Object.assign(cast.style, { left: `${target.left - rootRect.left}px`, top: `${target.top - rootRect.top}px`, width: `${target.width}px`, height: `${target.height}px` })
      cast.style.setProperty('--paper-turn-duration', `${duration}ms`)
      return cast
    })
    // Until the sheet lands, the facing page still shows what was there before (as in a real book).
    const underlay = reduced || mobile ? null : document.createElement('div')
    if (underlay) {
      const facing = (direction === 'next' ? painting : prose).getBoundingClientRect()
      underlay.className = styles.underlay
      Object.assign(underlay.style, { left: `${facing.left - rootRect.left}px`, top: `${facing.top - rootRect.top}px`, width: `${facing.width}px`, height: `${facing.height}px` })
      const previous = (direction === 'next' ? old.painting : old.prose).cloneNode(true) as HTMLElement
      underlay.append(previous)
    }
    host.append(...[underlay, ...casts].filter(Boolean) as HTMLElement[], leaf)
    if (underlay && direction === 'previous') (underlay.firstElementChild as HTMLElement).scrollTop = oldScroll
    restoreScroll()
    let muted = false
    try { muted = localStorage.getItem('vocaflow:paper-muted') === '1' } catch { /* optional */ }
    if (!reduced) playPaperSound(muted)
    let completed = 0, timer: ReturnType<typeof setTimeout>
    const finish = () => { clearTimeout(timer); leaf.remove(); underlay?.remove(); casts.forEach(cast => cast?.remove()); delete book.dataset.turning }
    const run = () => {
      book.dataset.turning = direction
      leaf.dataset.leaf = String(++completed)
      restartAnimations(leaf)
      casts.forEach(cast => cast && restartAnimations(cast))
      timer = setTimeout(() => { if (completed < leaves) run(); else finish() }, duration)
    }
    run()
    cancelTurn.current = finish
  })
  useLayoutEffect(() => () => {
    if (pendingPageTurn && snapshot.current) departingSpread = snapshot.current
    cancelTurn.current()
  }, [])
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
      let height = window.innerHeight - top - playerHeight - dockInset - 8
      if (workspace?.hasAttribute('data-public-book-preview')) {
        const dialogBody = workspace.closest<HTMLElement>('[aria-label="대화상자 본문"]')
        const nativeFull = document.fullscreenElement?.contains(spread)
        const bottom = !nativeFull && dialogBody
          ? dialogBody.getBoundingClientRect().bottom - Number.parseFloat(getComputedStyle(dialogBody).paddingBottom)
          : window.innerHeight
        const nav = workspace.querySelector<HTMLElement>('nav[aria-label="미리보기 페이지"]')
        height = bottom - spread.getBoundingClientRect().top - (nav?.offsetHeight ?? 0) - 8
      }
      spread.style.setProperty('--spread-available-height', `${height}px`)
      workspace?.style.setProperty('--illustrated-player-height', `${playerHeight}px`)
    }
    measure()
    const observer = new ResizeObserver(measure)
    if (header) observer.observe(header)
    if (player) observer.observe(player)
    const previewNav = workspace?.querySelector('nav[aria-label="미리보기 페이지"]')
    if (previewNav) observer.observe(previewNav)
    window.addEventListener('resize', measure)
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', measure)
      workspace?.style.removeProperty('--illustrated-player-height')
    }
  }, [fullscreen])
  return (
    <div ref={spreadRef} data-illustrated-book style={cover ? BOOK_SKIN : undefined} className={`${fullscreen ? `${styles.fullscreen} min-h-0 min-w-0 flex-1 p-2 lg:px-4` : `${styles.regular} mx-auto max-w-[1200px] px-4 md:px-6`} ${cover ? styles.desk : ''}`}>
      <div data-book-spread data-text-only={page.imageBase === null || undefined} className={`${styles.spread} ${page.imageBase === null ? styles.textOnly : ''} mx-auto grid w-full max-w-[1200px] overflow-hidden rounded-[var(--r-lg)] border border-[color-mix(in_srgb,var(--t1)_14%,transparent)] bg-[var(--reading-bg)] ${
        fullscreen ? 'h-full grid-cols-2 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] shadow-[var(--sh-sm)]' : ''
      }`}>
        {page.imageBase !== null && <figure className={`${styles.figure} relative m-0 overflow-hidden bg-[var(--bg2)] ${fullscreen ? 'min-h-0' : 'aspect-[2/3] lg:aspect-auto lg:min-h-0'}`}>
          <div ref={paintingRef} className={`${styles.painting} absolute inset-0`}>
            {/* Pre-encoded WebP variants are served directly so the browser fetches just one asset. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img ref={imageRef} src={`${page.imageBase}-480.webp`} srcSet={`${page.imageBase}-480.webp 480w, ${page.imageBase}-720.webp 720w`}
              sizes={fullscreen ? '(min-width: 1280px) 545px, (min-width: 1024px) 45vw, 50vw' : '(min-width: 1024px) min(50vw, calc(66.67dvh - 100px), 576px), calc(100vw - 32px)'}
              alt={page.alt} width={480} height={720} className="absolute inset-0 size-full object-contain" />
            {page.sceneFocus && <SceneFocus imageRef={imageRef} page={page} motionOff={sceneMotionOff} />}
          </div>
        </figure>}
        <div role="region" aria-label="삽화 본문" tabIndex={0} data-reader-text-scroll data-illustration={page.number}
          className={`min-h-0 min-w-0 overscroll-y-contain border-[color-mix(in_srgb,var(--t1)_14%,transparent)] focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--p)] ${fullscreen ? 'overflow-y-auto border-l shadow-[inset_10px_0_20px_-20px_rgba(0,0,0,0.4)]' : 'border-t lg:overflow-y-auto lg:border-l lg:border-t-0'}`}>
          {page.imageBase === null && <p className="break-keep px-6 pt-4 text-xs text-[var(--t3)]">원문으로 읽는 쪽</p>}
          {children}
        </div>
        <div ref={leafHost} className={styles.leafHost} aria-hidden="true" />
      </div>
      {cover && <div className={styles.dappleFrame} aria-hidden="true"><div className={styles.dapple} /></div>}
    </div>
  )
}
