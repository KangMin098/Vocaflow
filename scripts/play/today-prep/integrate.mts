// scripts/play/today-prep/integrate.mts
//
// **Play 500 — 검사 통과한 무료 재료(오늘의 책 슬라이스)를 개발 초안(draft) 꾸러미에 연결. 기본 DRY-RUN.**
// 입력: 20261219/ 의 s1a·s1b·s2a·s2b·s3·s4.json(독립 검수 반영 완료). --slices s5 처럼 따로 주면 그 슬라이스만(결과 파일 integrate-result-<슬라이스>.json).
// 넣는 칸: page_words · retell · patterns · allowed_sentences · guardian — 질문 소리 없이도 checkBookMaterials 를 통과하는 형식(BookMaterials).
// 넣지 않는 칸: motto_questions — 형식이 질문 소리(promptAudio)를 요구한다(checkBookMaterials 「질문 소리 필요」). 자리 값을 넣으면
//   materialReadiness·slateProgress 가 질문을 준비됨으로 센다. 글 전용 칸은 기존 형식에 없다(새 형식 발명 금지) → 슬라이스 파일에 남긴다.
// 병합: 현재 elements 위에 키 하나씩 더한다. 이미 있는 키(낭독 저장이 쓴 page_words 등)는 덮지 않는다. narration·narration_v2 등 다른 칸 보존.
// 대상: 슬라이스 항목 중 skipped_reason·replace_candidate 없음 + 활성 선정표(excluded 없음) + 최신 원서 꾸러미 status='draft'
//   + 다른 작업 책(STEM 10·질문 묶음·과일책·연출표 시범) 아님. 슬라이스를 쓴 뒤 꾸러미 sha 가 바뀐 책은 쪽 글·삽화·쪽 번호가 지금도
//   같은지 보고 현재 elements 위에 병합한다(같지 않으면 건너뜀).
// 쓰기 = --commit: 갱신 전 elements 전체를 .local/today-prep-integrate-20261219/backup.jsonl 에 이어 쓴 뒤
//   publish.mjs 와 같은 sha 조건 갱신(id·revision·status draft·elements_sha256 일치 — revision 유지). 다시 읽어 sha·검사 확인,
//   실패하면 그 책만 옛 elements 로 되돌린다. 승인·제출·발행·삭제·유료 호출 없음. 키는 출력하지 않는다.
// 재실행 안전: 이미 넣은 키는 「이미 있음」으로 건너뛰어 변화 없음.
//
// 실행(apps/web 에서):
//   pnpm exec tsx --tsconfig tsconfig.json --conditions react-server ../../scripts/play/today-prep/integrate.mts [--commit] [--only <bookId,…>] [--slices s5]
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { checkBookMaterials, type PlayBookBundleElements } from '../../../apps/web/src/lib/play-factory/book-bundle'
import { bundleSha256 } from '../../../apps/web/src/lib/play-factory/book-bundle-hash'
import { checkBundleAgainstBook } from '../../../apps/web/src/lib/play-factory/book-shelf-server'
import { readNarrationV2 } from '../../../apps/web/src/lib/play-content/narration'

const here = path.dirname(fileURLToPath(import.meta.url))
const repo = path.resolve(here, '../../..')
for (const line of fs.readFileSync(path.join(repo, 'apps/web/.env.local'), 'utf8').split(/\r?\n/)) {
  const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/)
  if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '')
}
const args = process.argv.slice(2)
const arg = (n: string) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : undefined }
const COMMIT = args.includes('--commit')
const ONLY = arg('only') ? new Set(arg('only')!.split(',')) : null
const DEFAULT_SLICES = ['s1a', 's1b', 's2a', 's2b', 's3', 's4']
const SLICES = arg('slices') ? arg('slices')!.split(',') : DEFAULT_SLICES
// 기본 묶음이 아니면 결과·기록 파일을 따로 둔다(기본 묶음의 integrate-result.json 을 덮지 않는다).
const TAG = arg('slices') ? `-${SLICES.join('-')}` : ''
const DIR = path.join(here, '20261219')
const LOCAL = path.join(repo, '.local/today-prep-integrate-20261219')
const KEYS = ['page_words', 'retell', 'patterns', 'allowed_sentences', 'guardian'] as const
type Key = (typeof KEYS)[number]
const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } }) as unknown as SupabaseClient

