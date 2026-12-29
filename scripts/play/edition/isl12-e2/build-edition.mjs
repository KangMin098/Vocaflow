// scripts/play/edition/isl12-e2/build-edition.mjs
// 섬 1·2 새 판(isl12-e2) — 개발 채널 전용 꾸러미 story-island-release@2 의 `edition` 칸을 만든다(쓰기 0 · DB 는 읽기만).
//   새 판 길(PLAY_EDITION_UPGRADE_PATH): 옛 꾸러미(@1)를 덮지 않고 같은 id 의 새 revision 행을 만든다. 코스·유닛·퀴즈의 id · revision 은 그대로(이어 하기).
//   (a) 쪽 그림: D3 art-src/game/story-isl1b/<story>/p<n>.webp — 마지막 판정(judge/*.tN.json, gpt-6-luna)이 통과한 쪽만. 떨어진 쪽은 옛 그림(kept).
//       쪽 글은 DB 쪽 글(illustrations[].alt)과 D3 pages.json 글이 같을 때만 · 글 대신 정규화 글의 sha256 으로 묶는다(SQL 에 역슬래시가 들어가지 않게).
//       Storage 새 경로 book-reader-assets/editions/isl12-e2/unit-fit-<story>/<webp sha256>.webp — 내용 주소 · 덮지 않음.
//   (b) D1 의 「섬 2 이야기」 14편은 섬 1 유닛 이야기와 같은 id 다(D3 31편에 모두 들어 있다) — D3 이 새것이라 D1 판은 쓰지 않는다(missing_d1 에 적음).
//   (c) 소리: feat/play-method-admin 의 map-g12.json(cedar 4,344) — 판이 지도 이름 · sha · 앱 경로 → 클립을 가진다(지도를 바꾸면 판 revision 이 바뀐다).
//   (d) 섬 1 물음 15 새 안: feat/play-method-admin island1-q15-proposals.json → read_aloud.questions[0] 바꾸기(쪽 번호 1부터 → 그림 순번 0부터).
// 출력: edition.json · uploads.json · release.sql · release.rollback.sql · plan.json(각 sha256). 실행(apps/web):
//   node --env-file=.env.local --tls-max-v1.2 ../../scripts/play/edition/isl12-e2/build-edition.mjs
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'

const HERE = path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Z]:)/, '$1'))
const ROOT = path.resolve(HERE, '../../../..')
const D3 = path.join(ROOT, 'art-src/game/story-isl1b')
const ADMIN = 'fe1105f47e' // feat/play-method-admin 18:42 (map-g12 · q15)
const EDITION = 'isl12-e2'
const STORAGE = 'https://jajenrevcbmrpaliomxv.supabase.co/storage/v1/object/public/book-reader-assets'
const sha = (b) => createHash('sha256').update(b).digest('hex')
const norm = (s) => String(s).normalize('NFC').trim().replace(/\s+/g, ' ').replace(/[’‘]/g, "'")
const stable = (v) => Array.isArray(v) ? `[${v.map(stable).join(',')}]` : v && typeof v === 'object' ? `{${Object.keys(v).sort().map((k) => `${JSON.stringify(k)}:${stable(v[k])}`).join(',')}}` : JSON.stringify(v)
const git = (spec) => execFileSync('git', ['-C', ROOT, 'show', spec], { maxBuffer: 1 << 28 }).toString('utf8')

const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? ''
if (!url.includes('jajenrevcbmrpaliomxv')) throw new Error('개발 DB 가 아니다')
const { createClient } = createRequire(path.resolve('package.json'))('@supabase/supabase-js')
const db = createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })

const books = JSON.parse(fs.readFileSync(path.join(HERE, 'books.json'), 'utf8')).books
const pages = JSON.parse(fs.readFileSync(path.join(D3, 'pages.json'), 'utf8'))
const d3man = JSON.parse(fs.readFileSync(path.join(D3, 'manifest.json'), 'utf8'))
const verdict = {}
for (const f of fs.readdirSync(path.join(D3, 'judge')).filter((f) => /\.t\d+\.json$/.test(f)).sort((a, b) => +a.match(/\.t(\d+)\./)[1] - +b.match(/\.t(\d+)\./)[1])) {
  const j = JSON.parse(fs.readFileSync(path.join(D3, 'judge', f), 'utf8'))
  for (const c of j.cells ?? []) verdict[`${f.split('.')[0]}/${c.n}`] = { pass: c.pass === true, model: j.model, file: f }
}

const ids = Object.values(books)
const { data: rows, error } = await db.from('library_books').select('id,source_id,illustrations').in('id', ids)
if (error || rows.length !== ids.length) throw new Error(`책 읽기 실패: ${error?.message ?? rows.length}`)
const { data: bundles, error: bErr } = await db.from('play_book_bundles').select('book_id,revision,status,elements').in('book_id', ids).is('edition_id', null).order('revision', { ascending: false })
if (bErr) throw new Error(bErr.message)

