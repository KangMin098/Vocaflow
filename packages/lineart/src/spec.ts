// packages/lineart/src/spec.ts
// 책 · 장마다 하나 있는 장면 스펙의 타입. 저장: book_lineart_specs.spec(jsonb). 검증: schema.ts(zod) · spec.schema.json.
// 스펙의 줄(line)은 본문 문장을 복사하지 않는다 — DB 문장 인덱스(sentence_offsets 의 순번)만 가리킨다.
import type { ActorId, ActorVerb, PoseId, SetId, StageVerb } from './registry'

export type Cam = { x: number; y: number; z: number }

/** [배우, 동사, 값, 지연초, 도착 뒤 자세] — 원본 프로토타입의 do 튜플 그대로 */
export type ActorAction = [who: ActorId, verb: ActorVerb, val?: number | string | boolean, delay?: number, after?: PoseId]
export type StageAction = [who: '@', verb: StageVerb, val: number, delay?: number]
export type Action = ActorAction | StageAction

export type ActorInit = {
  /** 장면 좌표 x(세트 판 0–960, 화면 밖 등장은 음수 · 960 초과) */
  x: number
  dir?: 1 | -1
  pose?: PoseId
  /** 사람: 시험관 · 짐말: 사람을 태움 · 마차: 승객 */
  holding?: boolean
  /** 처음에 안 보임 — appear 로 나타난다 */
  hidden?: boolean
}

export type SceneSpec = {
  /** 그림 아래 캡션(장소 · 때) */
  title: string
  set: SetId
  /** 하루 중 때 τ ∈ [0,1): 0 자정 · 0.25 새벽 · 0.5 정오 · 0.75 해질녘 */
  tau: number
  cam?: Cam
  actors: Partial<Record<ActorId, ActorInit>>
}

export type LineSpec = {
  /** DB 문장 인덱스 — v_text_content.sentence_offsets 의 순번(0-based). 줄마다 엄격히 증가 */
  sentence: number
  /** 그 문장 첫머리 몇 낱말 — 본문이 바뀌어 인덱스가 어긋나면 해석기가 이 줄을 거부한다 */
  anchor?: string
  /** 장면 이름(scenes 의 키) */
  s: string
  do?: Action[]
  cam?: Cam
  tau?: number
}

export type LineArtSpec = {
  version: 1
  /** 사람이 읽는 출처 표시 */
  book?: string
  /** 이 스펙이 맞춘 장 본문의 sha256 — 본문이 바뀌면 줄 매핑을 믿지 않는다 */
  content_hash?: string
  scenes: Record<string, SceneSpec>
  lines: LineSpec[]
}

export const DEFAULT_CAM: Cam = { x: 480, y: 240, z: 1 }
