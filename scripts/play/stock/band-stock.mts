// scripts/play/stock/band-stock.mts
// 구간별 재고(/admin/play 와 같은 함수)를 읽기만 해서 JSON 으로 낸다 — 진행 기록·음성 대기열 차례(A4)에 쓴다.
// 실행: pnpm --filter web exec tsx --conditions=react-server --tsconfig tsconfig.json ../../scripts/play/stock/band-stock.mts [--out <file>]
// 음성 대기열 차례(cli run --stock)의 기본 입력 = scripts/play/stock/band-stock.latest.json — --out 으로 그 파일을 덮어 새로 잰다(없으면 옛 차례).
import fs from 'node:fs'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { loadStockBooks } from '../../../apps/web/src/lib/play-factory/band-stock-server'
import { bandStock, BANDS, bandsOf, unmet } from '../../../apps/web/src/lib/play-factory/band-stock'

const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.SUPABASE_SERVICE_ROLE_KEY
if (!url || !key) throw new Error('Supabase 환경 변수 없음')
const db = createClient(url, key, { auth: { persistSession: false } }) as unknown as SupabaseClient
const books = await loadStockBooks(db)
const s = bandStock(books)
const out = {
  measured_at: new Date().toISOString(),
  books: s.books,
  rows: s.rows.map((r) => ({ band: r.def.key, label: r.def.label, min: r.def.min, prod: r.prod, dev: r.dev, draft: r.draft, gapProd: r.gapProd, gapDev: r.gapDev, byLevel: r.byLevel, blocked: r.blocked })),
  worst: s.worst,
  candidates: s.candidates,
  /** A4 — 책별 구간과 개발 기준 막힌 조건(대기열 차례용) */
  bookBands: books.map((b) => ({ bookId: b.bookId, title: b.title, bands: bandsOf(b), unmet: unmet(b, 'dev'), narration: b.narration })),
  clearOnly: BANDS.map((d) => ({ band: d.key, devClearAll: books.filter((b) => bandsOf(b).includes(d.key) && b.narration && b.narration.clearDone === b.narration.sentences && unmet(b, 'dev').filter((c) => c !== 'narration').length === 0).length })),
}
const i = process.argv.indexOf('--out')
if (i > 0) fs.writeFileSync(process.argv[i + 1], JSON.stringify(out, null, 2))
console.log(JSON.stringify({ ...out, bookBands: undefined }, null, 1))
