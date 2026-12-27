// scripts/play/open-books/reviews/r23/isl1-swap/codex-page-art.mjs
// 23차 섬1 쪽 바꾸기 — 두 번째 AI(Codex CLI) 글그림 대조. 지시 = scripts/play/own-stories/_PAGE_ART_REVIEW_PROMPT.md (r9·r11 과 같은 판정).
//   그림 = 그래픽 가지(읽기만) 고정 커밋의 art-src/game/story/manifest.json 쪽 webp — git 에서 그 커밋의 바이트를 꺼내 manifest webp_sha256 과 맞춘 것만 붙인다.
//   질문 = 개발 DB 꾸러미 최신 revision 의 read_aloud.questions(읽기만 · 쓰기 0).
//   이야기마다 codex exec 한 번(그 편 쪽 그림 모두 -i · 읽기 전용 샌드박스 · --output-schema). 판정 글은 Codex 가 쓴 그대로 모은다.
//   모은 파일의 쪽마다 sha256(manifest webp sha) · 맨 위 manifest_sha256 · art_commit — swap-pages-r9.mts --require-sha 가 쪽 sha 로 판정을 묶는다.
//   한 편이라도 실패(종료 코드·출력 없음·사용량 한도)면 그 자리에서 멈추고 모은 파일을 쓰지 않는다(다른 모델로 메우지 않는다).
// 실행(apps/web — supabase-js 를 거기서 찾는다):
//   node --env-file=D:/workspace/Vocaflow-main-serving/apps/web/.env.local --tls-max-v1.2 ../../scripts/play/open-books/reviews/r23/isl1-swap/codex-page-art.mjs \
//     --art D:/workspace/Vocaflow-play-papercut --commit d19169d23 --work <임시 폴더> [--jobs 2] [--execute]
//   --execute 없으면 입력(page-art-codex-input.json)만 만든다. 재실행: 이미 work/out/<이야기>.json 이 있으면 그 편은 다시 부르지 않는다.
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { spawn, execFileSync } from 'node:child_process'
import { createRequire } from 'node:module'

const HERE = path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'))
const REPO = path.resolve(HERE, '../../../../../..')
const args = process.argv.slice(2)
const val = (n) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : undefined }
const need = (n) => { const v = val(n); if (!v) throw new Error(`--${n} 필요`); return v }
const ART = need('art')
const WORK = path.resolve(need('work'))
const JOBS = Number(val('jobs') ?? 2)
const execute = args.includes('--execute')
const STORIES = 'sky-things,numbers,my-room,breakfast,move-together,dress-up,warm-cold,feelings,hands-help,feet-go'.split(',').map((s) => `unit-fit-${s}`)
const sha = (b) => crypto.createHash('sha256').update(b).digest('hex')
const git = (...a) => execFileSync('git', ['-C', ART, ...a], { maxBuffer: 1 << 28 })

const COMMIT = git('rev-parse', need('commit')).toString().trim()
const manifestRaw = git('show', `${COMMIT}:art-src/game/story/manifest.json`)
const MANIFEST_SHA = sha(manifestRaw)
const manifest = JSON.parse(manifestRaw.toString('utf8'))

const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? ''
if (!url.includes('jajenrevcbmrpaliomxv')) throw new Error('개발 DB 가 아니다')
const { createClient } = createRequire(path.resolve('package.json'))('@supabase/supabase-js')
const db = createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })

fs.mkdirSync(path.join(WORK, 'img'), { recursive: true })
fs.mkdirSync(path.join(WORK, 'out'), { recursive: true })
const input = { made_at: new Date().toISOString(), source: `Vocaflow-play-papercut ${COMMIT} art-src/game/story/manifest.json`, art_commit: COMMIT, manifest_sha256: MANIFEST_SHA, stories: [] }
for (const id of STORIES) {
  const art = manifest.filter((a) => a.story_id === id).sort((a, b) => a.page - b.page)
  if (!art.length) throw new Error(`manifest 에 없음 ${id}`)
  const { data: books, error } = await db.from('library_books').select('id,title').eq('source_id', id.replace(/^unit-fit-/, 'own-unitfit-'))
  if (error || books?.length !== 1) throw new Error(`책 행 하나가 아니다 ${id}: ${error?.message ?? books?.length}`)
  const { data: rows, error: eb } = await db.from('play_book_bundles').select('revision,elements').eq('book_id', books[0].id).is('edition_id', null).order('revision', { ascending: false }).limit(1)
  if (eb || rows?.length !== 1) throw new Error(`꾸러미 하나가 아니다 ${id}`)
  const ra = rows[0].elements.read_aloud ?? {}
  const questions = ra.questions ?? (ra.question ? [ra.question] : [])
  const pages = art.map((a) => {
    const buf = git('show', `${COMMIT}:${a.webp}`)
    if (sha(buf) !== a.webp_sha256) throw new Error(`${id} p${a.page} webp 바이트 sha 가 manifest 와 다름`)
    const file = path.join(WORK, 'img', `${id.replace(/^unit-fit-/, '')}-p${a.page}.webp`)
    fs.writeFileSync(file, buf)
    return { page: a.page, text: a.text, image: path.basename(file), sha256: a.webp_sha256 }
  })
  input.stories.push({ id, unitNo: art[0].unitNo, title: books[0].title, bundle_revision: rows[0].revision, pages, questions })
}
// 같은 입력(편·쪽·sha·질문)이면 있는 파일을 그대로 둔다(made_at 만 바뀌어 input_sha256 이 흔들리지 않게)
const INPUT = path.join(HERE, 'page-art-codex-input.json')
const prev = fs.existsSync(INPUT) ? JSON.parse(fs.readFileSync(INPUT, 'utf8')) : null
if (!prev || JSON.stringify({ ...prev, made_at: 0 }) !== JSON.stringify({ ...input, made_at: 0 })) fs.writeFileSync(INPUT, JSON.stringify(input, null, 1) + '\n')
console.log(`입력 ${input.stories.length}편 ${input.stories.reduce((n, s) => n + s.pages.length, 0)}쪽 · manifest ${MANIFEST_SHA} · 커밋 ${COMMIT}`)
if (!execute) process.exit(0)

