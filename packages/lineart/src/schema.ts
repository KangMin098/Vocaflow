// packages/lineart/src/schema.ts
// 장면 스펙 검증 — zod 모양 검사 + 의미 검사(알 수 없는 배우 · 세트 · 동사 · 자세 거부, 장면에 없는 배우 거부, 문장 인덱스 증가).
// 서버(API · 시드 도구)에서만 쓴다. 무대 번들(index.ts)은 zod 를 끌어오지 않는다.
import { z } from 'zod'
import {
  ACTOR_IDS, ACTOR_VERBS, HORSE_VERBS, POSE_IDS, SET_IDS, STAGE_VERBS,
  isHorse, isMan, type ActorVerb,
} from './registry'
import type { LineArtSpec } from './spec'

/** 장면 좌표 범위 — 판(0–960) 밖 등장 · 퇴장 여유 포함 */
export const X_MIN = -400
export const X_MAX = 1400
export const MAX_DELAY = 12
export const MAX_LINES = 400
export const MAX_ACTIONS_PER_LINE = 12

const SCENE_KEY = /^[a-z][a-z0-9_-]{0,31}$/

const camSchema = z.object({
  x: z.number().min(X_MIN).max(X_MAX),
  y: z.number().min(0).max(480),
  z: z.number().min(0.5).max(4),
}).strict()

const actorInitSchema = z.object({
  x: z.number().min(X_MIN).max(X_MAX),
  dir: z.union([z.literal(1), z.literal(-1)]).optional(),
  pose: z.enum(POSE_IDS).optional(),
  holding: z.boolean().optional(),
  hidden: z.boolean().optional(),
}).strict()

const sceneSchema = z.object({
  title: z.string().trim().min(1).max(80),
  set: z.enum(SET_IDS),
  tau: z.number().min(0).max(1),
  cam: camSchema.optional(),
  actors: z.record(z.enum(ACTOR_IDS), actorInitSchema),
}).strict()

// 동작 튜플은 모양만 여기서 보고, 뜻은 아래 superRefine 에서 장면과 함께 본다(오류 문구를 사람이 읽을 수 있게)
const actionSchema = z.array(z.union([z.string(), z.number(), z.boolean()])).min(2).max(5)

const lineSchema = z.object({
  sentence: z.number().int().min(0),
  anchor: z.string().trim().min(1).max(80).optional(),
  s: z.string(),
  do: z.array(actionSchema).max(MAX_ACTIONS_PER_LINE).optional(),
  cam: camSchema.optional(),
  tau: z.number().min(0).max(1).optional(),
}).strict()

export const lineArtSpecSchema = z.object({
  version: z.literal(1),
  book: z.string().max(200).optional(),
  content_hash: z.string().regex(/^[0-9a-f]{64}$/).optional(),
  scenes: z.record(z.string().regex(SCENE_KEY), sceneSchema),
  lines: z.array(lineSchema).min(1).max(MAX_LINES),
}).strict().superRefine((spec, ctx) => {
  const issue = (path: (string | number)[], message: string) => ctx.addIssue({ code: z.ZodIssueCode.custom, path, message })
  let prevSentence = -1
  spec.lines.forEach((ln, i) => {
    if (ln.sentence <= prevSentence) issue(['lines', i, 'sentence'], `문장 인덱스는 줄마다 증가해야 한다(${prevSentence} 다음에 ${ln.sentence})`)
    prevSentence = Math.max(prevSentence, ln.sentence)
    const scene = spec.scenes[ln.s]
    if (!scene) { issue(['lines', i, 's'], `알 수 없는 장면: ${ln.s}`); return }
    ;(ln.do ?? []).forEach((a, k) => {
      const at = ['lines', i, 'do', k]
      const [who, verb, val, delay, after] = a
      if (delay !== undefined && (typeof delay !== 'number' || delay < 0 || delay > MAX_DELAY)) issue([...at, 3], `지연은 0–${MAX_DELAY}초 숫자`)
      if (who === '@') {
        if (!(STAGE_VERBS as readonly unknown[]).includes(verb)) { issue([...at, 1], `알 수 없는 무대 동사: ${String(verb)}`); return }
        if (typeof val !== 'number' || !Number.isInteger(val) || val < 0 || val > 3) issue([...at, 2], 'lights 값은 0–3 정수')
        if (after !== undefined) issue([...at, 4], '무대 동사는 도착 자세가 없다')
        return
      }
      if (typeof who !== 'string' || !(ACTOR_IDS as readonly string[]).includes(who)) { issue([...at, 0], `알 수 없는 배우: ${String(who)}`); return }
      if (!(who in scene.actors)) issue([...at, 0], `장면 ${ln.s} 에 없는 배우: ${who}`)
      if (typeof verb !== 'string' || !(ACTOR_VERBS as readonly string[]).includes(verb)) { issue([...at, 1], `알 수 없는 동사: ${String(verb)}`); return }
      if (isHorse(who) && !HORSE_VERBS.includes(verb as ActorVerb)) issue([...at, 1], `말(${who})은 ${verb} 를 못 한다`)
      switch (verb as ActorVerb) {
        case 'walk':
          if (typeof val !== 'number' || val < X_MIN || val > X_MAX) issue([...at, 2], `walk 값은 ${X_MIN}–${X_MAX} 장면 좌표`)
          break
        case 'pose':
          if (typeof val !== 'string' || !(POSE_IDS as readonly string[]).includes(val)) issue([...at, 2], `알 수 없는 자세: ${String(val)}`)
          break
        case 'face':
          if (val !== 1 && val !== -1) issue([...at, 2], 'face 값은 1 또는 -1')
          break
        case 'hold':
          if (typeof val !== 'boolean') issue([...at, 2], 'hold 값은 true/false')
          break
        default:
          break
      }
      if (after !== undefined) {
        if (verb !== 'walk') issue([...at, 4], '도착 자세는 walk 에만')
        else if (!isMan(who)) issue([...at, 4], '말은 자세가 없다')
        else if (typeof after !== 'string' || !(POSE_IDS as readonly string[]).includes(after)) issue([...at, 4], `알 수 없는 자세: ${String(after)}`)
      }
    })
  })
})

export type ValidationResult = { ok: true; spec: LineArtSpec } | { ok: false; errors: string[] }

/** 스펙 검증 — 통과하면 타입이 붙은 스펙, 아니면 「경로: 이유」 목록 */
export function validateSpec(input: unknown): ValidationResult {
  const r = lineArtSpecSchema.safeParse(input)
  if (r.success) return { ok: true, spec: r.data as unknown as LineArtSpec }
  return { ok: false, errors: r.error.issues.map((i) => `${i.path.join('.') || '(root)'}: ${i.message}`) }
}

export { buildJsonSchema } from './json-schema'
