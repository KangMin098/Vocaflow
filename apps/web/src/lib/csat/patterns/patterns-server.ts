// apps/web/src/lib/csat/patterns/patterns-server.ts
//
// B6 내 오답 패턴의 서버 조회 — 시험 기록 보고서 · 처음 판단 기록 · 원인 짚기의 근거 문장 미니 문항 · 문항 유형을 읽어
// buildWrongPatterns 에 넘긴다(기존 테이블 조회만 · 본인 행만).

import 'server-only'

import type { SupabaseClient } from '@supabase/supabase-js'

import { loadItemAnswers } from '../attempts/item-answer'
import { CAUSE_PROBE_TASK_KEY } from '../cause-probe/availability'
import { selectByChunks } from '../diagnosis/fetch'
import type { TrapFamily } from '../diagnosis/engine/types'
import { TRAP_FAMILY_NAME } from '../diagnosis/labels'
import { loadExamReport } from '../diagnosis/report'
import { buildWrongPatterns, type SentenceProbe, type WrongPatterns } from './wrong-patterns'

/**
 * 원인 짚기 「근거 문장」 미니 문항의 독립 시도(시각 순) — 판단 때 문장을 고르지 않은 오답도 근거를 짚었는지 여기서 안다.
 * 못 읽으면 빈 목록(판단 기록만으로 센다 · 화면은 그 수를 그대로 말한다).
 */
async function loadSentenceProbes(db: SupabaseClient, userId: string): Promise<SentenceProbe[]> {
  const r = await db.from('learning_task_attempts').select('item_ref, is_correct, help_level, response, answered_at')
    .eq('user_id', userId).eq('task_key', CAUSE_PROBE_TASK_KEY).eq('response->>kind', 'sentence')
    .order('answered_at', { ascending: true }).limit(1000)
  if (r.error || !Array.isArray(r.data)) {
    console.error('[csat patterns] sentence probes', r.error?.code ?? 'no-data')
    return []
  }
  return (r.data as { item_ref: unknown; is_correct: unknown; help_level: unknown }[])
    .filter((x) => typeof x.item_ref === 'string' && typeof x.is_correct === 'boolean' && x.help_level === 'independent')
    .map((x) => ({ itemRef: x.item_ref as string, found: x.is_correct as boolean }))
}

export async function loadWrongPatterns(db: SupabaseClient, userId: string, base: string): Promise<{ patterns: WrongPatterns; typeNames: Record<string, string>; judgmentsReadable: boolean }> {
  const [{ report, typeNames }, answers, probes] = await Promise.all([loadExamReport(db, userId), loadItemAnswers(db, userId), loadSentenceProbes(db, userId)])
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
    probes,
  )
  return { patterns, typeNames, judgmentsReadable: answers.status === 'ok' }
}
