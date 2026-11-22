// apps/web/src/lib/csat/patterns/entry-server.ts
//
// B5 들어오기의 서버 조회 — 한 회 오답에 대해 따라가 보기 열림 여부와 응시자 정답률을 읽어 orderEntry 로 순서 · 까닭을 만든다.
// 정답률 숫자는 여기서만 읽고 구간으로 바꾼다(반환값에 숫자 없음). 기존 테이블 조회만 한다.

import 'server-only'

import type { SupabaseClient } from '@supabase/supabase-js'

import { probeAvailability, type ProbeRow } from '../cause-probe/availability'
import { canRevealExam } from '../embargo-gate'
import { selectSmall } from '../diagnosis/fetch'
import { orderEntry, type EntryRow } from './entry-order'

export async function loadEntryOrder(db: SupabaseClient, examId: string, wrongs: readonly { no: number; itemId: string | null; chosen: number | null }[]): Promise<EntryRow[]> {
  if (!(await canRevealExam(examId))) throw new Error('보류 시험 — 순서를 열 수 없다')
  const ids = wrongs.flatMap((w) => (w.itemId ? [w.itemId] : []))
  const [stats, items, probes] = await Promise.all([
    selectSmall<{ no: number; correct_rate: number | string | null }>(() => db.from('csat_item_response_stats').select('no, correct_rate').eq('exam_id', examId).eq('verified', true), 'csat_item_response_stats'),
    ids.length ? selectSmall<{ id: string; analysis_version: number | null }>(() => db.from('csat_items').select('id, analysis_version').in('id', ids), 'csat_items') : Promise.resolve([]),
    ids.length ? selectSmall<ProbeRow>(() => db.from('csat_cause_probe').select('probe_id,item_id,analysis_version,probe_rev,kind,state,content,answer,target_option,review').in('item_id', ids).eq('state', 'open'), 'csat_cause_probe') : Promise.resolve([]),
  ])
  const rate = new Map<number, number>()
  for (const s of stats) {
    const r = s.correct_rate === null ? NaN : Number(s.correct_rate)
    if (Number.isFinite(r)) rate.set(s.no, r)
  }
  const version = new Map(items.map((i) => [i.id, i.analysis_version ?? null]))
  const walkable = new Set<number>()
  for (const w of wrongs) {
    if (!w.itemId) continue
    const rows = probes.filter((p) => p.item_id === w.itemId)
    if (rows.length && probeAvailability(rows, version.get(w.itemId) ?? null, w.chosen).available) walkable.add(w.no)
  }
  return orderEntry(wrongs, walkable, rate)
}
