// apps/web/src/lib/csat/patterns/patterns-server.ts
//
// B6 내 오답 패턴의 서버 조회 — 시험 기록 보고서 · 처음 판단 기록 · 원인 짚기의 근거 문장 미니 문항 · 문항 유형을 읽어
// buildWrongPatterns 에 넘긴다(기존 테이블 조회만 · 본인 행만).
// A5 패턴 재료(pattern-material.json · 정답 포함)는 이 서버 전용 모듈에서만 읽는다 — 화면 탐구 판본(csat_items.analysis_version)과
// 같고 보류(embargo) 관문을 통과한 문항만 넘기며, 반환값에는 집계 숫자 · 링크만 남는다.

import 'server-only'

import type { SupabaseClient } from '@supabase/supabase-js'

import { loadItemAnswers } from '../attempts/item-answer'
import { CAUSE_PROBE_TASK_KEY } from '../cause-probe/availability'
import { selectByChunks } from '../diagnosis/fetch'
import type { TrapFamily } from '../diagnosis/engine/types'
import { TRAP_FAMILY_NAME } from '../diagnosis/labels'
import { lureName } from '../method/lure-names'
import { loadExamReport } from '../diagnosis/report'
import { embargoedItemIds } from '../embargo-gate'
import { OPERATION_LABEL } from '../inquiry/labels'
import material from '../pattern-material.json'
import { buildWrongPatterns, type PatternMaterialItem, type SentenceProbe, type WrongPatterns } from './wrong-patterns'

interface RawMaterialItem { analysis_version: number; evidence: number[]; wrong: Record<string, string | null> }

/**
 * 쓸 수 있는 재료 문항 — 판본이 화면 탐구와 같고 보류가 아닌 것만(판정 실패면 embargoedItemIds 가 전부 보류로 돌려 재료를 안 쓴다).
 * 정답(answer)은 옮기지 않는다.
 */
export function usableMaterial(
  versions: ReadonlyMap<string, number | null>,
  held: ReadonlySet<string>,
  raw: Readonly<Record<string, RawMaterialItem>> = (material as { items: Record<string, RawMaterialItem> }).items,
): Map<string, PatternMaterialItem> {
  const out = new Map<string, PatternMaterialItem>()
  for (const [id, v] of versions) {
    const m = raw[id]
    if (!m || v == null || m.analysis_version !== v || held.has(id)) continue
    out.set(id, { evidence: m.evidence, wrong: m.wrong })
  }
  return out
}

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
  const raw = (material as { items: Record<string, RawMaterialItem> }).items
  const refs = [...new Set([...practice.map((a) => a.itemRef), ...report.wrongAll.flatMap((w) => (w.itemId ? [w.itemId] : []))])]
  // csat_items 에는 analysis_version 열이 없다(b-walk 2026-11-22 — 그 열을 고르면 조회가 실패해 화면 전체가 「불러오지 못했어요」 였다).
  // 분석 버전은 csat_item_analyses 의 published 최신 행에서 읽는다(learner.ts 의 문항 화면과 같은 기준).
  const items = refs.length
    ? await selectByChunks<{ id: string; type_id: string | null }>(refs, 200, (chunk) => db.from('csat_items').select('id, type_id').in('id', chunk), 'csat_items')
    : []
  const typeOf = new Map(items.map((i) => [i.id, i.type_id]))
  const matRefs = items.filter((i) => raw[i.id]).map((i) => i.id)
  const analyses = matRefs.length
    ? await selectByChunks<{ item_id: string; version: number | null }>(matRefs, 200, (chunk) => db.from('csat_item_analyses').select('item_id, version').eq('status', 'published').in('item_id', chunk), 'csat_item_analyses')
    : []
  const versions = new Map<string, number | null>(matRefs.map((id) => [id, null]))
  for (const a of analyses) {
    const cur = versions.get(a.item_id)
    if (typeof a.version === 'number' && (cur == null || a.version > cur)) versions.set(a.item_id, a.version)
  }
  const held = versions.size ? await embargoedItemIds([...versions.keys()]) : new Set<string>()
  const mat = usableMaterial(versions, held, raw)
  const typeName = (t: string) => typeNames[t] ?? t
  const familyName = (f: string) => TRAP_FAMILY_NAME[f as TrapFamily]?.admin ?? lureName(f) ?? OPERATION_LABEL[f] ?? f
  const patterns = buildWrongPatterns(
    report.wrongAll.map((w) => ({ itemId: w.itemId, sessionId: w.sessionId, typeId: w.typeId, family: w.family, chosen: w.chosen })),
    practice.map((a) => ({ itemRef: a.itemRef, typeId: typeOf.get(a.itemRef) ?? null, isCorrect: a.isCorrect, evidenceMatch: a.evidenceMatch, choice: a.choice, evidenceSentence: a.evidenceSentence })),
    base,
    familyName,
    typeName,
    probes,
    mat,
  )
  return { patterns, typeNames, judgmentsReadable: answers.status === 'ok' }
}
