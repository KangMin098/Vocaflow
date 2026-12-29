// scripts/play/open-books/apply-r17.mts
// 열리는 책 17차 쓰기 — build-r17 계획(전체 sha 8b4f13a4… · 구간 다 몫 f55d5bfd…, 2026-12-25 사용자 승인)을 개발 DB 에 쓴다.
//   계획 파일의 plan 을 다시 정규화해 sha 가 승인과 같을 때만 쓴다. 같은 책 둘(Sister! Sister!)은 --skip 으로 한 권만 넣는다(승인 범위의 부분집합).
//   차례 = 구간 다 먼저 → 라 섬6. 책마다 ① 카탈로그 play_usage 키 하나만 바꿈(withPlayUsage) ② 꾸러미 새 revision(draft · 제출 안 함).
//   계획 뒤 꾸러미 행이 바뀌었으면(before_sha 다름) 그 책에서 멈춘다. 쓰기 전에 앞 모습(꾸러미·카탈로그 행)을 --backup 파일로 남긴다. 삭제 없음.
// 실행(apps/web): node --env-file=<.env.local> --tls-max-v1.2 <tsx> --conditions=react-server --tsconfig tsconfig.json ../../scripts/play/open-books/apply-r17.mts
//   --plan <build-plan.json> --confirm-sha <전체 sha> --actor <개발 제작자 uid> --backup <파일> [--skip <bookId,…>] [--commit]
import fs from 'node:fs'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { createRequire } from 'node:module'
import type { SupabaseClient } from '@supabase/supabase-js'
import { savePlayBundle } from '../../../apps/web/src/lib/play-factory/book-shelf-server'
import type { PlayBookBundleElements } from '../../../apps/web/src/lib/play-factory/book-bundle'
import { bundleSha256 } from '../../../apps/web/src/lib/play-factory/book-bundle-hash'
import { withPlayUsage, type PlayUsage } from '../../../apps/web/src/lib/play-content/storyweaver-usage'

const APPROVED_SHA = '8b4f13a42441326049b047e673fa8e8b27c063f57593a695e20246a53a533742'
const args = process.argv.slice(2)
const val = (n: string) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : undefined }
const need = (n: string) => { const v = val(n); if (!v) throw new Error(`--${n} 필요`); return v }
const canon = (v: unknown): unknown => Array.isArray(v) ? v.map(canon) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v as object).sort().map((k) => [k, canon((v as Record<string, unknown>)[k])])) : v

const file = JSON.parse(fs.readFileSync(need('plan'), 'utf8')) as { plan: { bundles: Bundle[]; catalog: Cat[] } }
type Bundle = { bookId: string; title: string; band: string; expectedRevision: number; before_sha: string; after_sha: string; elements: PlayBookBundleElements }
type Cat = { catalog_id: string; imported_book_id: string; play_usage: PlayUsage }
const sha = createHash('sha256').update(JSON.stringify(canon(file.plan))).digest('hex')
if (sha !== APPROVED_SHA || need('confirm-sha') !== APPROVED_SHA) { console.error(`계획 sha 가 승인과 다르다: 지금 ${sha}`); process.exit(2) }
const skip = new Set((val('skip') ?? '').split(',').filter(Boolean))
const bundles = file.plan.bundles.filter((b) => !skip.has(b.bookId)).sort((a, b) => (a.band === b.band ? 0 : a.band === 'da' ? -1 : 1))
const catOf = new Map(file.plan.catalog.map((c) => [c.imported_book_id, c]))
for (const b of bundles) if (bundleSha256(b.elements) !== b.after_sha || !catOf.has(b.bookId)) throw new Error(`계획 안 어긋남 ${b.title}`)
console.log(JSON.stringify({ plan_sha: sha, write: bundles.length, skipped: [...skip], da: bundles.filter((b) => b.band === 'da').length, ra_island: bundles.filter((b) => b.band !== 'da').length }))
if (!args.includes('--commit')) process.exit(0)

const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? ''
if (!url.includes('jajenrevcbmrpaliomxv')) throw new Error('개발 DB 가 아니다')
const { createClient } = createRequire(path.resolve('package.json'))('@supabase/supabase-js')
const db = createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } }) as SupabaseClient
const actor = need('actor')
const ids = bundles.map((b) => b.bookId)
const { data: preB, error: eb } = await db.from('play_book_bundles').select('*').in('book_id', ids).is('edition_id', null)
const { data: preC, error: ec } = await db.from('library_seed_catalog').select('id,imported_book_id,curation_meta').in('imported_book_id', ids)
if (eb || ec) throw new Error(`앞 모습을 읽지 못함: ${eb?.message ?? ec?.message}`)
fs.writeFileSync(need('backup'), JSON.stringify({ plan_sha: sha, at: new Date().toISOString(), bundles: preB, catalog: preC }, null, 1) + '\n')
console.log(`앞 모습 저장 (꾸러미 ${preB?.length} · 카탈로그 ${preC?.length})`)
let n = 0
for (const b of bundles) {
  const { data: now } = await db.from('play_book_bundles').select('elements_sha256').eq('book_id', b.bookId).is('edition_id', null).eq('revision', b.expectedRevision).single()
  const { data: top } = await db.from('play_book_bundles').select('revision').eq('book_id', b.bookId).is('edition_id', null).order('revision', { ascending: false }).limit(1)
  if (!now || now.elements_sha256 !== b.before_sha || top?.[0]?.revision !== b.expectedRevision) throw new Error(`계획 뒤 꾸러미가 바뀜 ${b.title} — 멈춤(${n}권 씀)`)
  const c = catOf.get(b.bookId)!
  const { data: rows, error } = await db.from('library_seed_catalog').select('id,curation_meta').eq('imported_book_id', b.bookId)
  if (error || rows?.length !== 1 || rows[0].id !== c.catalog_id) throw new Error(`카탈로그 행이 계획과 다르다 ${b.title} — 멈춤`)
  const { error: e2 } = await db.from('library_seed_catalog').update({ curation_meta: withPlayUsage(rows[0].curation_meta, c.play_usage) }).eq('id', c.catalog_id)
  if (e2) throw new Error(`쓰임 쓰기 ${b.title}: ${e2.message}`)
  const r = await savePlayBundle(actor, b.bookId, b.expectedRevision, b.elements, false, db)
  if (!r.bundle) throw new Error(`저장 거절 ${b.title}: ${r.check.issues.join(' | ')} — 멈춤`)
  if (r.bundle.elements_sha256 !== b.after_sha) throw new Error(`저장된 내용이 계획과 다름 ${b.title} — 멈춤`)
  n++
  console.log(`저장 ${b.band} ${b.bookId.slice(0, 8)} ${b.title}: r${r.bundle.revision}`)
}
console.log(JSON.stringify({ written: n }))
