// apps/web/src/lib/play-factory/platform-sources.ts
import 'server-only'
import { createAdminClient } from '@/lib/supabase/admin'

export type PlaySourceKind = 'book' | 'word_set' | 'compose' | 'comic' | 'video' | 'worksheet'
export interface PlaySourceRef { kind: PlaySourceKind; id: string }
export interface PlayPlatformSource { ref: PlaySourceRef; title: string; status: string; ageBand: string | null; vLevel: number | null; ready: boolean; issues: string[]; qualityScope?: 'book' | 'article' }
type Row = Record<string, unknown>
export interface PlatformSourceDb { from(table: string): { select(columns: string): { eq(column: string, value: string): { maybeSingle(): Promise<{data: unknown; error: unknown}> } } } }
const RULES = {
  book: {table:'library_books', key:'id', columns:'id,title,status,age_band,book_v_level,copyright_safe_in_kr', v:'book_v_level'},
  word_set: {table:'shared_word_sets', key:'id', columns:'id,title,is_published,age_band,set_v_level', v:'set_v_level'},
  compose: {table:'library_articles', key:'id', columns:'id,title,status,age_band,article_v_level,copyright_safe_in_kr,compose_batch_id', v:'article_v_level'},
  comic: {table:'pd_comic_issues', key:'id', columns:'id,title,status,age_band,v_level,pd_basis', v:'v_level'},
  video: {table:'video_jobs', key:'video_id', columns:'video_id,stage,eval_fail,eval_unknown', v:''},
  worksheet: {table:'textbook_volume_renders', key:'brand_fingerprint', columns:'brand_fingerprint,volume_title,series,step,status,failed_checks', v:'step'},
} as const

/** Resolve current platform records each time; never copy a source body into the Play draft. */
export async function resolvePlayPlatformSources(refs: readonly PlaySourceRef[], client: PlatformSourceDb = createAdminClient() as unknown as PlatformSourceDb): Promise<PlayPlatformSource[]> {
  if (refs.length > 24) throw new Error('연결 자료는 최대 24개입니다.')
  const seen = new Set<string>()
  return Promise.all(refs.map(async ref => {
    if (!Object.hasOwn(RULES, ref.kind) || !/^[a-zA-Z0-9:_.-]{1,180}$/.test(ref.id) || seen.has(`${ref.kind}:${ref.id}`)) throw new Error('자료 종류·ID·중복을 확인하세요.')
    seen.add(`${ref.kind}:${ref.id}`)
    const rule = RULES[ref.kind]
    const result = await client.from(rule.table).select(rule.columns).eq(rule.key, ref.id).maybeSingle()
    if (result.error) throw new Error(`${ref.kind} 원천 자료 조회에 실패했습니다.`)
    const row = result.data as Row | null
    const ageBand = typeof row?.age_band === 'string' ? row.age_band : ref.kind === 'worksheet' && row?.series === 'everyen-play' ? 'kids' : null
    const vLevel = rule.v && typeof row?.[rule.v] === 'number' ? row[rule.v] as number : null
    const status = String(row?.status ?? row?.stage ?? (row?.is_published === true ? 'published' : 'draft'))
    const issues: string[] = []
    if (!row) issues.push('원천 ID 없음')
    if (ageBand !== 'kids') issues.push('아이 적합성 판정 필요')
    if (vLevel !== 0) issues.push('V0 판정 필요')
    if (status !== 'published') issues.push('원천 발행 필요')
    if ((ref.kind === 'book' || ref.kind === 'compose') && row?.copyright_safe_in_kr !== true) issues.push('권리 관문 필요')
    if (ref.kind === 'compose' && !row?.compose_batch_id) issues.push('재저작 공정 결과 필요')
    if (ref.kind === 'comic' && !row?.pd_basis) issues.push('권리 근거 필요')
    if (ref.kind === 'worksheet' && row?.failed_checks !== 0) issues.push('교재 검수 통과 필요')
    // video_jobs has no age/V-Level attestation: readiness must remain unknown, never inferred from a title.
    if (ref.kind === 'video' && (row?.eval_fail !== 0 || row?.eval_unknown !== 0)) issues.push('영상 평가 통과 필요')
    return {ref, title:String(row?.title ?? row?.volume_title ?? ref.id), status, ageBand, vLevel, ready:issues.length === 0, issues, ...(ref.kind === 'book' ? {qualityScope:'book' as const} : ref.kind === 'compose' ? {qualityScope:'article' as const} : {})}
  }))
}
