// scripts/play/bundle/bundle-drain.mts
//
// **Play 500 슬레이트 책 꾸러미 드레인 — measure · export · import.**
// 계약: docs/vocaflow-2.0/PLAY_CONTRACT_HANDOFF.md(판 1 꾸러미 + 판 3/5 premeet·book_count). 새 칸 없음.
//
// - measure : 슬레이트(play_slate_p500, excluded 아님) 책마다 최신 꾸러미가 있는지, checkBundleAgainstBook 통과인지 단계별로 센다.
// - export  : 꾸러미 없는 ready 슬레이트 책 N권(단계 0~4 · 이야기/정보 · STEM 고루)을 청크로 뽑는다.
//             책 재료 = 쪽 글·Play 범위 책 낱말·이야기 관문 통과 책 낱말·premeet 후보(처음 쪽).
// - import  : 에이전트가 쓴 chunk-NN.out.json 으로 판 1 꾸러미 + level + premeet(splitPremeet·withBookCounts)를 만들어
//             checkBundleAgainstBook 로 검사하고, --commit 이면 savePlayBundle(새 draft 행, submit=false)로 넣는다.
//             이미 꾸러미가 있는 책은 건너뛴다(덮어쓰지 않는다). 소리 생성·발행·삭제 없음.
//
// 재실행 안전: measure·export 는 읽기만. import 는 꾸러미 있는 책을 건너뛴다.
//
// 실행(apps/web 에서):
//   pnpm exec tsx --tsconfig tsconfig.json --conditions react-server ../../scripts/play/bundle/bundle-drain.mts measure
//   … export --n 30 --size 6 --dir ../../scripts/play/bundle/drain [--ids <id 또는 앞 8자리,…>] [--no-slate — 슬레이트 밖 책, 전체 id · 단계 0] [--stage N] [--any-band]
//   … import --dir ../../scripts/play/bundle/drain [--commit --actor <제작자 uid>]
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { checkBundleAgainstBook, loadStoryWords, playAllowedWords, savePlayBundle } from '../../../apps/web/src/lib/play-factory/book-shelf-server'
import { BUNDLE_SCHEMA, bookWordSet, type PlayBookBundleElements } from '../../../apps/web/src/lib/play-factory/book-bundle'
import { splitPremeet, type PremeetCandidate } from '../../../apps/web/src/lib/play-factory/premeet-split'
import { bookFrequencyOf, withBookCounts } from '../../../apps/web/src/lib/play-factory/story-words'
import { englishTokens } from '../../../apps/web/src/lib/play-factory/guide-words'
import { ISLAND_WORDS } from '../../../apps/web/src/lib/play-factory/guide-templates'
import { loadLocalRows, withLocalBooks } from '../open-books/local-books-overlay.mts'

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..')
const envFile = path.join(repo, 'apps/web/.env.local') // worktree 에는 없을 수 있다 — 그때는 --env-file 로 받은 값을 쓴다
for (const line of (fs.existsSync(envFile) ? fs.readFileSync(envFile, 'utf8') : '').split(/\r?\n/)) {
  const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/)
  if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '')
}
const args = process.argv.slice(2)
const cmd = args[0]
const arg = (n: string) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : undefined }
const DIR = path.resolve(arg('dir') ?? path.join(repo, 'scripts/play/bundle/drain'))
const realDb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } }) as unknown as SupabaseClient
// 13차: --local-books <rows.json,…> — 아직 넣지 않은 책 행(build-unit-fit --rows-out)을 읽기 전용으로 덧씌운다(export 계획 전용 · import --commit 금지).
const LOCAL = arg('local-books')
if (LOCAL && cmd === 'import' && args.includes('--commit')) throw new Error('--local-books 는 계획 전용(--commit 금지)')
const db = LOCAL ? withLocalBooks(realDb, loadLocalRows(LOCAL.split(','))) : realDb

interface Slate { stage: number; type: string; stem: boolean; shelf?: string; excluded?: unknown }
interface Book { id: string; title: string; status: string; age_band: string | null; illustrations: { alt?: string; idx?: number }[] | null; curation_metadata: { play_slate_p500?: Slate } }

