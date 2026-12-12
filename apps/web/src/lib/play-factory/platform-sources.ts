// apps/web/src/lib/play-factory/platform-sources.ts
import 'server-only'
import { createAdminClient } from '@/lib/supabase/admin'
import { brandFingerprint } from '@vocaflow/library-pipeline'
import { approvalIsCurrent } from '@/lib/play-video-sources/model'

export type PlaySourceKind = 'book' | 'word_set' | 'compose' | 'comic' | 'video' | 'worksheet' | 'open_video'
export interface PlaySourceRef { kind: PlaySourceKind; id: string }
export interface PlayPlatformSource { ref: PlaySourceRef; title: string; status: string; ageBand: string | null; vLevel: number | null; ready: boolean; issues: string[]; qualityScope?: 'book' | 'article' }
type Row = Record<string, unknown>
interface PlatformSourceQuery { eq(column: string, value: string | number): PlatformSourceQuery; maybeSingle(): Promise<{data: unknown; error: unknown}> }
export interface PlatformSourceDb { from(table: string): { select(columns: string): PlatformSourceQuery } }
const RULES = {
  book: {table:'library_books', key:'id', columns:'id,title,status,age_band,book_v_level,copyright_safe_in_kr,source,sw_level:curation_metadata->storyweaver->>level', v:'book_v_level'},
  word_set: {table:'shared_word_sets', key:'id', columns:'id,title,is_published,age_band,set_v_level', v:'set_v_level'},
  compose: {table:'library_articles', key:'id', columns:'id,title,status,age_band,article_v_level,copyright_safe_in_kr,compose_batch_id', v:'article_v_level'},
  comic: {table:'pd_comic_issues', key:'id', columns:'id,title,status,age_band,v_level,pd_basis', v:'v_level'},
  video: {table:'video_jobs', key:'video_id', columns:'video_id,stage,eval_fail,eval_unknown', v:''},
  worksheet: {table:'textbook_volume_renders', key:'band', columns:'brand_fingerprint,volume_title,series,band,status,failed_checks', v:'band'},
  open_video: {table:'play_video_sources', key:'id', columns:'id,title,status,age_band,v_level,kid_fit,rights_sha256,approved_sha256,license,source_id', v:'v_level'},
} as const

/** StoryWeaver 레벨 중 Play V0 원천으로 보는 것 — Emergent(카탈로그 '5')·Level 1. */
export const STORYWEAVER_V0_LEVELS: ReadonlySet<string> = new Set(['5', '1'])

