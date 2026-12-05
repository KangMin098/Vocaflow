// apps/web/src/lib/teacher/band-distribution-query.ts
// 교사 학급의 구간·칸 분포 조회 — RPC `class_band_distribution`(집계만 · 교사 판정은 DB).
// RPC 가 아직 없으면(마이그레이션 승인 대기) 'pending', 다른 오류는 'failed' — 빈 학급과 구별한다.

import 'server-only'

import type { SupabaseClient } from '@supabase/supabase-js'

import { createClient } from '@/lib/supabase/server'

import { buildBandDistribution, type BandDistribution, type BandLevelRow } from './band-distribution'

export type ClassDistributionResult =
  | { kind: 'ok'; dist: BandDistribution }
  | { kind: 'pending' }
  | { kind: 'failed' }

const MISSING_FN = new Set(['PGRST202', '42883'])

export async function fetchClassBandDistribution(classId: string): Promise<ClassDistributionResult> {
  try {
    const sb = (await createClient()) as unknown as SupabaseClient
    const { data, error } = await sb.rpc('class_band_distribution', { p_class_id: classId })
    if (error) return MISSING_FN.has(error.code ?? '') ? { kind: 'pending' } : { kind: 'failed' }
    return { kind: 'ok', dist: buildBandDistribution((data ?? []) as BandLevelRow[]) }
  } catch {
    return { kind: 'failed' }
  }
}