async function slateBooks(): Promise<Book[]> {
  const out: Book[] = []
  for (let from = 0; ; from += 200) {
    const { data, error } = await db.from('library_books').select('id,title,status,age_band,illustrations,curation_metadata').not('curation_metadata->play_slate_p500', 'is', null).range(from, from + 199)
    if (error) throw new Error(error.message)
    out.push(...((data ?? []) as Book[]))
    if (!data || data.length < 200) break
  }
  return out.filter((b) => b.curation_metadata.play_slate_p500 && !('excluded' in b.curation_metadata.play_slate_p500!))
}
async function booksById(ids: string[]): Promise<Book[]> {
  if (!ids.length || ids.some((x) => x.length !== 36)) throw new Error('--no-slate 에는 --ids <전체 id,…>')
  const { data, error } = await db.from('library_books').select('id,title,status,age_band,illustrations,curation_metadata').in('id', ids)
  if (error) throw new Error(error.message)
  return ((data ?? []) as Book[]).map((b) => ({ ...b, curation_metadata: { ...b.curation_metadata, play_slate_p500: b.curation_metadata?.play_slate_p500 ?? { stage: Number(arg('stage') ?? 0), type: 'story', stem: false } } }))
}
const pagesOf = (b: Book) => [...(Array.isArray(b.illustrations) ? b.illustrations : [])].sort((a, c) => (a.idx ?? 0) - (c.idx ?? 0)).map((i) => (i.alt ?? '').trim())

async function latestBundles(): Promise<Map<string, { revision: number; status: string; elements: PlayBookBundleElements }>> {
  const { data, error } = await db.from('play_book_bundles').select('book_id,revision,status,elements').is('edition_id', null)
  if (error) throw new Error(error.message)
  const m = new Map<string, { revision: number; status: string; elements: PlayBookBundleElements }>()
  for (const r of (data ?? []) as { book_id: string; revision: number; status: string; elements: PlayBookBundleElements }[]) {
    if ((m.get(r.book_id)?.revision ?? -1) < r.revision) m.set(r.book_id, r)
  }
  return m
}

async function measure() {
  const books = await slateBooks()
  const bundles = await latestBundles()
  const rows: Record<string, { n: number; bundle: number; pass: number; premeet: number; fail: string[] }> = {}
  for (const b of books) {
    const st = String(b.curation_metadata.play_slate_p500!.stage)
    const r = (rows[st] ??= { n: 0, bundle: 0, pass: 0, premeet: 0, fail: [] })
    r.n++
    const x = bundles.get(b.id)
    if (!x) continue
    r.bundle++
    if (x.elements.premeet) r.premeet++
    const c = await checkBundleAgainstBook(b.id, x.elements, db)
    if (c.passed) r.pass++
    else r.fail.push(`${b.id.slice(0, 8)} ${c.issues[0]}`)
  }
  const tot = Object.values(rows).reduce((a, r) => ({ n: a.n + r.n, bundle: a.bundle + r.bundle, pass: a.pass + r.pass, premeet: a.premeet + r.premeet }), { n: 0, bundle: 0, pass: 0, premeet: 0 })
  console.log(JSON.stringify({ byStage: rows, total: tot }, null, 1))
}

/** 쪽마다 처음 나오는 낱말(1부터). */
function firstPages(pages: string[]): Map<string, number> {
  const m = new Map<string, number>()
  pages.forEach((t, i) => { for (const w of bookWordSet([t])) if (!m.has(w)) m.set(w, i + 1) })
  return m
}

