// apps/web/src/lib/reader/scene-motion-media.ts
import type { IllustrationMotionSpec } from './scene-motion'
import { sampleAsset, type MotionTechnology } from './scene-motion-technologies'
import type { MotionPlaybackMetrics } from './scene-motion-renderer'
import type { AnimationConfigWithPath } from 'lottie-web'

/** Demo only. Rive authoring preview is prerecorded; Lottie and GPU run live. */
export function playTechnology(technology: Exclude<MotionTechnology, 'canvas' | 'gpu'>, image: HTMLImageElement, output: HTMLCanvasElement, spec: IllustrationMotionSpec, complete: (metrics: MotionPlaybackMetrics) => void) {
  const width = Math.min(720, image.naturalWidth, Math.ceil((output.getBoundingClientRect().width || 720) * Math.min(devicePixelRatio || 1, 2)))
  const height = Math.round(width * image.naturalHeight / image.naturalWidth)
  output.width = width; output.height = height
  const ctx = output.getContext('2d')
  if (!ctx) throw new Error('Canvas unavailable')
  const surface = document.createElement('canvas'); surface.width = width; surface.height = height
  const mask = document.createElement('canvas'); mask.width = width; mask.height = height
  const maskCtx = mask.getContext('2d')
  if (!maskCtx) throw new Error('Mask unavailable')
  for (const layer of spec.layers) {
    maskCtx.filter = `blur(${layer.feather * width}px)`; maskCtx.fillStyle = '#fff'; maskCtx.beginPath()
    layer.polygon.forEach(([x, y], i) => i ? maskCtx.lineTo(x * width, y * height) : maskCtx.moveTo(x * width, y * height))
    maskCtx.closePath(); maskCtx.fill()
  }
  maskCtx.filter = 'none'; maskCtx.globalCompositeOperation = 'destination-out'
  spec.protectedAreas.forEach(([a, b, c, d]) => maskCtx.fillRect(Math.floor(a * width), Math.floor(b * height), Math.ceil(c * width) - Math.floor(a * width), Math.ceil(d * height) - Math.floor(b * height)))
  let active = true, frame = 0, cleanup = () => {}, video: HTMLVideoElement | undefined
  const times: number[] = []
  const metrics = (): MotionPlaybackMetrics => {
    const sorted = [...times].sort((a, b) => a - b)
    // Known canvas buffers only; excludes decoder/WASM/GPU/JS memory.
    return { frames: times.length, meanRenderMs: times.reduce((sum, n) => sum + n, 0) / (times.length || 1), p95RenderMs: sorted[Math.max(0, Math.ceil(sorted.length * .95) - 1)] ?? 0, maxRenderMs: sorted.at(-1) ?? 0, canvasBytes: width * height * 12, renderWidth: width, renderHeight: height }
  }
  const stop = () => {
    if (!active) return
    active = false; cancelAnimationFrame(frame); clearTimeout(timeout); cleanup()
    if (video) { video.pause(); video.removeAttribute('src'); video.load() }
    ctx.clearRect(0, 0, width, height)
    surface.width = mask.width = output.width = 1; surface.height = mask.height = output.height = 1
  }
  const finish = () => { if (active) { const measured = metrics(); stop(); complete(measured) } }
  const timeout = setTimeout(finish, 15_000)
  function copy(source: CanvasImageSource) {
    if (!active) return
    const start = performance.now()
    ctx!.globalCompositeOperation = 'source-over'; ctx!.clearRect(0, 0, width, height)
    ctx!.drawImage(source, 0, 0, width, height)
    ctx!.globalCompositeOperation = 'destination-in'; ctx!.drawImage(mask, 0, 0)
    times.push(performance.now() - start)
  }
  async function start() {
    if (technology === 'video' || technology === 'rive') {
      video = document.createElement('video'); video.muted = true; video.playsInline = true; video.preload = 'none'
      video.onended = finish; video.onerror = finish
      video.src = sampleAsset(spec, technology === 'rive' ? 'rive.mp4' : 'mp4')
      await video.play()
      if (!active) return
      const tick = () => { if (active && video) { if (video.readyState >= 2) copy(video); frame = requestAnimationFrame(tick) } }
      frame = requestAnimationFrame(tick)
      return
    }
    const lottie = (await import('lottie-web')).default
    if (!active) return
    const context = surface.getContext('2d')
    if (!context) throw new Error('Canvas unavailable')
    // The context-only Canvas API omits container. Its public types incorrectly require
    // container; supplying one makes Lottie ignore the supplied context and paint elsewhere.
    const config = { renderer: 'canvas', loop: false, autoplay: false, path: sampleAsset(spec, 'json'), rendererSettings: { context, clearCanvas: true, preserveAspectRatio: 'none', dpr: 1 } } as AnimationConfigWithPath<'canvas'>
    const instance = lottie.loadAnimation<'canvas'>(config)
    cleanup = () => instance.destroy()
    instance.addEventListener('data_failed', finish)
    instance.addEventListener('error', finish)
    instance.addEventListener('DOMLoaded', () => {
      if (!active) return
      instance.resize(width, height)
      let start: number | undefined
      const tick = (now: number) => {
        if (!active) return
        start ??= now
        const progress = Math.min(1, (now - start) / spec.durationMs)
        instance.goToAndStop(progress * (instance.totalFrames - 1), true)
        copy(surface)
        if (progress === 1) finish()
        else frame = requestAnimationFrame(tick)
      }
      frame = requestAnimationFrame(tick)
    })
  }
  void start().catch(finish)
  return stop
}
