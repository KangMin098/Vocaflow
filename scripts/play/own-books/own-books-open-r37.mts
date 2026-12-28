// scripts/play/own-books/own-books-open-r37.mts
// 37차 18:15 조율 ③ — D1 이 낸 캐릭터 책 12권(papercut public/kids/papercut/story/own-cast-*/pN.webp)을 열린 바다 혼자 읽기 책으로 들인다.
//   판정: r37/art12-judge.json(Claude Opus · 모든 쪽 그림을 열어 봄) · 쓰임 둘 = 같은 판정의 extra12.json usage + r37/usage12-second.json(다른 Claude 모델).
//   들이는 책 = 어긋난 쪽 0 · after_read ok · 물음 ok(또는 고친 물음) · 두 판정이 모두 read 에 'open' 을 준 책만. 나머지는 까닭과 함께 계획에 남긴다.
//   꾸러미: 36차 틀 그대로 + 낭독 narration_v2(문장마다 cedar 클립 · map-nb) · narration_sets ['clear'] + 책 행 curation_metadata.play_usage.ai_agreement.
//   쓰기(--commit): ① Storage book-reader-assets/own-books/<id>/<sha>.webp(있으면 건너뜀) ② library_books INSERT(있으면 건너뜀)
//     ③ savePlayBundle(새 꾸러미 · draft) ④ --release 이면 setDevRelease(관문이 막으면 까닭만 적고 멈춤). 삭제 없음. 기본은 계획만.
// 실행(apps/web): node --env-file=<env> --tls-max-v1.2 <tsx> --conditions=react-server --tsconfig tsconfig.json ../../scripts/play/own-books/own-books-open-r37.mts
//   --out <plan.json> [--commit --confirm-sha <sha> --actor <uuid> [--release]]
import fs from 'node:fs'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { createRequire } from 'node:module'
import type { SupabaseClient } from '@supabase/supabase-js'
import { checkBundleAgainstBook, savePlayBundle } from '../../../apps/web/src/lib/play-factory/book-shelf-server'
import { setDevRelease, devGateFor } from '../../../apps/web/src/lib/play-factory/dev-release-server'
import type { PlayBookBundleElements } from '../../../apps/web/src/lib/play-factory/book-bundle'
import { bundleSha256 } from '../../../apps/web/src/lib/play-factory/book-bundle-hash'
import { bookPagesSha, readAloudQuestionsSha } from '../../../apps/web/src/lib/play-factory/open-book-sha'
import { questionIssues, type AiJudge, type ReadAloudQuestion } from '../../../apps/web/src/lib/play-factory/open-book-gate'
import { openSeaStageFromWordCount } from '../../../apps/web/src/lib/play-factory/open-sea-stage'
import { draftDirection, NARRATION_SCHEMA } from '../../../apps/web/src/lib/play-content/narration'

const req = createRequire(path.resolve('package.json'))
const { createClient } = req('@supabase/supabase-js')
const args = process.argv.slice(2)
const val = (n: string) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : undefined }
const need = (n: string) => { const v = val(n); if (!v) throw new Error(`--${n} 필요`); return v }
const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? ''
if (!url.includes('jajenrevcbmrpaliomxv')) throw new Error('개발 DB 가 아니다')
const db = createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } }) as SupabaseClient
const HERE = path.resolve('../../scripts/play/own-books')
const ART = 'D:/workspace/projects/vocaflow/worktrees/Vocaflow-play-papercut/apps/web/public/kids/papercut/story'
const BUCKET = 'book-reader-assets'
const PUB = `${url}/storage/v1/object/public/${BUCKET}`
const sha = (b: Buffer | string) => createHash('sha256').update(b).digest('hex')
const canon = (v: unknown): unknown => Array.isArray(v) ? v.map(canon) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v as object).sort().map((k) => [k, canon((v as Record<string, unknown>)[k])])) : v
const norm = (s: string) => s.trim().replace(/\s+/g, ' ')
const read = (p: string) => JSON.parse(fs.readFileSync(p, 'utf8'))

const BOOKS = read(path.join(HERE, 'r34/books.json')).books as { id: string; kind: string; who?: string; theme: string; title: string; title_ko: string; pages: { n: number; text: string }[]; question: ReadAloudQuestion }[]
const HEROES = read(path.join(HERE, '..', 'own-stories', 'heroes.json')).cast as Record<string, { name: string }>
const JUDGE = read(path.join(HERE, 'r37/art12-judge.json'))
const EXTRA = read(path.join(HERE, 'r37/extra12.json')) as Record<string, { opening: { word: string; illustration: number }; words: string[]; q2: { prompt_ko: string; choices: number[]; answer: number }; talk_en: string; usage: { read: { bands: string[]; mode?: string } | null; aloud: { bands: string[] } | null; verdict: string } }>
const SECOND = read(path.join(HERE, 'r37/usage12-second.json'))
const NB = read(path.resolve('../../scripts/play/sound/r37/map/map-nb.json')).entries as { key: string; url: string; clip: string; seconds: number; text: string; source: { model: string; voice: string; made: string; file_sha256: string } }[]
const clipOf = new Map(NB.map((e) => [e.key, e]))
const NOW = JUDGE.at as string

