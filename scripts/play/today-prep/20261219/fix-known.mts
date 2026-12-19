// scripts/play/today-prep/20261219/fix-known.mts
//
// Play 500 꾸러미 알려진 결함 처리(2026-12-19) — fix-minor(20261217-ai) 가 못 고친 6권.
//  - words 의 기능어(R1_weak_word_unfixed): 책 쪽 글에 있는 내용어 후보를 차례로 넣어 checkBundleAgainstBook 통과하는 첫 것으로 바꾼다.
//  - 비슷한/엉뚱한 선택지(R3): 삽화를 직접 보고 고른 선택지로 바꾼다(아래 FIX 주석에 근거).
// 저장: savePlayBundle(submit=false — draft 그대로, 새 revision). 저장 RPC 는 같은 행을 갱신하므로 저장 직전 옛 elements 를
//       fix-known-backup.json 에 이어 붙인다. 검사 통과만 저장. 발행·승인·제출·삭제 없음. motto_questions(질문 소리)는 건드리지 않는다.
// backup 명령: --ids 의 최신 꾸러미 elements 를 백업만 한다(bundle-drain relevel 전에 쓴다).
// 재실행 안전: 이미 고친 꾸러미는 변경이 없어 건너뛴다. 백업은 덮지 않고 이어 붙인다.
// 실행(apps/web 에서):
//   pnpm exec tsx --tsconfig tsconfig.json --conditions react-server ../../scripts/play/today-prep/20261219/fix-known.mts fix [--commit --actor <uid>]
//   … fix-known.mts backup --ids a,b --tag relevel
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { checkBundleAgainstBook, savePlayBundle } from '../../../../apps/web/src/lib/play-factory/book-shelf-server'
import type { PlayBookBundleElements } from '../../../../apps/web/src/lib/play-factory/book-bundle'

const D = path.dirname(fileURLToPath(import.meta.url))
const repo = path.resolve(D, '../../../..')
for (const line of fs.readFileSync(path.join(repo, 'apps/web/.env.local'), 'utf8').split(/\r?\n/)) {
  const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/)
  if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '')
}
const args = process.argv.slice(2)
const cmd = args[0]
const arg = (n: string) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : undefined }
const COMMIT = args.includes('--commit')
const ACTOR = arg('actor')
if (COMMIT && !ACTOR) throw new Error('--commit 에는 --actor <uid>')
const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } }) as unknown as SupabaseClient

type E = PlayBookBundleElements
interface Fix { title: string; note: string; words?: { drop: string; try: string[] }[]; apply?: (e: E) => void }

const FIX: Record<string, Fix> = {
  // 본문: "I am <이름>. I am from <곳>." ×7 + "We are all going to Siem Reap. We are very happy."
  // 이름·지명 밖 내용어는 happy·going 뿐 — 낱말 3개 최소라 기능어 하나는 남는다(from 도 같은 기능어라 바꾸지 않는다). 구조적 미해결로 기록만.
  'e636b4de-6dc6-40ce-9950-5b2e0a82d16e': { title: 'We Visit Siem Reap', note: 'we — 본문 내용어 2개뿐(대체 불가)', words: [{ drop: 'we', try: [] }] },
  // 본문 "This is the handshape for letter X." ×26 — 내용어 handshape 하나뿐
  '0c805b4b-b109-4376-9e83-42bc04ca6439': { title: '26 Letter Sign Language Alphabet', note: 'this·for → handshape(가능하면)', words: [{ drop: 'this', try: ['handshape'] }, { drop: 'for', try: [] }] },
  // 본문 핵심 동작 fold(접기, 3·4·5·10쪽)·dough·chop
  '377135ae-9190-43dd-8583-6846a180ed57': { title: 'Samoosas!', note: 'same → fold(반복 동작)', words: [{ drop: 'same', try: ['fold', 'dough', 'chop', 'shape', 'grandma', 'song'] }] },
  // 쪽마다 동작 -ing 하나. book-question-next.json 질문(waving·clapping·stretching)과 맞춰 그 동작 낱말을 쓴다(motto_questions 는 안 건드림).
  '6d6d0949-30f6-4f6a-a846-5bb4d00f0f01': { title: 'What are you doing?', note: 'he·am → 질문과 같은 동작 낱말', words: [{ drop: 'he', try: ['clapping', 'waving', 'stretching', 'singing', 'calling', 'answering'] }, { drop: 'am', try: ['waving', 'clapping', 'stretching', 'singing', 'calling', 'answering'] }] },
  // 삽화 확인: 0=물고기 1마리, 2=3마리, 7=8마리, 1=2마리, 10=출판사 로고(이야기 장면 아님).
  // q0 "3마리" 오답이 로고(10)·8마리(7) → 1마리(0)·8마리(7)로(수 차이가 또렷). q1 "8마리" 오답이 로고(10) → 2마리(1).
  // words 의 book 은 이야기가 아닌 출판사 소개 쪽(10)에서 온 낱말 → 뺀다(aunt·fish·sell 3개 남음).
  '68763f98-394f-43eb-bff6-3b5c1387e806': {
    title: 'My Aunt Sells Fish', note: 'q0 [10,2,7]→[0,2,7] · q1 [7,10]→[7,1] (출판사 로고 쪽 대신 수가 또렷이 다른 장면) · words book(출판사 소개 쪽) 뺌',
    apply: (e) => { e.questions[0] = { ...e.questions[0], choices: [0, 2, 7], answer: 1 }; e.questions[1] = { ...e.questions[1], choices: [7, 1], answer: 0 }; e.words = e.words.filter((w) => w !== 'book') },
  },
  // 삽화 확인: 1=뿌리가 드러남, 2=흙이 뿌리를 덮음, 3=줄기(뿌리 덮인 그대로 — 2와 겹침), 9=새싹.
  // q0 "흙이 뿌리를 덮는다 처음" 오답 3 → 1(뿌리 드러난 그림 — 덮임과 또렷이 대조).
  '57f2d686-1594-43cc-afe1-9ddd902d62a9': {
    title: 'The Tree', note: 'q0 [9,2,3]→[9,2,1] (뿌리 덮인 3 대신 뿌리 드러난 1)',
    apply: (e) => { e.questions[0] = { ...e.questions[0], choices: [9, 2, 1], answer: 1 } },
  },
}

