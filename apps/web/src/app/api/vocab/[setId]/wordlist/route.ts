// apps/web/src/app/api/vocab/[setId]/wordlist/route.ts
//
// CC BY-SA 4.0 단어 목록 — 동일조건변경허락 원자료로 고른 **게시된** 세트의 표제어만 CSV 로 내려 준다.
// 공개 목록이라 인증이 없다. 게시 전·원천 비공개·BY-SA 출처가 없는 세트는 404.
// 재실행 안전: 읽기만 한다.
import { NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { isDerivedSetSourceServable } from '@/lib/library/vocab/source-gate'
import { parseSourceAttributions } from '@/lib/library/vocab/attributions'
import { buildShareAlikeWordlistCsv, shareAlikeSources } from '@/lib/library/vocab/share-alike-wordlist'

export const dynamic = 'force-dynamic'

const MAX_WORDS = 2500
const PAGE = 1000

export async function GET(_req: Request, { params }: { params: { setId: string } }): Promise<Response> {
  const setId = params.setId
  if (!/^[0-9a-f-]{36}$/i.test(setId)) return NextResponse.json({ error: 'bad set id' }, { status: 400 })

  let supabase: ReturnType<typeof createAdminClient>
  try {
    supabase = createAdminClient()
  } catch {
    return NextResponse.json({ error: 'unavailable' }, { status: 503 })
  }

  const { data: setRow, error: setErr } = await supabase
    .from('shared_word_sets')
    .select('id, title, is_published, category, curation_query, source_attributions')
    .eq('id', setId)
    .maybeSingle()
  if (setErr) return NextResponse.json({ error: setErr.message }, { status: 500 })
  const row = setRow as { title: string; is_published: boolean; source_attributions: unknown } | null
  if (!row || !row.is_published) return NextResponse.json({ error: 'not found' }, { status: 404 })
  if (!(await isDerivedSetSourceServable(supabase as never, setRow as never))) {
    return NextResponse.json({ error: 'not found' }, { status: 404 })
  }
  const sources = shareAlikeSources(parseSourceAttributions(row.source_attributions))
  if (sources.length === 0) return NextResponse.json({ error: 'not found' }, { status: 404 })

  // PostgREST 는 1,000행에서 조용히 자른다 — 페이지를 넘겨 끝까지 읽는다.
  const words: string[] = []
  // 상한 +1 행까지 읽어 잘림 여부를 안다.
  let truncated = false
  for (let from = 0; from <= MAX_WORDS; from += PAGE) {
    const to = Math.min(from + PAGE, MAX_WORDS + 1) - 1
    const { data: page, error: wErr } = await supabase
      .from('shared_words')
      .select('word, sort_order')
      .eq('set_id', setId)
      .order('sort_order', { ascending: true })
      .range(from, to)
    if (wErr) return NextResponse.json({ error: wErr.message }, { status: 500 })
    const got = (page ?? []) as Array<{ word: string }>
    words.push(...got.map((r) => r.word))
    if (got.length < to - from + 1) break
  }
  if (words.length > MAX_WORDS) {
    words.length = MAX_WORDS
    truncated = true
  }
  if (words.length === 0) return NextResponse.json({ error: 'not found' }, { status: 404 })

  const csv = buildShareAlikeWordlistCsv({ setTitle: row.title, words, sources, truncated })
  return new Response(csv, {
    status: 200,
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="vocaflow-wordlist-${setId}.csv"`,
      'Cache-Control': 'public, max-age=300',
    },
  })
}