interface Item {
  bookId: string; title: string; bundle_id: string; bundle_revision: number; bundle_sha: string
  page_words?: { page: number; text: string; words: string[] }[]
  retell?: { page?: number; image: string; imageAlt: string; keywords: string[] }[]
  patterns?: { frame: string; slot: string[] }[]; allowed_sentences?: string[]; guardian?: { talkKo?: string; missionKo?: string }
  questions?: unknown[]; skipped_reason?: string; replace_candidate?: unknown
}
type Ill = { url?: string; alt?: string; idx?: number }
interface Book { id: string; title: string; illustrations: Ill[] | null; curation_metadata: { play_slate_p500?: { excluded?: unknown } } }
interface Bundle { id: string; book_id: string; revision: number; status: string; elements: PlayBookBundleElements & Record<string, unknown>; elements_sha256: string }

const readJson = (rel: string) => JSON.parse(fs.readFileSync(path.join(repo, rel), 'utf8'))
const idsOf = (rel: string) => new Set<string>(((readJson(rel).clips ?? readJson(rel).directions ?? []) as { bookId?: string; book_id?: string }[]).map((c) => (c.bookId ?? c.book_id)!))
// 다른 작업이 맡은 책(공통 지침 「건너뛴다」 · readiness.mts OTHER_WORK 와 같은 목록)
const OTHER_WORK: Record<string, Set<string>> = {
  stem_ten: idsOf('scripts/kids/voice/stem-ten-directions.json'),
  question_next: idsOf('scripts/kids/voice/book-question-next.json'),
  question_lines: idsOf('scripts/kids/voice/book-question-lines.json'),
  question_stem: idsOf('scripts/kids/voice/book-question-stem.json'),
  narration_directions: new Set<string>((readJson('apps/web/src/lib/play-content/narration-directions.json').directions as { book_id: string }[]).map((d) => d.book_id)),
  fruit: new Set(['1b061424-e11b-4b1b-955c-c09efff60681']),
}

// 사용자 결정(2026-12-19)으로 선정표 제외 예정인 6권 — 제외 기록 여부와 무관하게 건너뛴다.
const EXCLUDE_PENDING = new Set([
  'ff645f6e-3b02-4bd5-b154-ff1db929ba52', // Reitumetse teaches her mother about AI
  '6158b723-82ae-464e-afd2-7ffbc479ea1d', // Anton goes to school
  '8930eb45-b561-4949-8eef-d5e89f31137a', // Adjoa and the Magic Bubble
  '8bff431a-7376-4213-82af-94bba46c3020', // Amahi gets a Library
  'd7fbca52-f443-4171-8950-f715744cf912', // Who is following Orok?
  '475d9b8c-d563-4cca-a37f-599f51363613', // Why do we need bees?
])

const eq = (a: unknown, b: unknown) => bundleSha256(a as PlayBookBundleElements) === bundleSha256(b as PlayBookBundleElements) // 키 순서 무관 비교
const textPages = (ills: Ill[]) => [...ills].sort((a, b) => (a.idx ?? 0) - (b.idx ?? 0)).filter((i) => i.alt?.trim())

