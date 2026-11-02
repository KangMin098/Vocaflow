// apps/web/src/app/(main)/text/[id]/echo/page.tsx
//
// v06.32 — EchoMatch 따라읽기 메인 페이지.
// library_book chapter → library_chapters_master + content_chunks JOIN (content + sentence_offsets).
// 사용자 직접 입력 텍스트 → texts.content + splitIntoSentences fallback.
// T-0407 — 읽기 실패(texts 오류 · 도서 장 master/chunk 오류 · throw)는 404 · 「문장 없음」 이 아니라 EchoReadFailure.
//   도서 장의 texts.content 는 NULL 이라(본문은 content_chunks 뿐) 실패를 넘기면 빈 문장이 되기 때문이다.

import Link from 'next/link'
import { notFound } from 'next/navigation'
import type { SupabaseClient } from '@supabase/supabase-js'
import { ArrowLeft } from 'lucide-react'

import { createClient } from '@/lib/supabase/server'
import { splitIntoSentences } from '@/lib/echo/sentence-splitter'
import type { EchoSentence } from '@/components/echo/EchoMatchPlayer'
import { EchoMatchPlayerDynamic } from '@/components/echo/EchoMatchPlayerDynamic'
import { assembleEchoSentences } from '@/lib/echo/assemble-echo-sentences'

import { EchoReadFailure } from './read-failure'

interface PageProps {
  params: { id: string }
}

export const metadata = {
  title: '따라읽기',
}

export const dynamic = 'force-dynamic'

export default async function EchoModePage({ params }: PageProps) {
  console.log('[Echo] page start, id:', params.id)
  const client = (await createClient()) as unknown as SupabaseClient

  console.log('[Echo] fetching texts row...')
  let text: unknown = null
  try {
    const { data, error: textErr } = await client
      .from('texts')
      .select('id, title, content, chapter_title, chapter_idx, library_book_id')
      .eq('id', params.id)
      .maybeSingle()
    if (textErr) {
      console.error('[Echo] texts fetch err:', textErr)
      return <EchoReadFailure textId={params.id} />
    }
    text = data
  } catch (e) {
    console.error('[Echo] texts fetch threw:', e)
    return <EchoReadFailure textId={params.id} />
  }
  // 오류 없이 행이 없을 때만 404(없는 id · 남의 글)
  if (!text) {
    console.warn('[Echo] text row not found, 404')
    notFound()
  }

  const t = text as {
    id: string
    title: string | null
    content: string | null
    chapter_title: string | null
    chapter_idx: number | null
    library_book_id: string | null
  }
  console.log('[Echo] text fetched. library_book_id:', t.library_book_id, 'chapter_idx:', t.chapter_idx, 'has_content:', !!t.content)

  let bookTitle: string | null = null
  let chapterContent: string | null = t.content
  let sentenceOffsets: number[] | null = null
  // T-0345 — 참조 content_chunks 행을 실제로 읽었을 때만 짧은 줄을 끼운다(실패 뒤 offsets 는 예전 그대로 쓰되 끼우지 않음)
  let trustedChunk = false
  // 도서 장 본문 조회가 실패했는가 — 실패면 부분 본문 · 빈 문장으로 플레이어를 띄우지 않는다
  let libraryReadFailed = false

  // library_book chapter — library_chapters_master JOIN content_chunks 에서 본문 fetch
  if (t.library_book_id && t.chapter_idx != null) {
    console.log('[Echo] fetching book + chapter master...')
    try {
      const [{ data: book }, { data: chapter, error: chErr }] = await Promise.all([
        client
          .from('library_books')
          .select('title')
          .eq('id', t.library_book_id)
          .maybeSingle(),
        client
          .from('library_chapters_master')
          .select('chapter_title, sentence_offsets, content_hash')
          .eq('library_book_id', t.library_book_id)
          .eq('chapter_idx', t.chapter_idx)
          .maybeSingle(),
      ])
      if (chErr) {
        console.error('[Echo] chapter master err:', chErr)
        libraryReadFailed = true
      }

      bookTitle = (book as { title: string } | null)?.title ?? null

      const c = chapter as {
        chapter_title: string | null
        sentence_offsets: number[] | null
        content_hash: string | null
      } | null
      console.log('[Echo] chapter master:', { hasHash: !!c?.content_hash, sentenceCount: c?.sentence_offsets?.length ?? 0 })

      if (c?.content_hash) {
        console.log('[Echo] fetching content_chunks for hash...')
        const { data: chunk, error: ccErr } = await client
          .from('content_chunks')
          .select('content')
          .eq('hash', c.content_hash)
          .maybeSingle()
        if (ccErr) {
          console.error('[Echo] content_chunks err:', ccErr)
          libraryReadFailed = true
        }
        const chunkRow = chunk as { content: string } | null
        if (chunkRow?.content) {
          chapterContent = chunkRow.content
          trustedChunk = true
        }
        sentenceOffsets = c.sentence_offsets ?? null
        console.log('[Echo] content_chunks fetched. len:', chunkRow?.content?.length ?? 0)
      }
    } catch (e) {
      console.error('[Echo] library fetch chain failed:', e)
      libraryReadFailed = true
    }
  }
  if (libraryReadFailed) return <EchoReadFailure textId={t.id} />

  // sentence 추출 — sentence_offsets 우선, fallback splitIntoSentences.
  //   예전 id(4자 이상 조각 순번) · 장 표식 처리 · 순서는 그대로, 믿을 수 있는 장 본문일 때만 짧은 줄을 `-s<offset 순번>` 으로 끼운다.
  const sentences: EchoSentence[] = assembleEchoSentences({
    textId: t.id,
    chapterIdx: t.chapter_idx,
    content: chapterContent,
    offsets: sentenceOffsets,
    trustedChunk,
    split: splitIntoSentences,
  })
  console.log('[Echo] sentences ready, count:', sentences.length)

  const chapterTitle =
    t.chapter_title ?? (t.chapter_idx != null ? `Chapter ${t.chapter_idx}` : null)

  return (
    <div>
      <div className="mx-auto max-w-3xl px-6 pt-6">
        <Link
          href={`/text/${params.id}?mode=read`}
          // 63×18 이었다 — 44px 미만 탭 대상 · 포커스 표시 없음(2026-10-18 session-audit 실측). 높이와 포커스만 더한다.
          className="inline-flex min-h-11 items-center gap-2 rounded-[var(--r-md)] pr-2 font-body text-[12px] font-[500] text-[var(--t2)] transition-colors hover:text-[var(--p)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--p)]"
        >
          <ArrowLeft size={14} aria-hidden />
          본문으로
        </Link>
      </div>
      <EchoMatchPlayerDynamic
        textId={t.id}
        libraryBookId={t.library_book_id}
        bookTitle={bookTitle ?? t.title ?? undefined}
        chapterTitle={chapterTitle ?? undefined}
        sentences={sentences}
      />
    </div>
  )
}
