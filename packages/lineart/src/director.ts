// packages/lineart/src/director.ts
// 줄 이동 계획 — DOM 없는 순수 함수. 무대(stage.ts)는 이 계획대로 그림을 움직이기만 한다.
//
// 원본 프로토타입 gotoLine(i, play, force) 의 규칙을 그대로 옮겼다:
//  · 장면이 바뀌거나, 뒤로 가거나, force 면 장면을 새로 세우고(reenter)
//    같은 장면의 앞선 줄 동작을 **즉시** 다시 적용한다(replay) — 카메라 · 때(τ)도 마지막 값으로.
//  · 그다음 현재 줄 동작을 지연과 함께 대기열에 올리고, 카메라를 1.4초에 걸쳐 옮긴다.
//  · 재생 중 다음 줄로 넘어가며 장면이 바뀌면 600ms 페이드(프로토타입 advance()).
// 추가 규칙(원본에 없던 구멍):
//  · 한 줄 이상 건너뛰는 전진(i > line+1)도 reenter — 건너뛴 줄의 동작이 빠지지 않는다.
import { DEFAULT_CAM, type Action, type ActorInit, type Cam, type LineArtSpec } from './spec'
import type { PoseId } from './registry'

export type StagePos = { scene: string | null; line: number }

export type SetLineOptions = {
  /** 낭독이 진행 중인가 — 진행 중 순차 전진에서만 장면 전환 페이드를 쓴다 */
  playing: boolean
  /** 동작을 지연 없이 끝 상태로 즉시 적용(모션 감소 · 정지 그림) */
  instant?: boolean
  /** 같은 줄이어도 장면을 새로 세운다(문장 클릭 = 그 줄을 처음부터 다시) */
  force?: boolean
}

export type LinePlan = {
  line: number
  scene: string
  reenter: boolean
  fade: boolean
  /** reenter 뒤 즉시 적용할 앞선 같은 장면 줄의 동작(순서대로) */
  replay: Action[]
  /** replay 뒤 카메라 · 때 */
  baseCam: Cam
  baseTau: number
  /** 이 줄의 동작과 지연(초). instant 면 지연은 0 이고 무대가 즉시 적용한다 */
  queue: Array<{ action: Action; delay: number }>
  camTo: Cam
  /** 옮겨 갈 때(τ). null = 지금 값 유지 */
  tauTo: number | null
  instant: boolean
}

export function clampLine(spec: LineArtSpec, i: number): number {
  if (!Number.isFinite(i)) return 0
  return Math.max(0, Math.min(spec.lines.length - 1, Math.trunc(i)))
}

export function planLine(spec: LineArtSpec, from: StagePos, target: number, opts: SetLineOptions): LinePlan {
  const i = clampLine(spec, target)
  const ln = spec.lines[i]
  const sc = spec.scenes[ln.s]
  const instant = opts.instant === true
  const sequential = from.scene === ln.s && i === from.line + 1
  const reenter = opts.force === true || !sequential
  const fade = !instant && opts.playing && from.scene !== null && from.scene !== ln.s && i === from.line + 1

  const replay: Action[] = []
  let baseCam: Cam = { ...(sc.cam ?? DEFAULT_CAM) }
  let baseTau = sc.tau
  if (reenter) {
    for (let k = 0; k < i; k++) {
      const prev = spec.lines[k]
      if (prev.s !== ln.s) continue
      for (const a of prev.do ?? []) replay.push(a)
      if (prev.cam) baseCam = { ...prev.cam }
      if (prev.tau !== undefined) baseTau = prev.tau
    }
  }
  const queue = (ln.do ?? []).map((action) => ({ action, delay: instant ? 0 : Math.max(0, Number(action[3] ?? 0)) }))
  const camTo = { ...(ln.cam ?? sc.cam ?? DEFAULT_CAM) }
  const tauTo = ln.tau ?? (reenter ? baseTau : null)
  return { line: i, scene: ln.s, reenter, fade, replay, baseCam, baseTau, queue, camTo, tauTo, instant }
}

/**
 * 줄 i 의 장면 · 캡션. 무대가 없을 때(정지 상태 · 서버) 캡션만 필요할 때 쓴다.
 */
