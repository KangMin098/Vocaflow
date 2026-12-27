// scripts/play/open-books/reviews/r29/band-stock-read.mts
// 29차(12-27 19:45 조율) — 구간별 책 재고(특히 라 · 열린 바다)를 읽기만 해서 출력한다. 쓰기 0.
// 실행(apps/web): node --env-file=<.env.local> --tls-max-v1.2 <tsx> --conditions=react-server --tsconfig tsconfig.json ../../scripts/play/open-books/reviews/r29/band-stock-read.mts [--out <파일>]
import fs from 'node:fs'
import { loadStockBooks, loadDevOpenBooks } from '@/lib/play-factory/band-stock-server'
import { bandStock, BANDS, unmet, usesOpenSea, CONDITION_KO } from '@/lib/play-factory/band-stock'

const books = await loadStockBooks()
const st = bandStock(books, 30)
const dev = await loadDevOpenBooks()
const sea = books.filter((b) => usesOpenSea(b.usage))
const byStage: Record<string, number> = {}
for (const b of sea) { const k = String(b.seaStage ?? 'null'); byStage[k] = (byStage[k] ?? 0) + 1 }
const blockers: Record<string, number> = {}
for (const b of sea) for (const c of unmet(b, 'dev')) blockers[c] = (blockers[c] ?? 0) + 1
const blockersProd: Record<string, number> = {}
for (const b of sea) for (const c of unmet(b, 'prod')) blockersProd[c] = (blockersProd[c] ?? 0) + 1
const readyDev = sea.filter((b) => unmet(b, 'dev').length === 0).length
const readyProd = sea.filter((b) => unmet(b, 'prod').length === 0).length
const out = { bands: BANDS.map((d) => ({ key: d.key, label: d.label, min: d.min })), stock: st, sea: { total: sea.length, by_stage: byStage, ready_dev: readyDev, ready_prod: readyProd, unmet_dev: blockers, unmet_prod: blockersProd }, dev_open: dev.length, condition_ko: CONDITION_KO }
const i = process.argv.indexOf('--out'); if (i > 0) fs.writeFileSync(process.argv[i + 1], JSON.stringify(out, null, 1))
console.log(JSON.stringify({ rows: (st as unknown as { rows?: unknown[] }).rows ?? Object.keys(st), sea: out.sea, dev_open: dev.length }, null, 1).slice(0, 4000))
