// scripts/play/bundle/wordless-drain.mts
//
// **글 없는 그림책(0단계) 꾸러미 드레인 — export · import.** 계약: PLAY_CONTRACT_HANDOFF.md 판 7(`elements.wordless`).
// 책에 쪽 글이 없으므로 낱말 근거는 「그림 설명」(삽화를 실제로 열어 보고 쓴 영어 한 문장 + 가리킬 낱말)이다.
//
// - export : 선정표(play_slate_p500, excluded 아님) 0단계 · 꾸러미 없음 · 글 없는 책(isWordlessBook)을 고르고
//            삽화를 --img 폴더(기본: 운영체제 임시 폴더)에 내려받아 input.json 을 쓴다. 이미지는 저장소에 넣지 않는다.
// - import : 에이전트가 쓴 out.json(책마다 wordless.scenes · opening · words · questions …)으로 판 1 꾸러미 + level 1 + wordless 를 만들어
//            checkBundleAgainstBook 로 검사하고, --commit 이면 savePlayBundle(새 draft, submit=false)로 넣는다.
//            이미 꾸러미가 있는 책은 건너뛴다(덮어쓰지 않는다). 발행·승인·삭제 없음.
//
// 재실행 안전: export 는 읽기 + 이미지 내려받기만. import 는 꾸러미 있는 책을 건너뛴다.
//
// 실행(apps/web 에서):
//   pnpm exec tsx --tsconfig tsconfig.json --conditions react-server ../../scripts/play/bundle/wordless-drain.mts export [--img <폴더>]
//   … import [--commit --actor <제작자 uid>]
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { checkBundleAgainstBook, savePlayBundle } from '../../../apps/web/src/lib/play-factory/book-shelf-server'
import { BUNDLE_SCHEMA, isWordlessBook, type PlayBookBundleElements, type WordlessLayer } from '../../../apps/web/src/lib/play-factory/book-bundle'

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..')
for (const line of fs.readFileSync(path.join(repo, 'apps/web/.env.local'), 'utf8').split(/\r?\n/)) {
  const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/)
  if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '')
}
const args = process.argv.slice(2)
const cmd = args[0]
const arg = (n: string) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : undefined }
const DIR = path.resolve(arg('dir') ?? path.join(repo, 'scripts/play/bundle/drain/wordless'))
const IMG = path.resolve(arg('img') ?? path.join(os.tmpdir(), 'vf-wordless-img'))
const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } }) as unknown as SupabaseClient

interface Ill { idx?: number; url?: string; alt?: string }
interface Book { id: string; title: string; status: string; age_band: string | null; illustrations: Ill[] | null; curation_metadata: { play_slate_p500?: { stage: number; excluded?: unknown } } }

async function stage0Books(): Promise<Book[]> {
  const { data, error } = await db.from('library_books').select('id,title,status,age_band,illustrations,curation_metadata').eq('curation_metadata->play_slate_p500->>stage', '0')
  if (error) throw new Error(error.message)
  return ((data ?? []) as Book[]).filter((b) => b.curation_metadata.play_slate_p500 && !('excluded' in b.curation_metadata.play_slate_p500))
}
const sorted = (b: Book) => [...(b.illustrations ?? [])].sort((a, c) => (a.idx ?? 0) - (c.idx ?? 0))

async function bundled(): Promise<Set<string>> {
  const { data, error } = await db.from('play_book_bundles').select('book_id').is('edition_id', null)
  if (error) throw new Error(error.message)
  return new Set((data ?? []).map((r) => (r as { book_id: string }).book_id))
}

