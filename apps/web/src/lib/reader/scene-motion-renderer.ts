// apps/web/src/lib/reader/scene-motion-renderer.ts
import { gsap } from 'gsap/gsap-core'
import { layerDisplacement, motionEnvelope, validMotionSpec, type IllustrationMotionSpec } from './scene-motion'

export interface MotionPlaybackMetrics {
  frames: number
  meanRenderMs: number
  p95RenderMs: number
  maxRenderMs: number
  /** Pixel storage estimate from the allocated canvas dimensions, not JS heap usage. */
  canvasBytes: number
  renderWidth: number
  renderHeight: number
}

function canvas(width: number, height: number) {
  const element = document.createElement('canvas')
  element.width = Math.max(1, Math.ceil(width)); element.height = Math.max(1, Math.ceil(height))
  const context = element.getContext('2d')
  if (!context) throw new Error('Canvas unavailable')
  return { element, context }
}

export function createSceneMotionRenderer(image: HTMLImageElement, output: HTMLCanvasElement, spec: IllustrationMotionSpec) {
  if (!validMotionSpec(spec) || !image.complete || !image.naturalWidth) throw new Error('Motion artwork is not ready')
  const displayedWidth = output.getBoundingClientRect().width
  const width = Math.min(image.naturalWidth, 720, displayedWidth > 0 ? Math.ceil(displayedWidth * Math.min(window.devicePixelRatio || 1, 2)) : 720)
  const height = Math.round(width * image.naturalHeight / image.naturalWidth)
  output.width = width; output.height = height
  const context = output.getContext('2d')
  if (!context) throw new Error('Canvas unavailable')
  const source = canvas(width, height)
  source.context.drawImage(image, 0, 0, width, height)
  const layers = spec.layers.map(layer => {
    const pad = Math.ceil(layer.feather * width * 3 + 2)
    const left = Math.max(0, Math.floor(Math.min(...layer.polygon.map(point => point[0])) * width) - pad)
    const top = Math.max(0, Math.floor(Math.min(...layer.polygon.map(point => point[1])) * height) - pad)
    const right = Math.min(width, Math.ceil(Math.max(...layer.polygon.map(point => point[0])) * width) + pad)
    const bottom = Math.min(height, Math.ceil(Math.max(...layer.polygon.map(point => point[1])) * height) + pad)
    const mask = canvas(right - left, bottom - top), buffer = canvas(right - left, bottom - top)
    mask.context.filter = `blur(${layer.feather * width}px)`
    mask.context.fillStyle = '#fff'
    mask.context.beginPath()
    layer.polygon.forEach(([x, y], index) => index ? mask.context.lineTo(x * width - left, y * height - top) : mask.context.moveTo(x * width - left, y * height - top))
    mask.context.closePath(); mask.context.fill()
    mask.context.filter = 'none'
    mask.context.globalCompositeOperation = 'destination-out'
    spec.protectedAreas.forEach(([x1, y1, x2, y2]) => {
      const x = Math.floor(x1 * width) - left, y = Math.floor(y1 * height) - top
      mask.context.fillRect(x, y, Math.ceil(x2 * width) - left - x, Math.ceil(y2 * height) - top - y)
    })
    return { layer, left, top, mask, buffer }
  })
  const canvasBytes = (width * height * 2 + layers.reduce((sum, layer) => sum + layer.mask.element.width * layer.mask.element.height * 2, 0)) * 4
  const renderTimes: number[] = []
  let disposed = false
  function draw(progress: number) {
    if (disposed) return
    const start = performance.now()
    context!.clearRect(0, 0, width, height)
    const envelope = motionEnvelope(progress)
    if (!envelope) return
    for (const { layer, left, top, mask, buffer } of layers) {
      const ctx = buffer.context, w = buffer.element.width, h = buffer.element.height
      ctx.clearRect(0, 0, w, h)
      ctx.globalCompositeOperation = 'source-over'
      ctx.filter = layer.kind === 'warmth' ? `brightness(${1 + envelope * (.10 + .06 * Math.sin(progress * Math.PI * 11))})` : 'none'
      // Sampling the existing painting keeps its brushwork; only reviewed regions deform.
      const strip = layer.kind === 'warmth' ? h : 3
      for (let y = 0; y < h; y += strip) {
        const [dx, dy] = layerDisplacement(layer, progress, (top + y) / height)
        const sh = Math.min(strip, h - y)
        ctx.drawImage(source.element, left + dx * width, top + y + dy * height, w, sh, 0, y, w, sh)
      }
      ctx.filter = 'none'
      ctx.globalCompositeOperation = 'destination-in'
      ctx.drawImage(mask.element, 0, 0)
      context!.globalAlpha = Math.min(1, envelope * 5)
      context!.drawImage(buffer.element, left, top)
    }
    context!.globalAlpha = 1
    renderTimes.push(performance.now() - start)
  }
  return {
    draw,
    metrics(): MotionPlaybackMetrics {
      const sorted = [...renderTimes].sort((a, b) => a - b)
      return { frames: renderTimes.length, meanRenderMs: renderTimes.length ? renderTimes.reduce((sum, ms) => sum + ms, 0) / renderTimes.length : 0, p95RenderMs: sorted[Math.max(0, Math.ceil(sorted.length * .95) - 1)] ?? 0, maxRenderMs: sorted.at(-1) ?? 0, canvasBytes, renderWidth: width, renderHeight: height }
    },
    dispose() {
      if (disposed) return
      disposed = true
      context.clearRect(0, 0, width, height)
      for (const { buffer, mask } of layers) { buffer.element.width = 1; buffer.element.height = 1; mask.element.width = 1; mask.element.height = 1 }
      source.element.width = 1; source.element.height = 1
      output.width = 1; output.height = 1
    },
  }
}

export function playSceneMotion(image: HTMLImageElement, output: HTMLCanvasElement, spec: IllustrationMotionSpec, onComplete: (metrics: MotionPlaybackMetrics) => void) {
  const renderer = createSceneMotionRenderer(image, output, spec)
  const playhead = { value: 0 }
  const tween = gsap.to(playhead, { value: 1, duration: spec.durationMs / 1000, ease: 'none', onUpdate: () => renderer.draw(playhead.value), onComplete: () => { const metrics = renderer.metrics(); renderer.dispose(); onComplete(metrics) } })
  return () => { tween.kill(); renderer.dispose() }
}
