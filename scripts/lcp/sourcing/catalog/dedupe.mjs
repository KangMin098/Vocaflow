// scripts/lcp/sourcing/catalog/dedupe.mjs
//
// catalog dedupe — 작품 키로 판본을 묶어 curation_meta.work {key, primary, alternates, owned_book_id} 를 적는다.
// 보유 = 묶음 안 imported_book_id 또는 library_books(전 상태) 작품 키 일치. 재실행 안전(바뀐 행만 쓴다 · 다시 돌리면 0).
// work 키만 read-modify-write — 쓰기 직전 curation_meta 를 다시 읽어 다른 단계 키를 보존한다.

const W = '../../../../apps/web/src/lib/library'
const { computeWorks } = await import(`${W}/catalog/dedupe.ts`)

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

async function readAll(client, table, cols) {
  const out = []
  for (let from = 0; ; from += 1000) {
    const { data, error } = await client.from(table).select(cols).order('id').range(from, from + 999)
    if (error) throw new Error(`${table} 조회 실패: ${error.message}`)
    out.push(...data)
    if (data.length < 1000) return out
  }
}

export async function run(_argv, ctx) {
  const catalog = await readAll(ctx.client, 'library_seed_catalog', 'id, source, source_id, title, author, imported_book_id, work:curation_meta->work')
  const books = await readAll(ctx.client, 'library_books', 'id, title, author')
  const r = computeWorks(catalog, books)
  console.log(
    `  rows=${catalog.length} books=${books.length} groups=${r.groups} multi-edition=${r.multiEditionGroups} owned-rows=${r.ownedRows} no-key=${r.skippedNoKey} → 변경 ${r.patches.length}`,
  )
  if (!ctx.commit || r.patches.length === 0) return
  const byId = new Map(catalog.map((c) => [c.id, c]))
  for (let i = 0; i < r.patches.length; i += 200) {
    const chunk = r.patches.slice(i, i + 200)
    const { data, error } = await ctx.client
      .from('library_seed_catalog')
      .select('id, curation_meta')
      .in('id', chunk.map((p) => p.id))
    if (error) throw new Error(`curation_meta 재조회 실패: ${error.message}`)
    const meta = new Map(data.map((d) => [d.id, d.curation_meta ?? {}]))
    const rows = chunk.map((p) => {
      const c = byId.get(p.id)
      return { id: p.id, source: c.source, source_id: c.source_id, title: c.title, curation_meta: { ...meta.get(p.id), work: p.work } }
    })
    const { error: upErr } = await ctx.client.from('library_seed_catalog').upsert(rows, { onConflict: 'id', defaultToNull: false })
    if (upErr) throw new Error(`dedupe upsert 실패: ${upErr.message}`)
    await sleep(500)
  }
  console.log(`  기록 ${r.patches.length}행`)
}
