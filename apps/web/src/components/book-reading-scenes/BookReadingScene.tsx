// apps/web/src/components/book-reading-scenes/BookReadingScene.tsx
'use client'

import { useEffect, useId, useMemo, useRef, useState, type RefObject } from 'react'
import { resolveReadingScene, sourceRange } from './catalog'
import { createLessonVariant } from './lesson.js'

type Props = {
  bookId: string | null
  chapter: number | null
  content: string
  enabled: boolean
  sourceRoot: RefObject<HTMLDivElement>
  onSource?: (phrase: string) => void
}
type HighlightWindow = Window & { Highlight?: new (...ranges: Range[]) => unknown; CSS: typeof CSS & { highlights?: Map<string, unknown> } }

export default function BookReadingScene(props: Props) {
  const entry = resolveReadingScene(props.bookId, props.chapter, props.content, props.enabled)
  // Identity changes remount playback and selection rather than carrying them into another chapter.
  return entry ? <Scene key={`${entry.id}:${entry.excerpt}`} entry={entry} sourceRoot={props.sourceRoot} onSource={props.onSource} /> : null
}
function Scene({ entry, sourceRoot, onSource }: { entry: NonNullable<ReturnType<typeof resolveReadingScene>>; sourceRoot: RefObject<HTMLDivElement>; onSource?: Props['onSource'] }) {
  const variant = useMemo(() => createLessonVariant(entry.scene, entry.lesson), [entry])
  const [cue, setCue] = useState<'out' | 'its' | null>(null)
  const [frame, setFrame] = useState(0), [playing, setPlaying] = useState(false), [reduce, setReduce] = useState(false)
  const highlightName = `reading-scene-${useId().replace(/:/g, '')}`
  const svg = variant.drawScene(entry.scene, reduce ? 240 : frame, cue)
  const animation = useRef<number | null>(null)
  useEffect(() => {
    const media = matchMedia('(prefers-reduced-motion: reduce)')
    const sync = () => { setReduce(media.matches); if (media.matches) { setPlaying(false); setFrame(240) } }
    sync(); media.addEventListener('change', sync)
    const stopHidden = () => { if (document.hidden) setPlaying(false) }
    document.addEventListener('visibilitychange', stopHidden)
    return () => { media.removeEventListener('change', sync); document.removeEventListener('visibilitychange', stopHidden) }
  }, [])
  useEffect(() => {
    if (!playing || reduce || variant.staticOnly) return
    let start: number | null = null
    const tick = (now: number) => {
      if (start === null) start = now - frame * 1000 / 60
      const next = Math.min(240, Math.round((now - start) * .06))
      setFrame(next)
      if (next === 240) { setPlaying(false); return }
      animation.current = requestAnimationFrame(tick)
    }
    animation.current = requestAnimationFrame(tick)
    return () => { if (animation.current !== null) cancelAnimationFrame(animation.current) }
    // The frame at explicit play is the starting point; a seek pauses before changing it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing, reduce, variant.staticOnly])
  useEffect(() => {
    if (!cue || !sourceRoot.current) return
    const root = sourceRoot.current, view = root.ownerDocument.defaultView as HighlightWindow | null
    const phrase = entry.lesson.cues[cue === 'out' ? 0 : 1].phrase
    const range = sourceRange(root, entry.start, phrase)
    if (!range || !view?.Highlight || !view.CSS?.highlights) return
    view.CSS.highlights.set(highlightName, new view.Highlight(range))
    return () => { view.CSS.highlights?.delete(highlightName) }
  }, [cue, entry, sourceRoot, highlightName])
  const choose = (key: 'out' | 'its') => {
    setCue(key)
    const phrase = entry.lesson.cues[key === 'out' ? 0 : 1].phrase
    onSource?.(phrase)
    const root = sourceRoot.current, range = root && sourceRange(root, entry.start, phrase)
    const parent = range?.startContainer.parentElement?.closest('p,[data-sentence-id]')
    parent?.scrollIntoView({ block: 'nearest', behavior: 'instant' as ScrollBehavior })
  }
  const button = 'min-h-11 rounded-[var(--r-md)] border border-[var(--bd)] px-3 py-2 text-[13px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--p)]'
  return <section data-book-reading-scene={entry.id} aria-label={entry.lesson.title} className="mx-auto my-5 w-full min-w-0 max-w-2xl break-keep border-y border-[var(--bd)] px-4 py-4 font-body text-[var(--t1)]" onKeyDown={event => { if (event.key === 'Escape') { setPlaying(false); event.stopPropagation() } }}>
    <style>{`::highlight(${highlightName}){background:#eee2cb;color:#302d36;text-decoration:underline}`}</style>
    <h2 className="mb-3 font-display text-[16px] font-semibold">{entry.lesson.title}</h2>
    <div className="w-full overflow-hidden rounded-[var(--r-md)] [&_svg]:block [&_svg]:h-auto [&_svg]:w-full" dangerouslySetInnerHTML={{ __html: svg }} onClick={event => { const el = (event.target as Element).closest('[data-cue]'); if (el?.getAttribute('data-cue') === 'out') choose('out'); else if (el?.getAttribute('data-cue') === 'its') choose('its') }} onKeyDown={event => { if (event.key !== 'Enter' && event.key !== ' ') return; const key = (event.target as Element).closest('[data-cue]')?.getAttribute('data-cue'); if (key === 'out' || key === 'its') { event.preventDefault(); choose(key) } }} />
    <div className="my-3 flex flex-wrap gap-2">{entry.lesson.cues.map((item, index) => { const key = index === 0 ? 'out' : 'its'; return <button key={key} type="button" className={button} aria-pressed={cue === key} onClick={() => choose(key)}><span lang="en">{item.phrase}</span> · {item.label}</button> })}</div>
    {cue && <p role="status" className="my-3 text-[13px] leading-relaxed">{entry.lesson.cues[cue === 'out' ? 0 : 1].explanation}</p>}
    {!variant.staticOnly && <div role="group" aria-label="장면 재생" className="flex flex-wrap items-center gap-3">
      <button type="button" className={button} aria-pressed={playing} disabled={reduce} onClick={() => { if (frame === 240) setFrame(0); setPlaying(value => !value) }}>{playing ? '일시 정지' : frame === 240 ? '다시 보기' : '재생'}</button>
      <label className="flex min-h-11 min-w-0 flex-1 items-center gap-2 text-[12px]">장면 탐색<input aria-label="장면 탐색" className="min-w-0 flex-1 accent-[var(--p)]" type="range" min="0" max="240" value={reduce ? 240 : frame} disabled={reduce} onChange={event => { setPlaying(false); setFrame(Number(event.target.value)) }} /></label>
      <span className="text-[12px] text-[var(--t2)]">{variant.phase(reduce ? 240 : frame)}</span>
    </div>}
    {reduce && <p className="mt-2 text-[12px] text-[var(--t2)]">모션 감소 설정에 따라 마지막 장면을 보여 줍니다. 표현으로 원문 단서를 확인할 수 있어요.</p>}
  </section>
}
