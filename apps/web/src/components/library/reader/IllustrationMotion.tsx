// apps/web/src/components/library/reader/IllustrationMotion.tsx
'use client'

import { useCallback, useEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import { Eye, RotateCcw } from 'lucide-react'
import { imagePlacement, validMotionSpec, type IllustrationMotionSpec } from '@/lib/reader/scene-motion'
import type { MotionPlaybackMetrics } from '@/lib/reader/scene-motion-renderer'

interface Props {
  imageRef: RefObject<HTMLImageElement>
  spec: IllustrationMotionSpec
  fit: 'cover' | 'contain'
  position?: string
  motionOff?: boolean
  stillCue?: ReactNode
  onMetrics?: (metrics: MotionPlaybackMetrics) => void
  /** Development comparisons may supply a lazy backend; readers keep Canvas/GSAP. */
  loadPlayback?: () => Promise<{ playSceneMotion: typeof import('@/lib/reader/scene-motion-renderer').playSceneMotion }>
}

export function IllustrationMotion({ imageRef, spec, fit, position = 'center', motionOff = false, stillCue, onMetrics, loadPlayback }: Props) {
  const root = useRef<HTMLDivElement>(null), output = useRef<HTMLCanvasElement>(null)
  const cancel = useRef<(() => void) | null>(null)
  const generation = useRef(0), metricsRef = useRef(onMetrics)
  metricsRef.current = onMetrics
  const [placement, setPlacement] = useState<ReturnType<typeof imagePlacement>>(null)
  const [seen, setSeen] = useState(false), [playing, setPlaying] = useState(false)
  const [failed, setFailed] = useState(false)
  const dispose = useCallback(() => {
    generation.current++
    cancel.current?.(); cancel.current = null
  }, [])
  const stop = useCallback(() => { dispose(); setPlaying(false) }, [dispose])

  useEffect(() => {
    const element = root.current, image = imageRef.current
    if (!element || !image) return
    setPlaying(false)
    const measure = () => setPlacement(imagePlacement(element.clientWidth, element.clientHeight, image.naturalWidth, image.naturalHeight, fit, position))
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    image.addEventListener('load', measure)
    const visibility = () => { if (document.hidden) stop() }
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
    const preference = () => { if (reduced.matches) stop() }
    const intersection = new IntersectionObserver(entries => { if (entries.some(entry => !entry.isIntersecting)) stop() })
    intersection.observe(element)
    document.addEventListener('visibilitychange', visibility)
    reduced.addEventListener('change', preference)
    return () => {
      dispose()
      observer.disconnect(); intersection.disconnect()
      image.removeEventListener('load', measure)
      document.removeEventListener('visibilitychange', visibility)
      reduced.removeEventListener('change', preference)
    }
  }, [fit, position, imageRef, stop, dispose])

  useEffect(() => { if (motionOff) stop() }, [motionOff, stop])

  async function show(pointer: boolean) {
    stop()
    setSeen(true); setFailed(false)
    const image = imageRef.current, canvas = output.current
    if (!pointer || motionOff || window.matchMedia('(prefers-reduced-motion: reduce)').matches || !image || !canvas || !placement || !validMotionSpec(spec)) return
    const current = ++generation.current
    setPlaying(true)
    try {
      await image.decode()
      const { playSceneMotion } = await (loadPlayback ? loadPlayback() : import('@/lib/reader/scene-motion-renderer'))
      if (current !== generation.current || document.hidden) return
      cancel.current = playSceneMotion(image, canvas, spec, metrics => {
        if (current !== generation.current) return
        cancel.current = null
        setPlaying(false)
        setFailed(metrics.frames === 0)
        metricsRef.current?.(metrics)
      })
    } catch {
      if (current !== generation.current) return
      canvas.width = 1; canvas.height = 1
      setPlaying(false); setFailed(true)
    }
  }

  return <div ref={root} data-illustration-motion={spec.id} data-motion-playing={playing} className="pointer-events-none absolute inset-0"
    onKeyDown={event => { if (event.key === 'Escape' && playing) { event.stopPropagation(); stop() } }}>
    <canvas ref={output} aria-hidden width={1} height={1} data-motion-canvas
      className="pointer-events-none absolute" style={placement ?? { width: 0, height: 0 }} />
    {seen && !playing && stillCue}
    <button type="button" aria-label={seen ? spec.replayLabel : spec.label} title={spec.description} disabled={!placement} onClick={event => { void show(event.detail > 0) }}
      className="pointer-events-auto absolute left-3 top-3 inline-flex min-h-11 max-w-[calc(100%-24px)] items-center gap-2 rounded-full border border-[var(--bd)] bg-[var(--reading-bg)] px-3 py-1 text-xs font-semibold text-[var(--t1)] shadow-[var(--sh-sm)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--p)] disabled:opacity-50">
      {seen ? <RotateCcw size={14} aria-hidden /> : <Eye size={14} aria-hidden />}<span className="break-keep leading-4">{seen ? spec.replayLabel : spec.label}</span>
    </button>
    <span className="sr-only" role="status">{failed ? '움직임을 불러오지 못해 원본 그림을 표시합니다.' : seen ? playing ? spec.description : '정지 그림을 표시했습니다.' : ''}</span>
  </div>
}
