// scripts/play/own-books/own-books-open-r36.mts
// 36차 ⑥ (12-28 08:30 조율 6) — 우리 글 새 책 가운데 그림이 다 온 책(D1 papercut art-src/game/story-own/<id>/pN.png)을
//   열린 바다 혼자 읽기 책으로 들일 준비: 쪽 그림 webp(내용 주소) · library_books 행 · 꾸러미 초안(solo_read · bands ['open']).
//   판정 = r36/art8-judge.json(Claude 한 번 · 모든 쪽 그림을 열어 봄): 어긋난 쪽 0 · after_read ok · 물음 ok(또는 고친 물음) 인 책만.
//   쓰기 순서(--commit): ① Storage book-reader-assets/own-books/<id>/<sha>.webp 올림(있으면 건너뜀 · 덮지 않음)
//     ② library_books INSERT(source manual · source_id own-book-<id> · status ready · 있으면 건너뜀) ③ savePlayBundle(새 꾸러미 · revision 0 → 1 · draft).
//   개발 발행은 하지 않는다 — 쓰임(play_usage)이 서로 다른 AI 둘의 일치(usageAiAgreed)를 요구하므로 GPT 쪽 쓰임 판정 뒤 setDevRelease.
//   삭제 없음. 기본은 계획만(쓰기 0) — 계획 sha 를 낸다.
// 실행(apps/web): node --env-file=<.env.local> --tls-max-v1.2 <tsx> --conditions=react-server --tsconfig tsconfig.json ../../scripts/play/own-books/own-books-open-r36.mts
//   --out <plan.json> [--commit --confirm-sha <sha> --actor <uuid>]
import fs from 'node:fs'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { createRequire } from 'node:module'
import type { SupabaseClient } from '@supabase/supabase-js'
import { checkBundleAgainstBook, savePlayBundle } from '../../../apps/web/src/lib/play-factory/book-shelf-server'
import type { PlayBookBundleElements } from '../../../apps/web/src/lib/play-factory/book-bundle'
import { bookPagesSha, readAloudQuestionsSha } from '../../../apps/web/src/lib/play-factory/open-book-sha'
import { questionIssues, type AiJudge, type ReadAloudQuestion } from '../../../apps/web/src/lib/play-factory/open-book-gate'
import { openSeaStageFromWordCount } from '../../../apps/web/src/lib/play-factory/open-sea-stage'

const req = createRequire(path.resolve('package.json'))
const { createClient } = req('@supabase/supabase-js')
const sharp = req('sharp') as typeof import('sharp')
const args = process.argv.slice(2)
const val = (n: string) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : undefined }
const need = (n: string) => { const v = val(n); if (!v) throw new Error(`--${n} 필요`); return v }
const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? ''
if (!url.includes('jajenrevcbmrpaliomxv')) throw new Error('개발 DB 가 아니다')
const db = createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } }) as SupabaseClient
const HERE = path.resolve('../../scripts/play/own-books')
const ART = 'D:/workspace/projects/vocaflow/worktrees/Vocaflow-play-papercut/art-src/game/story-own'
const BUCKET = 'book-reader-assets'
const PUB = `${url}/storage/v1/object/public/${BUCKET}`
const sha = (b: Buffer | string) => createHash('sha256').update(b).digest('hex')
const canon = (v: unknown): unknown => Array.isArray(v) ? v.map(canon) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v as object).sort().map((k) => [k, canon((v as Record<string, unknown>)[k])])) : v
const norm = (s: string) => s.trim().replace(/\s+/g, ' ')

const BOOKS = JSON.parse(fs.readFileSync(path.join(HERE, 'r34/books.json'), 'utf8')).books as { id: string; kind: string; who?: string; theme: string; title: string; title_ko: string; pages: { n: number; text: string }[]; question: ReadAloudQuestion }[]
const HEROES = JSON.parse(fs.readFileSync(path.join(HERE, '..', 'own-stories', 'heroes.json'), 'utf8')).cast as Record<string, { name: string }>
const JUDGE = JSON.parse(fs.readFileSync(path.join(HERE, 'r36/art8-judge.json'), 'utf8'))
const NOW = JUDGE.at as string

