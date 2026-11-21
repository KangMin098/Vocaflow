// apps/web/src/lib/csat/patterns/patterns-server.ts
//
// B6 내 오답 패턴의 서버 조회 — 시험 기록 보고서 · 처음 판단 기록 · 문항 유형을 읽어 buildWrongPatterns 에 넘긴다(기존 테이블 조회만).

import 'server-only'

import type { SupabaseClient } from '@supabase/supabase-js'

import { loadItemAnswers } from '../attempts/item-answer'
import { selectByChunks } from '../diagnosis/fetch'
import type { TrapFamily } from '../diagnosis/engine/types'
import { TRAP_FAMILY_NAME } from '../diagnosis/labels'
import { loadExamReport } from '../diagnosis/report'
import { buildWrongPatterns, type WrongPatterns } from './wrong-patterns'

export async function loadWrongPatterns(db: SupabaseClient, userId: string, base: string): Promise<{ patterns: WrongPatterns; typeNames: Record<string, string>; judgmentsReadable: boolean }> {
  const [{ report, typeNames }, answers] = await Promise.all([loadExamReport(db, userId), loadItemAnswers(db, userId)])
  const practice = answers.status === 'ok' ? answers.answers.filter((a) => a.phase === 'practice') : []
  const refs = [...new Set(practice.map((a) => a.itemRef))]
  const items = refs.length
    ? await selectByChunks<{ id: string; type_id: string | null }>(refs, 200, (chunk) => db.from('csat_items').select('id, type_id').in('id', chunk), 'csat_items')
    : []
  const typeOf = new Map(items.map((i) => [i.id, i.type_id]))
  const typeName = (t: string) => typeNames[t] ?? t
  const familyName = (f: string) => TRAP_FAMILY_NAME[f as TrapFamily]?.admin ?? f
  const patterns = buildWrongPatterns(
    report.wrongAll.map((w) => ({ itemId: w.itemId, sessionId: w.sessionId, typeId: w.typeId, family: w.family })),
    practice.map((a) => ({ itemRef: a.itemRef, typeId: typeOf.get(a.itemRef) ?? null, isCorrect: a.isCorrect, evidenceMatch: a.evidenceMatch })),
    base,
    familyName,
    typeName,
  )
  return { patterns, typeNames, judgmentsReadable: answers.status === 'ok' }
}
