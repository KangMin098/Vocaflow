// apps/web/src/app/kids/_data/record-export.ts
import type { SupabaseClient } from '@supabase/supabase-js'

/** Explicit column allowlists keep future private columns out of downloads. */
export const EXPORT_SECTIONS = [
  ['profile', 'kids_child_profiles', 'id,guardian_id,display_name,avatar,guardian_consent_at,created_at', ['id']],
  ['legacyProgress', 'kids_course_progress', 'child_id,guardian_id,course_id,revision,activity_index,updated_at', ['course_id', 'revision']],
  ['courseProgress', 'kids_curriculum_progress', 'child_id,guardian_id,course_id,revision,ordinal,activity_index,activity_count,completed_at,origin', ['ordinal']],
  ['unitQuizzes', 'kids_curriculum_quiz_receipts', 'id,child_id,guardian_id,unit_id,revision,attempt_no,answers,score,assisted,submitted_at,support_answers,support_completed_at', ['id']],
  ['activityResponses', 'play_activity_receipts', 'child_id,guardian_id,course_id,revision,activity_id,activity_index,response,created_at', ['course_id', 'revision', 'activity_id']],
  ['courseStarts', 'kids_course_starts', 'child_id,guardian_id,course_id,revision,started_at', ['course_id']],
  ['settings', 'kids_guardian_settings', 'child_id,guardian_id,daily_limit,equipped,updated_at,learning_days,learning_start_minute,learning_end_minute', ['child_id']],
  ['roomPurchases', 'kids_room_purchases', 'child_id,guardian_id,item_id,price,purchased_at', ['item_id']],
  ['bookReads', 'kids_book_reads', 'read_id,child_id,guardian_id,course_id,revision,book_id,page_count,page_receipts,opened_at,completed_at', ['read_id']],
  ['usageSessions', 'kids_usage_sessions', 'session_id,child_id,guardian_id,started_at', ['session_id']],
  ['usageIntervals', 'kids_usage_receipts', 'session_id,sequence,child_id,guardian_id,active,received_at,interval_start,interval_end', ['session_id', 'sequence']],
  ['bookFavorites', 'play_book_favorites', 'id,child_id,guardian_id,book_id,favorite,created_at', ['book_id']],
  ['praise', 'play_praise', 'id,child_id,guardian_id,kind,created_at,opened_at', ['id']],
  ['assessments', 'play_assessment_receipts', 'id,child_id,guardian_id,kind,level_id,quiz_revision,answers,score,created_at', ['id']],
  ['courseAssignments', 'play_level_assignments', 'id,child_id,guardian_id,level_id,source,start_ordinal,created_at', ['id']],
] as const

/** Caller must authenticate and verify ownership first. Uses only the caller's RLS client. */
export async function readPlayRecordExport(db: SupabaseClient, guardianId: string, childId: string, startedAt: string, signal?: AbortSignal) {
  const records: Record<string, Record<string, unknown>[]> = {}
  const counts: Record<string, number> = {}
  for (const [section, table, columns, keys] of EXPORT_SECTIONS) {
    const rows: Record<string, unknown>[] = [], seen = new Set<string>()
    let expected: number | undefined
    for (let offset = 0; ; offset += 500) {
      if (signal?.aborted) throw new Error('Export cancelled')
      let query = db.from(table).select(columns, { count: 'exact' }).eq(section === 'profile' ? 'id' : 'child_id', childId).eq('guardian_id', guardianId)
      for (const key of keys) query = query.order(key, { ascending: true })
      const result = await query.range(offset, offset + 499)
      if (result.error || !Array.isArray(result.data) || !Number.isSafeInteger(result.count) || result.count! < 0) throw new Error('Export unavailable')
      if (expected !== undefined && expected !== result.count) throw new Error('Records changed; retry export')
      expected = result.count!
      for (const item of result.data as unknown as Record<string, unknown>[]) {
        if (columns.split(',').some(key => !Object.hasOwn(item, key))) throw new Error('Incomplete record columns')
        if (item[section === 'profile' ? 'id' : 'child_id'] !== childId || item.guardian_id !== guardianId || keys.some(key => item[key] === undefined || item[key] === null)) throw new Error('Invalid record owner or identity')
        const identity = JSON.stringify(keys.map(key => item[key]))
        if (seen.has(identity)) throw new Error('Duplicate record page')
        seen.add(identity)
        // Project again: a malformed DB adapter must not bypass the allowlist.
        rows.push(Object.fromEntries(columns.split(',').map(key => [key, item[key]])))
      }
      if (rows.length > expected) throw new Error('Invalid record count')
      if (result.data.length < 500) {
        if (rows.length !== expected) throw new Error('Incomplete export')
        break
      }
    }
    if (section === 'profile' && rows.length !== 1) throw new Error('Profile unavailable')
    records[section] = rows; counts[section] = rows.length
  }
  if (signal?.aborted) throw new Error('Export cancelled')
  return {
    format: 'everyen-play-records', version: 1, startedAt, timezone: 'Asia/Seoul', counts,
    scope: '선택한 자녀의 서버 보관 전체 기간 기록. 각 항목을 순차 조회하며 단일 시점의 DB 스냅샷은 아닙니다.',
    excluded: ['기기에만 저장한 녹음·접근성 설정', '다른 자녀와 본 플랫폼 기록', '교재 본문·정답표·인증정보'],
    interpretation: '활동·노출·책 읽기·이용 시간은 숙달 판정이 아닙니다. legacyProgress는 이전 진행 사본이므로 courseProgress와 합산하지 마세요.',
    records,
  }
}