async function latest(id: string) {
  const { data, error } = await db.from('play_book_bundles').select('book_id,revision,status,elements,elements_sha256').eq('book_id', id).is('edition_id', null).order('revision', { ascending: false }).limit(1).maybeSingle()
  if (error) throw new Error(error.message)
  return data as { book_id: string; revision: number; status: string; elements: E; elements_sha256: string } | null
}

function appendBackup(file: string, rows: unknown[]) {
  const prev = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : { bundles: [] }
  fs.writeFileSync(file, JSON.stringify({ bundles: [...prev.bundles, ...rows] }) + '\n')
}

if (cmd === 'backup') {
  const ids = (arg('ids') ?? '').split(',').filter(Boolean)
  const rows = []
  for (const id of ids) {
    const x = await latest(id)
    if (x) rows.push({ bookId: id, revision: x.revision, status: x.status, sha256: x.elements_sha256, tag: arg('tag') ?? 'backup', at: new Date().toISOString(), elements: x.elements })
  }
  appendBackup(path.join(D, 'fix-known-backup.json'), rows)
  console.log(`백업 ${rows.length}건`)
} else if (cmd === 'fix') {
  const out: unknown[] = []
  for (const [id, f] of Object.entries(FIX)) {
    const x = await latest(id)
    if (!x) { out.push({ bookId: id, title: f.title, skipped: '꾸러미 없음' }); continue }
    if (x.status === 'approved' || x.status === 'in_review') { out.push({ bookId: id, title: f.title, skipped: `status ${x.status}` }); continue }
    const e: E = structuredClone(x.elements)
    const log: string[] = []
    f.apply?.(e)
    for (const w of f.words ?? []) {
      if (!e.words.includes(w.drop)) continue
      let done = false
      for (const c of w.try) {
        if (e.words.includes(c)) continue
        const trial = { ...e, words: e.words.map((v) => (v === w.drop ? c : v)) }
        const r = await checkBundleAgainstBook(id, trial, db)
        if (!r.issues.some((i) => i.startsWith(`낱말: "${c}"`))) { e.words = trial.words; log.push(`${w.drop} → ${c}`); done = true; break }
        log.push(`${c} 불가: ${r.issues.filter((i) => i.startsWith(`낱말: "${c}"`)).join(' / ')}`)
      }
      if (!done) log.push(`${w.drop} 그대로(대체 후보 없음)`)
    }
    if (JSON.stringify(e) === JSON.stringify(x.elements)) { out.push({ bookId: id, title: f.title, from: x.revision, changed: false, log }); continue }
    const c = await checkBundleAgainstBook(id, e, db)
    let to: number | undefined
    if (c.passed && COMMIT) {
      appendBackup(path.join(D, 'fix-known-backup.json'), [{ bookId: id, revision: x.revision, status: x.status, sha256: x.elements_sha256, tag: 'fix-known', at: new Date().toISOString(), elements: x.elements }])
      const r = await savePlayBundle(ACTOR!, id, x.revision, e, false, db)
      to = r.bundle?.revision
    }
    out.push({ bookId: id, title: f.title, note: f.note, from: x.revision, to, passed: c.passed, issues: c.issues, words: e.words, questions: e.questions, log })
  }
  fs.writeFileSync(path.join(D, COMMIT ? 'fix-known-result.json' : 'fix-known-dry.json'), JSON.stringify({ review: 'ai_review', ai_model: 'claude-opus-5-5', commit: COMMIT, items: out }, null, 1) + '\n')
  console.log(JSON.stringify(out, null, 1))
} else throw new Error('fix | backup')
