// apps/web/src/lib/play-world/scene-core.d.mts
// scene-core.mjs 의 타입(구현은 node 검사기와 함께 쓰려고 순수 JS 로 둔다).

export type SlotDef = { host: string; rel: string; xy: [number, number]; accepts: string[]; phrase: string; clip?: string }
export type ThingDef = { id: string; word: string; at: string; fixed?: boolean; can?: string[]; owner?: string; front_cut?: number }
export type Task = { say: string; goal: Record<string, string>; mode?: 'make'; tiles?: string[] }
export type Scene = {
  scene: string
  rev?: number
  set: string
  palette?: string
  camera: { mode: string; az: number; el: number; render: [number, number]; fov_deg: number }
  places: Record<string, { xy: [number, number] }>
  pip: { at: string; clip?: string }
  things: ThingDef[]
  slots: Record<string, SlotDef>
  tasks: Task[]
  narrate: { moved: string }
}
export type State = Record<string, string>
export type Meaning = { thing: string; rel: string; place: string }

export function parseSay(say: string): Meaning | null
export function slotForMeaning(scene: Scene, meaning: Meaning): string | null
export function thingWord(scene: Scene, id: string): string | null
export function checkScene(scene: Scene, setHosts?: string[]): string[]
export function initialState(scene: Scene): State
export function judge(task: Task, state: State): boolean
export function narrate(scene: Scene, thing: string, slot: string): string
export function canPlace(scene: Scene, state: State, thing: string, slot: string): boolean
export function nearestSlot(scene: Scene, state: State, thing: string, points: Record<string, [number, number]>, p: [number, number], radius: number): string | null
export function drop(scene: Scene, state: State, thing: string, slot: string | null): { state: State; said: string | null; moved: boolean }
export function checkBundle(bundle: unknown): string[]
