// apps/web/src/app/kids/_data/graduation-actions.ts
'use server'
/**
 * 졸업 평가 서버 경로(PLAY_MOTTO_DESIGN §3 · §7.3 · §10).
 * - 실제 평가: 네 계단이 모두 6 + 검수(reviewed)된 재료 + 그 아이가 만나지 않은 세트 + 오늘(서울) 시도 없음일 때만 연다.
 *   지금은 검수된 재료가 하나도 없어서 실제 평가는 열리지 않는다(초안 세트뿐).
 * - 어드민 미리보기(preview): admin/curator 만. 계단·검수·같은 날 규칙을 건너뛰고 초안 세트로 돈다. 시도는 preview 로 저장돼 졸업 판정에 들어가지 않는다.
 * - 채점은 서버가 첫 응답으로만 한다(클라이언트의 맞다/다시는 연습 피드백).
 * 시계: 서버 요청 시각 한 번을 now 로 엔진에 넘긴다(엔진은 시계를 읽지 않는다).
 */
import type { SupabaseClient } from '@supabase/supabase-js'
import { getAdminUser } from '@/lib/auth/require-admin'
import { canStartAttempt, gradeGraduation, graduationEligible, graduationOutcome, pickUnseenSet, runnableForReal, seoulDay, withGuardianRetell, type GraduationMaterialSet, type GraduationResponses, type GraduationResults, type SkillOutcome } from '@/lib/play-content/graduation'
import { GRADUATION_MATERIAL_SETS } from '@/lib/play-content/graduation-fixtures'
import { MOTTO_PILOT_COURSE } from '@/lib/play-content/motto-pilot'
import type { MottoSkill } from '@/lib/play-content/motto'
import { guardianClient, ownedChild } from './profiles'
import { loadPlayCatalog } from './bundle-server'
import { PRIOR_RECEIPT_COLUMNS, seenMaterial, type PriorReceiptRow } from './receipt-response'
import { loadPlayGrowth } from './word-memory-server'
import { responseTooLarge } from '@/lib/play-content/response-limits'
import { createSupabaseOutputConfirmations } from './play-motto-db'
import { createAdminClient } from '@/lib/supabase/admin'
import { graduationStoreOverride, supabaseGraduationStore, type GraduationStore } from './graduation-store'

/** 보호자 소유 확인(ownedChild) 뒤에만 만든다. service_role 클라이언트는 서버 안에서만 쓰기에 쓴다. */
function storeFor(db: SupabaseClient): GraduationStore {
  return graduationStoreOverride() ?? supabaseGraduationStore(db, createAdminClient() as unknown as SupabaseClient)
}

export type PlayGraduationView =
  | { state: 'locked' }
  | { state: 'unavailable'; reason: 'no-reviewed-materials' | 'no-unseen-materials' | 'unreadable' }
  | { state: 'wait'; outcome: Record<MottoSkill, SkillOutcome> }
  | { state: 'done'; outcome: Record<MottoSkill, SkillOutcome> }
  | { state: 'ready'; preview: boolean; attemptNo: number; set: GraduationMaterialSet; outcome: Record<MottoSkill, SkillOutcome> }

export type PlayGraduationSubmitResult =
  | { state: 'saved'; results: GraduationResults; preview: boolean; outcome: Record<MottoSkill, SkillOutcome> }
  /** 같은 서울 날짜에 실제 시도가 이미 저장돼 있다(저장소가 거절). */
  | { state: 'already-today' }

const ERROR = '졸업 평가를 확인하지 못했어요. 다시 열어 주세요.'

/** 그 아이가 만난 재료. 못 읽으면 null — 「만나지 않은 재료」를 증명할 수 없으므로 실제 평가는 열지 않는다. */
async function seenFor(db: SupabaseClient, guardianId: string, childId: string): Promise<Set<string> | null> {
  try {
    const result = await db.from('play_activity_receipts').select(PRIOR_RECEIPT_COLUMNS).eq('child_id', childId).eq('guardian_id', guardianId).range(0, 19999)
    if (result.error || !Array.isArray(result.data) || result.data.length >= 20000) return null
    const catalog = await loadPlayCatalog(childId)
    return seenMaterial(result.data as PriorReceiptRow[], [...catalog.courses, MOTTO_PILOT_COURSE])
  } catch { return null }
}

