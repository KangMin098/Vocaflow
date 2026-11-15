// apps/web/src/lib/csat/map/v5/check-server.ts
//
// 「짧은 확인」 서버 — 재료 내기(정답 없는 투영) · 채점 · 저장 · 건너뜀 · 고른 방법. 서버 전용.
//   · userId 는 로그인 세션에서만 온다. 쓰기는 새 표 csat_goal_short_check 에만 한다(행은 추가만 · 고른 방법 칸만 한 번 채운다).
//   · 채점과 계산은 서버가 한다 — 화면이 보낸 정오 · 계산은 받지 않는다. 정답은 화면으로 가지 않는다.
//   · **이 결과는 지도 계산에 들어가지 않는다**(칸 상태 · 채울 칸 · 전망의 재료는 입력한 응답지뿐). 지도 로더(load.ts)는 이 표를 읽지 않는다.
//   · 재료 연결 지점: 지금은 트랙 A 의 시범 묶음 사본(서버 전용 파일). A 의 서버 전용 재료 표가 생기면 `vocabSets()` 한 곳만 바꾼다.

import 'server-only'

import type { SupabaseClient } from '@supabase/supabase-js'

import type { VocabStratumId } from '../../check-tools/compute'
import pilot1 from './check-material/vocab-pilot-1.json'
import { parseCell } from './definition'
import { recheckOn } from './short-check'
import { pickVocabSet, scoreVocab, shortChecksView, vocabMethodOf, VOCAB_METHODS, type ShortCheckRow, type ShortChecksView, type VocabKey, type VocabResult } from './vocab-check'

export class CheckInputError extends Error {}
type Row = Record<string, unknown>
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const TOOL = 'vocab_check' as const

interface VocabSet { setId: string; materialRev: string; items: { id: string; stratum: VocabStratumId; word: string; options: string[]; answer: number }[] }
/** 재료 — 서버 전용(정답 포함). 묶음이 늘면 여기에 더한다(또는 A 의 재료 표에서 읽는다) */
export function vocabSets(): VocabSet[] {
  return [pilot1 as unknown as VocabSet]
}
const setOf = (setId: string) => vocabSets().find((s) => s.setId === setId) ?? null
export const vocabSetIds = () => vocabSets().map((s) => s.setId)

/** 표가 없는 환경(마이그레이션 전) */
const tableMissing = (e: { code?: string | null }) => e.code === '42P01' || e.code === 'PGRST205'

/** 그 학습자의 짧은 확인 기록. 표가 없으면 null(도구를 열지 않는다) · 그 밖의 실패는 던진다 */
export async function loadShortChecks(db: SupabaseClient, userId: string): Promise<ShortCheckRow[] | null> {
  const { data, error } = await db.from('csat_goal_short_check').select('id, tool, material_rev, set_id, cell, taken_at, entered_at, skipped_at, result, method_chosen').eq('user_id', userId).order('id', { ascending: true }).limit(500)
  if (error) { if (tableMissing(error)) return null; throw new Error(`짧은 확인 기록 조회 실패: ${error.message}`) }
  return ((data ?? []) as Row[]).map((r) => ({
    id: r.id as number, tool: String(r.tool), materialRev: String(r.material_rev), setId: String(r.set_id), cell: typeof r.cell === 'string' ? r.cell : null,
    takenAt: String(r.taken_at), enteredAt: String(r.entered_at), skipped: r.skipped_at != null,
    result: r.result && typeof r.result === 'object' ? (r.result as VocabResult) : null, methodChosen: typeof r.method_chosen === 'string' ? r.method_chosen : null,
  }))
}
export async function loadShortChecksView(db: SupabaseClient, userId: string, now: Date): Promise<ShortChecksView> {
  return shortChecksView(await loadShortChecks(db, userId), now.toISOString(), vocabSetIds())
}

const doneSets = (rows: ShortCheckRow[]) => rows.filter((r) => r.tool === TOOL && !r.skipped && r.result).map((r) => r.setId)

/** 어휘 확인 시작 — 낼 묶음을 고르고 **정답 없는** 문항만 돌려준다(낱말 · 보기). 빈도대도 싣지 않는다 */
export async function startVocabCheck(db: SupabaseClient, userId: string): Promise<{ setId: string; materialRev: string; repeat: boolean; items: { id: string; word: string; options: string[] }[] }> {
  const rows = await loadShortChecks(db, userId)
  if (rows === null) throw new CheckInputError('이 확인은 아직 준비 중이에요')
  const pick = pickVocabSet(vocabSetIds(), doneSets(rows))
  const set = pick && setOf(pick.setId)
  if (!pick || !set) throw new CheckInputError('낼 수 있는 낱말 묶음이 없어요')
  return { setId: set.setId, materialRev: set.materialRev, repeat: pick.repeat, items: set.items.map((i) => ({ id: i.id, word: i.word, options: i.options })) }
}