async function exportChunks() {
  const N = Number(arg('n') ?? 30)
  const SIZE = Number(arg('size') ?? 6)
  // --no-slate --ids <전체 id,…> — 슬레이트 밖 책(열리는 책 5차: 자체 이야기·섬 1 새 본문). 단계는 0(섬 1)으로 둔다.
  const NO_SLATE = args.includes('--no-slate')
  // 32차: --any-band — 슬레이트 밖 책 가운데 age_band 가 아직 kids 로 판정되지 않은 책도 뽑는다(청크에서 Claude 가 아이 적합을 먼저 판정 · 저장 관문은 그대로 kids 를 요구).
  //       --stage N — 슬레이트 밖 책의 단계(기본 0 · level = 단계+1).
  const ANY_BAND = args.includes('--any-band')
  const books = NO_SLATE ? await booksById(arg('ids')?.split(',').map((x) => x.trim()).filter(Boolean) ?? []) : await slateBooks()
  const bundles = await latestBundles()
  // --ids a,b — 고른 책만(앞 8자리도 됨, 2026-12-21 섬 1 후보). 슬레이트·kids·꾸러미 없음 조건은 그대로.
  const IDS = arg('ids')?.split(',').map((x) => x.trim()).filter(Boolean) ?? null
  const ok = books.filter((b) => ['ready', 'published'].includes(b.status) && (b.age_band === 'kids' || (ANY_BAND && NO_SLATE)) && !bundles.has(b.id) && (!IDS || IDS.some((x) => b.id.startsWith(x)))).filter((b) => {
    const p = pagesOf(b)
    return p.length >= 4 && p.length <= 40 && p.filter((t) => t.length > 0).length >= Math.ceil(p.length * 0.6)
  }).sort((a, c) => a.id.localeCompare(c.id))
  // 단계 0~4 고루, 각 단계 안에서 이야기/정보 번갈아, STEM 먼저 한 권씩.
  const per = Math.ceil(N / 5)
  const pick: Book[] = []
  for (let st = 0; st <= 4; st++) {
    const pool = ok.filter((b) => b.curation_metadata.play_slate_p500!.stage === st)
    const stem = pool.filter((b) => b.curation_metadata.play_slate_p500!.stem)
    const story = pool.filter((b) => !b.curation_metadata.play_slate_p500!.stem && b.curation_metadata.play_slate_p500!.type === 'story')
    const info = pool.filter((b) => !b.curation_metadata.play_slate_p500!.stem && b.curation_metadata.play_slate_p500!.type !== 'story')
    const order: Book[] = []
    for (let i = 0; order.length < pool.length; i++) {
      for (const q of [stem, story, info]) if (q[i]) order.push(q[i])
      if (i > pool.length) break
    }
    pick.push(...order.slice(0, per))
  }
  // 글 있는 책이 모자란 단계(0단계는 대부분 글 없는 그림책)는 다른 단계에서 채운다.
  for (let st = 0; pick.length < N && st <= 4; st = st === 4 ? 0 : st + 1) {
    const next = ok.find((b) => b.curation_metadata.play_slate_p500!.stage === st && !pick.includes(b))
    if (next) pick.push(next)
    else if (!ok.some((b) => !pick.includes(b))) break
  }
  const batch = pick.slice(0, N)
  fs.mkdirSync(DIR, { recursive: true })
  const island = new Set(Object.values(ISLAND_WORDS as Record<string, readonly string[]>).flat().map((w) => w.toLowerCase()))
  const items = []
  for (const b of batch) {
    const pages = pagesOf(b)
    const inBook = bookWordSet(pages)
    const allowed = await playAllowedWords(pages, db)
    const story = await loadStoryWords(pages, db)
    const fp = firstPages(pages)
    const candidates = [...new Set(story.map((w) => w.toLowerCase()))].filter((w) => fp.has(w) && !island.has(w)).sort()
    items.push({
      bookId: b.id, title: b.title, slate: b.curation_metadata.play_slate_p500, pageCount: pages.length,
      pages: pages.map((t, i) => ({ illustration: i, page: i + 1, text: t })),
      playWordsInBook: [...inBook].filter((w) => allowed.has(w)).sort(),
      storyWordsInBook: [...new Set(story.map((w) => w.toLowerCase()))].filter((w) => inBook.has(w)).sort(),
      premeetCandidates: candidates.map((w) => ({ word: w, page: fp.get(w) })),
    })
  }
  for (let i = 0; i < items.length; i += SIZE) {
    fs.writeFileSync(path.join(DIR, `chunk-${String(i / SIZE).padStart(2, '0')}.json`), JSON.stringify({ items: items.slice(i, i + SIZE) }, null, 1) + '\n')
  }
  console.log(`export ${items.length}권 → ${DIR} (단계별 ${[0, 1, 2, 3, 4].map((s) => items.filter((x) => x.slate!.stage === s).length).join('/')})`)
}

interface OutItem {
  bookId: string
  opening: { illustration: number; word: string }
  words: string[]
  questions: { prompt_ko: string; choices: number[]; answer: number }[]
  try: { kind: 'hidden_picture' | 'order' | 'repeat'; note_ko: string }
  home_mission_ko: string
  talk_card: { question_ko: string; answer_en: string }
  taught: string[]
  names?: string[]
}