/** Resolve current platform records each time; never copy a source body into the Play draft. */
export async function resolvePlayPlatformSources(refs: readonly PlaySourceRef[], client: PlatformSourceDb = createAdminClient() as unknown as PlatformSourceDb): Promise<PlayPlatformSource[]> {
  if (refs.length > 24) throw new Error('연결 자료는 최대 24개입니다.')
  const seen = new Set<string>()
  return Promise.all(refs.map(async ref => {
    if (!Object.hasOwn(RULES, ref.kind) || !/^[a-zA-Z0-9:_.-]{1,180}$/.test(ref.id) || seen.has(`${ref.kind}:${ref.id}`)) throw new Error('자료 종류·ID·중복을 확인하세요.')
    seen.add(`${ref.kind}:${ref.id}`)
    const rule = RULES[ref.kind]
    // The original pipeline row has PRIMARY KEY(series,band). A brand fingerprint
    // describes shared print styling and cannot identify an individual volume.
    const worksheet = ref.kind === 'worksheet' ? /^([a-z][a-z0-9-]{0,63}):(0|[1-9]|1[01])$/.exec(ref.id) : null
    if (ref.kind === 'worksheet' && !worksheet) throw new Error('워크시트는 시리즈:V-Level 주소로 연결하세요. 예: everyen-play:0')
    // play_video_sources.id is a uuid primary key; anything else would only become a failed DB read.
    if (ref.kind === 'open_video' && !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(ref.id)) throw new Error('외부 영상 원천은 승인된 후보 ID(uuid)로 연결하세요.')
    const query = client.from(rule.table).select(rule.columns)
    const result = await (worksheet ? query.eq('series', worksheet[1]).eq('band', Number(worksheet[2])) : query.eq(rule.key, ref.id)).maybeSingle()
    if (result.error) throw new Error(`${ref.kind} 원천 자료 조회에 실패했습니다.`)
    const row = result.data as Row | null
    const ageBand = typeof row?.age_band === 'string' ? row.age_band : ref.kind === 'worksheet' && row?.series === 'everyen-play' ? 'kids' : null
    // StoryWeaver 책은 StoryWeaver 학습 정보를 그대로 쓴다(2026-12-09 사용자 결정): Emergent('5')·Level 1 이면 Play V0 원천.
    const storyweaverV0 = ref.kind === 'book' && row?.source === 'storyweaver' && STORYWEAVER_V0_LEVELS.has(String(row?.sw_level ?? ''))
    const vLevel = storyweaverV0 ? 0 : rule.v && typeof row?.[rule.v] === 'number' ? row[rule.v] as number : null
    const status = String(row?.status ?? row?.stage ?? (row?.is_published === true ? 'published' : 'draft'))
    const issues: string[] = []
    if (!row) issues.push('원천 ID 없음')
    if (ageBand !== 'kids') issues.push('아이 적합성 판정 필요')
    if (vLevel !== 0) issues.push('V0 판정 필요')
    // An approved open-licensed candidate is the published equivalent; it never needs a separate publication step.
    if (ref.kind === 'open_video') {
      if (status !== 'approved') issues.push('영상 원천 승인 필요')
      else if (!approvalIsCurrent({status:'approved', approvedSha256:typeof row?.approved_sha256 === 'string' ? row.approved_sha256 : null, rightsSha256:String(row?.rights_sha256 ?? '')})) issues.push('승인 후 내용 변경 — 재승인 필요')
      if (row?.kid_fit !== 'fit') issues.push('아이 적합 판정 필요')
    } else if (status !== 'published') issues.push('원천 발행 필요')
    if ((ref.kind === 'book' || ref.kind === 'compose') && row?.copyright_safe_in_kr !== true) issues.push('권리 관문 필요')
    if (ref.kind === 'compose' && !row?.compose_batch_id) issues.push('재저작 공정 결과 필요')
    if (ref.kind === 'comic' && !row?.pd_basis) issues.push('권리 근거 필요')
    if (ref.kind === 'worksheet') {
      if (row && (row.series !== worksheet![1] || row.band !== Number(worksheet![2]))) issues.push('교재 원천 주소 불일치')
      if (row?.series !== 'everyen-play') issues.push('Play 전용 교재 발행 필요')
      // The existing publication pipeline writes text[], not a numeric fail count.
      // Missing/malformed checks remain unknown; only the actual empty array passes.
      if (!Array.isArray(row?.failed_checks) || row.failed_checks.some(check => typeof check !== 'string') || row.failed_checks.length !== 0) issues.push('교재 검수 통과 필요')
      if (row?.brand_fingerprint !== brandFingerprint()) issues.push('현재 교재 규격으로 재조판 필요')
    }
    // video_jobs has no age/V-Level attestation: readiness must remain unknown, never inferred from a title.
    if (ref.kind === 'video' && (row?.eval_fail !== 0 || row?.eval_unknown !== 0)) issues.push('영상 평가 통과 필요')
    return {ref, title:String(row?.title ?? row?.volume_title ?? ref.id), status, ageBand, vLevel, ready:issues.length === 0, issues, ...(ref.kind === 'book' ? {qualityScope:'book' as const} : ref.kind === 'compose' ? {qualityScope:'article' as const} : {})}
  }))
}
