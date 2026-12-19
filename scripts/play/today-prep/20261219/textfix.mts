// scripts/play/today-prep/20261219/textfix.mts
//
// 선정표 500권 낭독 글 검사(slate-directions.mjs → queue/targets.mjs textCheck)에 걸린 10권의 쪽 글 정리(2026-12-19).
// 원인(narration-plan.json slate_directions.text_check_books 실측):
//  - Let's Read 7권: 적재기 뒷장 판정이 「Comprehension Questions」·출판사 소개·ACR GCD 후원 안내([USAID])·헌사·요리법 부록을
//    못 걸러 쪽 글(library_books.illustrations[].alt)로 들어갔다. 적재기 규칙을 고친 뒤(packages/library-pipeline … isLetsReadBackMatterText)
//    같은 판정으로 첫 뒷장 쪽부터 끝까지 쪽 목록에서 뺀다 — 재적재(reprocess-book.mjs)는 챕터·어휘를 지우고 다시 넣으므로 쓰지 않는다.
//  - StoryWeaver 3권: 작가가 쓴 대괄호·중괄호 덧말([from another universe] 등) — 괄호만 둥근 괄호로 바꾼다(낱말·뜻 그대로).
//    StoryWeaver 재수집은 429 중이라 하지 않는다.
// 쓰기: library_books.illustrations 한 칸만(비삭제 갱신). 쓰기 직전 옛 값을 textfix-backup.json 에 이어 붙인다(덮지 않는다).
//       쓴 뒤 최신 원서 꾸러미를 checkBundleAgainstBook 로 다시 검사하고, 떨어지면 옛 값으로 되돌린다.
//       꾸러미·대기열·승인·발행·삭제 없음. 유료 호출 없음.
// 재실행 안전: 이미 정리된 책은 바뀔 것이 없어 건너뛴다.
// 실행(apps/web 에서):
//   pnpm exec tsx --tsconfig tsconfig.json --conditions react-server ../../scripts/play/today-prep/20261219/textfix.mts fix [--commit]
//   … textfix.mts fix --batch2 [--commit] — 2차 5권(Let's Read 2 · GDL 2 · ASB 1, 각 적재기 판정). 산출 textfix2-*.json
//   … textfix.mts measure   — 선정표의 다른 Let's Read 책 중 같은 뒷장 누수가 있는 책을 센다(읽기만)
// 꾸러미가 빠지는 쪽을 가리키면(여는 장면·질문 선택지) 쪽 글을 쓰지 않고 needs_bundle_fix 로 남긴다.
import fs from 'node:fs'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { checkBundleAgainstBook, latestOriginalBundle } from '../../../../apps/web/src/lib/play-factory/book-shelf-server'
import { isLetsReadBackMatterText } from '../../../../packages/library-pipeline/src/ingest/lets-read'
import { isGdlAppendixHead } from '../../../../packages/library-pipeline/src/ingest/gdl'
import { isAsbTailBackMatter } from '../../../../packages/library-pipeline/src/ingest/african-storybook'

const D = path.dirname(fileURLToPath(import.meta.url))
const repo = path.resolve(D, '../../../..')
for (const line of fs.readFileSync(path.join(repo, 'apps/web/.env.local'), 'utf8').split(/\r?\n/)) {
  const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/)
  if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '')
}
const args = process.argv.slice(2)
const cmd = args[0]
const COMMIT = args.includes('--commit')
const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } }) as unknown as SupabaseClient

interface Ill { idx: number; url?: string; alt?: string; sha256?: string; source_url?: string }
interface Book { id: string; title: string; source: string; illustrations: Ill[] }

/** StoryWeaver 작가 덧말 괄호 — 삽화 idx 와 정확한 글 조각(바뀐 뒤 글자·낱말은 그대로, 괄호만). */
const BRACKETS: Record<string, { title: string; idx: number; from: string; to: string }[]> = {
  '96ee90d7-a78b-4cf6-9e29-1a1e5b5d50b6': [{ title: 'LONE WARRIOR', idx: 7, from: 'JAY [from another universe] CAME', to: 'JAY (from another universe) CAME' }],
  'ed59866c-0955-415d-a449-3db29aa588a0': [{ title: 'THE KING OF THE GOLDEN MOUNTAIN', idx: 4, from: 'his clothes {clothes of a King}.', to: 'his clothes (clothes of a King).' }],
  'f560ced9-f718-41ae-9f2f-3c3350ba2aa8': [
    { title: "Sakura Sato's Mysterious Adventure with Wonder Pets", idx: 2, from: '"[kitty:-Cleo &puppy:-Tango]"', to: '"(kitty: Cleo & puppy: Tango)"' },
    { title: "Sakura Sato's Mysterious Adventure with Wonder Pets", idx: 7, from: 'spreading virus [c223] and', to: 'spreading virus (c223) and' },
  ],
}
/** 글 검사에 걸린 Let's Read 책(뒷장 누수 · 너무 긴 글). */
const LETS_READ = [
  '386316fb-2460-4342-afb1-8c7f080c7da9', // Transport
  '822f3a3f-79ea-4115-a9ac-f272e7f5e9e9', // Trees
  'a0a8c732-6b3e-49a4-bc68-76c0ec3fd06a', // About Birds
  'cb1e5a11-2ad7-4efb-a2e5-8286fb3530ca', // Keeping Clean
  'fc68bd07-db60-466a-b6fb-8ee95d1db7ad', // When Mama is Away
  'ab0ae0d8-1031-4e7e-bd43-ee85485bcbd8', // Dum Dum-a-Dum Biryani!
  '81f30f9e-a5b8-4f74-b9d1-0053a22b5065', // City of Stories
]

