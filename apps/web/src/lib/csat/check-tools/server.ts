// apps/web/src/lib/csat/check-tools/server.ts
//
// **「짧은 확인」 — 서버 전용 조회 · 채점(S10 §1-6).** 학습지도(트랙 B)의 서버 코드가 부른다. 화면 코드에서 부르지 않는다.
// 재료(`csat_check_material`)와 문장 미니 문항(`csat_cause_probe`)은 정답이 든 서버 전용 표다 — 여기서 **서비스 권한**으로 읽고,
// 밖으로는 `material.ts` 의 정답 없는 투영(`loadCheckSet`)과 채점 결과(`gradeCheck`)만 낸다.
//   · 채점 결과의 `lines`(ref · choice · correct)와 `fact` 는 결과 표 `csat_goal_short_check` 의 responses · result 에 그대로 넣을 수 있다.
//   · 조회 실패는 「재료 없음」 으로 삼키지 않는다 — status 'error' 로 돌려준다(부르는 쪽이 fail-closed).
//   · 결과는 1층 칸 상태의 재료가 아니다(설계서 §0-보2).
//   · **보류 관문(S14)**: 문장 묶음은 기출 문항에서 나온 미니 문항이다 — 그 문항의 시험이 보류 중이면 내지도 채점하지도 않는다.
//     판정이 실패하면 status 'error'(닫힘). 어휘 · 읽기 속도 재료는 기출 문항에서 나온 것이 아니라 판정 대상이 아니다.
import type { SupabaseClient } from '@supabase/supabase-js'

import type { ProbeRow } from '../cause-probe/availability'
import { examEmbargoDecision, examOfItem } from '../embargo-gate'
import type { CheckBasis } from './compute'
import { gradeSentence, gradeSpeed, gradeVocab, projectCheckSet, type CheckGrade, type CheckSetView, type CheckTool, type ChoiceResponse, type MaterialRow, type SpeedResponse } from './material'

export type Lookup<T> = { status: 'ok'; value: T } | { status: 'error' }
const COLS = 'material_id,tool,set_id,material_rev,seq,stratum,cell,content,answer,state,review'

async function materialRows(admin: SupabaseClient, tool: CheckTool, setId: string): Promise<Lookup<MaterialRow[]>> {
  const r = await admin.from('csat_check_material').select(COLS).eq('tool', tool).eq('set_id', setId).eq('state', 'open').order('seq').limit(200)
  if (r.error || !Array.isArray(r.data)) return { status: 'error' }
  return { status: 'ok', value: r.data as unknown as MaterialRow[] }
}

/** 문장 묶음이 가리키는 미니 문항 행과, 그 문항들의 지금 발행 판본 */
async function sentenceInputs(admin: SupabaseClient, mats: readonly MaterialRow[]): Promise<Lookup<{ probes: ProbeRow[]; current: Map<string, number> }>> {
  const ids = mats.map((m) => m.content.probe_id).filter((x): x is string => typeof x === 'string')
  if (ids.length === 0) return { status: 'ok', value: { probes: [], current: new Map() } }
  const p = await admin.from('csat_cause_probe').select('probe_id,item_id,analysis_version,probe_rev,kind,state,content,answer,target_option,review').in('probe_id', ids).limit(200)
  if (p.error || !Array.isArray(p.data)) return { status: 'error' }
  const all = p.data as unknown as ProbeRow[]
  // 보류 관문 — 보류 시험의 문항에서 나온 미니 문항은 뺀다. 판정 실패면 닫는다(재료 없음으로 삼키지 않는다)
  const gate = await examEmbargoDecision([...new Set(all.map((x) => examOfItem(x.item_id)))], { db: admin })
  if (gate.failed) return { status: 'error' }
  const probes = all.filter((x) => !gate.held.has(examOfItem(x.item_id)))
  const items = [...new Set(probes.map((x) => x.item_id))]
  if (items.length === 0) return { status: 'ok', value: { probes: [], current: new Map() } }
  const a = await admin.from('csat_item_analyses').select('item_id,version').eq('status', 'published').in('item_id', items).limit(1000)
  if (a.error || !Array.isArray(a.data)) return { status: 'error' }
  const current = new Map<string, number>()
  for (const x of a.data as { item_id: string; version: number }[]) current.set(x.item_id, Math.max(current.get(x.item_id) ?? 0, x.version))
  return { status: 'ok', value: { probes, current } }
}

