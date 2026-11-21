// apps/web/src/lib/lineart/server.ts
// 작업 L — 라인아트 스펙 서버 쪽: 레이아웃의 「이 장에 그림이 있나」 깃발과 API 의 스펙 + 줄 → 문장 표.
// 둘 다 요청자 세션(RLS)으로 읽는다 — book_lineart_specs 는 발행본만 읽히고, 본문(v_text_content)은 본인 글만 읽힌다.
import { createHash } from 'node:crypto'

import type { SupabaseClient } from '@supabase/supabase-js'
import type { LineArtSpec } from '@vocaflow/lineart'
import { validateSpec } from '@vocaflow/lineart/schema'

import { buildParagraphsFromContent } from '@/app/(main)/text/[id]/text-content-helpers'
import { locateReaderSentences, resolveLineStarts } from './resolve'

export function sha256Hex(content: string): string {
  return createHash('sha256').update(content, 'utf8').digest('hex')
}

/**
 * 레이아웃용 깃발 — 발행 스펙이 있고 그 스펙이 만든 본문(content_hash)과 지금 본문이 같을 때만 true.
 * 스펙 본문은 싣지 않는다(해시 한 줄만 읽는다). 읽기 실패는 false — 토글이 숨을 뿐 읽기 화면은 그대로다.
 */
export async function lineArtAvailable(
  client: SupabaseClient,
  bookId: string,
  chapterIdx: number,
  content: string,
): Promise<boolean> {
  if (!content) return false
  try {
    const { data, error } = await client
      .from('book_lineart_specs')
      .select('content_hash:spec->>content_hash')
      .eq('book_id', bookId)
      .eq('chapter_idx', chapterIdx)
      .eq('status', 'published')
      .maybeSingle()
    if (error || !data) return false
    const hash = (data as { content_hash: string | null }).content_hash
    return typeof hash === 'string' && hash === sha256Hex(content)
  } catch {
    return false
  }
}

export type LineArtPayload =
  | { ok: true; spec: LineArtSpec; lineStarts: number[] }
  | { ok: false; status: 400 | 401 | 404 | 409 | 500; reason: 'bad_request' | 'unauthenticated' | 'not_found' | 'content_changed' | 'invalid_spec' | 'unresolved' | 'read_failed'; detail?: string[] }

type TextRow = {
  id: string
  library_book_id: string | null
  chapter_idx: number | null
  content: string | null
  paragraph_offsets: number[] | null
  sentence_offsets: number[] | null
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** 글 하나의 라인아트 — 스펙 검증 · 본문 해시 대조 · 줄마다 화면 문장 id(anchor 확인까지) */
export async function loadLineArtForText(client: SupabaseClient, textId: string): Promise<LineArtPayload> {
  if (!UUID.test(textId)) return { ok: false, status: 400, reason: 'bad_request' }
  try {
    const { data: auth } = await client.auth.getUser()
    if (!auth?.user) return { ok: false, status: 401, reason: 'unauthenticated' }

    const { data: t, error: te } = await client
      .from('v_text_content')
      .select('id, library_book_id, chapter_idx, content, paragraph_offsets, sentence_offsets')
      .eq('id', textId)
      .maybeSingle()
    if (te) return { ok: false, status: 500, reason: 'read_failed' }
    const text = t as TextRow | null
    if (!text?.library_book_id || text.chapter_idx == null || !text.content) return { ok: false, status: 404, reason: 'not_found' }

    const { data: row, error: se } = await client
      .from('book_lineart_specs')
      .select('spec')
      .eq('book_id', text.library_book_id)
      .eq('chapter_idx', text.chapter_idx)
      .eq('status', 'published')
      .maybeSingle()
    if (se) return { ok: false, status: 500, reason: 'read_failed' }
    if (!row) return { ok: false, status: 404, reason: 'not_found' }

    const v = validateSpec((row as { spec: unknown }).spec)
    if (!v.ok) return { ok: false, status: 409, reason: 'invalid_spec', detail: v.errors.slice(0, 10) }
    if (v.spec.content_hash && v.spec.content_hash !== sha256Hex(text.content)) return { ok: false, status: 409, reason: 'content_changed' }

    const paragraphs = buildParagraphsFromContent(text.content, text.paragraph_offsets ?? [])
    const spans = locateReaderSentences(text.content, paragraphs)
    const r = resolveLineStarts(v.spec.lines, text.content, text.sentence_offsets ?? [], spans)
    if (r.problems.length) return { ok: false, status: 409, reason: 'unresolved', detail: r.problems.slice(0, 10) }
    return { ok: true, spec: v.spec, lineStarts: r.lineStarts }
  } catch {
    return { ok: false, status: 500, reason: 'read_failed' }
  }
}