const sha = (v: unknown) => createHash('sha256').update(JSON.stringify(v)).digest('hex')
/** 2차(2026-12-19 조정자 지시): 첫 10권 밖에서 같은 뒷장 누수가 확인된 5권(textfix-measure.json · 전 원천 훑기). */
const BATCH2 = [
  '68763f98-394f-43eb-bff6-3b5c1387e806', // My Aunt Sells Fish (lets_read) — Pum Anh Lao 소개
  '6e008663-b074-453e-ab01-475ec2012b84', // How Heavy is Heavy (lets_read) — Think About It! · Answers:
  '6585e1cc-da30-4230-b057-0e11cfb8d7e2', // Peter's Peanuts (gdl) — Comprehension Questions
  '9d7e925c-62ea-4f62-995e-147a074582a7', // Papa and the Snake (gdl) — Comprehension Questions
  '099fec28-3982-455e-a66c-1dc3daa8e0b6', // Bohlale's adventure (african_storybook) — Questions 1.
]
const BATCH = args.includes('--batch2') ? 2 : 1
const PREFIX = BATCH === 2 ? 'textfix2' : 'textfix'

const sorted = (ills: Ill[]) => [...ills].sort((a, b) => a.idx - b.idx)

/** 원천별 적재기 판정(i = 쪽 순서, n = 쪽 수). GDL 은 적재기처럼 뒤쪽 절반에서만 부록 머리를 본다. */
function isBack(source: string, text: string, i: number, n: number): boolean {
  if (source === 'lets_read') return isLetsReadBackMatterText(text, i, n)
  if (source === 'gdl') return i >= n / 2 && isGdlAppendixHead(text)
  if (source === 'african_storybook') return isAsbTailBackMatter(text, i, n)
  return false
}

/** 적재기와 같은 판정: 첫 글 쪽 뒤 첫 뒷장 쪽부터 끝까지 뺀다. 반환 = 남길 삽화와 뺀 삽화. */
export function cutBackMatter(ills: Ill[], source = 'lets_read'): { keep: Ill[]; dropped: Ill[] } {
  const s = sorted(ills)
  const n = s.length
  const start = s.findIndex((x, i) => (x.alt ?? '').trim() && !isBack(source, (x.alt ?? '').trim(), i, n))
  if (start < 0) return { keep: s, dropped: [] }
  const cut = s.findIndex((x, i) => i > start && isBack(source, (x.alt ?? '').trim(), i, n))
  return cut < 0 ? { keep: s, dropped: [] } : { keep: s.slice(0, cut), dropped: s.slice(cut) }
}

async function loadBooks(ids: string[]): Promise<Book[]> {
  const out: Book[] = []
  for (let i = 0; i < ids.length; i += 50) {
    const { data, error } = await db.from('library_books').select('id,title,source,illustrations').in('id', ids.slice(i, i + 50))
    if (error || !data) throw new Error(`책 조회 실패: ${error?.message}`)
    out.push(...(data as Book[]))
  }
  return out
}

function plan(b: Book): { next: Ill[]; note: string[] } | null {
  const note: string[] = []
  let next = sorted(b.illustrations ?? []).map((x) => ({ ...x }))
  if (['lets_read', 'gdl', 'african_storybook'].includes(b.source)) {
    const { keep, dropped } = cutBackMatter(next, b.source)
    if (dropped.length) {
      next = keep
      for (const d of dropped) note.push(`뒷장 뺌 idx ${d.idx}: ${(d.alt ?? '(글 없음)').slice(0, 70)}`)
    }
  }
  for (const r of BRACKETS[b.id] ?? []) {
    const ill = next.find((x) => x.idx === r.idx)
    if (!ill?.alt) throw new Error(`${b.title}: idx ${r.idx} 글 없음`)
    if (ill.alt.includes(r.to)) continue
    if (ill.alt.split(r.from).length !== 2) throw new Error(`${b.title}: idx ${r.idx} 조각이 정확히 한 번 있지 않다 — ${r.from}`)
    ill.alt = ill.alt.replace(r.from, r.to)
    note.push(`괄호 idx ${r.idx}: ${r.from} → ${r.to}`)
  }
  return note.length ? { next, note } : null
}

