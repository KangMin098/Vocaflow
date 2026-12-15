// apps/web/src/lib/play-factory/stem-units-server.ts
//
// 탐험 유닛 저장·읽기 — 중심 책 library_books.curation_metadata.play_stem_unit(jsonb 키 하나, 마이그레이션 없음).
// 키가 아직 없으면(승인 SQL 미적용) 정적 시범 초안(stem-pilots.ts)을 보이고, 저장은 드라이런으로 결과만 돌려준다(쓰기 없음).
// 키가 있으면 기준 개정이 같을 때만 그 키 하나를 바꾼다(다른 키 보존 · 동시 편집은 conflict).

import 'server-only'

import type { SupabaseClient } from '@supabase/supabase-js'

import { createAdminClient } from '@/lib/supabase/admin'

import { STEM_UNIT_KEY, applyUnitEdit, readStemUnit, withStemUnit, type ExplorationUnit, type UnitEdit } from './stem'
import { STEM_PILOT_UNITS } from './stem-pilots'

export interface LoadedUnit { unit: ExplorationUnit; stored: boolean }

type Row = { id: string; curation_metadata: unknown }

export async function loadStemUnits(client: SupabaseClient = createAdminClient() as unknown as SupabaseClient): Promise<LoadedUnit[]> {
  const ids = STEM_PILOT_UNITS.map((u) => u.centerBook.id)
  const { data, error } = await client.from('library_books').select('id,curation_metadata').in('id', ids)
  if (error) throw new Error(error.message)
  const rows = new Map(((data ?? []) as Row[]).map((r) => [r.id, r]))
  return STEM_PILOT_UNITS.map((u) => {
    const saved = readStemUnit(rows.get(u.centerBook.id)?.curation_metadata)
    return saved && saved.id === u.id ? { unit: saved, stored: true } : { unit: u, stored: false }
  })
}

export type SaveUnitResult =
  | { status: 'saved' | 'dry_run' | 'unchanged'; unit: ExplorationUnit; changed: string[] }
  | { status: 'conflict'; currentRevision: number }
  | { status: 'not_found' }

export async function saveStemUnitEdit(id: string, baseRevision: number, edit: UnitEdit, editor: string, client: SupabaseClient = createAdminClient() as unknown as SupabaseClient): Promise<SaveUnitResult> {
  const pilot = STEM_PILOT_UNITS.find((u) => u.id === id)
  if (!pilot) return { status: 'not_found' }
  const { data, error } = await client.from('library_books').select('id,curation_metadata').eq('id', pilot.centerBook.id).maybeSingle()
  if (error) throw new Error(error.message)
  const row = data as Row | null
  if (!row) return { status: 'not_found' }
  const saved = readStemUnit(row.curation_metadata)
  const base = saved && saved.id === id ? saved : pilot
  if (base.contentRevision !== baseRevision) return { status: 'conflict', currentRevision: base.contentRevision }
  const { unit, changed } = applyUnitEdit(base, edit, editor)
  if (!changed.length) return { status: 'unchanged', unit, changed }
  if (!saved) return { status: 'dry_run', unit, changed }
  const { data: upd, error: uErr } = await client.from('library_books')
    .update({ curation_metadata: withStemUnit(row.curation_metadata, unit) })
    .eq('id', row.id)
    .eq(`curation_metadata->${STEM_UNIT_KEY}->>contentRevision`, String(baseRevision))
    .select('id')
  if (uErr) throw new Error(uErr.message)
  if (!upd || upd.length === 0) return { status: 'conflict', currentRevision: -1 }
  return { status: 'saved', unit, changed }
}
