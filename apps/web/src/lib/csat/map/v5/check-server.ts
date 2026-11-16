// apps/web/src/lib/csat/map/v5/check-server.ts
//
// 「짧은 확인」 서버 — 재료 내기(정답 없는 투영) · 채점 · 저장 · 건너뜀 · 고른 방법. 서버 전용.
//   · userId 는 로그인 세션에서만 온다. 쓰기는 표 csat_goal_short_check 에만 한다(행은 추가만 · 고른 방법 칸만 한 번 채운다).
//   · **재료와 채점은 트랙 A 의 서버 함수를 거친다**(`check-tools/server` — listCheckSets · loadCheckSet · gradeCheck). 재료 표(정답 포함)를 여기서 직접 읽지 않는다.
//     채점 · 계산은 서버가 한다 — 화면이 보낸 정오 · 계산은 받지 않는다. 정답은 화면으로 가지 않는다.
//   · **이 결과는 지도 계산에 들어가지 않는다**(칸 상태 · 채울 칸 · 전망의 재료는 입력한 응답지뿐). 지도 로더(load.ts)는 이 표를 읽지 않는다.
//   · 재료 조회 실패는 「재료 없음」 으로 삼키지 않는다 — 오류로 올린다.

import 'server-only'

import type { SupabaseClient } from '@supabase/supabase-js'

import { gradeCheck, listCheckSets, loadCheckSet } from '../../check-tools/server'
import { doneSetIds, LIVE_TOOLS, METHODS_OF, methodOfTool, shortChecksView, type LiveTool, type ShortCheckRow, type ShortChecksView } from './check-view'
import { parseCell, type Basis } from './definition'
import { recheckOn } from './short-check'
import { speedOutcomes, type SpeedPassageInput, type SpeedResult } from './speed-check'
import { CHECK_BASIS, pickCheckSet, vocabResultOf, type VocabResult } from './vocab-check'

export class CheckInputError extends Error {}
type Row = Record<string, unknown>
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const isLiveTool = (v: unknown): v is LiveTool => LIVE_TOOLS.includes(v as LiveTool)
const toolOf = (v: unknown): LiveTool => { if (!isLiveTool(v)) throw new CheckInputError('이 확인은 아직 준비 중이에요'); return v }

/** 표가 없는 환경(마이그레이션 전) */
const tableMissing = (e: { code?: string | null }) => e.code === '42P01' || e.code === 'PGRST205'

/** 그 학습자의 짧은 확인 기록. 표가 없으면 null(도구를 열지 않는다) · 그 밖의 실패는 던진다 */
export async function loadShortChecks(db: SupabaseClient, userId: string): Promise<ShortCheckRow[] | null> {
  const { data, error } = await db.from('csat_goal_short_check').select('id, tool, material_rev, set_id, cell, taken_at, entered_at, skipped_at, result, method_chosen').eq('user_id', userId).order('id', { ascending: true }).limit(500)
  if (error) { if (tableMissing(error)) return null; throw new Error(`짧은 확인 기록 조회 실패: ${error.message}`) }
  return ((data ?? []) as Row[]).map((r) => ({
    id: r.id as number, tool: String(r.tool), materialRev: String(r.material_rev), setId: String(r.set_id), cell: typeof r.cell === 'string' ? r.cell : null,
    takenAt: String(r.taken_at), enteredAt: String(r.entered_at), skipped: r.skipped_at != null,
    result: r.result && typeof r.result === 'object' ? (r.result as VocabResult | SpeedResult) : null, methodChosen: typeof r.method_chosen === 'string' ? r.method_chosen : null,
  }))
}

/** 도구마다 열려 있는 묶음(트랙 A 의 재료 표) — 조회 실패는 던진다 */
async function openSets(db: SupabaseClient, tool: LiveTool, basis: Basis = 'kice3'): Promise<{ setId: string; materialRev: string; count: number }[]> {
  // 기준별 묶음은 트랙 A 가 고른다 — 그 기준용 묶음(`-g1-` 식)이 있으면 그것만, 없으면 공통 묶음(S14)
  const r = await listCheckSets(db, tool, CHECK_BASIS[basis])
  if (r.status !== 'ok') throw new Error('짧은 확인 재료 조회 실패')
  return r.value
}
/** basis = 지금 고른 기준(읽기 속도 글 묶음을 고르는 데만 쓴다 — 결과의 기준은 제출할 때 결과에 적힌다) */
export async function loadShortChecksView(db: SupabaseClient, userId: string, now: Date, basis: Basis = 'kice3'): Promise<ShortChecksView> {
  const rows = await loadShortChecks(db, userId)
  // 기록 표를 읽지 못하면 도구를 열지 않는다 — 재료도 읽지 않는다
  if (rows === null) return shortChecksView(null, now.toISOString(), { vocab_check: [], speed_check: [] })
  const [vocab, speed] = await Promise.all([openSets(db, 'vocab_check', basis), openSets(db, 'speed_check', basis)])
  return shortChecksView(rows, now.toISOString(), { vocab_check: vocab.map((s) => s.setId), speed_check: speed.map((s) => s.setId) })
}

