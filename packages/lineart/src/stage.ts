// packages/lineart/src/stage.ts
// 라인아트 무대 — 컨테이너에 SVG 하나를 세우고, 줄 번호를 받으면 장면 · 배우 · 카메라를 그 줄로 옮긴다.
//
//   const stage = createLineArtStage(container, spec, { aspect: '4:3' })
//   stage.setLine(3, { playing: true })            // 순차 진행(동작 애니메이션 · 장면 전환 페이드)
//   stage.setLine(9, { playing: false })           // 건너뛰기(장면을 다시 세우고 앞선 같은 장면 줄을 즉시 재적용)
//   stage.setLine(9, { playing: false, instant: true })  // 끝 상태로 즉시
//   stage.pause(); stage.resume(); stage.destroy()
//
// 무엇을 할지는 director.planLine 이 정하고(순수 · 단위 테스트), 여기서는 그 계획을 그림에 적용만 한다.
// 시계: requestAnimationFrame 의 프레임 간격을 누적한 시뮬레이션 시간 T. 멈추면 T 도 멈춘다 — 대기 중 동작이 밀리지 않는다.
// still(모션 감소): rAF 를 아예 돌리지 않고, 줄마다 끝 상태를 몇십 프레임 미리 계산해 정지 그림 한 장만 남긴다.
import { el, f, inkDefs } from './lib/ink'
import { applyPalette, palette, rgb } from './lib/daynight'
import { ease, pointerWind } from './lib/motion'
import { SETS, GROUND, type Layers, type SetLive } from './assets/sets'
import { createHorse, createMan, type Actor } from './assets/figures'
import { faceEachOther, planLine, type LinePlan, type SetLineOptions } from './director'
import { isHorse, SCENE_H, SCENE_W, type ManId, type HorseId } from './registry'
import type { Action, ActorInit, Cam, LineArtSpec } from './spec'

export type StageOptions = {
  /** 그림 비율. 지금은 4:3 만(보이는 폭 640 × 480) */
  aspect?: '4:3'
  /** 정지 그림 모드(prefers-reduced-motion) — rAF 없음 */
  still?: boolean
  /** SVG 안 id 접두어(한 화면에 무대가 둘이면 바꾼다) */
  idPrefix?: string
  /** 줄이 바뀔 때(장면 캡션 갱신용) */
  onLine?: (info: { line: number; scene: string; title: string }) => void
  /** 테스트 · 디버그용 프레임 함수 주입 — 기본은 window.requestAnimationFrame */
  requestFrame?: (cb: (now: number) => void) => number
  cancelFrame?: (id: number) => void
  now?: () => number
}

export interface LineArtStage {
  setLine(lineIndex: number, opts: SetLineOptions): void
  pause(): void
  resume(): void
  destroy(): void
  /** 시뮬레이션 시간을 정확히 진행(헤드리스 확인 · 프레임 캡처). 루프와 무관 */
  step(seconds: number): void
  readonly line: number
  readonly scene: string | null
  readonly running: boolean
  readonly svg: SVGSVGElement
}

const FADE_MS = 600
const CAM_SECONDS = 1.4