const PROMPT = fs.readFileSync(path.join(REPO, 'scripts/play/own-stories/_PAGE_ART_REVIEW_PROMPT.md'), 'utf8')
const pageSchema = { type: 'object', additionalProperties: false, required: ['page', 'match', 'extra', 'kid_ok', 'verdict', 'why'],
  properties: { page: { type: 'integer' }, match: { type: 'boolean' }, extra: { type: 'boolean' }, kid_ok: { type: 'boolean' }, verdict: { enum: ['pass', 'fail'] }, why: { type: 'string' } } }
const schema = { type: 'object', additionalProperties: false, required: ['id', 'question_ok', 'consistent', 'why', 'pages_seen', 'pages'],
  properties: { id: { type: 'string' }, question_ok: { type: 'boolean' }, consistent: { type: 'boolean' }, why: { type: 'string' }, pages_seen: { type: 'integer' }, pages: { type: 'array', items: pageSchema } } }
const schemaFile = path.join(WORK, 'schema.json')
if (!fs.existsSync(schemaFile)) fs.writeFileSync(schemaFile, JSON.stringify(schema, null, 1))

function codexBin() {
  if (process.env.CODEX_BIN) return process.env.CODEX_BIN
  const base = path.join(process.env.APPDATA ?? '', 'npm', 'node_modules', '@openai', 'codex', 'node_modules', '@openai', 'codex-win32-x64', 'vendor', 'x86_64-pc-windows-msvc', 'bin', 'codex.exe')
  return fs.existsSync(base) ? base : 'codex'
}
function prompt(s) {
  const one = { id: s.id, title: s.title, pages: s.pages.map((p, i) => ({ page: p.page, text: p.text, image: `${p.image} (붙인 그림 ${i + 1}번째)` })), questions: s.questions }
  return [PROMPT, '', '---', '', `이번 호출은 pages.json 의 한 편만 판정한다. 붙인 그림은 쪽 차례대로 ${s.pages.length}장이다. 파일을 고치지 않는다.`,
    '출력은 이 편 하나의 객체(answer 파일 stories[] 의 한 원소 모양 + pages_seen = 실제로 본 그림 수). 모든 why 는 한국어 한두 문장.', '', '이 편:', JSON.stringify(one, null, 1)].join('\n')
}
function findKey(o, k) {
  if (!o || typeof o !== 'object') return null
  if (k in o) return o[k]
  for (const v of Object.values(o)) { const r = findKey(v, k); if (r) return r }
  return null
}
const RUNS = path.join(WORK, 'runs.jsonl')
function runOne(s) {
  return new Promise((resolve) => {
    const outFile = path.join(WORK, 'out', `${s.id}.json`)
    const images = s.pages.map((p) => path.join(WORK, 'img', p.image))
    const cmd = [codexBin(), 'exec', '--json', '--skip-git-repo-check', '-s', 'read-only', '-C', WORK, '--output-schema', schemaFile, '-o', outFile, ...images.flatMap((f) => ['-i', f]), '-']
    const p = prompt(s)
    const started = Date.now()
    const ch = spawn(cmd[0], cmd.slice(1), { stdio: ['pipe', 'pipe', 'pipe'] })
    let out = '', err = ''
    ch.stdout.on('data', (x) => { out += x })
    ch.stderr.on('data', (x) => { err += x })
    ch.stdin.end(p)
    const timer = setTimeout(() => ch.kill(), 20 * 60 * 1000)
    ch.on('close', (code) => {
      clearTimeout(timer)
      let weekly = null, model = null
      for (const line of out.split('\n')) {
        let ev; try { ev = JSON.parse(line) } catch { continue }
        const m = JSON.stringify(ev).match(/"model":"([^"]+)"/); if (m && !model) model = m[1]
        const rl = findKey(ev, 'rate_limits')
        if (rl) for (const v of Object.values(rl)) if (v && typeof v === 'object' && typeof v.used_percent === 'number') { const w = v.window_minutes ?? 0; if (!weekly || w >= weekly.window) weekly = { used: v.used_percent, window: w } }
      }
      const rec = { at: new Date().toISOString(), story: s.id, exit: code, seconds: Math.round((Date.now() - started) / 1000), images: images.length, input_sha: sha(p), weekly, model, ok: code === 0 && fs.existsSync(outFile) }
      fs.appendFileSync(RUNS, JSON.stringify(rec) + '\n')
      if (!rec.ok) fs.writeFileSync(path.join(WORK, 'out', `${s.id}.err.txt`), (err + '\n' + out).slice(-6000))
      resolve(rec)
    })
  })
}