export type CheckStart =
  | { tool: 'vocab_check'; setId: string; materialRev: string; repeat: boolean; items: { id: string; word: string; options: string[] }[] }
  | { tool: 'speed_check'; setId: string; materialRev: string; repeat: boolean; passages: { ref: string; passage: string; words: number; statements: string[] }[] }

/** 확인 시작 — 낼 묶음을 고르고(아직 하지 않은 묶음이 먼저) **정답 없는** 재료만 돌려준다 */
export async function startCheck(db: SupabaseClient, userId: string, raw: Row, basis: Basis = 'kice3'): Promise<CheckStart> {
  const tool = toolOf(raw.tool)
  const rows = await loadShortChecks(db, userId)
  if (rows === null) throw new CheckInputError('이 확인은 아직 준비 중이에요')
  const pick = pickCheckSet((await openSets(db, tool, basis)).map((s) => s.setId), doneSetIds(rows, tool))
  if (!pick) throw new CheckInputError('지금 낼 수 있는 확인 문항이 없어요')
  const set = await loadCheckSet(db, tool, pick.setId)
  if (set.status !== 'ok') throw new Error('짧은 확인 재료 조회 실패')
  const v = set.value
  if (v?.tool === 'vocab_check') return { tool: v.tool, setId: v.setId, materialRev: v.materialRev, repeat: pick.repeat, items: v.items.map((i) => ({ id: i.ref, word: i.word, options: i.options })) }
  if (v?.tool === 'speed_check') return { tool: v.tool, setId: v.setId, materialRev: v.materialRev, repeat: pick.repeat, passages: v.passages }
  throw new CheckInputError('지금 낼 수 있는 확인 문항이 없어요')
}

const cellOf = (v: unknown): string | null => (typeof v === 'string' && parseCell(v) ? v : null)
const keyOf = (v: unknown): string => { if (typeof v !== 'string' || !UUID.test(v)) throw new CheckInputError('요청을 처리하지 못했어요. 화면을 새로 고친 뒤 다시 해 주세요'); return v }
const setIdOf = (v: unknown): string => { if (typeof v !== 'string' || v.length < 1 || v.length > 80) throw new CheckInputError('없는 묶음이에요'); return v }

function speedInputs(raw: unknown): SpeedPassageInput[] {
  if (!Array.isArray(raw) || raw.length < 1 || raw.length > 6) throw new CheckInputError('읽은 글 형식이 맞지 않아요')
  return raw.map((x) => {
    const p = (x ?? {}) as Row
    if (typeof p.ref !== 'string' || !Array.isArray(p.statements) || p.statements.length > 8 || p.statements.some((s) => s !== null && typeof s !== 'boolean')) throw new CheckInputError('읽은 글 형식이 맞지 않아요')
    const seconds = typeof p.seconds === 'number' && Number.isFinite(p.seconds) ? p.seconds : 0
    // 읽는 동안 화면을 벗어났거나 시간이 재어지지 않은 글은 속도에 쓰지 않는다
    return { ref: p.ref, seconds, statements: p.statements as (boolean | null)[], away: p.away === true || !(seconds > 0 && seconds <= 3600) }
  })
}

