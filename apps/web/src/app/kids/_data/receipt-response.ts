// apps/web/src/app/kids/_data/receipt-response.ts
/**
 * 활동 응답 영수증 한 곳(PLAY_MOTTO_DESIGN §1.1·§7.1). 온라인 저장(actions.ts)과 오프라인 재전송(offline-server.ts)이 같은 함수로 만든다.
 * - 정답(correct)·도움(assisted)·첫 응답만 근거라는 뜻은 그대로다. 여러 정답 틀(문장 틀 쓰기)은 그중 하나와 같으면 정답.
 * - independent = 클라이언트 값 AND !assisted. 모범을 먼저 주는 틀(MODEL_FIRST_KINDS)은 서버가 거짓으로 강제한다.
 * - unseen = 서버가 정한다(§1.2 「처음」= 과제가 처음): 낱말 과제는 같은 서울 날짜에 그 낱말을 먼저 만나지 않았으면 참(다른 날 만난 것은 상관없다),
 *   그림 낱말 산출은 같은 날의 낱말과 과제 둘 다 처음이어야 한다. 문장 과제는 그 문장을 만난 적 없으면 참,
 *   나머지 이야기·책·산출 과제는 과제·이야기가 처음일 때 참.
 *   이전 기록을 못 읽었거나 지금 날짜를 모르면 거짓(추측하지 않는다).
 * - stair = 코스가 속한 섬 번호(1~6). 섬 정보가 없으면 키를 넣지 않는다.
 * - heard = 말하기 틀(say-*)에서 기기 인식기가 첫 시도에 알아들었다(§7.3 확인의 1번 길). 스스로(independent)일 때만 참으로 남긴다.
 *   보호자 「들었어요」(2번 길)는 play_output_confirmations 에 따로 있다.
 * 이미 저장된 영수증은 바꾸지 않는다 — 새 키는 새로 쓰는 영수증에만 붙는다.
 */
import { activityWords, allowedActivityResponses, MODEL_FIRST_KINDS, type KidsActivity, type KidsAttempt, type KidsCourse } from '@/components/kids/contracts'
import type { Stair } from '@/lib/play-content/motto'
import { seoulDay } from '@/lib/play-content/growth'

export class ReceiptInputError extends Error {
  constructor() { super('Invalid activity receipt') }
}

const EXPOSURE_KINDS = new Set(['trace', 'repeat', 'book', 'picture-card', 'picture-match', 'word-bingo', 'chant'])
/** 이야기·산출 틀 — 낱말은 배운 것을 다시 쓰는 것이 정상이라, 재료는 이야기(소리)·과제 자체로 본다. */
const STORY_OR_OUTPUT_KINDS = new Set(['listen-story', 'read-alone', 'say-picture', 'say-frame', 'write-picture', 'write-frame'])

/** 문장 과제 — 재료는 문장 본문(또는 소리)이다. */
const SENTENCE_KINDS = new Set(['sentence-picture', 'sentence-build', 'sentence-blank'])
/** 스스로 말하기 틀 — 인식기 확인(heard)을 남긴다. */
const SAY_KINDS = new Set(['say-picture', 'say-frame'])

/**
 * 활동 하나의 재료 열쇠: 그림 낱말 산출은 과제 id와 「그날의 낱말」, 이야기·다른 산출 틀은 과제 id(+이야기 소리),
 * 문장 틀은 문장, 나머지는 「그날의 낱말」(서울 날짜 + 소문자 낱말).
 * day 는 그 응답의 서울 날짜(growth.seoulDay). 낱말 과제인데 day 가 없으면 열쇠를 낼 수 없어 null — 호출부가 unseen 을 거짓으로 둔다.
 */