/** 슬라이스 항목 → 꾸러미 칸 값(BookMaterials 형식). */
function materials(it: Item): Partial<Record<Key, unknown>> {
  const out: Partial<Record<Key, unknown>> = {}
  if (it.page_words?.length) out.page_words = it.page_words.map(({ page, text, words }) => ({ page, text, words }))
  if (it.retell?.length) out.retell = it.retell.map(({ image, imageAlt, keywords }) => ({ image, imageAlt, keywords }))
  if (it.patterns?.length) out.patterns = it.patterns.map(({ frame, slot }) => ({ frame, slot }))
  if (it.allowed_sentences?.length) out.allowed_sentences = it.allowed_sentences
  if (it.guardian && (it.guardian.talkKo || it.guardian.missionKo)) out.guardian = { ...(it.guardian.talkKo ? { talkKo: it.guardian.talkKo } : {}), ...(it.guardian.missionKo ? { missionKo: it.guardian.missionKo } : {}) }
  return out
}

/** 슬라이스 재료가 지금 책·꾸러미와 맞는지(쪽 글·쪽 번호·삽화). 어긋난 이유 목록. */
function staleness(it: Item, book: Book, cur: Bundle): string[] {
  const why: string[] = []
  const tp = textPages(book.illustrations ?? [])
  const pw = it.page_words ?? []
  if (pw.length !== tp.length || pw.some((p, i) => p.page !== i + 1 || p.text !== tp[i].alt!.trim())) why.push('쪽 글·순번이 지금 원서와 다름')
  const urls = new Set((book.illustrations ?? []).map((i) => i.url))
  if ((it.retell ?? []).some((r) => !urls.has(r.image))) why.push('다시 말하기 그림이 지금 삽화에 없음')
  const v2 = readNarrationV2(cur.elements)
  if (v2) {
    const byPage = new Map<number, string[]>()
    for (const s of v2.sentences) byPage.set(s.page, [...(byPage.get(s.page) ?? []), s.text])
    const clean = (t: string) => t.trim().replace(/\s+/g, ' ')
    const off = [...byPage].filter(([page, ts]) => clean(ts.join(' ')) !== clean(pw[page - 1]?.text ?? ''))
    if (off.length) why.push(`연출표 쪽 글과 다름(쪽 ${off.map(([p]) => p).join(',')})`)
  } else if (Array.isArray(cur.elements.narration) && cur.elements.narration.length && tp.length !== (book.illustrations ?? []).length) {
    why.push('옛 낭독(v1)은 원서 순번 — 글 없는 삽화가 있어 쪽 번호가 어긋남')
  }
  return why
}

interface Plan {
  bookId: string; title: string; slice: string; bundle_id?: string; revision?: number
  action: 'update' | 'skip'; reason?: string; detail?: string[]
  sha_in_slice?: string; before_sha?: string; after_sha?: string; sha_drift?: boolean
  added?: Key[]; kept_existing?: Key[]; kept_differs?: Key[]
  after?: PlayBookBundleElements; before?: PlayBookBundleElements
}

async function load(ids: string[]) {
  const books = new Map<string, Book>(), bundles = new Map<string, Bundle>()
  for (let i = 0; i < ids.length; i += 50) {
    const part = ids.slice(i, i + 50)
    const { data: b, error } = await db.from('library_books').select('id,title,illustrations,curation_metadata').in('id', part)
    if (error) throw new Error(`책 읽기 실패: ${error.message}`)
    for (const x of (b ?? []) as Book[]) books.set(x.id, x)
    const { data: u, error: e2 } = await db.from('play_book_bundles').select('id,book_id,revision,status,elements,elements_sha256').in('book_id', part).is('edition_id', null)
    if (e2) throw new Error(`꾸러미 읽기 실패: ${e2.message}`)
    for (const r of (u ?? []) as Bundle[]) { const o = bundles.get(r.book_id); if (!o || r.revision > o.revision) bundles.set(r.book_id, r) }
  }
  return { books, bundles }
}