/** 확인 제출 — 트랙 A 의 채점 함수로 채점 · 계산해 저장한다. 같은 요청 키로 다시 보내면 앞의 것을 돌려준다 */
export async function submitCheck(db: SupabaseClient, userId: string, raw: Row, now: Date, basis: Basis = 'kice3'): Promise<{ checks: ShortChecksView }> {
  const clientKey = keyOf(raw.clientKey), tool = toolOf(raw.tool), setId = setIdOf(raw.setId)
  const { data: prior } = await db.from('csat_goal_short_check').select('id').eq('user_id', userId).eq('client_key', clientKey).maybeSingle()
  if (!prior) {
    const rows = (await loadShortChecks(db, userId)) ?? []
    const done = doneSetIds(rows, tool)
    const before = rows.filter((r) => r.tool === tool && !r.skipped && r.result).at(-1) ?? null
    let materialRev: string, lines: unknown, result: VocabResult | SpeedResult
    if (tool === 'vocab_check') {
      const set = await loadCheckSet(db, tool, setId)
      if (set.status !== 'ok') throw new Error('짧은 확인 재료 조회 실패')
      if (set.value?.tool !== 'vocab_check') throw new CheckInputError('없는 묶음이에요')
      if (!raw.answers || typeof raw.answers !== 'object' || Array.isArray(raw.answers)) throw new CheckInputError('답 형식이 맞지 않아요')
      const answers = raw.answers as Row
      // 낸 낱말을 다 골라야 한다(모르면 「모르겠어요」) — 일부만 답한 확인은 받지 않는다
      if (set.value.items.some((i) => !Number.isInteger(answers[i.ref]) || (answers[i.ref] as number) < 0 || (answers[i.ref] as number) > 4)) throw new CheckInputError('아직 고르지 않은 낱말이 있어요. 모르면 「모르겠어요」 를 골라 주세요')
      const g = await gradeCheck(db, { tool, setId, responses: set.value.items.map((i) => ({ ref: i.ref, choice: answers[i.ref] as number })) })
      if (g.status !== 'ok') throw new Error('짧은 확인 채점 실패')
      if (g.value.status !== 'ok' || g.value.tool !== 'vocab_check') throw new CheckInputError('답을 채점하지 못했어요. 다시 시작해 주세요')
      materialRev = g.value.materialRev; lines = g.value.lines; result = vocabResultOf(g.value.fact, basis)
    } else {
      const inputs = speedInputs(raw.passages)
      // 화면을 벗어난 글은 채점에 넘기지 않는다(속도 계산에서 빠진다) — 그 사실은 결과에 남긴다
      const g = await gradeCheck(db, { tool, setId, responses: inputs.filter((p) => !p.away).map((p) => ({ ref: p.ref, seconds: p.seconds, statements: p.statements })) })
      if (g.status !== 'ok') throw new Error('짧은 확인 채점 실패')
      if (g.value.status !== 'ok' || g.value.tool !== 'speed_check') throw new CheckInputError('읽은 글을 채점하지 못했어요. 다시 시작해 주세요')
      materialRev = g.value.materialRev; lines = g.value.lines; result = { kind: 'speed', basis, fact: g.value.fact, passages: speedOutcomes(inputs, g.value.lines) }
    }
    const takenAt = now.toISOString()
    const { error } = await db.from('csat_goal_short_check').insert({
      user_id: userId, tool, material_rev: materialRev, set_id: setId, cell: cellOf(raw.cell),
      offered: { from: cellOf(raw.cell) ? 'guidance_lacking' : 'self', repeatSet: done.includes(setId) },
      responses: lines, result, taken_at: takenAt,
      methods_offered: METHODS_OF[tool].map((m) => ({ id: m.id, evidence: m.evidence })), recheck_on: recheckOn(takenAt), prior_id: before?.id ?? null, client_key: clientKey,
    })
    if (error) throw new Error(`짧은 확인 저장 실패: ${error.message}`)
  }
  return { checks: await loadShortChecksView(db, userId, now, basis) }
}

/** 건너뜀 — 하지 않기로 한 것도 기록한다(결과 없음). 건너뛰어도 계획은 선다. 도구를 고르기 전의 건너뜀은 어휘 확인으로 적는다 */
export async function skipCheck(db: SupabaseClient, userId: string, raw: Row, now: Date, basis: Basis = 'kice3'): Promise<{ checks: ShortChecksView }> {
  const clientKey = keyOf(raw.clientKey), tool: LiveTool = isLiveTool(raw.tool) ? raw.tool : 'vocab_check'
  const { data: prior } = await db.from('csat_goal_short_check').select('id').eq('user_id', userId).eq('client_key', clientKey).maybeSingle()
  if (!prior) {
    const set = (await openSets(db, tool))[0]
    if (!set) throw new CheckInputError('이 확인은 아직 준비 중이에요')
    const { error } = await db.from('csat_goal_short_check').insert({ user_id: userId, tool, material_rev: set.materialRev, set_id: typeof raw.setId === 'string' && raw.setId.length <= 80 && raw.setId ? raw.setId : set.setId, cell: cellOf(raw.cell), taken_at: now.toISOString(), skipped_at: now.toISOString(), client_key: clientKey })
    if (error) throw new Error(`건너뜀 저장 실패: ${error.message}`)
  }
  return { checks: await loadShortChecksView(db, userId, now, basis) }
}

/** 결과를 보고 고른 방법 — 본인의 그 도구 가장 최근 결과 행에 한 번 적는다(이미 고른 행은 바꾸지 않는다). 계획 반영은 부르는 쪽(server.ts)이 한다 */
export async function recordCheckMethod(db: SupabaseClient, userId: string, raw: Row, now: Date): Promise<{ methodId: string; checkId: number }> {
  const rows = (await loadShortChecks(db, userId)) ?? []
  const row = rows.find((r) => r.id === raw.checkId)
  const tool = row && isLiveTool(row.tool) ? row.tool : null
  const last = tool ? rows.filter((r) => r.tool === tool && !r.skipped && r.result).at(-1) : null
  if (!tool || !last || last.id !== raw.checkId) throw new CheckInputError('지금 고를 확인 결과가 아니에요')
  const method = methodOfTool(tool, typeof raw.method === 'string' ? raw.method : null)
  if (!method) throw new CheckInputError('고를 수 없는 방법이에요')
  if (last.methodChosen === null) {
    const { error } = await db.from('csat_goal_short_check').update({ method_chosen: method.id, method_chosen_at: now.toISOString() }).eq('id', last.id).eq('user_id', userId).is('method_chosen', null)
    if (error) throw new Error(`고른 방법 저장 실패: ${error.message}`)
  }
  return { methodId: method.id, checkId: last.id }
}