const art = {}
const uploads = []
const kept = []
for (const [story, bookId] of Object.entries(books)) {
  const row = rows.find((r) => r.id === bookId)
  if (row.source_id !== `own-unitfit-${story}`) throw new Error(`책 id 와 이야기가 다르다: ${story}`)
  const ills = [...row.illustrations].sort((a, b) => (a.idx ?? 0) - (b.idx ?? 0))
  const list = pages[story]
  if (!list || list.length !== ills.length) throw new Error(`쪽 수가 다르다: ${story} ${list?.length} ≠ ${ills.length}`)
  const out = []
  ills.forEach((ill, i) => {
    const p = list[i]
    if (p.n !== i + 1 || norm(p.text) !== norm(ill.alt ?? '')) throw new Error(`쪽 글이 다르다: ${story} p${i + 1}`)
    const v = verdict[`${story}/${p.n}`]
    const file = path.join(D3, story, `p${p.n}.webp`)
    const bytes = fs.readFileSync(file)
    const h = sha(bytes)
    const recorded = d3man[`${story}\\p${p.n}`]?.webp_sha256 ?? d3man[`${story}/p${p.n}`]?.webp_sha256
    if (recorded !== h) throw new Error(`webp sha 가 D3 manifest 와 다르다: ${story} p${p.n}`)
    if (!v?.pass) { kept.push(`${story}/p${p.n}`); return }
    const object = `editions/${EDITION}/unit-fit-${story}/${h}.webp`
    uploads.push({ local: path.relative(ROOT, file).replaceAll('\\', '/'), object, sha256: h, bytes: bytes.length })
    out.push({ idx: i, text_sha256: sha(norm(ill.alt)), src: `${STORAGE}/${object}`, sha256: h, judge: { model: v.model, file: v.file, verdict: 'pass' } })
  })
  if (out.length) art[bookId] = { story: `unit-fit-${story}`, pages: out }
}

// (d) 물음 15
const q15 = JSON.parse(git(`${ADMIN}:scripts/play/open-books/reviews/r37/island1-q15-proposals.json`))
const questions = {}
for (const item of q15.items) {
  const story = item.story_id.replace(/^unit-fit-/, '')
  const bookId = books[story]
  const row = rows.find((r) => r.id === bookId)
  const ills = [...row.illustrations].sort((a, b) => (a.idx ?? 0) - (b.idx ?? 0))
  const bundle = bundles.find((b) => b.book_id === bookId)
  const old = bundle?.elements?.read_aloud?.questions?.[0]
  if (!old || norm(old.prompt_ko) !== norm(item.old.prompt_ko)) throw new Error(`옛 물음이 다르다: ${story}`)
  const choices = item.new.choices_pages.map((n) => n - 1)
  const answer = choices.indexOf(item.new.answer_page - 1)
  if (answer < 0 || choices.some((c) => c < 0 || c >= ills.length) || new Set(choices).size !== choices.length) throw new Error(`새 물음 보기 틀림: ${story}`)
  const quote = norm(ills[item.new.answer_page - 1].alt)
  if (!quote.toLowerCase().includes(norm(item.new.quote).toLowerCase())) throw new Error(`근거 글이 정답 쪽에 없다: ${story}`)
  questions[bookId] = {
    story: item.story_id,
    from_revision: bundle.revision,
    replaces_sha256: sha(stable(old)),
    question: { answer, choices, prompt_ko: item.new.prompt_ko, evidence: { basis: 'text', quote, illustration: item.new.answer_page - 1 } },
    ...(item.needs_human || item.weak ? { needs_human: true } : {}),
  }
}

// (c) 소리 지도
const mapText = git(`${ADMIN}:scripts/play/sound/r37/map/map-g12.json`)
const map = JSON.parse(mapText)
const swap = {}
const seconds = {}
// 클립 값 = base 뒤 상대 경로(목소리 폴더/클립 id · .wav 뺌) — 한 줄은 cedar-rt 폴더라 폴더까지 적는다.
const base = 'https://jajenrevcbmrpaliomxv.supabase.co/storage/v1/object/public/play-book-audio/openai/'
for (const e of map.entries) {
  const rel = e.url.startsWith(base) && e.url.endsWith(`/${e.clip}.wav`) ? e.url.slice(base.length, -4) : null
  if (!rel || !/^[a-z0-9-]+\/[0-9a-f]{20}$/.test(rel)) throw new Error(`클립 주소 꼴이 다르다: ${e.key}`)
  for (const p of e.app_paths) { if (swap[p] && swap[p] !== rel) throw new Error(`앱 경로 겹침: ${p}`); swap[p] = rel; seconds[p] = e.seconds }
}