async function exportBooks() {
  const has = await bundled()
  const books = (await stage0Books()).filter((b) => !has.has(b.id) && isWordlessBook(sorted(b).map((i) => i.alt ?? ''))).sort((a, c) => a.title.localeCompare(c.title))
  fs.mkdirSync(DIR, { recursive: true })
  const items = []
  for (const b of books) {
    const dir = path.join(IMG, b.id)
    fs.mkdirSync(dir, { recursive: true })
    const pages = []
    for (const [i, ill] of sorted(b).entries()) {
      const ext = (ill.url ?? '').match(/\.(png|jpe?g|webp)$/i)?.[1] ?? 'jpg'
      const file = path.join(dir, `${String(i).padStart(2, '0')}.${ext}`)
      if (!fs.existsSync(file) && ill.url) {
        const r = await fetch(ill.url)
        if (!r.ok) throw new Error(`${b.id} 삽화 ${i}: ${r.status}`)
        fs.writeFileSync(file, Buffer.from(await r.arrayBuffer()))
      }
      pages.push({ illustration: i, text: (ill.alt ?? '').trim(), image: file })
    }
    items.push({ bookId: b.id, title: b.title, status: b.status, ageBand: b.age_band, pageCount: pages.length, pages })
  }
  fs.writeFileSync(path.join(DIR, 'input.json'), JSON.stringify({ items }, null, 1) + '\n')
  console.log(`export ${items.length}권 · 삽화 ${items.reduce((a, x) => a + x.pageCount, 0)}장 → ${IMG}`)
}

interface OutItem {
  bookId: string
  wordless: WordlessLayer
  opening: { illustration: number; word: string }
  words: string[]
  questions: { prompt_ko: string; choices: number[]; answer: number }[]
  try: { kind: 'hidden_picture' | 'order' | 'repeat'; note_ko: string }
  home_mission_ko: string
  talk_card: { question_ko: string; answer_en: string }
}

async function importBooks() {
  const COMMIT = args.includes('--commit')
  const ACTOR = arg('actor')
  if (COMMIT && !ACTOR) throw new Error('--commit 에는 --actor <제작자 uid>')
  const has = await bundled()
  const out = JSON.parse(fs.readFileSync(path.join(DIR, 'out.json'), 'utf8')) as { items: OutItem[] }
  let pass = 0, fail = 0, saved = 0, skipped = 0
  const report: { bookId: string; passed: boolean; issues: string[]; saved?: boolean; revision?: number }[] = []
  for (const o of out.items) {
    if (has.has(o.bookId)) { skipped++; continue }
    const elements: PlayBookBundleElements = {
      schema: BUNDLE_SCHEMA, opening: o.opening, story: { source: 'original' }, words: o.words.map((w) => w.toLowerCase()),
      questions: o.questions, try: o.try, home_mission_ko: o.home_mission_ko, talk_card: o.talk_card,
      level: 1, wordless: o.wordless,
    }
    const c = await checkBundleAgainstBook(o.bookId, elements, db)
    const rec: (typeof report)[number] = { bookId: o.bookId, passed: c.passed, issues: c.issues }
    if (c.passed) {
      pass++
      if (COMMIT) {
        try {
          const r = await savePlayBundle(ACTOR!, o.bookId, 0, elements, false, db)
          rec.saved = !!r.bundle
          rec.revision = r.bundle?.revision
          if (r.bundle) saved++
          else rec.issues = r.check.issues
        } catch (err) {
          rec.saved = false
          rec.issues = [...rec.issues, `저장 거절: ${(err as Error).message}`]
        }
      }
    } else fail++
    report.push(rec)
  }
  fs.writeFileSync(path.join(DIR, 'import-report.json'), JSON.stringify(report, null, 1) + '\n')
  for (const r of report.filter((x) => !x.passed || x.saved === false)) console.log(`FAIL ${r.bookId.slice(0, 8)}: ${r.issues.join(' | ')}`)
  console.log(`검사 통과 ${pass} · 실패 ${fail} · 건너뜀(꾸러미 있음) ${skipped} · 저장 ${saved}${COMMIT ? '' : ' (--commit 없음)'}`)
}

if (cmd === 'export') await exportBooks()
else if (cmd === 'import') await importBooks()
else throw new Error('export | import')