export function createLineArtStage(container: HTMLElement, spec: LineArtSpec, opts: StageOptions = {}): LineArtStage {
  const VW = (SCENE_H * 4) / 3 // aspect 4:3
  const W = SCENE_W, H = SCENE_H
  const prefix = opts.idPrefix ?? 'la'
  const still = opts.still === true
  const raf = opts.requestFrame ?? ((cb: (now: number) => void) => window.requestAnimationFrame(cb))
  const caf = opts.cancelFrame ?? ((id: number) => window.cancelAnimationFrame(id))
  const now = opts.now ?? (() => performance.now())

  const svg = el('svg', { viewBox: `${(W - VW) / 2} 0 ${VW} ${H}`, role: 'img', 'aria-label': '라인아트 그림', preserveAspectRatio: 'xMidYMid meet' })
  svg.dataset.lineartStage = ''
  svg.style.display = 'block'
  svg.style.width = '100%'
  svg.style.height = '100%'
  svg.style.transition = `opacity ${FADE_MS}ms ease`
  const css = el('style', {}, svg)
  css.textContent = 'svg[data-lineart-stage] .pp{fill:var(--paper)}'
  const ink = inkDefs(svg, prefix)
  const defs = ink.defs
  const skyG = el('linearGradient', { id: `${prefix}-sky`, x1: 0, y1: 0, x2: 0, y2: 1 }, defs)
  const sTop = el('stop', { offset: 0 }, skyG), sBot = el('stop', { offset: 1 }, skyG)
  el('rect', { x: -200, y: -200, width: W + 400, height: H + 400, fill: `url(#${prefix}-sky)` }, svg)
  const cam = el('g', {}, svg)
  const skyL = el('g', {}, cam)
  const sceneG = el('g', { filter: ink.filter }, cam)
  let glowL: SVGGElement | null = null
  let L: Layers & { walkers: Element } = freshLayers()
  container.appendChild(svg)
  const wind = pointerWind(svg, 0.25)

  function freshLayers(): Layers & { walkers: Element } {
    skyL.replaceChildren(); sceneG.replaceChildren()
    if (glowL) glowL.remove()
    glowL = el('g', { style: 'mix-blend-mode:screen;pointer-events:none' }, cam)
    const mk = (p: Element, a: Record<string, string> = {}) => el('g', a, p)
    return { defs, sky: mk(skyL), far: mk(sceneG), back: mk(sceneG), houses: mk(sceneG), front: mk(sceneG), fog: mk(sceneG, { style: 'pointer-events:none' }), walkers: mk(sceneG), glow: glowL }
  }

  const S = {
    scene: null as string | null,
    set: null as SetLive | null,
    actors: {} as Record<string, Actor>,
    line: -1,
    lights: 0,
    tau: 0.31,
    tauTo: 0.31,
    cam: { x: W / 2, y: H / 2, z: 1 } as Cam,
    camFrom: null as Cam | null,
    camTo: null as Cam | null,
    camT0: 0,
    queue: [] as Array<{ a: Action; at: number }>,
  }
  let T = 0
  let frameId = 0
  let running = false
  let prev = 0
  let destroyed = false
  let fadeTimer: ReturnType<typeof setTimeout> | null = null

  function enterScene(name: string) {
    const sc = spec.scenes[name]
    L = freshLayers()
    S.scene = name; S.lights = 0; S.tau = S.tauTo = sc.tau; S.queue = []
    S.set = SETS[sc.set](L)
    S.actors = {}
    for (const [id, a] of Object.entries(sc.actors) as Array<[string, ActorInit]>) {
      const m = isHorse(id)
        ? createHorse(L.walkers, id as HorseId, { x: a.x, dir: a.dir, y: GROUND, holding: a.holding })
        : createMan(L.walkers, id as ManId, { x: a.x, dir: a.dir, pose: a.pose ?? 'stand', y: GROUND })
      if (a.holding) m.holding = true
      if (a.hidden) m.g.style.opacity = '0'
      S.actors[id] = m
    }
    S.cam = { ...(sc.cam ?? { x: W / 2, y: H / 2, z: 1 }) }; S.camTo = null
    svg.setAttribute('aria-label', `라인아트 그림 — ${sc.title}`)
  }

  function act(a: Action, instant: boolean) {
    const [who, verb, val] = a
    if (who === '@') { if (verb === 'lights') S.lights = Number(val); return }
    const m = S.actors[who]
    if (!m) return
    const after = a[4]
    switch (verb) {
      case 'walk': if (instant) m.snapTo(Number(val), after); else m.walkTo(Number(val), after); break
      case 'pose': m.pose = val as typeof m.pose; break
      case 'face': m.face(Number(val) < 0 ? -1 : 1); break
      case 'hold': m.holding = val === true; break
      case 'jump': if (!instant) m.jump(T); break
      case 'tip': if (!instant) m.tipT = T; break
      case 'vanish': m.g.style.transition = instant ? '' : 'opacity .8s'; m.g.style.opacity = '0'; break
      case 'appear': m.g.style.transition = instant ? '' : 'opacity .8s'; m.g.style.opacity = '1'; break
      default: break
    }
  }

  function faceEach() {
    const turns = faceEachOther(Object.values(S.actors).map((m) => ({ id: m.id, x: m.x, dir: m.dir, moving: m.target !== null, visible: m.g.style.opacity !== '0' })), W)
    turns.forEach((dir, id) => { const m = S.actors[id]; if (m) m.dir = dir })
  }

  function flushQueue() {
    const pending = S.queue
    S.queue = []
    for (const q of pending) act(q.a, true)
  }

  function execute(plan: LinePlan) {
    if (plan.reenter) {
      enterScene(plan.scene)
      for (const a of plan.replay) act(a, true)
      S.cam = { ...plan.baseCam }
      S.tau = S.tauTo = plan.baseTau
      faceEach()
    } else {
      flushQueue()
    }
    S.line = plan.line
    if (plan.instant) {
      for (const q of plan.queue) act(q.action, true)
      S.cam = { ...plan.camTo }; S.camTo = null
      if (plan.tauTo !== null) S.tau = S.tauTo = plan.tauTo
      faceEach()
    } else {
      S.queue = plan.queue.map((q) => ({ a: q.action, at: T + q.delay }))
      S.camFrom = { ...S.cam }; S.camTo = plan.camTo; S.camT0 = T
      if (plan.tauTo !== null) S.tauTo = plan.tauTo
    }
    svg.dataset.line = String(plan.line)
    svg.dataset.scene = plan.scene
    opts.onLine?.({ line: plan.line, scene: plan.scene, title: spec.scenes[plan.scene]?.title ?? '' })
    if (still) settle()
  }

  function frame(dt: number) {
    T += dt
    wind.step(T)
    if (S.queue.length) S.queue = S.queue.filter((q) => { if (T >= q.at) { act(q.a, false); return false } return true })
    S.tau += (S.tauTo - S.tau) * Math.min(1, dt * 0.6)
    const P = palette(S.tau)
    applyPalette(svg, P)
    sTop.setAttribute('stop-color', rgb(P.top)); sBot.setAttribute('stop-color', rgb(P.bottom))
    if (S.camTo && S.camFrom) {
      const k = Math.min(1, (T - S.camT0) / CAM_SECONDS), e = ease(k), A = S.camFrom, B = S.camTo
      S.cam = { x: A.x + (B.x - A.x) * e, y: A.y + (B.y - A.y) * e, z: A.z + (B.z - A.z) * e }
      if (k >= 1) S.camTo = null
    }
    const c = S.cam, hw = VW / 2 / c.z, hh = H / 2 / c.z
    const cx = Math.min(W - hw, Math.max(hw, c.x)), cy = Math.min(H - hh, Math.max(hh, c.y))
    cam.setAttribute('transform', `translate(${W / 2} ${H / 2}) scale(${f(c.z)}) translate(${f(-cx)} ${f(-cy)})`)
    if (S.set) S.set.update(T, dt, P, wind.value, S)
    let stopped = false
    for (const m of Object.values(S.actors)) { const was = m.target; m.draw(T, dt, P, wind.value); if (was !== null && m.target === null) stopped = true }
    if (stopped) faceEach()
  }

  /** 정지 그림 — 스프링 · 창 불빛이 가라앉을 만큼(1.5초) 미리 계산 */
  function settle() {
    for (let i = 0; i < 90; i++) frame(1 / 60)
  }

  function tick(t: number) {
    if (!running) return
    const dt = Math.min(0.05, Math.max(0, (t - prev) / 1000))
    prev = t
    frame(dt || 1 / 60)
    frameId = raf(tick)
  }

  const stage: LineArtStage = {
    setLine(lineIndex, o) {
      if (destroyed || spec.lines.length === 0) return
      const options: SetLineOptions = still ? { ...o, instant: true } : o
      if (fadeTimer !== null) { clearTimeout(fadeTimer); fadeTimer = null; svg.style.opacity = '1' }
      const plan = planLine(spec, { scene: S.scene, line: S.line }, lineIndex, options)
      if (plan.fade) {
        svg.style.opacity = '0'
        fadeTimer = setTimeout(() => {
          fadeTimer = null
          if (destroyed) return
          execute(plan)
          svg.style.opacity = '1'
        }, FADE_MS)
        return
      }
      execute(plan)
    },
    pause() {
      if (!running) return
      running = false
      caf(frameId)
    },
    resume() {
      if (destroyed || still || running) return
      running = true
      prev = now()
      frameId = raf(tick)
    },
    destroy() {
      destroyed = true
      stage.pause()
      if (fadeTimer !== null) clearTimeout(fadeTimer)
      svg.remove()
    },
    step(seconds) {
      for (let i = 0, n = Math.round(seconds * 60); i < n; i++) frame(1 / 60)
    },
    get line() { return S.line },
    get scene() { return S.scene },
    get running() { return running },
    svg,
  }
  if (still) frame(1 / 60)
  return stage
}