async function planAll(): Promise<Plan[]> {
  const items: { slice: string; it: Item }[] = []
  for (const s of SLICES) for (const it of (JSON.parse(fs.readFileSync(path.join(DIR, `${s}.json`), 'utf8')).items as Item[])) if (!ONLY || ONLY.has(it.bookId)) items.push({ slice: s, it })
  const dup = items.map((x) => x.it.bookId).filter((id, i, a) => a.indexOf(id) !== i)
  const { books, bundles } = await load([...new Set(items.map((x) => x.it.bookId))])
  const plans: Plan[] = []
  for (const { slice, it } of items) {
    const p: Plan = { bookId: it.bookId, title: it.title, slice, action: 'skip', sha_in_slice: it.bundle_sha }
    plans.push(p)
    const skip = (reason: string, detail?: string[]) => { p.reason = reason; if (detail?.length) p.detail = detail; return true }
    if (dup.includes(it.bookId) && skip('duplicate_in_slices')) continue
    if (it.skipped_reason && skip('slice_skipped', [it.skipped_reason])) continue
    if (it.replace_candidate && skip('replace_candidate')) continue
    if (EXCLUDE_PENDING.has(it.bookId) && skip('slate_excluded_pending')) continue
    const book = books.get(it.bookId), cur = bundles.get(it.bookId)
    if (!book && skip('no_book')) continue
    const slate = book!.curation_metadata?.play_slate_p500
    if ((!slate || 'excluded' in slate) && skip('slate_excluded', slate && 'excluded' in slate ? [String(slate.excluded)] : [])) continue
    const other = Object.entries(OTHER_WORK).filter(([, s]) => s.has(it.bookId)).map(([k]) => k)
    if (other.length && skip('other_work', other)) continue
    if (!cur && skip('no_bundle')) continue
    p.bundle_id = cur!.id; p.revision = cur!.revision; p.before_sha = cur!.elements_sha256
    if (cur!.status !== 'draft' && skip(`status_${cur!.status}`)) continue
    if (bundleSha256(cur!.elements) !== cur!.elements_sha256 && skip('stored_sha_inconsistent')) continue
    p.sha_drift = cur!.id !== it.bundle_id || cur!.revision !== it.bundle_revision || cur!.elements_sha256 !== it.bundle_sha
    const stale = staleness(it, book!, cur!)
    if (stale.length && skip('stale_conflict', stale)) continue
    const want = materials(it)
    const after = { ...cur!.elements } as PlayBookBundleElements & Record<string, unknown>
    p.added = []; p.kept_existing = []; p.kept_differs = []
    for (const k of KEYS) {
      if (want[k] === undefined) continue
      if (after[k] !== undefined) { p.kept_existing.push(k); if (!eq(after[k], want[k])) p.kept_differs.push(k); continue }
      after[k] = want[k]; p.added.push(k)
    }
    if (!p.added.length && skip('nothing_to_add')) continue
    const mi = checkBookMaterials(after, (book!.illustrations ?? []).length)
    if (mi.length && skip('materials_check_fail', mi)) continue
    const c = await checkBundleAgainstBook(it.bookId, after, db)
    if (!c.passed && skip('bundle_check_fail', c.issues)) continue
    p.action = 'update'; p.after_sha = bundleSha256(after); p.after = after; p.before = cur!.elements
  }
  return plans
}

