// scripts/play/open-books/reviews/r31/stage-gap-read.mts
// 31차 — 열린 바다 후보 가운데 아직 개발에 안 열린 책을 단계·막힘별로 센다(읽기만 · DB 쓰기 0).
// 실행(apps/web): node --env-file=<.env.local> --tls-max-v1.2 <tsx> --conditions=react-server --tsconfig tsconfig.json ../../scripts/play/open-books/reviews/r31/stage-gap-read.mts [--stage N]
import path from 'node:path'
import { createRequire } from 'node:module'
import type { SupabaseClient } from '@supabase/supabase-js'
import { loadStockBooks } from '../../../../../apps/web/src/lib/play-factory/band-stock-server'
import { isWordless, unmet, usesOpenSea } from '../../../../../apps/web/src/lib/play-factory/band-stock'

const { createClient } = createRequire(path.resolve('package.json'))('@supabase/supabase-js')
const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? ''
if (!url.includes('jajenrevcbmrpaliomxv')) throw new Error('개발 DB 가 아니다')
const db = createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } }) as SupabaseClient
const args = process.argv.slice(2)
const only = args.includes('--stage') ? Number(args[args.indexOf('--stage') + 1]) : null
const stock = (await loadStockBooks(db)).filter((b) => usesOpenSea(b.usage) && !isWordless(b))
const by: Record<string, Record<string, number>> = {}
for (const b of stock) {
  const u = unmet(b, 'dev')
  const key = u.length ? u.slice().sort().join('+') : 'open'
  const st = String(b.seaStage ?? '?')
  ;(by[st] ??= {})[key] = (by[st][key] ?? 0) + 1
  if (only !== null && b.seaStage === only && u.length) console.log(`${b.bookId} ${b.open?.kind ?? '-'} ${key} ${b.title}`)
}
console.log(JSON.stringify(by, null, 1))
