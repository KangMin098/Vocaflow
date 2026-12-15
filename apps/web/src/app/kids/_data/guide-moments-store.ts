// apps/web/src/app/kids/_data/guide-moments-store.ts
// 순간 기록 저장소 — play_guide_moments(승인 ① 2026-12-15 적용, sha256 72e41341…). 보호자 세션 클라이언트라 RLS 가 자기 자녀 행만 연다.
import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { GuideMomentsPort, GuideMomentsRecord, GuideMomentsRow } from '@/lib/play-content/guide-moments'

interface DbRow { child_id: string; book_id: string; read_at: string; moments: GuideMomentsRecord }
const COLS = 'child_id, book_id, read_at, moments'
const toRow = (r: DbRow): GuideMomentsRow => ({ childId: r.child_id, bookId: r.book_id, readAt: new Date(r.read_at).toISOString(), moments: r.moments })

export function guideMomentsStore(db: SupabaseClient, guardianId: string): GuideMomentsPort {
  const table = () => db.from('play_guide_moments')
  return {
    async save(row) {
      // 갱신 권한은 moments·updated_at 열에만 있다 → upsert 대신 고치기, 없으면 넣기
      const now = new Date().toISOString()
      const { data, error } = await table().update({ moments: row.moments, updated_at: now }).eq('child_id', row.childId).eq('book_id', row.bookId).eq('read_at', row.readAt).select('child_id')
      if (error) throw new Error(`guide moments save: ${error.message}`)
      if (data?.length) return
      const { error: ins } = await table().insert({ child_id: row.childId, guardian_id: guardianId, book_id: row.bookId, read_at: row.readAt, moments: row.moments, updated_at: now })
      if (ins) throw new Error(`guide moments save: ${ins.message}`)
    },
    async latest(childId, bookId) {
      const { data, error } = await table().select(COLS).eq('child_id', childId).eq('book_id', bookId).order('read_at', { ascending: false }).limit(1).maybeSingle()
      if (error) throw new Error(`guide moments latest: ${error.message}`)
      return data ? toRow(data as DbRow) : null
    },
    async list(childId, since) {
      let q = table().select(COLS).eq('child_id', childId).order('read_at', { ascending: false }).limit(200)
      if (since) q = q.gte('read_at', since)
      const { data, error } = await q
      if (error) throw new Error(`guide moments list: ${error.message}`)
      return (data as DbRow[]).map(toRow)
    },
    async markLinkDone(childId, bookId, readAt, at) {
      const { data, error } = await table().select(COLS).eq('child_id', childId).eq('book_id', bookId).eq('read_at', readAt).maybeSingle()
      if (error) throw new Error(`guide moments link: ${error.message}`)
      const row = data as DbRow | null
      if (!row || row.moments.linkDoneAt) return false
      const { error: upd } = await table().update({ moments: { ...row.moments, linkDoneAt: at }, updated_at: at }).eq('child_id', childId).eq('book_id', bookId).eq('read_at', readAt)
      if (upd) throw new Error(`guide moments link: ${upd.message}`)
      return true
    },
  }
}