type Plan = { id: string; title: string; ok: boolean; why: string[]; uploads: { object: string; sha256: string; local: string }[]; row: Record<string, unknown> | null; elements: Record<string, unknown> | null }
const inter = (a: string[] = [], b: string[] = []) => a.filter((x) => b.includes(x))
const plans: Plan[] = []
for (const j of JUDGE.items as { id: string; pages: number; pages_seen: number; page_issues: unknown[]; question: { verdict: string; fixed: ReadAloudQuestion | null }; after_read: { verdict: string } }[]) {
  const b = BOOKS.find((x) => x.id === j.id)!
  const ex = EXTRA[b.id], sec = SECOND.items[b.id]
  const why: string[] = []
  if (j.pages_seen !== b.pages.length) why.push('pages_seen')
  if (j.page_issues.length) why.push(`page_issues:${j.page_issues.length}`)
  if (j.after_read.verdict !== 'ok') why.push('after_read')
  const q = j.question.verdict === 'ok' ? b.question : j.question.fixed
  if (!q) why.push(`question:${j.question.verdict}`)
  // 쓰임: 두 판정이 모두 read 에 open 을 주어야 열린 바다 혼자 읽기
  const readBands = inter(ex?.usage.read?.bands, sec?.read?.bands)
  const aloudBands = inter(ex?.usage.aloud?.bands, sec?.aloud?.bands)
  if (ex?.usage.verdict !== 'agree' || sec?.verdict !== 'agree') why.push('usage_reject')
  else if (!readBands.includes('open')) why.push(`usage_bands_differ:${(ex.usage.read?.bands ?? []).join('/')}≠${(sec.read?.bands ?? []).join('/')}`)
  const uploads: Plan['uploads'] = []
  const ills: { idx: number; url: string; alt: string; sha256: string }[] = []
  for (const p of b.pages) {
    const local = `${ART}/${b.id}/p${p.n}.webp`
    if (!fs.existsSync(local)) { why.push(`no_webp:${p.n}`); continue }
    const h = sha(fs.readFileSync(local))
    const object = `own-books/${b.id}/${h}.webp`
    uploads.push({ object, sha256: h, local })
    ills.push({ idx: p.n - 1, url: `${PUB}/${object}`, alt: norm(p.text), sha256: h })
  }
  const wordCount = b.pages.reduce((a, p) => a + (p.text.match(/[A-Za-z']+/g) ?? []).length, 0)
  if (q) {
    const quote = String(q.evidence?.quote ?? '')
    if (!quote || quote.length > 160 || !norm(b.pages[q.choices[q.answer]]?.text ?? '').includes(norm(quote))) why.push('quote_not_on_answer_page')
    const issues = questionIssues(q, ills.map((i) => ({ text: i.alt, image: true })))
    if (issues.length) why.push(`question_shape:${issues.join('/')}`)
  }
  // 낭독: draftDirection 의 문장 id(p01s1 …) = map-nb 키 narr/own-r34/<id>/<sid>-clear
  const direction = draftDirection({ id: b.id, title: b.title, pages: b.pages.map((p) => p.text) })
  const sentences = direction.sentences.map((s) => {
    const c = clipOf.get(`narr/own-r34/${b.id}/${s.id}-clear`)
    return { id: s.id, page: s.page, text: s.text, speaker: 'narrator', ...(c && c.text === s.text ? { clear: { url: c.url, sha256: c.source.file_sha256, seconds: c.seconds, model: c.source.model, voice: c.source.voice, style: 'narration', made_at: c.source.made } } : {}) }
  })
  const noClip = sentences.filter((s) => !('clear' in s)).map((s) => s.id)
  if (noClip.length) why.push(`no_clip:${noClip.join('/')}`)
  const names = [...new Set([b.who ? HEROES[b.who].name : null, ...Object.values(HEROES).map((h) => h.name).filter((n) => b.pages.some((p) => new RegExp(`\\b${n}\\b`).test(p.text)))].filter(Boolean))] as string[]
  const pagesSha = bookPagesSha(ills.map((i) => ({ text: i.alt, url: i.url })))
  const judge = (s: string, note: string, model = JUDGE.model, actor = JUDGE.actor, at = NOW): AiJudge => ({ kind: 'ai_review', model, actor, at, verdict: 'agree', sha: s, note })
  const stage = openSeaStageFromWordCount(wordCount)
  const agreement = { kind: 'ai_review', at: NOW, drafted_at: NOW, judges: [{ model: JUDGE.model, at: NOW }, { model: SECOND.model, at: SECOND.at }],
    entries: { read: { bands: readBands, mode: 'alone' }, ...(aloudBands.length ? { aloud: { bands: aloudBands } } : {}) } }
  const row = { source: 'manual', source_id: `own-book-${b.id}`, title: b.title, language: 'en', license: 'Vocaflow original (own work)', copyright_safe_in_kr: true, status: 'ready', age_band: 'kids', author: 'Vocaflow', word_count: wordCount, illustrations: ills,
    curation_metadata: { own_book: { id: b.id, kind: b.kind, who: b.who ?? null, theme: b.theme, title_ko: b.title_ko, text: 'scripts/play/own-books/r34/books.json', art: 'feat/play-papercut public/kids/papercut/story', round: 'r37' }, open_sea_stage: stage,
      play_usage: { drafted_at: NOW, ai_agreement: agreement } } }
  const elements = q && ex ? {
    schema: 'vocaflow/play-book-bundle@1', story: { source: 'original' }, level: stage ?? 1,
    opening: ex.opening, words: ex.words,
    premeet: { met: [], names, words: [] },
    questions: [{ prompt_ko: q.prompt_ko, choices: q.choices, answer: q.answer }, ex.q2],
    try: { kind: 'repeat', note_ko: '마음에 드는 쪽의 문장을 하나 골라 소리 내어 읽어 봐요.' },
    home_mission_ko: '집에서 이야기에 나온 물건을 하나 찾아 영어로 말해 봐요.',
    talk_card: { question_ko: '이야기에서 무엇을 보았나요?', answer_en: ex.talk_en },
    solo_read: { version: 1, bands: ['open'], questions: [q], question_judges: [judge(readAloudQuestionsSha([q]), '37차 캐릭터 책 — 정답·보기 그림을 모두 열어 봄')],
      text_picture_judges: [judge(pagesSha, '37차 캐릭터 책 — 모든 쪽 글·그림 대조(어긋난 쪽 0)')],
      usage_judges: [judge(pagesSha, '37차 — 열린 바다 혼자 읽기(open)'), judge(pagesSha, '37차 — 둘째 판정(쪽 몇을 열어 봄)', SECOND.model, 'claude-usage-judge-r37', SECOND.at)],
      point_only: [], sound: 'ready' },
    narration_v2: { schema: NARRATION_SCHEMA, direction, sentences },
    narration_sets: ['clear'],
    sound: { status: 'ready', since: NOW, note: '37차 OpenAI gpt-4o-mini-tts · cedar · 문장 클립(scripts/play/sound/r37/map/map-nb.json)' },
  } : null
  plans.push({ id: b.id, title: b.title, ok: !why.length, why, uploads, row, elements })
}
const { data: have } = await db.from('library_books').select('id,source_id').eq('source', 'manual').in('source_id', plans.map((p) => `own-book-${p.id}`))
const haveBy = new Map((have ?? []).map((r: { id: string; source_id: string }) => [r.source_id, r.id]))
const plan = { plans: plans.filter((p) => p.ok).map((p) => ({ id: p.id, uploads: p.uploads.map(({ object, sha256 }) => ({ object, sha256 })), row: p.row, elements: p.elements })) }
const planSha = sha(JSON.stringify(canon(plan)))
fs.writeFileSync(need('out'), JSON.stringify({ plan_sha: planSha, rows: plans.map((p) => ({ id: p.id, title: p.title, ok: p.ok, why: p.why, book_exists: haveBy.get(`own-book-${p.id}`) ?? null })), plan }, null, 1) + '\n')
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
  let bundleId: string | null = null, bundleSha: string | null = null, note = ''
  if (exist?.length) note = 'exists — 건너뜀'
  else {
    const r = await savePlayBundle(need('actor'), bookId, 0, p.elements as unknown as PlayBookBundleElements, false, db)
    if (r.bundle) { bundleId = r.bundle.id; bundleSha = bundleSha256(r.bundle.elements as PlayBookBundleElements); note = `revision ${r.bundle.revision}` }
    else note = `거절 ${r.check.issues.join(' | ')}`
  }
  let release = 'not asked'
  if (bundleId && args.includes('--release')) {
    const { data: row } = await db.from('play_book_bundles').select('book_id,revision,elements,elements_sha256').eq('id', bundleId).single()
    const gate = await devGateFor(row as never, db, { verifyFiles: true })
    if (!gate.ok) release = `관문 막힘: ${gate.reasons.join(' | ')}`
    else { const r = await setDevRelease(bundleId, (row as { elements_sha256: string }).elements_sha256 ?? bundleSha!, 'release', db); release = `${r.release} · ${r.sha.slice(0, 12)}` }
  }
  result.push({ id: p.id, bookId, uploaded: up, bundle: note, release })
}
console.log(JSON.stringify(result, null, 1))
fs.writeFileSync(need('out').replace(/\.json$/, '.result.json'), JSON.stringify({ plan_sha: planSha, at: new Date().toISOString(), result }, null, 1) + '\n')