export function activityMaterial(activity: KidsActivity, day?: number): string[] | null {
  if (activity.kind === 'say-picture' || activity.kind === 'write-picture') {
    if (day === undefined) return null
    return [`activity:${activity.id}`, `word:${day}:${activity.target.word.toLowerCase()}`]
  }
  if (STORY_OR_OUTPUT_KINDS.has(activity.kind)) {
    const keys = [`activity:${activity.id}`]
    if (activity.kind === 'listen-story') keys.push(`story:${activity.audio}`)
    if (activity.kind === 'read-alone') keys.push(`story:${activity.pages.map(page => page.audio).join('|')}`)
    return keys
  }
  if (SENTENCE_KINDS.has(activity.kind)) {
    const sentence = activity as Extract<KidsActivity, { kind: 'sentence-picture' | 'sentence-build' | 'sentence-blank' }>
    const text = 'text' in sentence && sentence.text ? sentence.text.trim().toLowerCase().replace(/\s+/g, ' ') : null
    return [text ? `sentence:${text}` : `sentence-audio:${sentence.audio}`]
  }
  const words = activityWords(activity).map(word => word.word.toLowerCase())
  if (!words.length) return [`activity:${activity.id}`]
  if (day === undefined) return null
  return [...new Set(words)].map(word => `word:${day}:${word}`)
}

export type PriorReceiptRow = { course_id: string; revision: string; activity_id: string; created_at?: string | null }
/** 이전 영수증을 읽을 열 — created_at 이 있어야 낱말 과제의 날짜를 안다. */
export const PRIOR_RECEIPT_COLUMNS = 'course_id,revision,activity_id,created_at'

/** 이전 영수증 행 → 그 아이가 이미 만난 재료. 코스를 못 찾은 행은 과제 id 만 더한다. 날짜가 없는 행의 낱말은 더하지 않는다(그 과제 id 는 더한다). */
export function seenMaterial(rows: readonly PriorReceiptRow[], courses: readonly KidsCourse[]): Set<string> {
  const byKey = new Map(courses.map(course => [`${course.id}:${course.revision}`, course]))
  const seen = new Set<string>()
  for (const row of rows) {
    seen.add(`activity:${row.activity_id}`)
    const activity = byKey.get(`${row.course_id}:${row.revision}`)?.activities.find(item => item.id === row.activity_id)
    const at = row.created_at ? new Date(row.created_at) : null
    const day = at && Number.isFinite(at.getTime()) ? seoulDay(at) : undefined
    if (activity) for (const key of activityMaterial(activity, day) ?? []) seen.add(key)
  }
  return seen
}

/** 누락된 코스·활동·날짜가 있으면 처음 만난 재료인지 확정할 수 없다. */
export function seenMaterialIfComplete(rows: readonly PriorReceiptRow[], courses: readonly KidsCourse[]): Set<string> | null {
  const byKey = new Map(courses.map(course => [`${course.id}:${course.revision}`, course]))
  for (const row of rows) {
    if (!row.created_at || !Number.isFinite(Date.parse(row.created_at))) return null
    if (!byKey.get(`${row.course_id}:${row.revision}`)?.activities.some(activity => activity.id === row.activity_id)) return null
  }
  return seenMaterial(rows, courses)
}

type IslandLike = { levels: readonly { unitIds: readonly string[] }[] }
/** 코스 메타 → 섬 번호(1~6). 섬 목록에서 그 코스의 유닛을 품은 섬의 순서. 못 찾으면 undefined. */
export function stairOfCourse(course: Pick<KidsCourse, 'unitId'>, islands: readonly IslandLike[] | undefined): Stair | undefined {
  const unitId = course.unitId
  if (!unitId) return undefined
  const index = (islands ?? []).findIndex(island => island.levels.some(level => level.unitIds.includes(unitId)))
  return index < 0 ? undefined : Math.min(6, index + 1) as Stair
}

export type ReceiptContext = { seen?: ReadonlySet<string> | null; stair?: Stair; now?: Date }

