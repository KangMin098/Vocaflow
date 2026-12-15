// apps/web/src/lib/play-factory/kid-judge-server.ts
// 아이용 판정 대기열 조회·저장. 저장은 사람이 화면에서 고른 판정만(age_band IS NULL 인 행만 — 덮어쓰지 않음).
import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
import { createAdminClient } from '@/lib/supabase/admin'
import { KID_JUDGE_SOURCES, kidJudgeRecord, loopOf, suggestKidBand, withKidJudge, type KidDecisionInput, type KidJudgeRow } from './kid-judge'

const COLS = 'id,title,source,status,license,book_v_level,age_band,curation_metadata,illustrations'

interface Raw { id: string; title: string | null; source: string; status: string; license: string | null; book_v_level: number | null; age_band: string | null; curation_metadata: unknown; illustrations: unknown }

function toRow(r: Raw): KidJudgeRow & { ageBand: string | null } {
  const ills = Array.isArray(r.illustrations) ? (r.illustrations as { idx?: number; alt?: string | null }[]) : []
  const cm = (r.curation_metadata && typeof r.curation_metadata === 'object' ? r.curation_metadata : {}) as Record<string, unknown>
  const sw = cm.storyweaver as { level?: unknown } | undefined
  return {
    id: r.id, title: r.title ?? '(제목 없음)', source: r.source, status: r.status, license: r.license, vLevel: r.book_v_level,
    swLevel: sw && (typeof sw.level === 'string' || typeof sw.level === 'number') ? String(sw.level) : null,
    loop: loopOf(cm), ageBand: r.age_band,
    pages: [...ills].sort((a, b) => (a.idx ?? 0) - (b.idx ?? 0)).map((i) => (typeof i.alt === 'string' ? i.alt : '')),
  }
}

/** 그림책 원천 · 발행/준비 · 쪽 그림 있는 책 전부(판정 여부 무관 — 재고 표와 대기열이 같은 모집단을 본다). */
export async function loadKidJudgeBooks(client = createAdminClient() as unknown as SupabaseClient) {
  const { data, error } = await client.from('library_books').select(COLS).in('source', [...KID_JUDGE_SOURCES]).in('status', ['published', 'ready']).not('illustrations', 'is', null).limit(1000)
  if (error) throw new Error(error.message)
  return ((data ?? []) as Raw[]).map(toRow).filter((r) => r.pages.length > 0)
}

/** 사람 판정 저장 — 제안은 서버가 다시 계산해 ai_review 로 곁들인다. 이미 판정된 책은 건너뛰고 수를 돌려준다. */
export async function saveKidDecisions(actorId: string, decisions: readonly KidDecisionInput[], now: Date, client = createAdminClient() as unknown as SupabaseClient) {
  const ids = decisions.map((d) => d.id)
  const { data, error } = await client.from('library_books').select(COLS).in('id', ids)
  if (error) throw new Error(error.message)
  const byId = new Map(((data ?? []) as Raw[]).map((r) => [r.id, r]))
  let saved = 0
  const skipped: { id: string; why: string }[] = []
  for (const d of decisions) {
    const raw = byId.get(d.id)
    if (!raw) { skipped.push({ id: d.id, why: '책 없음' }); continue }
    if (raw.age_band !== null) { skipped.push({ id: d.id, why: '이미 판정됨' }); continue }
    const row = toRow(raw)
    const record = kidJudgeRecord(d.band, actorId, now, suggestKidBand(row))
    const { data: upd, error: uErr } = await client.from('library_books').update({ age_band: d.band, curation_metadata: withKidJudge(raw.curation_metadata, record) }).eq('id', d.id).is('age_band', null).select('id')
    if (uErr) throw new Error(uErr.message)
    if (!upd || upd.length === 0) { skipped.push({ id: d.id, why: '그사이 판정됨' }); continue }
    saved += 1
  }
  return { saved, skipped }
}
