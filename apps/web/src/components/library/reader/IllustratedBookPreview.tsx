// apps/web/src/components/library/reader/IllustratedBookPreview.tsx
'use client'

import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { buildParagraphsFromContent } from '@/app/(main)/text/[id]/text-content-helpers'
import { sliceIllustratedParagraphs, type IllustratedPage } from '@/lib/reader/illustrated-pages'
import type { ChapterContent } from '@/lib/library/reader-queries'
import { readReaderTypePrefs } from '@/lib/reader/type-prefs'
import { ReadingUniverse } from '@/components/workspace/ReadingUniverse'
import { IllustratedBookSpread, PaperSoundToggle, prepareIllustratedPageTurn } from './IllustratedBookSpread'
import { WordLookupPopover } from './WordLookupPopover'

const control = 'inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-full border border-[var(--bd)] px-3 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--p)] disabled:opacity-40'

/** Public first-chapter experience. No learning identity, enrollment, progress or word persistence. */
export function IllustratedBookPreview({ bookId, content, pages, title, author }: { bookId: string; content: ChapterContent; pages: IllustratedPage[]; title?: string; author?: string | null }) {
  const [index, setIndex] = useState(0)
  const [fontSize, setFontSize] = useState(19)
  const [fullscreen, setFullscreen] = useState(false)
  const [playing, setPlaying] = useState<number | null>(null)
  const [muted, setMuted] = useState(false)
  const [lookup, setLookup] = useState<{ word: string; rect: DOMRect; opener?: HTMLElement } | null>(null)
  const utterance = useRef<SpeechSynthesisUtterance | null>(null)
  const pending = useRef(0)
  const navigation = useRef<ReturnType<typeof setTimeout>>()
  const root = useRef<HTMLDivElement>(null)
  const page = pages[index]
  const paragraphs = useMemo(() => buildParagraphsFromContent(content.content, content.paragraph_offsets), [content])
  const visible = useMemo(() => page ? sliceIllustratedParagraphs(paragraphs, page) : paragraphs, [paragraphs, page])
  const stop = () => { if (utterance.current) { utterance.current = null; window.speechSynthesis?.cancel() } setPlaying(null) }
  useEffect(() => { setFontSize(readReaderTypePrefs({ fontSize: 19, lineHeight: 1.55 }).fontSize)
    const syncFullscreen = () => setFullscreen(document.fullscreenElement === root.current)
    document.addEventListener('fullscreenchange', syncFullscreen)
    return () => { document.removeEventListener('fullscreenchange', syncFullscreen); clearTimeout(navigation.current); if (utterance.current) window.speechSynthesis?.cancel() }
  }, [])
  useEffect(() => { root.current?.querySelector('[data-reader-text-scroll]')?.scrollTo(0, 0) }, [index])
  const select = (target: number) => {
    pending.current = Math.max(0, Math.min(pages.length - 1, target))
    clearTimeout(navigation.current)
    // Collapse quick clicks and reversals before applying the destination once.
    navigation.current = setTimeout(() => {
      const next = pending.current
      if (next === index) return
      stop(); setLookup(null)
      prepareIllustratedPageTurn(`preview:${bookId}`, pages[next]!.number, next < index ? 'previous' : 'next')
      setIndex(next)
    }, 100)
  }
  const speak = (id: number) => {
    if (!window.speechSynthesis || typeof SpeechSynthesisUtterance === 'undefined') return
    if (playing === id) { stop(); return }
    stop()
    const sentence = visible.flatMap(p => p.sentences).find(s => s.id === id)
    if (!sentence) return
    const speech = new SpeechSynthesisUtterance(sentence.parts.map(part => part.text).join(''))
    speech.lang = 'en-US'; speech.volume = muted ? 0 : 1
    speech.onend = speech.onerror = () => { if (utterance.current === speech) { utterance.current = null; setPlaying(null) } }
    utterance.current = speech; setPlaying(id); window.speechSynthesis.speak(speech)
  }
  const reading = <ReadingUniverse paragraphs={visible} isFocusMode={false} compactPage hideWordPicker showDropCap={false}
    onWordHover={() => {}} onSentencePlay={speak} playingSentenceId={playing}
    onWordLookup={(word, rect, opener) => setLookup({ word, rect, opener })} lookupScope={`${bookId}:${index}`} />
  return <div ref={root} data-public-book-preview data-preview-mode="user-preview" data-reader-workspace
    style={{ '--reader-font-size': `${fontSize}px`, '--reader-line-height': '1.65' } as CSSProperties}
    className={fullscreen ? 'fixed inset-0 z-[80] flex flex-col overflow-y-auto bg-[var(--reading-bg)]' : 'bg-[var(--reading-bg)]'}
    onKeyDownCapture={event => {
      if (event.key === 'Escape' && lookup) {
        event.preventDefault(); event.stopPropagation(); const opener = lookup.opener; setLookup(null); opener?.focus({ preventScroll: true })
      }
    }}
    onKeyDown={event => {
      if (event.defaultPrevented || event.repeat || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
      if ((event.target as HTMLElement).closest('[role="dialog"]') !== root.current?.closest('[role="dialog"]')) return
      if ((event.target as HTMLElement).closest('input,select,textarea,[data-lookup],[data-keyboard-words]')) return
      if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') { event.preventDefault(); event.stopPropagation(); select(pending.current + (event.key === 'ArrowRight' ? 1 : -1)) }
    }}>
    <header className="flex flex-wrap items-center justify-between gap-2 px-4 pb-2">
      <p className="break-keep text-xs text-[var(--t2)]">첫 장 미리보기 · 학습 기록은 저장하지 않아요</p>
      <div className="flex flex-wrap items-center gap-1">
        <button type="button" className={control} aria-label="본문 글자 줄이기" disabled={fontSize <= 12} onClick={() => setFontSize(size => Math.max(12, size - 2))}>A−</button>
        <button type="button" className={control} aria-label="본문 글자 키우기" disabled={fontSize >= 32} onClick={() => setFontSize(size => Math.min(32, size + 2))}>A+</button>
        <button type="button" className={control} aria-pressed={muted} onClick={() => { stop(); setMuted(value => !value) }}>문장 음소거 {muted ? '켬' : '끔'}</button>
        <button type="button" className={control} aria-pressed={fullscreen} onClick={() => { if (document.fullscreenElement === root.current) void document.exitFullscreen(); else void root.current?.requestFullscreen?.().catch(() => {}) }}>{fullscreen ? '전체 화면 닫기' : '전체 화면'}</button>
      </div>
    </header>
    {page ? <IllustratedBookSpread textId={`preview:${bookId}`} page={page} cover={title ? { title, author } : undefined}>{reading}</IllustratedBookSpread> : reading}
    <nav aria-label="미리보기 페이지" className="flex flex-wrap items-center justify-center gap-2 px-4 py-2">
      {pages.length > 0 && <><button type="button" className={control} disabled={index === 0} onClick={() => select(pending.current - 1)}>이전 장면</button>
      <label className="flex min-h-11 items-center gap-2 text-sm">장면
        <select aria-label="미리보기 장면 선택" value={index} onChange={event => select(Number(event.target.value))} className={`${control} bg-[var(--reading-bg)]`}>
          {pages.map((entry, i) => <option key={entry.number} value={i}>{i + 1} / {pages.length}</option>)}
        </select>
      </label>
      <button type="button" className={control} disabled={index === pages.length - 1} onClick={() => select(pending.current + 1)}>다음 장면</button>
      <PaperSoundToggle /></>}
      {playing !== null && <button type="button" className={control} onClick={stop}>문장 듣기 정지</button>}
    </nav>
    {lookup && <WordLookupPopover surface={lookup.word} anchorRect={lookup.rect} desktopLearner nonmodalFocus
      onClose={reason => { const opener = lookup.opener; setLookup(null); if (reason === 'escape' || reason === 'button') opener?.focus({ preventScroll: true }) }} />}
  </div>
}
