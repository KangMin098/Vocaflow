// apps/web/src/lib/reader/scene-motion-gpu.ts
import { CanvasTexture, Mesh, OrthographicCamera, PlaneGeometry, Scene, ShaderMaterial, SRGBColorSpace, Texture, WebGLRenderer } from 'three'
import { motionEnvelope, validMotionSpec, type IllustrationMotionSpec } from './scene-motion'
import type { MotionPlaybackMetrics } from './scene-motion-renderer'

/** Fragment UV displacement: original brushwork, no generated imagery or moving page. */
export function createGpuMotionRenderer(image: HTMLImageElement, output: HTMLCanvasElement, spec: IllustrationMotionSpec) {
  if (!validMotionSpec(spec) || !image.naturalWidth) throw new Error('Artwork unavailable')
  const width = Math.min(720, image.naturalWidth, Math.ceil((output.getBoundingClientRect().width || 720) * Math.min(devicePixelRatio || 1, 2)))
  const height = Math.round(width * image.naturalHeight / image.naturalWidth)
  const renderer = new WebGLRenderer({ canvas: output, alpha: true, antialias: false, premultipliedAlpha: false })
  renderer.setSize(width, height, false)
  renderer.setClearColor(0, 0)
  const scene = new Scene(), camera = new OrthographicCamera(-1, 1, 1, -1, 0, 2)
  camera.position.z = 1
  const texture = new Texture(image); texture.colorSpace = SRGBColorSpace; texture.needsUpdate = true
  // A hard fragment guard also protects against bilinear texture sampling leaking
  // a fractional alpha back across the mask's cleared rectangle boundaries.
  const protection = spec.protectedAreas.map(([a, b, c, d]) => `if(uvArt.x>=${(Math.floor(a * width) / width).toFixed(10)} && uvArt.x<${(Math.ceil(c * width) / width).toFixed(10)} && row>=${(Math.floor(b * height) / height).toFixed(10)} && row<${(Math.ceil(d * height) / height).toFixed(10)}) discard;`).join('\n')
  const layers = spec.layers.map(layer => {
    const mask = document.createElement('canvas'); mask.width = width; mask.height = height
    const ctx = mask.getContext('2d')
    if (!ctx) throw new Error('Mask unavailable')
    ctx.filter = `blur(${layer.feather * width}px)`; ctx.fillStyle = '#fff'; ctx.beginPath()
    layer.polygon.forEach(([x, y], i) => i ? ctx.lineTo(x * width, y * height) : ctx.moveTo(x * width, y * height))
    ctx.closePath(); ctx.fill(); ctx.filter = 'none'; ctx.globalCompositeOperation = 'destination-out'
    spec.protectedAreas.forEach(([a, b, c, d]) => ctx.fillRect(Math.floor(a * width), Math.floor(b * height), Math.ceil(c * width) - Math.floor(a * width), Math.ceil(d * height) - Math.floor(b * height)))
    // Bound rasterization to the feathered region; transparent full-page quads still
    // execute the expensive fragment shader, especially on software WebGL devices.
    const padX = layer.feather * 3 + 2 / width, padY = padX * width / height
    const left = Math.max(0, Math.min(...layer.polygon.map(p => p[0])) - padX)
    const right = Math.min(1, Math.max(...layer.polygon.map(p => p[0])) + padX)
    const top = Math.max(0, Math.min(...layer.polygon.map(p => p[1])) - padY)
    const bottom = Math.min(1, Math.max(...layer.polygon.map(p => p[1])) + padY)
    const geometry = new PlaneGeometry((right - left) * 2, (bottom - top) * 2)
    geometry.translate(left + right - 1, 1 - top - bottom, 0)
    const maskTexture = new CanvasTexture(mask)
    const material = new ShaderMaterial({
      transparent: true, depthTest: false, depthWrite: false,
      uniforms: { artwork: { value: texture }, region: { value: maskTexture }, progress: { value: 0 }, amplitude: { value: layer.amplitude }, cycles: { value: layer.cycles }, water: { value: layer.kind === 'water' ? 1 : 0 }, warmth: { value: layer.kind === 'warmth' ? 1 : 0 } },
      vertexShader: 'varying vec2 uvArt; void main(){ uvArt=(position.xy+1.)*.5; gl_Position=vec4(position.xy,0.,1.); }',
      fragmentShader: `precision highp float;
        varying vec2 uvArt;
        uniform sampler2D artwork, region;
        uniform float progress, cycles, water, warmth;
        uniform vec2 amplitude;
        void main(){
          float e=pow(sin(3.14159265359*progress),2.);
          float row=1.-uvArt.y, phase=progress*6.28318530718*cycles;
          ${protection}
          vec2 delta=amplitude*vec2(sin(row*mix(9.,52.,water)+phase),-cos(row*15.+phase))*e;
          vec4 color=texture2D(artwork,clamp(uvArt+delta,vec2(0.),vec2(1.)));
          color.rgb*=1.+warmth*e*(.10+.06*sin(progress*34.557519));
          gl_FragColor=vec4(color.rgb,texture2D(region,uvArt).a*min(1.,e*5.));
          #include <colorspace_fragment>
        }`,
    })
    scene.add(new Mesh(geometry, material))
    return { material, maskTexture, mask, geometry }
  })
  const times: number[] = []
  let disposed = false
  return {
    draw(progress: number) {
      if (disposed || renderer.getContext().isContextLost()) return
      const start = performance.now()
      layers.forEach(({ material }) => { material.uniforms.progress!.value = progress })
      renderer.clear()
      if (motionEnvelope(progress)) renderer.render(scene, camera)
      times.push(performance.now() - start)
    },
    metrics(): MotionPlaybackMetrics {
      const sorted = [...times].sort((a, b) => a - b)
      // CPU submission only. GPU execution and driver allocation are not measured here.
      return { frames: times.length, meanRenderMs: times.reduce((sum, n) => sum + n, 0) / (times.length || 1), p95RenderMs: sorted[Math.max(0, Math.ceil(sorted.length * .95) - 1)] ?? 0, maxRenderMs: sorted.at(-1) ?? 0, canvasBytes: width * height * 4 * (2 + layers.length), renderWidth: width, renderHeight: height }
    },
    dispose() {
      if (disposed) return
      disposed = true
      renderer.clear(); texture.dispose()
      layers.forEach(({ material, maskTexture, mask, geometry }) => { material.dispose(); geometry.dispose(); maskTexture.dispose(); mask.width = 1; mask.height = 1 })
      renderer.dispose(); output.width = 1; output.height = 1
    },
  }
}

export function playSceneMotion(image: HTMLImageElement, output: HTMLCanvasElement, spec: IllustrationMotionSpec, complete: (metrics: MotionPlaybackMetrics) => void) {
  const renderer = createGpuMotionRenderer(image, output, spec)
  let frame = 0, start: number | undefined
  const stop = () => { cancelAnimationFrame(frame); output.removeEventListener('webglcontextlost', lost); renderer.dispose() }
  const lost = (event: Event) => { event.preventDefault(); const metrics = renderer.metrics(); stop(); complete(metrics) }
  output.addEventListener('webglcontextlost', lost)
  const tick = (now: number) => {
    start ??= now
    const p = Math.min(1, (now - start) / spec.durationMs)
    renderer.draw(p)
    if (p < 1) frame = requestAnimationFrame(tick)
    else { const metrics = renderer.metrics(); stop(); complete(metrics) }
  }
  frame = requestAnimationFrame(tick)
  return stop
}