async function importChunks() {
  const COMMIT = args.includes('--commit')
  const ACTOR = arg('actor')
  if (COMMIT && !ACTOR) throw new Error('--commit 에는 --actor <제작자 uid>')
  const bundles = await latestBundles()
  // book_count 모집단 = 발행(approved) 꾸러미의 책 낱말(계약 판 5 §17).
  const approvedIds = [...bundles.entries()].filter(([, v]) => v.status === 'approved').map(([k]) => k)
  const corpus: { tokens: string[] }[] = []
  if (approvedIds.length) {
    const { data } = await db.from('library_books').select('illustrations').in('id', approvedIds)
    for (const r of (data ?? []) as { illustrations: { alt?: string }[] }[]) corpus.push({ tokens: (r.illustrations ?? []).flatMap((i) => englishTokens(i.alt ?? '')).map((w) => w.toLowerCase()) })
  }
  const freq = bookFrequencyOf(corpus)
  const files = fs.readdirSync(DIR).filter((f) => /^chunk-\d+\.out\.json$/.test(f)).sort()
  let pass = 0, fail = 0, saved = 0, skipped = 0
  const report: { bookId: string; passed: boolean; issues: string[]; saved?: boolean }[] = []
  for (const f of files) {
    const inp = JSON.parse(fs.readFileSync(path.join(DIR, f.replace('.out', '')), 'utf8')) as { items: { bookId: string; slate: Slate; pages: { text: string }[]; premeetCandidates: PremeetCandidate[] }[] }
    const out = JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8')) as { items: OutItem[] }
    for (const o of out.items) {
      const item = inp.items.find((x) => x.bookId === o.bookId)
      if (!item) { console.log(`?? ${o.bookId} 입력에 없음`); continue }
      if (bundles.has(o.bookId)) { skipped++; continue }
      const tokens = item.pages.flatMap((p) => englishTokens(p.text)).length
      const split = splitPremeet(item.premeetCandidates.map((c) => ({ ...c, layer: 'story' as const })), o.taught, o.names ?? [], tokens, item.slate.stage)
      const elements: PlayBookBundleElements = {
        schema: BUNDLE_SCHEMA, opening: o.opening, story: { source: 'original' }, words: o.words.map((w) => w.toLowerCase()),
        questions: o.questions, try: o.try, home_mission_ko: o.home_mission_ko, talk_card: o.talk_card,
        level: Math.max(1, Math.min(6, item.slate.stage + 1)),
        premeet: withBookCounts(split.premeet, freq) as PlayBookBundleElements['premeet'],
      }
      const c = await checkBundleAgainstBook(o.bookId, elements, db)
      const rec: { bookId: string; passed: boolean; issues: string[]; saved?: boolean } = { bookId: o.bookId, passed: c.passed, issues: c.issues }
      if (split.dropped.length) rec.issues = [...rec.issues, `(참고) premeet 후보 아님: ${split.dropped.join(',')}`]
      if (c.passed) {
        pass++
        if (COMMIT) {
          // DB 관문(예: age_band kids 미판정)이 거절하면 그 책만 남기고 계속한다 — 관문은 우회하지 않는다.
          try {
            const r = await savePlayBundle(ACTOR!, o.bookId, 0, elements, false, db)
            rec.saved = !!r.bundle
            if (r.bundle) saved++
          } catch (err) {
            rec.saved = false
            rec.issues = [...rec.issues, `저장 거절: ${(err as Error).message}`]
            console.log(`SAVE-REJECT ${o.bookId.slice(0, 8)}: ${(err as Error).message}`)
          }
        }
      } else fail++
      report.push(rec)
    }
  }
  fs.writeFileSync(path.join(DIR, 'import-report.json'), JSON.stringify(report, null, 1) + '\n')
  for (const r of report.filter((x) => !x.passed)) console.log(`FAIL ${r.bookId.slice(0, 8)}: ${r.issues.join(' | ')}`)
  console.log(`검사 통과 ${pass} · 실패 ${fail} · 건너뜀(꾸러미 있음) ${skipped} · 저장 ${saved}${COMMIT ? '' : ' (--commit 없음)'}`)
}

/**
 * relevel --ids a,b [--commit --actor <uid>] — 선정표 단계가 바뀐 책의 최신 꾸러미 level 을 단계+1 로 맞춘다.
 * 다른 칸은 그대로 두고 새 revision 으로 저장한다(옛 revision 은 남는다 — 삭제 없음). 맞으면 건너뛴다.
 */
async function relevel() {
  const COMMIT = args.includes('--commit')
  const ACTOR = arg('actor')
  if (COMMIT && !ACTOR) throw new Error('--commit 에는 --actor <제작자 uid>')
  const ids = (arg('ids') ?? '').split(',').filter(Boolean)
  const books = new Map((await slateBooks()).map((b) => [b.id, b]))
  const bundles = await latestBundles()
  for (const id of ids) {
    const b = books.get(id)
    const x = bundles.get(id)
    if (!b || !x) { console.log(`${id.slice(0, 8)} 슬레이트 책 또는 꾸러미 없음`); continue }
    const want = Math.max(1, Math.min(6, b.curation_metadata.play_slate_p500!.stage + 1))
    if (x.elements.level === want) { console.log(`${id.slice(0, 8)} ${b.title}: level ${want} 맞음`); continue }
    const elements = { ...x.elements, level: want }
    const c = await checkBundleAgainstBook(id, elements, db)
    console.log(`${id.slice(0, 8)} ${b.title}: level ${x.elements.level} → ${want} · 검사 ${c.passed ? '통과' : c.issues.join(' | ')} · ${x.status} r${x.revision}`)
    if (COMMIT && c.passed) {
      const r = await savePlayBundle(ACTOR!, id, x.revision, elements, x.status === 'in_review', db)
      console.log(`  저장 ${r.bundle ? `r${r.bundle.revision}` : '실패'}`)
    }
  }
}

if (cmd === 'relevel') await relevel()
else if (cmd === 'measure') await measure()
else if (cmd === 'export') await exportChunks()
else if (cmd === 'import') await importChunks()
else throw new Error('measure | export | import')
