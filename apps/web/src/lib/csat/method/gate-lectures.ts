// apps/web/src/lib/csat/method/gate-lectures.ts
//
// **유형 관문 강의 · 대문 강의 읽기.** 새 강의 두 벌(2026-12-23 검수 세션)의 꼴과 읽는 함수만 둔다 — 문장은 JSON 에 있다.
//   · 유형 관문(`gate-lectures.json` · 26유형): 그 유형의 첫 문항 앞 20~30초. 큐 넷(myth → made → walk → judge)과 made 뒤 두 갈래 물음 하나.
//     판단 전 화면이므로 takeaway · lure_questions 의 말을 쓰지 않는다(검사 `scripts/csat/gate-lecture/check.py`).
//   · 대문(`entry-lecture.json`): `GateFilm` 의 장면 이름(pile · sort · R1~R4 · rest)에 큐 하나씩.
// 큐의 꼴은 문항 강의와 같다({ r, t, p, s[] }) — `FragmentPlayer` 에 그대로 넘길 수 있다.
import entryRaw from './entry-lecture.json'
import gatesRaw from './gate-lectures.json'

export type GateBeat = 'myth' | 'made' | 'walk' | 'judge'
export interface GateCue {
  r: string
  /** 장면 이름 — 관문은 GateBeat, 대문은 필름 장면(pile · sort · R1~R4 · rest) */
  t: string
  /** 큐 뒤 쉼(ms) */
  p: number
  s: string[]
}
export interface GatePause {
  /** 이 큐 뒤에 묻는다(c2 = made 뒤) */
  after: string
  ask: 'pick-option'
  prompt: string
  options: string[]
  /** 맞는 갈래의 번호(0부터) */
  accept: number
}
export interface GateLecture {
  type: string
  spec: 'gate-v1'
  /** 이 유형의 뿌리(R1~R4) */
  root: string
  cues: GateCue[]
  pause: GatePause
}

const GATES = (gatesRaw as unknown as { gates: Record<string, GateLecture> }).gates

/** 유형 관문 강의 — 없는 유형이면 null(화면은 관문 없이 바로 문항으로 간다) */
export const getGateLecture = (typeId: string | null | undefined): GateLecture | null => (typeId ? (GATES[typeId] ?? null) : null)
export const GATE_LECTURE_TYPE_IDS: readonly string[] = Object.keys(GATES)

/** 대문 필름 강의 — 장면 이름으로 큐를 찾는다 */
export const ENTRY_CUES = (entryRaw as unknown as { cues: GateCue[] }).cues
export const entryCueOf = (scene: string): GateCue | null => ENTRY_CUES.find((c) => c.t === scene) ?? null