async function fix() {
  const ids = BATCH === 2 ? BATCH2 : [...LETS_READ, ...Object.keys(BRACKETS)]
  const books = await loadBooks(ids)
  const backupFile = path.join(D, `${PREFIX}-backup.json`)
  const backup = fs.existsSync(backupFile) ? JSON.parse(fs.readFileSync(backupFile, 'utf8')) : { generated_by: 'textfix.mts', entries: [] as unknown[] }
  const results: unknown[] = []
  for (const id of ids) {
    const b = books.find((x) => x.id === id)
    if (!b) { results.push({ bookId: id, status: 'missing' }); continue }
    const p = plan(b)
    const before = { pages: b.illustrations.length, sha: sha(b.illustrations) }
    if (!p) { results.push({ bookId: id, title: b.title, status: 'unchanged', ...before }); continue }
    const row = { bookId: id, title: b.title, source: b.source, before, after: { pages: p.next.length, sha: sha(p.next) }, changes: p.note }
    // 꾸러미가 빠지는 쪽(삽화 번호 = 쪽 순서)을 가리키면 쪽 글을 쓰지 않고 꾸러미부터 고치도록 멈춘다.
    const current = await latestOriginalBundle(id, db)
    const refs = current ? [current.elements.opening?.illustration, ...(current.elements.questions ?? []).flatMap((q) => q.choices ?? [])].filter((n): n is number => Number.isInteger(n)) : []
    const outOfRange = refs.filter((n) => n >= p.next.length)
    if (outOfRange.length) { results.push({ ...row, status: 'needs_bundle_fix', refs_out_of_range: outOfRange }); continue }
    if (!COMMIT) { results.push({ ...row, status: 'dry', bundle_refs_max: refs.length ? Math.max(...refs) : null }); continue }
    backup.entries.push({ at: new Date().toISOString(), bookId: id, title: b.title, column: 'library_books.illustrations', sha: before.sha, value: b.illustrations })
    fs.writeFileSync(backupFile, JSON.stringify(backup, null, 1) + '\n')
    const { error } = await db.from('library_books').update({ illustrations: p.next }).eq('id', id)
    if (error) { results.push({ ...row, status: 'write_failed', error: error.message }); continue }
    const bundle = await latestOriginalBundle(id, db)
    const check = bundle ? await checkBundleAgainstBook(id, bundle.elements, db) : null
    if (check && !check.passed) {
      const { error: back } = await db.from('library_books').update({ illustrations: b.illustrations }).eq('id', id)
      results.push({ ...row, status: back ? 'check_failed_restore_failed' : 'check_failed_restored', issues: check.issues })
      continue
    }
    results.push({ ...row, status: 'written', bundle: bundle ? { id: bundle.id, revision: bundle.revision, check: 'passed' } : null })
  }
  const out = path.join(D, COMMIT ? `${PREFIX}-result.json` : `${PREFIX}-dry.json`)
  fs.writeFileSync(out, JSON.stringify({ generated_at: new Date().toISOString(), generator: 'scripts/play/today-prep/20261219/textfix.mts', commit: COMMIT, review: 'ai_review', ai_model: 'claude-opus-5-5', results }, null, 1) + '\n')
  for (const r of results as { title?: string; status: string; changes?: string[]; issues?: string[] }[]) console.log(r.status, r.title, r.changes?.length ?? 0, r.issues?.join(' | ') ?? '')
  console.log('→', path.relative(repo, out))
}

async function measure() {
  const books: (Book & { slate: { excluded?: unknown } | null })[] = []
  for (let from = 0; ; from += 100) {
    const { data, error } = await db.from('library_books').select('id,title,source,illustrations,slate:curation_metadata->play_slate_p500')
      .not('curation_metadata->play_slate_p500', 'is', null).eq('source', 'lets_read').order('id').range(from, from + 99)
    if (error || !data) throw new Error('선정표 조회 실패')
    books.push(...(data as typeof books))
    if (data.length < 100) break
  }
  const active = books.filter((b) => b.slate && !('excluded' in b.slate))
  const leaks = active.map((b) => ({ b, cut: cutBackMatter(b.illustrations ?? []) })).filter((x) => x.cut.dropped.length)
  const rows = leaks.map(({ b, cut }) => ({ bookId: b.id, title: b.title, in_textfix: LETS_READ.includes(b.id), pages: b.illustrations.length, keep: cut.keep.length, dropped: cut.dropped.map((d) => `${d.idx}: ${(d.alt ?? '(글 없음)').slice(0, 60)}`) }))
  const out = path.join(D, 'textfix-measure.json')
  fs.writeFileSync(out, JSON.stringify({ generated_at: new Date().toISOString(), generator: 'scripts/play/today-prep/20261219/textfix.mts measure', lets_read_active: active.length, leaking: rows.length, leaking_outside_textfix: rows.filter((r) => !r.in_textfix).length, books: rows }, null, 1) + '\n')
  console.log({ lets_read_active: active.length, leaking: rows.length, outside: rows.filter((r) => !r.in_textfix).length }, '→', path.relative(repo, out))
}

if (cmd === 'fix') await fix()
else if (cmd === 'measure') await measure()
else throw new Error('usage: textfix.mts fix [--commit] | measure')
