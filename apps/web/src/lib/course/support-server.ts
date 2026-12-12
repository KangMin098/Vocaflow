// apps/web/src/lib/course/support-server.ts
import 'server-only'
import { createHash } from 'node:crypto'
import { cleanItemPayload, itemHygieneReject, isTooShortForPractice, itemWordSpec } from '@vocaflow/library-pipeline'
import { stableUuid } from '@/lib/knowledge/practice-writer'
import { parseItem } from '@/lib/learner/dcp-parse'
import { pickExplanationText, type DcpItem } from '@/lib/learner/dcp'
import type { CourseDefinition } from './model'
import type { SupportLesson, KeyedSupportExercise } from './support-lessons'
import { nextSupportStage, supportCauses, type SupportAnswer, type SupportReady, type SupportReceipt, type SupportStage } from './support-model'

export const SUPPORT_STAGES: SupportStage[] = ['vocabulary', 'structure', 'practice-vocabulary', 'practice-structure', 'transfer']
export const SUPPORT_TASKS = SUPPORT_STAGES.map(stage => `course-support-${stage}`)
export const SUPPORT_FAILED = '유닛 점검 기록을 확인하지 못했어요. 화면을 다시 열어 주세요.'
export interface SupportItem { id: string; ref_id: string; kind: string; type: string; v_level: number; paragraph_idx: number; payload: Record<string, unknown>; answer_key: Record<string, unknown> }
export interface SupportArticle { id: string; title: string; content: string; status: string; display_only: boolean }
export interface SupportBinding { userId: string; synthetic: boolean; parentRecordId: string; lesson: SupportLesson; contentHash: string; transfer: SupportItem; transferItem: DcpItem }
export type SupportAttemptRow = Record<string, unknown>