async function commit(plans: Plan[]) {
  fs.mkdirSync(LOCAL, { recursive: true })
  const backup = path.join(LOCAL, 'backup.jsonl')
  for (const p of plans.filter((x) => x.action === 'update')) {
    fs.appendFileSync(backup, JSON.stringify({ at: new Date().toISOString(), bookId: p.bookId, title: p.title, bundle_id: p.bundle_id, revision: p.revision, status: 'draft', elements_sha256: p.before_sha, elements: p.before }) + '\n')
    const { data, error } = await db.from('play_book_bundles').update({ elements: p.after, elements_sha256: p.after_sha })
      .eq('id', p.bundle_id!).eq('revision', p.revision!).eq('status', 'draft').eq('elements_sha256', p.before_sha!).select('id')
    if (error) throw new Error(`꾸러미 쓰기 실패 ${p.bundle_id}: ${error.message}`)
    if (!data?.length) { p.action = 'skip'; p.reason = 'changed_meanwhile'; continue }
    // 다시 읽어 확인
    const { data: row, error: e2 } = await db.from('play_book_bundles').select('id,revision,status,elements,elements_sha256').eq('id', p.bundle_id!).single()
    const problems: string[] = []
    if (e2 || !row) problems.push('재조회 실패')
    else {
      if (row.elements_sha256 !== p.after_sha || bundleSha256(row.elements) !== p.after_sha) problems.push('재조회 sha 불일치')
      if (row.revision !== p.revision || row.status !== 'draft') problems.push('개정·상태 바뀜')
      const { data: bk } = await db.from('library_books').select('illustrations').eq('id', p.bookId).single()
      const mi = checkBookMaterials(row.elements, (bk?.illustrations ?? []).length)
      const c = await checkBundleAgainstBook(p.bookId, row.elements, db)
      problems.push(...mi, ...(c.passed ? [] : c.issues))
    }
    if (problems.length) {
      const { data: rb } = await db.from('play_book_bundles').update({ elements: p.before, elements_sha256: p.before_sha })
        .eq('id', p.bundle_id!).eq('elements_sha256', p.after_sha!).select('id')
      p.action = 'skip'; p.reason = rb?.length ? 'rolled_back' : 'rollback_failed'; p.detail = problems
      continue
    }
    ;(p as Plan & { written?: boolean }).written = true
  }
}

/**
 * rollback --ids a,b [--reason r]: backup.jsonl 의 갱신 전 elements 로 되돌린다(DRY-RUN 기본, --commit 으로 씀).
 * 조건: 지금 sha = integrate-result.json 의 after_sha(그 사이 다른 쓰기가 있으면 건드리지 않는다). integrate-result.json 의 그 행을 skip 으로 고친다.
 */
async function rollback(ids: string[], reason: string) {
  const backup = fs.readFileSync(path.join(LOCAL, 'backup.jsonl'), 'utf8').trim().split('\n').map((l) => JSON.parse(l) as { bookId: string; bundle_id: string; revision: number; elements_sha256: string; elements: PlayBookBundleElements })
  const resFile = path.join(DIR, `integrate-result${TAG}.json`)
  const res = JSON.parse(fs.readFileSync(resFile, 'utf8')) as { summary: Record<string, unknown>; rows: (Plan & { written?: boolean })[] }
  for (const id of ids) {
    const b = backup.filter((x) => x.bookId === id).at(0) // 첫 백업 = 이 작업 전 원래 elements
    const row = res.rows.find((r) => r.bookId === id && r.written)
    if (!b || !row) { console.log(`rollback ${id}: 백업·갱신 기록 없음`); continue }
    if (bundleSha256(b.elements) !== b.elements_sha256) throw new Error(`백업 sha 불일치 ${id}`)
    console.log(`rollback ${row.title}: ${row.after_sha!.slice(0, 12)} → ${b.elements_sha256.slice(0, 12)}${COMMIT ? '' : ' (DRY-RUN)'}`)
    if (!COMMIT) continue
    const { data, error } = await db.from('play_book_bundles').update({ elements: b.elements, elements_sha256: b.elements_sha256 })
      .eq('id', b.bundle_id).eq('revision', b.revision).eq('status', 'draft').eq('elements_sha256', row.after_sha!).select('id')
    if (error) throw new Error(`되돌리기 실패 ${id}: ${error.message}`)
    if (!data?.length) { console.log(`  그 사이 바뀜 — 되돌리지 않음`); continue }
    const { data: now } = await db.from('play_book_bundles').select('elements_sha256').eq('id', b.bundle_id).single()
    if (now?.elements_sha256 !== b.elements_sha256) throw new Error(`되돌린 뒤 sha 불일치 ${id}`)
    Object.assign(row, { action: 'skip', reason, written: false, rolled_back_to: b.elements_sha256 })
  }
  if (COMMIT) {
    const upd = res.rows.filter((r) => r.action === 'update')
    const s = res.summary as Record<string, unknown> & { skip_by_reason: Record<string, number> }
    s.update = upd.length; s.written = res.rows.filter((r) => r.written).length
    s.skip_by_reason = res.rows.filter((r) => r.action === 'skip').reduce((a, r) => { a[r.reason!] = (a[r.reason!] ?? 0) + 1; return a }, {} as Record<string, number>)
    s.added_keys = upd.flatMap((r) => r.added ?? []).reduce((a, k) => { a[k] = (a[k] ?? 0) + 1; return a }, {} as Record<string, number>)
    s.by_slice = upd.reduce((a, r) => { a[r.slice] = (a[r.slice] ?? 0) + 1; return a }, {} as Record<string, number>)
    fs.writeFileSync(resFile, JSON.stringify(res, null, 1) + '\n')
    console.log(JSON.stringify({ update: s.update, written: s.written, skip_by_reason: s.skip_by_reason }, null, 1))
  }
}
if (args[0] === 'rollback') {
  await rollback(arg('ids')!.split(','), arg('reason') ?? 'rolled_back')
  process.exit(0)
}