const todo = input.stories.filter((s) => !fs.existsSync(path.join(WORK, 'out', `${s.id}.json`)))
let stop = null
const queue = [...todo]
await Promise.all(Array.from({ length: Math.max(1, JOBS) }, async () => {
  while (queue.length && !stop) {
    const s = queue.shift()
    const r = await runOne(s)
    console.log(`${s.id}: exit ${r.exit} · ${r.seconds}s · 그림 ${r.images} · 주간 ${r.weekly?.used ?? '?'}% · ${r.ok ? 'ok' : '실패'}`)
    if (!r.ok) stop = `${s.id} 실패(exit ${r.exit}) — ${path.join(WORK, 'out', `${s.id}.err.txt`)}`
  }
}))
if (stop) { console.error(`멈춤: ${stop}`); process.exit(3) }

const runs = fs.readFileSync(RUNS, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l))
// exec --json 이벤트에 모델 이름이 없으면 Codex 세션 기록(CODEX_HOME/sessions 의 rollout, cwd = WORK)에서 읽는다 — 실제로 쓴 모델만 적는다.
function sessionInfo() {
  const root = path.join(process.env.CODEX_HOME || path.join(process.env.USERPROFILE ?? '', '.codex'), 'sessions')
  const models = new Set(); let weekly = null
  const walk = (d) => { for (const e of fs.existsSync(d) ? fs.readdirSync(d, { withFileTypes: true }) : []) { const f = path.join(d, e.name); if (e.isDirectory()) walk(f); else if (/^rollout-.*\.jsonl$/.test(e.name) && fs.statSync(f).mtimeMs >= fs.statSync(schemaFile).mtimeMs - 60_000) {
    const t = fs.readFileSync(f, 'utf8'); if (!t.includes(JSON.stringify(WORK).slice(1, -1)) && !t.includes(WORK.replace(/\\/g, '\\\\'))) continue
    for (const m of t.matchAll(/"model":"([^"]+)"/g)) models.add(m[1])
    for (const m of t.matchAll(/"used_percent":([0-9.]+),"window_minutes":(\d+)/g)) if (!weekly || Number(m[2]) >= weekly.window) weekly = { used: Number(m[1]), window: Number(m[2]) }
  } } }
  walk(root)
  return { models: [...models], weekly }
}
const sess = sessionInfo()
if (sess.models.length > 1) throw new Error(`세션 모델이 여럿: ${sess.models.join(',')}`)
const model = runs.map((r) => r.model).find(Boolean) ?? sess.models[0]
if (!model) throw new Error('실제 모델 이름을 찾지 못함 — 지어 쓰지 않는다')
const stories = input.stories.map((s) => {
  const o = JSON.parse(fs.readFileSync(path.join(WORK, 'out', `${s.id}.json`), 'utf8'))
  if (o.id !== s.id) throw new Error(`출력 id 다름 ${s.id} ≠ ${o.id}`)
  if (o.pages.length !== s.pages.length || s.pages.some((p) => !o.pages.some((x) => x.page === p.page))) throw new Error(`출력 쪽 빠짐 ${s.id}`)
  const pages = s.pages.map((p) => ({ ...o.pages.find((x) => x.page === p.page), sha256: p.sha256 }))
  return { id: s.id, question_ok: o.question_ok, consistent: o.consistent, why: o.why, pages_seen: o.pages_seen, pages }
})
const last = runs.filter((r) => r.ok).map((r) => r.at).sort().pop()
const answer = { model, reviewed_at: last, kind: 'ai_review', tool: execFileSync(codexBin(), ['--version']).toString().trim(), prompt: 'scripts/play/own-stories/_PAGE_ART_REVIEW_PROMPT.md',
  prompt_sha256: sha(PROMPT), codex_weekly_used_percent_after: sess.weekly?.used ?? null, art_commit: COMMIT, manifest_sha256: MANIFEST_SHA, input_sha256: sha(fs.readFileSync(path.join(HERE, 'page-art-codex-input.json'))), stories }
fs.writeFileSync(path.join(HERE, 'page-art-codex.json'), JSON.stringify(answer, null, 1) + '\n')
console.log(JSON.stringify(stories.map((s) => ({ id: s.id, pass: s.pages.filter((p) => p.verdict === 'pass').length, of: s.pages.length, question_ok: s.question_ok, consistent: s.consistent }))))
