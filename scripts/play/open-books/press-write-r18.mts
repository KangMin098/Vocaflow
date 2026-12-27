// scripts/play/open-books/press-write-r18.mts
// 열리는 책 18차 — 계약 판 15 elements.listen_read 값을 17차에 쓴 59권 꾸러미에 넣는다(2026-12-25 사용자 「승인」).
//   값 = 17차 build-plan listen_read_plan 의 press_words(16차 셈) · 원형을 잘못 뗀 두 곳만 쪽 글 꼴로 고침(Different Houses til←tiled → tiled · My first pair of shoes stock←stocking → stocking).
//     My Big Sister Can See Dragons 의 til 은 쪽 글 「'til」 그대로라 둔다.
//   basis = { words: 'r16 frequent-300-final', names: 'names-v14', threshold: 0.95, source: 'r17 build-plan listen_read_plan', fixes }.
//   꾸러미 = 지금 최신 행(17차에 쓴 revision · elements_sha256 그대로여야 함) 위에 listen_read 칸만 더해 새 revision(draft · 제출 안 함). listen_read 는 해시 제외 칸이라 elements_sha256 은 그대로다.
//   checkListenRead(쪽 글) 걸리면 그 책에서 멈춘다. 계획 sha = 정규화한 [{bookId, revision, before_sha, press_words}] sha256.
// 실행(apps/web): node --env-file=<.env.local> --tls-max-v1.2 <tsx> --conditions=react-server --tsconfig tsconfig.json ../../scripts/play/open-books/press-write-r18.mts
//   --plan <r17 build-plan.json> --out <plan.json> [--commit --confirm-sha <sha> --actor <uid> --backup <파일>]
import fs from 'node:fs'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { createRequire } from 'node:module'
import type { SupabaseClient } from '@supabase/supabase-js'
import { savePlayBundle } from '../../../apps/web/src/lib/play-factory/book-shelf-server'
import { checkListenRead, type PlayBookBundleElements } from '../../../apps/web/src/lib/play-factory/book-bundle'
import { sortedIlls } from '../../../apps/web/src/lib/play-factory/open-book-eval'

const EXCLUDE = '71dac5c6-23dc-4126-a4e8-5d77601dc618'
const FIX: Record<string, Record<string, string>> = { 'Different Houses': { til: 'tiled' }, 'My first pair of shoes': { stock: 'stocking' } }
const args = process.argv.slice(2)
const val = (n: string) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : undefined }
const need = (n: string) => { const v = val(n); if (!v) throw new Error(`--${n} 필요`); return v }
const canon = (v: unknown): unknown => Array.isArray(v) ? v.map(canon) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v as object).sort().map((k) => [k, canon((v as Record<string, unknown>)[k])])) : v
const sha = (v: unknown) => createHash('sha256').update(JSON.stringify(canon(v))).digest('hex')
const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? ''
if (!url.includes('jajenrevcbmrpaliomxv')) throw new Error('개발 DB 가 아니다')
const { createClient } = createRequire(path.resolve('package.json'))('@supabase/supabase-js')
const db = createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } }) as SupabaseClient

const planFile = JSON.parse(fs.readFileSync(need('plan'), 'utf8')) as { listen_read_plan: { bookId: string; title: string; press_words: string[] }[]; plan: { bundles: { bookId: string; after_sha: string }[] } }
const afterOf = new Map(planFile.plan.bundles.map((b) => [b.bookId, b.after_sha]))
const books = planFile.listen_read_plan.filter((b) => b.bookId !== EXCLUDE)
if (books.length !== 59) throw new Error(`59권이 아니다 ${books.length}`)
const rows: { bookId: string; title: string; revision: number; before_sha: string; press_words: string[]; fixes: Record<string, string> }[] = []
const cur = new Map<string, { revision: number; elements: Record<string, unknown> }>()
for (const b of books) {
  const { data: top, error } = await db.from('play_book_bundles').select('revision,status,elements,elements_sha256').eq('book_id', b.bookId).is('edition_id', null).order('revision', { ascending: false }).limit(1)
  if (error || !top?.length) throw new Error(`꾸러미 없음 ${b.title}`)
  const t = top[0] as { revision: number; status: string; elements: Record<string, unknown>; elements_sha256: string }
  if (t.elements_sha256 !== afterOf.get(b.bookId) || t.status !== 'draft') throw new Error(`17차에 쓴 행이 아니다 ${b.title}`)
  const fixes = FIX[b.title] ?? {}
  const press = [...new Set(b.press_words.map((w) => fixes[w] ?? w))]
  const { data: bk } = await db.from('library_books').select('illustrations').eq('id', b.bookId).single()
  const texts = sortedIlls(bk!.illustrations).map((i) => i.alt ?? '')
  const issues = checkListenRead({ version: 1, press_words: press, basis: { words: 'r16 frequent-300-final', names: 'names-v14', threshold: 0.95 } }, texts)
  if (issues.length) throw new Error(`쪽 글 검사 ${b.title}: ${issues.join('; ')}`)
  rows.push({ bookId: b.bookId, title: b.title, revision: t.revision, before_sha: t.elements_sha256, press_words: press, fixes })
  cur.set(b.bookId, t)
}
const planSha = sha(rows)
fs.writeFileSync(need('out'), JSON.stringify({ books: rows.length, words: rows.reduce((a, r) => a + r.press_words.length, 0), plan_sha: planSha, rows }, null, 1) + '\n')
console.log(JSON.stringify({ books: rows.length, words: rows.reduce((a, r) => a + r.press_words.length, 0), fixes: rows.filter((r) => Object.keys(r.fixes).length).map((r) => `${r.title}: ${JSON.stringify(r.fixes)}`), plan_sha: planSha }))

if (args.includes('--commit')) {
  if (need('confirm-sha') !== planSha) { console.error(`계획 sha 가 다르다: ${planSha}`); process.exit(2) }
  const actor = need('actor')
  fs.writeFileSync(need('backup'), JSON.stringify({ plan_sha: planSha, at: new Date().toISOString(), bundles: rows.map((r) => ({ bookId: r.bookId, revision: r.revision, elements_sha256: r.before_sha })) }, null, 1) + '\n')
  let n = 0
  for (const r of rows) {
    const { data: top } = await db.from('play_book_bundles').select('revision,elements_sha256').eq('book_id', r.bookId).is('edition_id', null).order('revision', { ascending: false }).limit(1)
    if (top?.[0]?.revision !== r.revision || top[0].elements_sha256 !== r.before_sha) throw new Error(`계획 뒤 꾸러미가 바뀜 ${r.title} — 멈춤(${n}권 씀)`)
    const e = cur.get(r.bookId)!.elements
    const elements = { ...e, listen_read: { version: 1, press_words: r.press_words, basis: { words: 'r16 frequent-300-final', names: 'names-v14', threshold: 0.95, source: 'r17 build-plan listen_read_plan', ...(Object.keys(r.fixes).length ? { fixes: r.fixes } : {}) } } } as unknown as PlayBookBundleElements
    const s = await savePlayBundle(actor, r.bookId, r.revision, elements, false, db)
    if (!s.bundle) throw new Error(`저장 거절 ${r.title}: ${s.check.issues.join(' | ')} — 멈춤`)
    if (s.bundle.elements_sha256 !== r.before_sha) throw new Error(`해시가 바뀜(listen_read 는 해시 제외여야 함) ${r.title} — 멈춤`)
    n++
  }
  console.log(JSON.stringify({ written: n }))
}