const edition = {
  id: EDITION,
  revision: 2,
  made: '2026-12-28',
  channel: 'dev',
  islands: ['sound-island', 'letter-island'],
  base: { bundle: 'story-island-release', revision: '1', manifest_sha256: '24a817545c4ffcb4d0ef2dc898c22c4e6ad4e87587113a47b814536cb9da01ae' },
  continuity: 'courses · units · quizzes keep id and revision (identity map)',
  art: { source: 'art-src/game/story-isl1b (D3 · 2026-12-28)', rule: 'page kept unless last judge passed', books: art, kept_pages: kept.length },
  questions: { source: `feat/play-method-admin@${ADMIN} scripts/play/open-books/reviews/r37/island1-q15-proposals.json`, books: questions },
  voice: { map: 'r37-g12', source: `feat/play-method-admin@${ADMIN} scripts/play/sound/r37/map/map-g12.json`, map_sha256: sha(mapText), provider: 'openai', model: 'gpt-4o-mini-tts', voice: 'cedar', base, ready: map.ready, missing: map.missing, swap, seconds },
  not_used: { d1_island2_14: 'D1 PLAY_PAPERCUT_PROGRESS 2026-12-27 「섬 2 이야기」 14편은 섬 1 유닛 이야기 id 와 같고 D3 판(2026-12-28)이 새것이라 쓰지 않음. 섬 2 자체 이야기(own-unitfit2-*) 새 그림은 없다.' },
}
const editionText = stable(edition)
if (/[\\‘’“”]/.test(editionText)) throw new Error('판에 역슬래시나 굽은 따옴표가 있다')
const baseManifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'scripts/play/bundle/dev-channel/story-island-release.manifest.json'), 'utf8'))
if (sha(stable(baseManifest)) !== edition.base.manifest_sha256) throw new Error('@1 manifest sha 가 다르다')
const next = { ...baseManifest, revision: '2', edition }
const nextSha = sha(stable(next))

const review = { kind: 'automated_checks', manifest_sha256: nextSha, independent_review: 'pending', edition: EDITION, checks: { base_sha: true, courses_identity: true, page_text_bound: true, webp_sha_bound: true, island1_production_unchanged: true }, evidence: 'build-edition.mjs — @1 sha 대조 · 쪽 글 sha 결속 · D3 webp sha 대조 · 물음 옛 글 대조 · 지도 겹침 0' }
const tag = '$vf_e2$'
if (editionText.includes(tag)) throw new Error('꼬리표 겹침')
const sql = `-- scripts/play/edition/isl12-e2/release.sql — 섬 1·2 새 판 ${EDITION}: story-island-release@2 를 @1 에서 만들고 dev 채널만 옮긴다. default · @1 행 · 운영 0.
-- @1 manifest sha 가 맞을 때만 넣는다(관리 API 한도 아래로 · 본문을 DB 안에서 잇는다). 새 manifest sha = ${nextSha}
insert into public.play_content_bundles (id, revision, status, manifest, manifest_sha256, review)
select b.id, '2', 'published', jsonb_set(b.manifest, '{revision}', '"2"'::jsonb) || jsonb_build_object('edition', ${tag}${editionText}${tag}::jsonb), '${nextSha}', ${tag}${stable(review)}${tag}::jsonb
  from public.play_content_bundles b
 where b.id = 'story-island-release' and b.revision = '1' and b.manifest_sha256 = '${edition.base.manifest_sha256}'
on conflict (id, revision) do nothing;
update public.play_bundle_releases set bundle_revision = '2'
 where channel = 'dev' and bundle_id = 'story-island-release' and bundle_revision = '1'
   and exists (select 1 from public.play_content_bundles where id = 'story-island-release' and revision = '2');
`
const rollback = `-- scripts/play/edition/isl12-e2/release.rollback.sql — dev 채널을 story-island-release@1 로 되돌린다(고치기만). @2 행은 불변 행이라 남는다(지우기는 따로 승인).
update public.play_bundle_releases set bundle_revision = '1'
 where channel = 'dev' and bundle_id = 'story-island-release' and bundle_revision = '2';
`
fs.writeFileSync(path.join(HERE, 'edition.json'), JSON.stringify(edition, null, 1) + '\n')
fs.writeFileSync(path.join(HERE, 'uploads.json'), JSON.stringify(uploads, null, 1) + '\n')
fs.writeFileSync(path.join(HERE, 'release.sql'), sql)
fs.writeFileSync(path.join(HERE, 'release.rollback.sql'), rollback)
const files = Object.fromEntries(['edition.json', 'uploads.json', 'release.sql', 'release.rollback.sql', 'books.json', 'build-edition.mjs'].map((f) => [f, sha(fs.readFileSync(path.join(HERE, f)))]))
const plan = { edition: EDITION, bundle: 'story-island-release@2', manifest_sha256: nextSha, art_books: Object.keys(art).length, art_pages: uploads.length, kept_pages: kept.length, kept, questions: Object.keys(questions).length, needs_human: Object.values(questions).filter((q) => q.needs_human).length, voice_paths: Object.keys(swap).length, voice_ready: map.ready, files }
const planSha = sha(stable(plan))
fs.writeFileSync(path.join(HERE, 'plan.json'), JSON.stringify({ ...plan, plan_sha256: planSha }, null, 1) + '\n')
console.log(JSON.stringify({ ...plan, kept: kept.length, files: undefined, plan_sha256: planSha, release_sql_sha256: files['release.sql'], rollback_sha256: files['release.rollback.sql'], sql_bytes: Buffer.byteLength(sql) }))