/** Stable object ordering is necessary: jsonb does not preserve object key order. */
export function canonicalSupport(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonicalSupport).join(',')}]`
  if (value !== null && typeof value === 'object') return `{${Object.keys(value).sort().map(key => `${JSON.stringify(key)}:${canonicalSupport((value as Record<string, unknown>)[key])}`).join(',')}}`
  return JSON.stringify(value) ?? 'null'
}
const fail = (): never => { throw new Error(SUPPORT_FAILED) }
const normalize = (text: string) => text.replace(/\s+/g, ' ').trim()

export function playableSupportItem(raw: SupportItem, article?: SupportArticle): DcpItem {
  if (!raw?.payload || itemHygieneReject({ payload: raw.payload, refTitle: article?.title ?? null }) ||
      isTooShortForPractice(itemWordSpec(raw.type, null).min, raw.payload)) return fail()
  const item = parseItem({ ...raw, payload: cleanItemPayload(raw.payload) })
  return item ?? fail()
}

export function bindSupportContent(input: {
  userId: string; synthetic: boolean; parentRecordId: string; course: CourseDefinition;
  lesson: SupportLesson; band: number; check: SupportItem; transfer: SupportItem;
  source: SupportArticle; target: SupportArticle;
}): SupportBinding {
  const { course, lesson, check, transfer, source, target, band } = input
  const unit = course.units.find(u => u.id === lesson.unitId)
  const last = unit?.steps.at(-1)
  if (course.id !== lesson.courseId || !last || last.materialId !== lesson.sourceArticleId || !last.itemIds.includes(lesson.checkItemId) ||
      check.id !== lesson.checkItemId || check.ref_id !== source.id || source.id !== lesson.sourceArticleId || check.kind !== 'article' ||
      transfer.id !== lesson.transfer.itemId || transfer.ref_id !== target.id || target.id !== lesson.transfer.articleId || transfer.kind !== 'article' ||
      check.v_level !== band || transfer.v_level !== band || lesson.transfer.vLevel !== band ||
      course.units.some(u => u.steps.some(s => s.materialId === target.id)) ||
      !['ready', 'published'].includes(source.status) || target.status !== 'published' || source.display_only !== false || target.display_only !== false ||
      !source.content || !target.content) return fail()
  playableSupportItem(check, source)
  const transferItem = playableSupportItem(transfer, target)
  // This prepared release has choice transfers only. Other DCP types need an explicit keyed contract.
  if (!('choices' in transferItem.payload) || !Number.isInteger(transfer.answer_key?.answer) ||
      Number(transfer.answer_key.answer) < 1 || Number(transfer.answer_key.answer) > 5) return fail()
  const p = check.payload
  const text = [p.passage, ...(Array.isArray(p.presented) ? p.presented : []), ...(Array.isArray(p.remaining) ? p.remaining : []), p.insert_sentence]
    .filter((part): part is string => typeof part === 'string').join(' ')
  if (!normalize(text).includes(normalize(lesson.sentence)) || !normalize(source.content).includes(normalize(lesson.sentence))) return fail()
  for (const exercise of [...Object.values(lesson.probes), ...Object.values(lesson.practices)]) {
    if (!Number.isInteger(exercise.answer) || exercise.answer < 0 || exercise.answer >= exercise.choices.length ||
        exercise.choices.length < 2 || !exercise.choices.every(c => typeof c === 'string' && c.trim()) || !exercise.explanation.trim()) return fail()
  }
  // Bind both original bodies, canonical payloads/keys and the authored revision, not just IDs.
  const contentHash = createHash('sha256').update(canonicalSupport({ lesson, course, band, check, transfer, source, target })).digest('hex')
  return { userId: input.userId, synthetic: input.synthetic, parentRecordId: input.parentRecordId, lesson, contentHash, transfer, transferItem }
}

function exerciseFor(binding: SupportBinding, stage: Exclude<SupportStage, 'transfer'>): KeyedSupportExercise {
  return stage === 'vocabulary' || stage === 'structure' ? binding.lesson.probes[stage] : binding.lesson.practices[stage === 'practice-vocabulary' ? 'vocabulary' : 'structure']
}
export function gradeSupportAnswer(binding: SupportBinding, stage: SupportStage, raw: unknown) {
  if (!SUPPORT_STAGES.includes(stage) || !raw || typeof raw !== 'object' || Array.isArray(raw) ||
      Object.keys(raw).length !== 1 || !Object.hasOwn(raw, 'choice')) return fail()
  const choice = (raw as { choice: unknown }).choice
  const exercise = stage === 'transfer' ? null : exerciseFor(binding, stage)
  const min = exercise ? 0 : 1
  const max = exercise ? exercise.choices.length - 1 : 5
  if (typeof choice !== 'number' || !Number.isInteger(choice) || choice < min || choice > max) return fail()
  return {
    answer: { choice } as SupportAnswer,
    correct: choice === (exercise ? exercise.answer : binding.transfer.answer_key.answer),
    explanation: exercise ? exercise.explanation : pickExplanationText(binding.transfer.answer_key) ?? '다른 글에서 도움받아 확인한 기록이에요.',
    answerKey: exercise ? null : binding.transfer.answer_key,
  }
}
export function supportIdentity(binding: SupportBinding, stage: SupportStage) {
  const { lesson, userId, parentRecordId, contentHash } = binding
  const session = stableUuid('course-support-session', userId, lesson.courseId, lesson.unitId, parentRecordId, contentHash, stage)
  return { session, mutation: stableUuid(session, 'answer'), reveal: stableUuid(session, 'reveal'), task: `course-support-${stage}`,
    itemRef: stage === 'transfer' ? lesson.transfer.itemId : lesson.checkItemId, phase: stage === 'transfer' ? 'transfer' : 'practice' }
}
export function supportResponse(binding: SupportBinding, stage: SupportStage, answer: SupportAnswer) {
  return { version: 1, courseId: binding.lesson.courseId, unitId: binding.lesson.unitId, parentRecordId: binding.parentRecordId, contentHash: binding.contentHash, stage, answer }
}

/** Treat persisted JSON as untrusted too: regrade every response and enforce the same stage order. */
export function supportReceipts(binding: SupportBinding, rows: SupportAttemptRow[]): SupportReceipt[] {
  const receipts: SupportReceipt[] = []
  const remaining = [...rows]
  while (remaining.length) {
    const stage = nextSupportStage(receipts)
    if (stage === 'complete') return fail()
    const matching = remaining.filter(row => row.task_key === `course-support-${stage}`)
    if (matching.length !== 1) return fail()
    const row = matching[0]
    const response = row.response as Record<string, unknown> | null
    const identity = supportIdentity(binding, stage)
    // Historical provenance stays as recorded; current account tagging can change between visits.
    if (!response || row.user_id !== binding.userId || row.activity !== 'practice' || row.help_level !== 'hint' || row.phase !== identity.phase ||
        typeof row.synthetic !== 'boolean' || row.item_ref !== identity.itemRef || row.content_hash !== binding.contentHash ||
        row.client_mutation_id !== identity.mutation || !/^[1-9][0-9]*$/.test(String(row.id))) return fail()
    const grade = gradeSupportAnswer(binding, stage, response.answer)
    if (canonicalSupport(response) !== canonicalSupport(supportResponse(binding, stage, grade.answer))) return fail()
    receipts.push({ stage, answer: grade.answer, correct: grade.correct, recordId: String(row.id) })
    remaining.splice(remaining.indexOf(row), 1)
  }
  return receipts
}

export function projectSupport(binding: SupportBinding, receipts: SupportReceipt[]): SupportReady {
  const stage = nextSupportStage(receipts)
  const keyed = stage !== 'complete' && stage !== 'transfer' ? exerciseFor(binding, stage) : null
  // Explicit projection; spreading a keyed exercise would reveal future answers.
  const exercise = keyed ? { sentence: keyed.sentence, prompt: keyed.prompt, choices: [...keyed.choices], focus: keyed.focus } : null
  return { state: 'ready', courseId: binding.lesson.courseId, unitId: binding.lesson.unitId, parentRecordId: binding.parentRecordId,
    contentHash: binding.contentHash, sentence: binding.lesson.sentence, stage, causes: supportCauses(receipts), receipts,
    exercise, mini: stage === 'practice-structure' ? binding.lesson.mini : null, transferItem: stage === 'transfer' ? binding.transferItem : null }
}