const cellOf = (v: unknown): string | null => (typeof v === 'string' && parseCell(v) ? v : null)
const keyOf = (v: unknown): string => { if (typeof v !== 'string' || !UUID.test(v)) throw new CheckInputError('요청 키 형식이 맞지 않아요'); return v }

/** 어휘 확인 제출 — 서버가 채점 · 계산해 저장한다. 같은 요청 키로 다시 보내면 앞의 것을 돌려준다 */
export async function submitVocabCheck(db: SupabaseClient, userId: string, raw: Row, now: Date): Promise<{ checks: ShortChecksView }> {
  const clientKey = keyOf(raw.clientKey)
  const set = typeof raw.setId === 'string' ? setOf(raw.setId) : null
  if (!set) throw new CheckInputError('없는 낱말 묶음이에요')
  if (!raw.answers || typeof raw.answers !== 'object' || Array.isArray(raw.answers)) throw new CheckInputError('답 형식이 맞지 않아요')
  const answers: Record<string, number> = {}
  for (const [id, c] of Object.entries(raw.answers as Row)) if (Number.isInteger(c) && (c as number) >= 0 && (c as number) <= 4) answers[id] = c as number
  if (set.items.some((i) => !(i.id in answers))) throw new CheckInputError('아직 고르지 않은 낱말이 있어요. 모르면 「모르겠어요」 를 골라 주세요')
  const { data: prior } = await db.from('csat_goal_short_check').select('id').eq('user_id', userId).eq('client_key', clientKey).maybeSingle()
  if (!prior) {
    const rows = (await loadShortChecks(db, userId)) ?? []
    const before = rows.filter((r) => r.tool === TOOL && !r.skipped && r.result).at(-1) ?? null
    const keys: VocabKey[] = set.items.map((i) => ({ id: i.id, stratum: i.stratum, answer: i.answer }))
    const scored = scoreVocab(keys, answers, 4)
    const takenAt = now.toISOString()
    const { error } = await db.from('csat_goal_short_check').insert({
      user_id: userId, tool: TOOL, material_rev: set.materialRev, set_id: set.setId, cell: cellOf(raw.cell),
      offered: { from: cellOf(raw.cell) ? 'guidance_lacking' : 'self', repeatSet: before?.setId === set.setId || doneSets(rows).includes(set.setId) },
      responses: scored.responses, result: scored.result, taken_at: takenAt,
      methods_offered: VOCAB_METHODS.map((m) => ({ id: m.id, evidence: m.evidence })), recheck_on: recheckOn(takenAt), prior_id: before?.id ?? null, client_key: clientKey,
    })
    if (error) throw new Error(`짧은 확인 저장 실패: ${error.message}`)
  }
  return { checks: await loadShortChecksView(db, userId, now) }
}

/** 건너뜀 — 하지 않기로 한 것도 기록한다(결과 없음). 건너뛰어도 계획은 선다 */
export async function skipCheck(db: SupabaseClient, userId: string, raw: Row, now: Date): Promise<{ checks: ShortChecksView }> {
  const clientKey = keyOf(raw.clientKey)
  const set = vocabSets()[0]
  const { data: prior } = await db.from('csat_goal_short_check').select('id').eq('user_id', userId).eq('client_key', clientKey).maybeSingle()
  if (!prior) {
    const { error } = await db.from('csat_goal_short_check').insert({ user_id: userId, tool: TOOL, material_rev: set.materialRev, set_id: set.setId, cell: cellOf(raw.cell), taken_at: now.toISOString(), skipped_at: now.toISOString(), client_key: clientKey })
    if (error) throw new Error(`건너뜀 저장 실패: ${error.message}`)
  }
  return { checks: await loadShortChecksView(db, userId, now) }
}

/** 결과를 보고 고른 방법 — 본인의 가장 최근 어휘 확인 행에 한 번 적는다(이미 고른 행은 바꾸지 않는다). 계획 반영은 부르는 쪽(server.ts)이 한다 */
export async function recordCheckMethod(db: SupabaseClient, userId: string, raw: Row, now: Date): Promise<{ methodId: string; checkId: number }> {
  const method = vocabMethodOf(typeof raw.method === 'string' ? raw.method : null)
  if (!method) throw new CheckInputError('고를 수 없는 방법이에요')
  const rows = (await loadShortChecks(db, userId)) ?? []
  const last = rows.filter((r) => r.tool === TOOL && !r.skipped && r.result).at(-1)
  if (!last || last.id !== raw.checkId) throw new CheckInputError('지금 고를 확인 결과가 아니에요')
  if (last.methodChosen === null) {
    const { error } = await db.from('csat_goal_short_check').update({ method_chosen: method.id, method_chosen_at: now.toISOString() }).eq('id', last.id).eq('user_id', userId).is('method_chosen', null)
    if (error) throw new Error(`고른 방법 저장 실패: ${error.message}`)
  }
  return { methodId: method.id, checkId: last.id }
}