/** 서버가 새로 만드는 영수증. 클라이언트 채점은 읽지 않는다. 잘못된 입력은 ReceiptInputError. */
export function buildReceiptResponse(activity: KidsActivity, attempt: KidsAttempt, context: ReceiptContext = {}): Record<string, unknown> {
  if (!attempt || attempt.activityId !== activity.id || attempt.kind !== activity.kind || typeof attempt.assisted !== 'boolean') throw new ReceiptInputError()
  if (attempt.independent !== undefined && typeof attempt.independent !== 'boolean') throw new ReceiptInputError()
  const answers = allowedActivityResponses(activity)
  const first = attempt.firstResponse
  if (answers && !Array.isArray(first)) throw new ReceiptInputError()
  const allowed = new Set([
    ...(activity.kind === 'initial' || activity.kind === 'final' || activity.kind === 'case-match' ? activity.choices.map(choice => choice.letter) : activity.kind === 'sound-compare' ? ['same', 'different'] : activity.kind === 'listen-color' ? activity.palette.map(choice => choice.id) : activityWords(activity).map(word => word.word)),
    ...(answers ?? []).flat(),
  ])
  const maxLength = Math.max(7, ...(answers ?? []).map(answer => answer.length))
  if (first !== undefined && (!Array.isArray(first) || first.length > maxLength || first.some(value => typeof value !== 'string' || !allowed.has(value)))) throw new ReceiptInputError()
  const exposure = EXPOSURE_KINDS.has(activity.kind)
  const correct = exposure || !answers ? null : answers.some(answer => answer.length === first!.length && answer.every((value, index) => value === first![index]))
  const independent = attempt.independent === true && !attempt.assisted && !MODEL_FIRST_KINDS.has(activity.kind)
  const seen = context.seen
  const keys = activityMaterial(activity, context.now ? seoulDay(context.now) : undefined)
  const unseen = !!seen && !!keys && keys.every(key => !seen.has(key))
  const heard = SAY_KINDS.has(activity.kind) ? { heard: independent && attempt.firstCorrect === true } : {}
  return { activityId: activity.id, kind: activity.kind, firstResponse: first ?? null, assisted: attempt.assisted, correct, independent, unseen, ...heard, ...(context.stair ? { stair: context.stair } : {}) }
}

const CORE_KEYS = ['activityId', 'assisted', 'correct', 'firstResponse', 'kind']
const MOTTO_KEYS = new Set(['independent', 'unseen', 'stair', 'heard'])

/**
 * 저장된 영수증이 다시 보낸 응답과 같은가 — 옛 5키 영수증과 새 키(independent·unseen·stair)가 붙은 영수증 모두 받는다.
 * unseen·stair 는 저장 당시 서버가 정해 고정한 값이라 비교하지 않는다(재전송 때는 이미 「본 재료」가 된다).
 */
export function equalReceipt(actual: unknown, expected: Record<string, unknown>): boolean {
  if (!actual || typeof actual !== 'object' || Array.isArray(actual)) return false
  const row = actual as Record<string, unknown>
  const keys = Object.keys(row)
  if (!CORE_KEYS.every(key => keys.includes(key)) || keys.some(key => !CORE_KEYS.includes(key) && !MOTTO_KEYS.has(key))) return false
  if ('independent' in row && typeof row.independent !== 'boolean') return false
  if ('unseen' in row && typeof row.unseen !== 'boolean') return false
  if ('heard' in row && typeof row.heard !== 'boolean') return false
  if ('stair' in row && !(Number.isInteger(row.stair) && (row.stair as number) >= 1 && (row.stair as number) <= 6)) return false
  if (row.activityId !== expected.activityId || row.kind !== expected.kind || row.assisted !== expected.assisted || row.correct !== expected.correct) return false
  if ('independent' in row && 'independent' in expected && row.independent !== expected.independent) return false
  const first = row.firstResponse, wanted = expected.firstResponse
  return first === null ? wanted === null : Array.isArray(first) && Array.isArray(wanted) && first.length === wanted.length && first.every((value, index) => value === wanted[index])
}