const plans = await planAll()
if (COMMIT) await commit(plans)
const count = <T,>(xs: T[], f: (x: T) => string) => xs.reduce((a, x) => { const k = f(x); a[k] = (a[k] ?? 0) + 1; return a }, {} as Record<string, number>)
const upd = plans.filter((p) => p.action === 'update')
const summary = {
  mode: COMMIT ? 'COMMIT' : 'DRY-RUN', items: plans.length,
  update: upd.length, written: COMMIT ? plans.filter((p) => (p as { written?: boolean }).written).length : 0,
  update_with_sha_drift: upd.filter((p) => p.sha_drift).length,
  skip_by_reason: count(plans.filter((p) => p.action === 'skip'), (p) => p.reason!),
  added_keys: count(upd.flatMap((p) => p.added ?? []), (k) => k),
  kept_existing: count(upd.flatMap((p) => p.kept_existing ?? []), (k) => k),
  kept_existing_differs: count(upd.flatMap((p) => p.kept_differs ?? []), (k) => k),
  by_slice: count(upd, (p) => p.slice),
  not_inserted: { motto_questions: '질문 소리(promptAudio) 필수 형식 — 글 전용 칸 없음. 영어 질문 글은 슬라이스 파일에 남김(유료 질문 소리 제작 입력).' },
}
const rows = plans.map(({ after: _a, before: _b, ...r }) => r)
fs.mkdirSync(LOCAL, { recursive: true })
fs.writeFileSync(path.join(LOCAL, `${COMMIT ? 'result' : 'dry'}${TAG}.json`), JSON.stringify({ at: new Date().toISOString(), summary, rows }, null, 1) + '\n')
if (COMMIT) fs.writeFileSync(path.join(DIR, `integrate-result${TAG}.json`), JSON.stringify({
  generated_at: new Date().toISOString(), generator: 'scripts/play/today-prep/integrate.mts', review: 'ai_review', ai_model: arg('ai-model') ?? 'claude-opus-5-5',
  note: '무료 재료를 개발 초안 꾸러미에 연결(draft 만 · revision 유지 · sha 조건 갱신). 승인·제출·발행 없음. 백업은 .local/today-prep-integrate-20261219/backup.jsonl(저장소 밖).',
  summary, rows,
}, null, 1) + '\n')
console.log(JSON.stringify(summary, null, 1))
for (const p of plans.filter((x) => x.action === 'skip' && !['slice_skipped', 'replace_candidate'].includes(x.reason!))) console.log(`skip ${p.reason} ${p.title}${p.detail ? ' — ' + p.detail.slice(0, 3).join(' | ') : ''}`)
