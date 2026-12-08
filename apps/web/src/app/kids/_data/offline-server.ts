// apps/web/src/app/kids/_data/offline-server.ts
import 'server-only'
import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { resolve, sep } from 'node:path'
import { activityWords, courseAssets, expectedActivityResponse, isKidsAsset, type KidsActivity, type KidsAttempt } from '@/components/kids/contracts'
import { saveKidsProgress } from '../actions'
import { kidsCurriculumContext } from './curriculum-server'
import { kstDate } from './curriculum'
import { playBundlesEnabled } from './bundle-server'
import { loadKidsCourse } from './load-course'
import { UUID } from './profiles'
import { kidsRewardsContext, kidsRewardsEnabled } from './rewards-server'
import type { PlayOfflinePreparation, PlayOfflineSyncInput, PlayOfflineSyncResult } from './offline-types'

export class PlayOfflineError extends Error {
  constructor(public status: number) { super('Offline records unavailable') }
}

/** Identical evidence rules to saveKidsProgress; caller grades are never read. */
export function offlineReceipt(activity: KidsActivity, attempt: KidsAttempt): Record<string, unknown> {
  if (!attempt || attempt.activityId !== activity.id || attempt.kind !== activity.kind || typeof attempt.assisted !== 'boolean') throw new PlayOfflineError(400)
  const expected = expectedActivityResponse(activity)
  if (expected && !Array.isArray(attempt.firstResponse)) throw new PlayOfflineError(400)
  const allowed = new Set(activity.kind === 'initial' || activity.kind === 'final' || activity.kind === 'case-match' ? activity.choices.map(choice => choice.letter) : activity.kind === 'sound-compare' ? ['same', 'different'] : activity.kind === 'listen-color' ? activity.palette.map(choice => choice.id) : activityWords(activity).map(word => word.word))
  if (attempt.firstResponse !== undefined && (!Array.isArray(attempt.firstResponse) || attempt.firstResponse.length > 7 || attempt.firstResponse.some(value => typeof value !== 'string' || !allowed.has(value)))) throw new PlayOfflineError(400)
  const exposure = ['trace', 'repeat', 'book', 'picture-card', 'picture-match', 'word-bingo', 'chant'].includes(activity.kind)
  return { activityId: activity.id, kind: activity.kind, firstResponse: attempt.firstResponse ?? null, assisted: attempt.assisted, correct: exposure || !expected ? null : expected.length === attempt.firstResponse!.length && expected.every((value, index) => value === attempt.firstResponse![index]) }
}

function equalReceipt(actual: unknown, expected: Record<string, unknown>): boolean {
  if (!actual || typeof actual !== 'object' || Array.isArray(actual)) return false
  const row = actual as Record<string, unknown>
  if (Object.keys(row).sort().join(',') !== 'activityId,assisted,correct,firstResponse,kind') return false
  if (row.activityId !== expected.activityId || row.kind !== expected.kind || row.assisted !== expected.assisted || row.correct !== expected.correct) return false
  const first = row.firstResponse, wanted = expected.firstResponse
  return first === null ? wanted === null : Array.isArray(first) && Array.isArray(wanted) && first.length === wanted.length && first.every((value, index) => value === wanted[index])
}