/** 묶음 이름에 든 기준 표시(`speed-set-g1-1` → 고1 학평 기준용). 표시가 없으면 null(기준 공통 — 평가원 기준으로 만든 묶음) */
export function setBasisOf(setId: string): CheckBasis | null {
  const m = /-g([123])-/.exec(setId)
  return m ? (`hakpyeong_g${m[1]}` as CheckBasis) : null
}

/**
 * 이 도구에 열려 있는 묶음들(다시 할 때 아직 하지 않은 묶음을 고르는 데 쓴다) — 묶음 이름 순.
 * **기준별 묶음(S14)**: 그 기준용으로 만든 묶음(`-g1-` 식 표시)이 있으면 그것만, 없으면 표시 없는 공통 묶음만 돌려준다.
 * 기준을 주지 않으면 평가원 기준 — 다른 기준용 묶음은 섞이지 않는다.
 */
export async function listCheckSets(admin: SupabaseClient, tool: CheckTool, basis: CheckBasis = 'kice'): Promise<Lookup<{ setId: string; materialRev: string; cell: string | null; count: number }[]>> {
  const r = await admin.from('csat_check_material').select('set_id,material_rev,cell').eq('tool', tool).eq('state', 'open').order('material_id').limit(1000)
  if (r.error || !Array.isArray(r.data)) return { status: 'error' }
  const by = new Map<string, { setId: string; materialRev: string; cell: string | null; count: number }>()
  for (const x of r.data as { set_id: string; material_rev: string; cell: string | null }[]) {
    const e = by.get(x.set_id) ?? { setId: x.set_id, materialRev: x.material_rev, cell: x.cell, count: 0 }
    e.count += 1
    by.set(x.set_id, e)
  }
  const all = [...by.values()].sort((a, b) => a.setId.localeCompare(b.setId))
  const own = all.filter((x) => setBasisOf(x.setId) === basis)
  return { status: 'ok', value: own.length > 0 ? own : all.filter((x) => setBasisOf(x.setId) === null) }
}

/** 화면에 낼 묶음 — 정답 없는 투영. 열린 재료가 없으면 value null */
export async function loadCheckSet(admin: SupabaseClient, tool: CheckTool, setId: string): Promise<Lookup<CheckSetView | null>> {
  const rows = await materialRows(admin, tool, setId)
  if (rows.status !== 'ok') return rows
  if (tool !== 'sentence_check') return { status: 'ok', value: projectCheckSet(rows.value, tool, setId) }
  const s = await sentenceInputs(admin, rows.value)
  if (s.status !== 'ok') return s
  return { status: 'ok', value: projectCheckSet(rows.value, tool, setId, s.value.probes, s.value.current) }
}

export type CheckResponses =
  | { tool: 'vocab_check' | 'sentence_check'; setId: string; responses: ChoiceResponse[] }
  | { tool: 'speed_check'; setId: string; responses: SpeedResponse[] }

/** 응답을 채점해 문항별 정오와 「기준 대비 사실 · 오차 폭」 을 돌려준다. 정답 자체는 돌려주지 않는다 */
export async function gradeCheck(admin: SupabaseClient, input: CheckResponses): Promise<Lookup<CheckGrade>> {
  const rows = await materialRows(admin, input.tool, input.setId)
  if (rows.status !== 'ok') return rows
  if (input.tool === 'vocab_check') return { status: 'ok', value: gradeVocab(rows.value, input.setId, input.responses) }
  if (input.tool === 'speed_check') return { status: 'ok', value: gradeSpeed(rows.value, input.setId, input.responses) }
  const s = await sentenceInputs(admin, rows.value)
  if (s.status !== 'ok') return s
  return { status: 'ok', value: gradeSentence(rows.value, input.setId, s.value.probes, s.value.current, input.responses) }
}