async function resolve(childId: string, preview: boolean, now: Date) {
  const { db, guardianId } = await guardianClient()
  await ownedChild(db, guardianId, childId)
  if (preview && !(await getAdminUser())) throw new Error(ERROR)
  const store = storeFor(db)
  const attempts = await store.list(guardianId, childId)
  const used = attempts.filter(item => !item.preview).map(item => item.setId)
  const outcome = graduationOutcome(attempts)
  if (preview) {
    const set = pickUnseenSet(GRADUATION_MATERIAL_SETS, [], []) ?? GRADUATION_MATERIAL_SETS[0]
    return { db, guardianId, store, view: { state: 'ready', preview: true, attemptNo: 0, set, outcome } as PlayGraduationView }
  }
  const growth = await loadPlayGrowth(childId, now)
  if (!graduationEligible(growth?.stairs)) return { db, guardianId, store, view: { state: 'locked' } as PlayGraduationView }
  const start = canStartAttempt(attempts, now)
  if (!start.ok) return { db, guardianId, store, view: { state: start.reason === 'done' ? 'done' : 'wait', outcome } as PlayGraduationView }
  const reviewed = GRADUATION_MATERIAL_SETS.filter(runnableForReal)
  if (!reviewed.length) return { db, guardianId, store, view: { state: 'unavailable', reason: 'no-reviewed-materials' } as PlayGraduationView }
  const seen = await seenFor(db, guardianId, childId)
  if (!seen) return { db, guardianId, store, view: { state: 'unavailable', reason: 'unreadable' } as PlayGraduationView }
  const set = pickUnseenSet(reviewed, seen, used)
  if (!set) return { db, guardianId, store, view: { state: 'unavailable', reason: 'no-unseen-materials' } as PlayGraduationView }
  return { db, guardianId, store, view: { state: 'ready', preview: false, attemptNo: start.attemptNo, set, outcome } as PlayGraduationView }
}

export async function loadPlayGraduation(childId: string, preview = false): Promise<PlayGraduationView> {
  return (await resolve(childId, preview, new Date())).view
}

/** 첫 응답을 받아 서버가 채점·저장한다. 세트는 지금 서버가 고르는 세트와 같아야 한다(다른 세트·본 재료로 바꿔 내지 못한다). */
export async function submitPlayGraduation(childId: string, setId: string, preview: boolean, responses: GraduationResponses): Promise<PlayGraduationSubmitResult> {
  if (responseTooLarge(responses)) throw new Error(ERROR)
  const now = new Date()
  const { db, guardianId, store, view } = await resolve(childId, preview === true, now)
  if (view.state === 'wait') return { state: 'already-today' }
  if (view.state !== 'ready' || view.set.id !== setId) throw new Error(ERROR)
  const confirmed = view.preview ? [] : await retellConfirmations(db, guardianId, childId)
  const results = gradeGraduation(view.set, withGuardianRetell(view.set, responses, confirmed, view.preview))
  const saved = await store.insert(guardianId, { id: crypto.randomUUID(), childId, setId, day: seoulDay(now), at: now.toISOString(), results, preview: view.preview }, responses)
  if (!saved) return { state: 'already-today' }
  return { state: 'saved', results, preview: view.preview, outcome: graduationOutcome(await store.list(guardianId, childId)) }
}

/** 보호자 「들었어요」 확인의 활동 id. 못 읽으면 빈 목록(인식기 결과만으로 채점). */
async function retellConfirmations(db: SupabaseClient, guardianId: string, childId: string): Promise<string[]> {
  try { return (await createSupabaseOutputConfirmations(db, guardianId).list(childId)).map(row => row.activityId) } catch { return [] }
}