export async function preparePlayOffline(childId: string, now = new Date()): Promise<PlayOfflinePreparation> {
  if (!UUID.test(childId)) throw new PlayOfflineError(400)
  if (!playBundlesEnabled()) throw new PlayOfflineError(503)
  const context = await kidsCurriculumContext(childId, now)
  const { state, catalog } = context
  const rewards = kidsRewardsEnabled() ? await kidsRewardsContext(childId, now) : null
  if (rewards && rewards.guardianId !== context.guardianId) throw new PlayOfflineError(409)
  let current: PlayOfflinePreparation['current'] = null
  let next: PlayOfflinePreparation['next'] = null
  if (!state.promotionLevelId && (state.status === 'course' || state.status === 'done_today') && state.courseId) {
    if (state.status === 'course' && (!rewards || rewards.state.timeBudget.mayContinueCourse)) {
      const available = await loadKidsCourse(state.courseId, state.courseRevision)
      if (!available.course) throw new PlayOfflineError(503)
      current = { course: available.course, initialIndex: state.activityIndex }
    }
    // Preload only: crossing a quiz/assessment boundary never authorizes another course.
    const index = catalog.courses.findIndex(course => course.id === state.courseId)
    const candidate = catalog.courses[index + 1]
    if (index >= 0 && candidate && candidate.unitId === catalog.courses[index].unitId) {
      next = (await loadKidsCourse(candidate.id, state.courseRevisions?.[candidate.id])).course
    }
  }
  const paths = [...new Set([...(current ? courseAssets(current.course) : []), ...(next ? courseAssets(next) : []), ...['start', 'pending', 'error', 'connect'].map(name => `/kids/media/expansion/offline-${name}-v1.wav`)])].sort()
  const publicRoot = resolve(process.cwd(), 'public')
  const assets = await Promise.all(paths.map(async path => {
    if (!isKidsAsset(path)) throw new PlayOfflineError(503)
    const absolute = resolve(publicRoot, `.${path}`)
    if (!absolute.startsWith(`${publicRoot}${sep}`)) throw new PlayOfflineError(503)
    const bytes = await readFile(absolute)
    return { path, sha256: createHash('sha256').update(bytes).digest('hex'), bytes: bytes.length }
  }))
  return { version: 1, guardianId: context.guardianId, childId, preparedAt: now.toISOString(), serverDate: kstDate(now), current, next, assets }
}

export async function syncPlayOffline(input: PlayOfflineSyncInput, now = new Date()): Promise<PlayOfflineSyncResult> {
  if (!input || !UUID.test(input.guardianId) || !UUID.test(input.childId) || typeof input.courseId !== 'string' || !input.courseId || input.courseId.length > 100 || typeof input.revision !== 'string' || !input.revision || input.revision.length > 100 || !Array.isArray(input.attempts) || !input.attempts.length || input.attempts.length > 7) throw new PlayOfflineError(400)
  if (!playBundlesEnabled()) throw new PlayOfflineError(503)
  const context = await kidsCurriculumContext(input.childId, now)
  if (context.guardianId !== input.guardianId) throw new PlayOfflineError(403)
  const available = await loadKidsCourse(input.courseId, input.revision)
  if (!available.course) throw new PlayOfflineError(409)
  const course = available.course
  const entries = input.attempts.map((entry, index) => {
    if (!entry || !Number.isInteger(entry.index) || entry.index < 1 || entry.index > course.activities.length || (index > 0 && entry.index !== input.attempts[index - 1].index + 1)) throw new PlayOfflineError(400)
    return { ...entry, receipt: offlineReceipt(course.activities[entry.index - 1], entry.attempt) }
  })
  const read = async (activityId: string) => {
    const result = await context.db.from('play_activity_receipts').select('child_id,guardian_id,course_id,revision,activity_id,activity_index,response').eq('child_id', input.childId).eq('guardian_id', context.guardianId).eq('course_id', input.courseId).eq('revision', input.revision).eq('activity_id', activityId).maybeSingle()
    if (result.error) throw new PlayOfflineError(503)
    if (result.data && (result.data.child_id !== input.childId || result.data.guardian_id !== context.guardianId || result.data.course_id !== input.courseId || result.data.revision !== input.revision || result.data.activity_id !== activityId)) throw new PlayOfflineError(409)
    return result.data
  }
  const acknowledged: number[] = []
  for (const entry of entries) {
    let existing = await read(entry.attempt.activityId)
    if (!existing) {
      await saveKidsProgress(input.childId, input.courseId, input.revision, entry.index, entry.attempt)
      existing = await read(entry.attempt.activityId)
    }
    if (!existing || existing.activity_index !== entry.index || !equalReceipt(existing.response, entry.receipt)) throw new PlayOfflineError(409)
    acknowledged.push(entry.index)
  }
  return { acknowledged, serverDate: kstDate(now) }
}