export function sceneOfLine(spec: LineArtSpec, i: number): { scene: string; title: string } {
  const ln = spec.lines[clampLine(spec, i)]
  return { scene: ln.s, title: spec.scenes[ln.s]?.title ?? '' }
}

// ───────────────────────────────────────────────────────────── 논리 상태(그림 없는 배우 모형)
// 무대의 즉시 적용과 같은 규칙. 테스트가 「차례로 넘긴 끝 상태 = 바로 건너뛴 상태」를 확인하는 데 쓴다.

export type ActorModel = { x: number; dir: 1 | -1; pose: PoseId; holding: boolean; visible: boolean }
export type SceneModel = { scene: string; actors: Record<string, ActorModel>; lights: number; cam: Cam; tau: number }

export function enterSceneModel(spec: LineArtSpec, scene: string): SceneModel {
  const sc = spec.scenes[scene]
  const actors: Record<string, ActorModel> = {}
  for (const [id, a] of Object.entries(sc.actors) as Array<[string, ActorInit]>) {
    actors[id] = { x: a.x, dir: a.dir ?? 1, pose: a.pose ?? 'stand', holding: a.holding === true, visible: a.hidden !== true }
  }
  return { scene, actors, lights: 0, cam: { ...(sc.cam ?? DEFAULT_CAM) }, tau: sc.tau }
}

/** 동작 하나를 끝 상태로 적용(즉시 모드) — jump · tip 은 끝 상태가 없어 무시 */
export function applyInstant(m: SceneModel, a: Action): void {
  const [who, verb, val] = a
  if (who === '@') {
    if (verb === 'lights') m.lights = Number(val)
    return
  }
  const actor = m.actors[who]
  if (!actor) return
  switch (verb) {
    case 'walk':
      actor.x = Number(val)
      if (a[4]) actor.pose = a[4]
      break
    case 'pose':
      actor.pose = val as PoseId
      break
    case 'face':
      actor.dir = Number(val) < 0 ? -1 : 1
      break
    case 'hold':
      actor.holding = val === true
      break
    case 'vanish':
      actor.visible = false
      break
    case 'appear':
      actor.visible = true
      break
    default:
      break
  }
}

/**
 * 가까운 상대 쪽으로 돌아서기(원본 faceEachOther) — 움직이는 중 · 안 보임 · 화면 밖은 그대로.
 * 반환: 방향이 바뀐 배우 id → 새 방향
 */
export function faceEachOther(actors: Array<{ id: string; x: number; dir: 1 | -1; moving: boolean; visible: boolean }>, sceneW = 960): Map<string, 1 | -1> {
  const out = new Map<string, 1 | -1>()
  for (const a of actors) {
    if (a.moving || !a.visible) continue
    let near: (typeof actors)[number] | null = null
    let d = Infinity
    for (const o of actors) {
      if (o.id === a.id || !o.visible) continue
      const dd = Math.abs(o.x - a.x)
      if (dd < d) { d = dd; near = o }
    }
    if (near && d < 170 && d > 2 && a.x > 0 && a.x < sceneW) {
      const dir: 1 | -1 = near.x > a.x ? 1 : -1
      if (dir !== a.dir) out.set(a.id, dir)
    }
  }
  return out
}

/** 계획 하나를 모형에 적용 — reenter 면 장면을 새로 세우고 replay 후 대기열까지 끝 상태로 */
export function applyPlanToModel(spec: LineArtSpec, m: SceneModel | null, plan: LinePlan): SceneModel {
  let model = m
  if (plan.reenter || !model || model.scene !== plan.scene) {
    model = enterSceneModel(spec, plan.scene)
    for (const a of plan.replay) applyInstant(model, a)
    model.cam = { ...plan.baseCam }
    model.tau = plan.baseTau
  }
  for (const q of plan.queue) applyInstant(model, q.action)
  model.cam = { ...plan.camTo }
  if (plan.tauTo !== null) model.tau = plan.tauTo
  return model
}

/** 장면 시작부터 줄 i 까지 즉시 적용한 끝 상태 */
export function modelAt(spec: LineArtSpec, i: number): SceneModel {
  const plan = planLine(spec, { scene: null, line: -1 }, i, { playing: false, instant: true, force: true })
  return applyPlanToModel(spec, null, plan)
}
