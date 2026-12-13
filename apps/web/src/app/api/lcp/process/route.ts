// apps/web/src/app/api/lcp/process/route.ts
// LCP v2.0 Phase 7 — Library pipeline worker endpoint
// pg_cron이 net.http_post로 호출. X-LCP-Token 헤더 인증.
// 1 메시지 처리: ingest → normalize → segment → analyze → auto_curate

import { NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import {
  ingestFromGutenberg,
  ingestFromFadedPage,
  ingestFromStandardEbooks,
  ingestFromWikibooks,
  ingestFromWikisource,
  ingestFromLibriVox,
  ingestFromOpenStax,
  ingestFromSimpleWikipedia,
  ingestFromStoryWeaver,
  ingestFromGdl,
  ingestFromBookDash,
  ingestFromBloom,
  ingestFromLetsRead,
  ingestFromAfricanStorybook,
  mergeAttributionMetadata,
  normalizeBook,
  segmentBook,
  analyzeBook,
} from '@vocaflow/library-pipeline'
import { bookLengthPublishBlock } from '@/lib/library/book-length-gate'
import { PICTURE_BOOK_SOURCES } from '@/lib/library/sourcing/genre-map'
import type { AnySeedSource } from '@/lib/library/seed-fetchers/types'
import { translationHoldDecision } from '@/lib/library/translation-rights-gate'

import { internalTokenMatches } from '@/lib/auth/internal-token'
import { normalizeAuthor, normalizeTitle } from '@/lib/library/bibliographic'
import { ARCHIVED_IMAGE_SOURCES, pictureBookAssetColumns, storageUploader } from '@/lib/library/picture-book-assets'
import { resolveCoverImageUrlWithSeed } from '@/lib/library/cover-image'

export const runtime = 'nodejs'
export const maxDuration = 300 //                Vercel Pro 5분
export const dynamic = 'force-dynamic'

interface ProcessBody {
  msg_id: number
  book_id: string
}

export async function POST(request: Request): Promise<NextResponse> {
  // ── 1. 환경 변수
  const supabaseUrl = process.env['NEXT_PUBLIC_SUPABASE_URL']
  const serviceKey = process.env['SUPABASE_SERVICE_ROLE_KEY']
  const token = process.env['LCP_INTERNAL_TOKEN']

  if (!supabaseUrl || !serviceKey || !token) {
    return NextResponse.json(
      {
        error:
          'Server config missing (SUPABASE_URL / SERVICE_ROLE_KEY / LCP_INTERNAL_TOKEN)',
      },
      { status: 500 },
    )
  }

  // ── 2. 인증
  // `!==` 를 쓰지 않는다 — 문자열 비교는 다른 글자를 만나는 순간 멈춰서 맞은 접두사가
  // 길수록 미세하게 느리고, 그 차이로 토큰을 한 글자씩 알아낼 수 있다. 이 게이트를
  // 통과하면 service_role 쓰기와 **유료 LLM 호출**까지 열리므로 가드는 이것 하나뿐이다.
  const reqToken = request.headers.get('X-LCP-Token')
  if (!internalTokenMatches(reqToken, token)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  // ── 3. 요청 파싱
  let body: ProcessBody
  try {
    body = (await request.json()) as ProcessBody
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 })
  }

  const { msg_id, book_id } = body
  if (!book_id || typeof msg_id !== 'number') {
    return NextResponse.json(
      { error: 'msg_id (number) and book_id (string) required' },
      { status: 400 },
    )
  }

  const client = createClient(supabaseUrl, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  })

  // ── 4. 파이프라인 실행
  try {
    // 4-1. library_books row 조회
    const { data: book, error: fetchError } = await client
      .from('library_books')
      .select('source, source_id, curation_metadata')
      .eq('id', book_id)
      .single()

    if (fetchError || !book) {
      throw new Error(
        `Book not found: ${book_id} (${fetchError?.message ?? 'no row'})`,
      )
    }

    if (!book.source_id) {
      throw new Error(`Book has no source_id: ${book_id}`)
    }

    // 4-2. status 업데이트 (각 단계별)
    const updateStatus = async (status: string): Promise<void> => {
      await client.from('library_books').update({ status }).eq('id', book_id)
    }

    await updateStatus('ingesting')
    let raw
    if (book.source === 'gutenberg') {
      raw = await ingestFromGutenberg(book.source_id as string)
    } else if (book.source === 'standard_ebooks') {
      raw = await ingestFromStandardEbooks(book.source_id as string)
    } else if (book.source === 'wikibooks') {
      raw = await ingestFromWikibooks(book.source_id as string)
    } else if (book.source === 'wikisource') {
      raw = await ingestFromWikisource(book.source_id as string)
    } else if (book.source === 'librivox') {
      raw = await ingestFromLibriVox(book.source_id as string)
    } else if (book.source === 'openstax') {
      raw = await ingestFromOpenStax(book.source_id as string)
    } else if (book.source === 'simple_wikipedia') {
      raw = await ingestFromSimpleWikipedia(book.source_id as string)
    } else if (book.source === 'storyweaver') {
      raw = await ingestFromStoryWeaver(book.source_id as string)
    } else if (book.source === 'gdl') {
      raw = await ingestFromGdl(book.source_id as string)
    } else if (book.source === 'book_dash') {
      raw = await ingestFromBookDash(book.source_id as string)
    } else if (book.source === 'faded_page') {
      raw = await ingestFromFadedPage(book.source_id as string)
    } else if (book.source === 'bloom') {
      raw = await ingestFromBloom(book.source_id as string) // BLOOM_API_KEY 없으면 명확한 오류
    } else if (book.source === 'lets_read') {
      raw = await ingestFromLetsRead(book.source_id as string)
    } else if (book.source === 'african_storybook') {
      raw = await ingestFromAfricanStorybook(book.source_id as string)
    } else {
      throw new Error(`Source not implemented: ${book.source}`)
    }

    await updateStatus('normalizing')
    const norm = normalizeBook(raw)

    await updateStatus('segmenting')
    const chapters = segmentBook(norm)

    if (chapters.length === 0) {
      throw new Error('Segment failed: 0 chapters')
    }

    await updateStatus('analyzing')
    const result = await analyzeBook(book_id, norm, chapters)

    // 4-3. library_books 메타 업데이트
    await client
      .from('library_books')
      .update({
        // 서지 표기는 소스 관행이 제각각이라 **넣는 순간** 정규화한다 — 카탈로그가 갈린 뒤
        // 백필로 쫓아가면 늘 늦는다(실측: 도치형 2 · 이중공백 6 · 문장형 제목 1).
        title: normalizeTitle(raw.title) ?? raw.title,
        author: normalizeAuthor(raw.author ?? null),
        author_birth_year: raw.author_birth_year ?? null,
        author_death_year: raw.author_death_year ?? null,
        language: raw.language,
        license: raw.license,
        source_url: raw.source_url,
        source_fetched_at: raw.fetched_at.toISOString(),
        cefr_level: result.cefr_level,
        cefr_confidence: result.cefr_confidence,
        word_count: result.word_count,
        chapter_count: result.chapter_count,
        reading_minutes: result.reading_minutes,
        llm_cost_usd: result.llm_cost_usd,
        status: 'curating',
      })
      .eq('id', book_id)

    // 그림책 자산(삽화·표지·낭독). StoryWeaver 는 삽화를 자체 저장소에 SHA-256 으로 보관하고 낭독은 저장하지 않는다.
    //   보관 실패는 throw → 아래 catch 가 failed 로 멈춘다(외부 주소가 섞인 책을 은행에 넣지 않는다).
    // 표지를 자체 저장소에 보관했으면 아래 시드 표지 해결이 원천 주소로 덮지 않는다(2026-12-13 GDL 표지가 원천 주소로 남던 결함).
    let coverArchived = false
    if (ARCHIVED_IMAGE_SOURCES.has(raw.source) || raw.illustrations || raw.cover_image_url || raw.audio_url) {
      const assets = await pictureBookAssetColumns(raw, storageUploader(client))
      coverArchived = ARCHIVED_IMAGE_SOURCES.has(raw.source) && typeof assets.cover_image_url === 'string'
      if (Object.keys(assets).length > 0) {
        const { error } = await client.from('library_books').update(assets).eq('id', book_id)
        if (error) throw new Error(`그림책 자산 저장 실패: ${error.message}`)
      }
    }

    // 그림책 소스 표기(CC BY 표기 의무) — curation_metadata.attribution 키 하나만 더한다(기존 키 보존).
    if (raw.attribution) {
      const { data: cm } = await client.from('library_books').select('curation_metadata').eq('id', book_id).single()
      const merged = mergeAttributionMetadata((cm as { curation_metadata?: unknown } | null)?.curation_metadata, raw)
      if (merged) {
        const { error } = await client.from('library_books').update({ curation_metadata: merged }).eq('id', book_id)
        if (error) console.warn(`[lcp/process] attribution 저장 실패: ${error.message}`)
      }
    }

    // 4-3.4 lemma backfill (best-effort) — direct-bind/추출/percentile 정상화 게이트.
    //   collect 보다 먼저: 바인딩된 단어는 lemma 채워져 collect 대상에서 제외됨.
    //   INSERT 시점 트리거(lbv_fill_lemma_after_insert, v06.120)가 1차 보장 — 여기는 잔여 스윕.
    //   주의: supabase-js rpc() 는 throw 하지 않고 { error } 를 반환 — 반드시 error 필드 검사.
    {
      const { error } = await client.rpc('backfill_book_lemmas', { p_book_id: book_id })
      if (error) console.warn(`[lcp/process] backfill_book_lemmas skipped: ${error.message}`)
    }

    // 4-3.45 도서 난이도 지수 산정 (best-effort) — book_v_level/CEFR/CEFR-J.
    //   backfill 직후(bound lemma 필요). LibraryCard 표시 + publish 게이트(publish_book_word_sets
    //   가 v_level >= book_v_level 필터 → book_v_level NULL 이면 강제게시 실패) 의존.
    //   rpc 는 무-throw({error} 반환) → per-call {error} 검사로 침묵실패 관측(#93 0679a2d + main 확장 RPC 결합).
    for (const fn of [
      'compute_book_vrl',
      'compute_book_chapter_v_levels', // 챕터별 V-level(v06.174 — 단일 라벨 편차 노출)
      'compute_book_cefrj',
      'compute_book_coverage', // 레벨별 기지어 커버리지(i+1)
    ] as const) {
      const { error } = await client.rpc(fn, { p_book_id: book_id })
      if (error) console.warn(`[lcp/process] ${fn} skipped: ${error.message}`)
    }

    // 4-3.47 표지 이미지 URL 해결 — **시드 우선, 원천 폴백**.
    //   StoryWeaver 는 ingester 가 표지 직접 제공(위 자산 persist) → 우회.
    //   시드 우선인 이유: 원천 재요청만 하던 동안 대량 드레인에서 스로틀·타임아웃에 걸려
    //   표지가 통째로 날아갔다(발행 8권 무표지, 그중 7권은 시드에 URL 이 있었다).
    if (book.source !== 'storyweaver' && !coverArchived) {
      try {
        const { url: coverUrl, via } = await resolveCoverImageUrlWithSeed(client, {
          source: book.source as string,
          sourceId: book.source_id as string,
        })
        if (coverUrl) {
          await client.from('library_books').update({ cover_image_url: coverUrl }).eq('id', book_id)
        } else {
          // 조용히 넘어가지 않는다 — 무표지 발행은 카탈로그에서 바로 보인다.
          console.warn(`[lcp/process] 표지 없음 (${book.source}/${book.source_id}) — 시드·원천 모두 실패`)
        }
        if (via === 'origin') console.info(`[lcp/process] 표지를 원천에서 받음 — 시드에 없었음`)
      } catch (e) {
        console.warn(`[lcp/process] 표지 해결 실패: ${e instanceof Error ? e.message : String(e)}`)
      }
    }

    // 4-3.5 미바인딩 단어를 archaic_candidates 로 수집 (best-effort)
    {
      const { error } = await client.rpc('collect_archaic_candidates', { p_book_id: book_id })
      if (error) console.warn(`[lcp/process] collect_archaic_candidates skipped: ${error.message}`)
    }

    // 4-4. auto_curate — 번역본은 번역자 권리가 확인될 때까지 자동 게시하지 않는다.
    //   copyright_safe_in_kr 트리거는 저자 사망연도·license 만 보므로(J08 2026-11-12)
    //   번역 권리 미확인이면 auto_curate_book 을 부르지 않고 'ready'(사람 검토)로 둔다.
    const hold = translationHoldDecision(
      {
        source: book.source as string,
        source_id: book.source_id as string,
        author: raw.author ?? null,
        language: raw.language,
        translators: raw.translators ?? null,
        raw_header: raw.raw_content.slice(0, 6000),
        curation_metadata: (book as { curation_metadata?: unknown }).curation_metadata ?? null,
      },
      new Date().getUTCFullYear(),
    )
    const lengthBlock = bookLengthPublishBlock(result.word_count, PICTURE_BOOK_SOURCES.has(book.source as AnySeedSource), raw.illustrations)
    let decision: unknown
    if (lengthBlock) {
      const { error } = await client.from('library_books').update({ status: 'ready', status_message: lengthBlock.message }).eq('id', book_id)
      if (error) throw new Error(`Book length hold failed: ${error.message}`)
      decision = { action: 'hold', reason: 'book_length', ...lengthBlock }
    } else if (hold) {
      await updateStatus('ready')
      console.warn(`[lcp/process] book_id=${book_id} 번역 권리 미확인 — 자동 게시 보류 (${hold.signals.join(', ')})`)
      decision = hold
    } else {
      const { data, error: curateError } = await client.rpc(
        'auto_curate_book',
        { p_book_id: book_id },
      )

      if (curateError) {
        throw new Error(`auto_curate_book failed: ${curateError.message}`)
      }
      decision = data
    }

    // 4-5. 메시지 archive (성공)
    {
      const { error } = await client.rpc('pgmq_archive', {
        p_queue_name: 'library_pipeline',
        p_msg_id: msg_id,
      })
      if (error) console.warn(`[lcp/process] pgmq_archive(success path) failed: ${error.message}`)
    }

    return NextResponse.json({
      ok: true,
      book_id,
      decision,
      cefr_level: result.cefr_level,
      cefr_confidence: result.cefr_confidence,
      vocab_count: result.words.length,
      llm_cost: result.llm_cost_usd,
    })
  } catch (err) {
    const errMsg = err instanceof Error ? err.message : String(err)
    console.error(`[lcp/process] book_id=${book_id} failed:`, err)

    // 실패 status 기록
    await client
      .from('library_books')
      .update({
        status: 'failed',
        status_message: errMsg.slice(0, 500),
      })
      .eq('id', book_id)

    // 메시지는 archive (재시도 무한루프 방지 — admin 이 status='failed' row 수동 검토)
    {
      const { error: archiveError } = await client.rpc('pgmq_archive', {
        p_queue_name: 'library_pipeline',
        p_msg_id: msg_id,
      })
      if (archiveError) console.warn(`[lcp/process] pgmq_archive(failure path) failed: ${archiveError.message}`)
    }

    return NextResponse.json({ ok: false, error: errMsg }, { status: 500 })
  }
}
