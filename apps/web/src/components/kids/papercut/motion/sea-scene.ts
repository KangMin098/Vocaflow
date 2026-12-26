// apps/web/src/components/kids/papercut/motion/sea-scene.ts
// 바다 지도 장면(정본 §3.2 바다 · 그림 보완 지시 §3) — PixiStage 가 부른다. 좌표는 그림 기준 %.
// 층: 펼친 책 바다 그림(물빛 화소만 물결 셰이더) → 구름 그림자(부드러운 타원이 천천히 흐른다).
// 섬·구름·배·집은 DOM(누름 층)에 그대로 있다 — 장면 층은 물과 그림자만 맡는다(두 층이 같은 그림 좌표).
// 시차: 깊이 추정 도구 없이 손으로 정한 두 단(물 1 · 그림자 1.4) — 화면 폭 1.5% 이내.
import type { Sprite, Texture } from 'pixi.js'
import { ambientScale, seeded, Spring, SPRINGS, type Feature } from './core'
import { WATER_FRAG } from './island-scene'
import type { SceneContext, SceneHandle } from './PixiStage'

export type SeaSceneInput = {
  bg: string
  listening: () => boolean
  /** 등대 불빛 자리(그림 %) — 있으면 빛줄기 둘이 천천히 돈다(3차 지시 §4 늘 움직임) */
  beam?: { x: number; y: number }
}

export async function buildSeaScene(ctx: SceneContext, input: SeaSceneInput): Promise<SceneHandle> {
  const { PIXI, root, size, reduced } = ctx
  await PIXI.Assets.load([input.bg])
  const tex = PIXI.Assets.get<Texture>(input.bg)
  const rnd = seeded(23)
  const off = new Set<Feature>()
  const ambient: string[] = []

  const bg: Sprite = new PIXI.Sprite(tex)
  root.addChild(bg)
  const water = PIXI.Filter.from({
    gl: { vertex: PIXI.defaultFilterVert, fragment: WATER_FRAG, name: 'pc-sea-water' },
    resources: { waterUniforms: { uTime: { value: 0, type: 'f32' }, uAmount: { value: reduced ? 0 : 1, type: 'f32' } } },
  })
  water.resolution = 0.6
  bg.filters = [water]
  if (!reduced) ambient.push('water-shader')

  // 구름 그림자 — 흐린 타원 넷이 왼쪽 → 오른쪽으로 천천히(바다 위만 지나가게 위 15%는 비운다)
  // 흐림은 처음 한 번만 그림에 구워 넣는다(프레임마다 흐림 필터를 돌리지 않는다 — 느린 기기에서 바다 프레임이 떨어졌다).
  const shadowTex = (() => {
    const g = new PIXI.Graphics()
    for (let i = 0; i < 6; i++) g.ellipse((i - 2.5) * 18, Math.sin(i) * 8, 46 - Math.abs(i - 2.5) * 6, 26).fill({ color: 0x1d3c52, alpha: 0.18 })
    const blur = new PIXI.BlurFilter({ strength: 18, quality: 2 })
    g.filters = [blur]
    const t = ctx.app.renderer.generateTexture({ target: g, resolution: 1, frame: new PIXI.Rectangle(-120, -80, 240, 160) })
    g.destroy(); blur.destroy()
    return t
  })()
  const shadows = Array.from({ length: 4 }, (_, i) => {
    const s = new PIXI.Sprite(shadowTex)
    s.anchor.set(0.5)
    s.alpha = 0.7
    root.addChild(s)
    return { s, x: rnd() * 100, y: 25 + i * 17 + rnd() * 8, speed: 0.6 + rnd() * 0.5, k: 1.6 + rnd() * 1.2 }
  })
  if (!reduced) ambient.push('cloud-shadows')

  // 등대 빛 — 따뜻한 빛 쐐기 둘(마주 보게)을 한 번 구워 두고 돌린다. 빛은 물건이 아니라 효과라 장면 층(캔버스)에 둔다.
  const beam = input.beam ? (() => {
    const g = new PIXI.Graphics()
    g.poly([0, 0, 220, -34, 220, 34]).fill({ color: 0xfff1b8, alpha: 0.32 })
    g.poly([0, 0, -220, -34, -220, 34]).fill({ color: 0xfff1b8, alpha: 0.32 })
    const blur = new PIXI.BlurFilter({ strength: 10, quality: 2 })
    g.filters = [blur]
    const t = ctx.app.renderer.generateTexture({ target: g, resolution: 1, frame: new PIXI.Rectangle(-240, -60, 480, 120) })
    g.destroy(); blur.destroy()
    const sp = new PIXI.Sprite(t)
    sp.anchor.set(0.5)
    sp.blendMode = 'add'
    root.addChild(sp)
    return { sp, t, at: input.beam }
  })() : null
  if (beam && !reduced) ambient.push('lighthouse-beam')
  if (beam) beam.sp.visible = !reduced

  const parallax = { x: new Spring(0, SPRINGS.follow), y: new Spring(0, SPRINGS.follow) }
  const rootEl = ctx.app.canvas.closest<HTMLElement>('.pc-root')
  let W = 1, H = 1
  const layout = (w: number, h: number) => { W = w; H = h; bg.width = w * 1.03; bg.height = h * 1.03 }
  const sz = size(); layout(sz.w, sz.h)

  return {
    urls: [input.bg],
    ambient,
    resize: layout,
    shed: f => { off.add(f); if (f === 'particles') for (const sh of shadows) sh.s.visible = false },
    probe: () => ({ ambientScale: ambientScale(input.listening(), reduced), particles: 0 }),
    tick: (dt, now) => {
      const amb = ambientScale(input.listening(), reduced)
      const u = (water.resources.waterUniforms as { uniforms: { uTime: number; uAmount: number } }).uniforms
      u.uTime = now
      u.uAmount = reduced ? 0 : 0.5 + 0.5 * amb
      const usePar = !off.has('parallax') && !reduced
      parallax.x.set(usePar ? parseFloat(rootEl?.style.getPropertyValue('--pc-px') ?? '') || 0 : 0)
      parallax.y.set(usePar ? parseFloat(rootEl?.style.getPropertyValue('--pc-py') ?? '') || 0 : 0)
      const px = parallax.x.step(dt), py = parallax.y.step(dt)
      const maxShift = W * 0.015
      bg.position.set(-W * 0.015 + px * maxShift * 0.6, -H * 0.015 + py * maxShift * 0.3)
      for (const sh of shadows) {
        if (!reduced) sh.x += sh.speed * dt * amb
        if (sh.x > 115) sh.x = -15
        sh.s.visible = !reduced && !off.has('particles')
        sh.s.scale.set((W / 900) * sh.k)
        sh.s.position.set((sh.x / 100) * W + px * maxShift, (sh.y / 100) * H + py * maxShift * 0.5)
      }
      if (beam && !reduced) {
        beam.sp.rotation = (now / 1000) * 0.55
        beam.sp.scale.set(W / 1400)
        beam.sp.position.set((beam.at.x / 100) * W + px * maxShift * 0.6, (beam.at.y / 100) * H + py * maxShift * 0.3)
      }
    },
    destroy: () => { shadowTex.destroy(true); beam?.t.destroy(true) },
  }
}
