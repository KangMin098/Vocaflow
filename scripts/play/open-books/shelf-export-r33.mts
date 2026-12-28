// scripts/play/open-books/shelf-export-r33.mts
// 33차(12-28 04:10 조율 1~3) — 열린 바다 「혼자 읽기」로 개발 발행된 책(kind solo_read) 전부의 바탕 자료(읽기만 · DB 쓰기 0).
//   책마다: 단계 · 단계가 어디서 왔나(stage_basis: storyweaver_level | source_level | stored_stage | word_count) · 원천 수준 · 낱말 수 · 쪽 글 · 쪽 그림 주소.
//   ① 단계 3 → 4 옮김 검토(기준 = open-sea-stage.ts 그대로) · ② 책장 차림표 · ③ 「읽은 뒤 한 가지」 판정 청크의 입력이 된다.
//   그림은 판정 청크용으로 512px png 를 --img 폴더에 받는다(있으면 건너뜀 · 재실행 안전).
// 실행(apps/web): node --env-file=<.env.local> --tls-max-v1.2 <tsx> --conditions=react-server --tsconfig tsconfig.json ../../scripts/play/open-books/shelf-export-r33.mts --out <books.json> [--img <폴더>]
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import type { SupabaseClient } from '@supabase/supabase-js'
import { loadStockBooks } from '../../../apps/web/src/lib/play-factory/band-stock-server'
import { devOpenOf } from '../../../apps/web/src/lib/play-factory/band-stock'
import { openSeaStageFromSourceLevel } from '../../../apps/web/src/lib/play-factory/open-sea-stage'
import { sortedIlls, usageMetaOf } from '../../../apps/web/src/lib/play-factory/open-book-eval'

const require_ = createRequire(path.resolve('package.json'))
const { createClient } = require_('@supabase/supabase-js')
const args = process.argv.slice(2)
const val = (n: string) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : null }
const OUT = val('out')
if (!OUT) throw new Error('--out <books.json>')
const IMG = val('img')
const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? ''
if (!url.includes('jajenrevcbmrpaliomxv')) throw new Error('개발 DB 가 아니다')
const db = createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } }) as SupabaseClient

const stock = await loadStockBooks(db)
const solo = devOpenOf(stock).filter((b) => b.kind === 'solo_read')
const stockById = new Map(stock.map((b) => [b.bookId, b]))
const ids = solo.map((b) => b.bookId)
type BookRow = { id: string; title: string; source: string; source_id: string; word_count: number | null; curation_metadata: Record<string, unknown> | null; illustrations: unknown }
const rows = new Map<string, BookRow>()
const cats = new Map<string, Record<string, unknown> | null>()
for (let i = 0; i < ids.length; i += 100) {
  const part = ids.slice(i, i + 100)
  const [bk, cat] = await Promise.all([
    db.from('library_books').select('id,title,source,source_id,word_count,curation_metadata,illustrations').in('id', part),
    db.from('library_seed_catalog').select('imported_book_id,curation_meta').in('imported_book_id', part),
  ])
  if (bk.error || cat.error) throw new Error(bk.error?.message ?? cat.error?.message)
  for (const r of bk.data as BookRow[]) rows.set(r.id, r)
  for (const c of cat.data as { imported_book_id: string; curation_meta: Record<string, unknown> | null }[]) if (!cats.get(c.imported_book_id)) cats.set(c.imported_book_id, c.curation_meta)
}

const sharp = IMG ? require_('sharp') : null
const items = []
for (const s of solo) {
  const b = rows.get(s.bookId)
  const st = stockById.get(s.bookId)
  if (!b || !st) throw new Error(`책 없음 ${s.bookId}`)
  const meta = usageMetaOf(cats.get(s.bookId) ?? null, b as never) as Record<string, unknown> | null
  const sw = (b.curation_metadata?.storyweaver as { level?: unknown } | undefined)?.level
  const swLevel = sw == null || sw === '' ? null : Number(sw)
  // open-sea-stage.ts openSeaStage 와 같은 차례로 「어디서 왔나」만 따로 적는다(값은 loadStockBooks 의 seaStage 그대로).
  const basis = Number.isInteger(swLevel) ? 'storyweaver_level'
    : openSeaStageFromSourceLevel(b.source, meta?.reading_level) != null ? 'source_level'
    : openSeaStageFromSourceLevel('storyweaver', meta?.open_sea_stage) != null ? 'stored_stage' : 'word_count'
  const ills = sortedIlls(b.illustrations)
  const pages = []
  for (const [i, ill] of ills.entries()) {
    let image: string | null = null
    if (IMG && ill.url) {
      const file = path.join(IMG, b.id.slice(0, 8), `${i}.png`)
      if (!fs.existsSync(file)) {
        fs.mkdirSync(path.dirname(file), { recursive: true })
        const res = await fetch(ill.url)
        if (!res.ok) throw new Error(`그림 받기 실패 ${b.title} ${i}: ${res.status}`)
        await sharp(Buffer.from(await res.arrayBuffer())).resize({ width: 512, withoutEnlargement: true }).png().toFile(file)
      }
      image = path.resolve(file)
    }
    pages.push({ illustration: i, text: (ill.alt ?? '').trim(), image })
  }
  items.push({
    bookId: b.id, title: b.title, source: b.source, source_id: b.source_id, seaStage: st.seaStage, stage_basis: basis,
    source_level: Number.isInteger(swLevel) ? swLevel : meta?.reading_level ?? null, stored_stage: meta?.open_sea_stage ?? null,
    wordCount: st.wordCount ?? b.word_count, library_word_count: b.word_count, pages,
  })
}
items.sort((a, b) => (a.seaStage ?? 9) - (b.seaStage ?? 9) || a.title.localeCompare(b.title, 'en'))
const byStage = Object.fromEntries([1, 2, 3, 4].map((n) => [n, items.filter((x) => x.seaStage === n).length]))
const byBasis = Object.fromEntries([...new Set(items.map((x) => `${x.seaStage}:${x.stage_basis}`))].sort().map((k) => [k, items.filter((x) => `${x.seaStage}:${x.stage_basis}` === k).length]))
fs.mkdirSync(path.dirname(OUT), { recursive: true })
fs.writeFileSync(OUT, JSON.stringify({ made: '2026-12-28 33차', books: items.length, byStage, byBasis, items }, null, 1) + '\n')
console.log(JSON.stringify({ books: items.length, byStage, byBasis, pages: items.reduce((a, x) => a + x.pages.length, 0) }))