type Plan = { id: string; title: string; ok: boolean; why: string[]; pages: number; uploads: { object: string; sha256: string; bytes: number; local: string }[]; row: Record<string, unknown> | null; elements: Record<string, unknown> | null; check?: string[] }
// 쪽 번호(illustration·choices)는 0부터. 낱말은 책 글에 있고 Play 범위 안이어야 한다(commit 전 checkBundleAgainstBook 이 다시 본다).
const EXTRA: Record<string, { opening: { word: string; illustration: number }; words: string[]; q2: { prompt_ko: string; choices: number[]; answer: number }; talk_en: string }> = {
  'own-cast-zig': { opening: { word: 'morning', illustration: 0 }, words: ['boat', 'paper', 'lake', 'water', 'sand', 'wind'],
    q2: { prompt_ko: '「sand」 그림이 있는 쪽은 어디인가요?', choices: [0, 6, 9], answer: 1 }, talk_en: 'I see a boat.' },
}
const plans: Plan[] = []
for (const j of JUDGE.items as { id: string; pages: number; pages_seen: number; page_issues: unknown[]; question: { verdict: string; fixed: ReadAloudQuestion | null }; after_read: { verdict: string; themes: string[] } }[]) {
  const b = BOOKS.find((x) => x.id === j.id)!
  const why: string[] = []
  if (j.pages_seen !== b.pages.length) why.push('pages_seen')
  if (j.page_issues.length) why.push(`page_issues:${j.page_issues.length}`)
  if (j.after_read.verdict !== 'ok') why.push('after_read')
  const q = j.question.verdict === 'ok' ? b.question : j.question.fixed
  if (!q) why.push(`question:${j.question.verdict}`)
  const uploads: Plan['uploads'] = []
  const ills: { idx: number; url: string; alt: string; sha256: string }[] = []
  for (const p of b.pages) {
    const local = `${ART}/${b.id}/p${p.n}.png`
    if (!fs.existsSync(local) || fs.statSync(local).size === 0) { why.push(`no_png:${p.n}`); continue }
    const webp = await sharp(local).resize({ width: 1200, withoutEnlargement: true }).webp({ quality: 82 }).toBuffer()
    const h = sha(webp)
    const object = `own-books/${b.id}/${h}.webp`
    fs.mkdirSync(path.resolve(HERE, 'r36/webp', b.id), { recursive: true })
    const file = path.resolve(HERE, 'r36/webp', b.id, `${h}.webp`)
    if (!fs.existsSync(file)) fs.writeFileSync(file, webp)
    uploads.push({ object, sha256: h, bytes: webp.length, local: file })
    ills.push({ idx: p.n - 1, url: `${PUB}/${object}`, alt: norm(p.text), sha256: h })
  }
  const wordCount = b.pages.reduce((a, p) => a + (p.text.match(/[A-Za-z']+/g) ?? []).length, 0)
  if (q) {
    const quote = String(q.evidence?.quote ?? '')
    if (!quote || quote.length > 160 || !norm(b.pages[q.choices[q.answer]]?.text ?? '').includes(norm(quote))) why.push('quote_not_on_answer_page')
    const issues = questionIssues(q, ills.map((i) => ({ text: i.alt, image: true })))
    if (issues.length) why.push(`question_shape:${issues.join('/')}`)
  }
  const names = [...new Set([b.who ? HEROES[b.who].name : null, ...Object.values(HEROES).map((h) => h.name).filter((n) => b.pages.some((p) => new RegExp(`\\b${n}\\b`).test(p.text)))].filter(Boolean))] as string[]
  const pagesSha = bookPagesSha(ills.map((i) => ({ text: i.alt, url: i.url })))
  const judge = (s: string, note: string): AiJudge => ({ kind: 'ai_review', model: JUDGE.model, actor: JUDGE.actor, at: NOW, verdict: 'agree', sha: s, note })
  const stage = openSeaStageFromWordCount(wordCount)
  const row = { source: 'manual', source_id: `own-book-${b.id}`, title: b.title, language: 'en', license: 'Vocaflow original (own work)', copyright_safe_in_kr: true, status: 'ready', age_band: 'kids', author: 'Vocaflow', word_count: wordCount, illustrations: ills,
    curation_metadata: { own_book: { id: b.id, kind: b.kind, who: b.who ?? null, theme: b.theme, title_ko: b.title_ko, text: 'scripts/play/own-books/r34/books.json', art: 'feat/play-papercut art-src/game/story-own', round: 'r36' }, open_sea_stage: stage } }
  // 36차: 꾸러미 일곱 요소(checkBookBundle) — 섬 이야기 꾸러미와 같은 틀 문장. 책마다 여는 낱말·낱말·둘째 물음만 손으로 고른다.
  const ex = EXTRA[b.id]
  if (!ex) why.push('no_extra')
  const elements = q && ex ? {
    schema: 'vocaflow/play-book-bundle@1', story: { source: 'original' }, level: stage ?? 1,
    opening: ex.opening,
    words: ex.words,
    premeet: { met: [], names, words: [] },
    questions: [{ prompt_ko: q.prompt_ko, choices: q.choices, answer: q.answer }, ex.q2],
    try: { kind: 'repeat', note_ko: '마음에 드는 쪽의 문장을 하나 골라 소리 내어 읽어 봐요.' },
    home_mission_ko: '집에서 이야기에 나온 물건을 하나 찾아 영어로 말해 봐요.',
    talk_card: { question_ko: '이야기에서 무엇을 보았나요?', answer_en: ex.talk_en },
    solo_read: { version: 1, bands: ['open'], questions: [q], question_judges: [judge(readAloudQuestionsSha([q]), '36차 우리 글 — 정답·보기 그림을 모두 열어 봄')],
      text_picture_judges: [judge(pagesSha, '36차 우리 글 — 모든 쪽 글·그림 대조(어긋난 쪽 0)')], usage_judges: [judge(pagesSha, '36차 우리 글 — 열린 바다 혼자 읽기(open) · 섬 1~6 을 마친 아이')],
      point_only: [], sound: 'waiting' },
    sound: { status: 'waiting', since: NOW, note: '소리 길 결정 전(36차) — 소리 만들지 않음' },
  } : null
  plans.push({ id: b.id, title: b.title, ok: !why.length, why, pages: b.pages.length, uploads, row, elements })
}
// 이미 있는 책 행(재실행 안전)
const { data: have } = await db.from('library_books').select('id,source_id').eq('source', 'manual').in('source_id', plans.map((p) => `own-book-${p.id}`))
const haveBy = new Map((have ?? []).map((r: { id: string; source_id: string }) => [r.source_id, r.id]))
// 책 행이 이미 있으면 계획 단계에서 꾸러미 검사를 미리 돌린다(쓰기 없음)
for (const p of plans.filter((x) => x.ok && haveBy.get(`own-book-${x.id}`))) {
  const c = await checkBundleAgainstBook(haveBy.get(`own-book-${p.id}`)!, p.elements as unknown as PlayBookBundleElements, db)
  if (!c.passed) { p.ok = false; p.why.push(`check:${c.issues.join(' | ')}`) }
}
const plan = { plans: plans.filter((p) => p.ok).map((p) => ({ id: p.id, uploads: p.uploads.map(({ object, sha256 }) => ({ object, sha256 })), row: p.row, elements: p.elements })) }
const planSha = sha(JSON.stringify(canon(plan)))
fs.writeFileSync(need('out'), JSON.stringify({ plan_sha: planSha, rows: plans.map((p) => ({ id: p.id, title: p.title, ok: p.ok, why: p.why, pages: p.pages, book_exists: haveBy.get(`own-book-${p.id}`) ?? null })), plan }, null, 1) + '\n')
console.log(JSON.stringify({ plan_sha: planSha, rows: plans.map((p) => ({ id: p.id, ok: p.ok, why: p.why.join(','), exists: !!haveBy.get(`own-book-${p.id}`) })) }, null, 1))
if (!args.includes('--commit')) process.exit(0)

if (need('confirm-sha') !== planSha) { console.error(`계획 sha 가 다르다: 지금 ${planSha}`); process.exit(2) }
const result: Record<string, unknown>[] = []
for (const p of plans.filter((x) => x.ok)) {
  let up = 0
  for (const u of p.uploads) {
    const { error } = await db.storage.from(BUCKET).upload(u.object, fs.readFileSync(u.local), { contentType: 'image/webp', upsert: false })
    if (error && !/exists|Duplicate/i.test(error.message)) throw new Error(`올리기 실패 ${u.object}: ${error.message}`)
    if (!error) up++
  }
  let bookId = haveBy.get(`own-book-${p.id}`) ?? null
  if (!bookId) {
    const { data, error } = await db.from('library_books').insert(p.row).select('id').single()
    if (error) throw new Error(`책 행 실패 ${p.id}: ${error.message}`)
    bookId = data.id as string
  }
  const { data: exist } = await db.from('play_book_bundles').select('id').eq('book_id', bookId).is('edition_id', null).limit(1)
  if (exist?.length) { result.push({ id: p.id, bookId, uploaded: up, bundle: 'exists — 건너뜀' }); continue }
  const check = await checkBundleAgainstBook(bookId, p.elements as unknown as PlayBookBundleElements, db)
  if (!check.passed) { result.push({ id: p.id, bookId, uploaded: up, bundle: `check 거절: ${check.issues.join(' | ')}` }); continue }
  const r = await savePlayBundle(need('actor'), bookId, 0, p.elements as unknown as PlayBookBundleElements, false, db)
  result.push({ id: p.id, bookId, uploaded: up, bundle: r.bundle ? `revision ${r.bundle.revision}` : `거절 ${r.check.issues.join(' | ')}` })
}
console.log(JSON.stringify(result, null, 1))
fs.writeFileSync(need('out').replace(/\.json$/, '.result.json'), JSON.stringify({ plan_sha: planSha, at: new Date().toISOString(), result }, null, 1) + '\n')
