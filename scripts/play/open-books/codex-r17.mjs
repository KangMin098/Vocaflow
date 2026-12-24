// scripts/play/open-books/codex-r17.mjs
// 열리는 책 17차 ① — 80권 두 번째 AI(Codex) 판정. 사용자 지시: Codex 는 한 책에 한 번만 · 주간 사용량 80% 에서 멈춘다.
//   책마다 codex exec 한 번(쪽 그림 모두 -i 로 붙임 · 읽기 전용 샌드박스 · --output-schema). 입력 = 쪽 글·그림 + Claude 초안(질문·쓰임·미리 만나기·이름·뺀 쪽).
//   한 번 부른 책은 runs.jsonl 에 남고 다시 부르지 않는다(실패해도 다시 부르지 않음 — 결과 없음으로 둔다).
//   주간 사용량: codex exec --json 이벤트의 rate_limits 중 창이 가장 긴 것(주간)의 used_percent. 80 이상이면 다음 책을 부르지 않는다.
//   값이 이벤트에 없으면 알 수 없으므로 그 자리에서 멈춘다(넘겨짚고 계속하지 않는다).
// 실행: node scripts/play/open-books/codex-r17.mjs --export <export 폴더> [--chunks 01,02] [--jobs 3] [--limit 80] [--execute]
//   --execute 없으면 부를 책과 명령만 찍는다.
// Gemini 로 같은 판정(18차): node --env-file=<main>/apps/web/.env.local <main>/scripts/play/gemini-judge/judge.mjs text-picture --input <export>/chunk-NN.json --draft <export>/chunk-NN.claude.json --out <폴더> — 출력 = codex/<bookId>.json 과 같은 모양.
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { spawn } from 'node:child_process'

const args = process.argv.slice(2)
const val = (n) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : null }
const EXP = val('export')
if (!EXP) throw new Error('--export <폴더>')
const JOBS = Number(val('jobs') ?? 3)
const LIMIT = Number(val('limit') ?? 80)
const STOP_AT = 80
const execute = args.includes('--execute')
const OUTDIR = path.join(EXP, 'codex')
fs.mkdirSync(OUTDIR, { recursive: true })
const RUNS = path.join(OUTDIR, 'runs.jsonl')
const ran = new Set(fs.existsSync(RUNS) ? fs.readFileSync(RUNS, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l).bookId) : [])

function codexBin() {
  if (process.env.CODEX_BIN) return process.env.CODEX_BIN
  const base = path.join(process.env.APPDATA ?? '', 'npm', 'node_modules', '@openai', 'codex', 'node_modules', '@openai', 'codex-win32-x64', 'vendor', 'x86_64-pc-windows-msvc', 'bin', 'codex.exe')
  return fs.existsSync(base) ? base : 'codex'
}

const chunkIds = (val('chunks') ?? fs.readdirSync(EXP).filter((f) => /^chunk-\d+\.claude\.json$/.test(f)).map((f) => f.slice(6, 8)).join(',')).split(',').filter(Boolean).sort()
const todo = [], skipped = []
for (const c of chunkIds) {
  const inp = JSON.parse(fs.readFileSync(path.join(EXP, `chunk-${c}.json`), 'utf8')).items
  const cl = JSON.parse(fs.readFileSync(path.join(EXP, `chunk-${c}.claude.json`), 'utf8'))
  for (const b of inp) {
    const d = cl.items.find((x) => x.bookId === b.bookId)
    if (!d || ran.has(b.bookId)) continue
    // Claude 가 이미 글·그림 대조 fail 이나 쓰임 부적합으로 본 책은 두 AI 일치가 될 수 없어 Codex 를 쓰지 않는다.
    if (d.text_picture?.verdict !== 'pass' || d.usage?.verdict !== 'suitable') { skipped.push({ chunk: c, bookId: b.bookId, title: b.title, why: `claude ${d.text_picture?.verdict}/${d.usage?.verdict}` }); continue }
    todo.push({ chunk: c, book: b, draft: d, claudeModel: cl.model })
  }
}

const schema = {
  type: 'object', additionalProperties: false,
  required: ['bookId', 'pages_seen', 'title_pages', 'text_picture', 'question', 'usage', 'premeet', 'names'],
  properties: {
    bookId: { type: 'string' }, pages_seen: { type: 'integer' },
    title_pages: { type: 'object', additionalProperties: false, required: ['verdict', 'note'], properties: { verdict: { enum: ['agree', 'reject'] }, note: { type: 'string' } } },
    text_picture: { type: 'object', additionalProperties: false, required: ['verdict', 'note'], properties: { verdict: { enum: ['pass', 'fail'] }, note: { type: 'string' } } },
    question: { type: 'object', additionalProperties: false, required: ['verdict', 'note'], properties: { verdict: { enum: ['agree', 'reject'] }, note: { type: 'string' } } },
    usage: { type: 'object', additionalProperties: false, required: ['verdict', 'bands', 'mode', 'note'], properties: { verdict: { enum: ['agree', 'reject'] }, bands: { type: 'array', items: { enum: ['1-2', '3-4', '5-6', 'open'] } }, mode: { enum: ['together', 'together_to_alone'] }, note: { type: 'string' } } },
    premeet: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['word', 'verdict', 'note'], properties: { word: { type: 'string' }, verdict: { enum: ['agree', 'reject'] }, note: { type: 'string' } } } },
    names: { type: 'object', additionalProperties: false, required: ['verdict', 'note'], properties: { verdict: { enum: ['agree', 'reject'] }, note: { type: 'string' } } },
  },
}
const schemaFile = path.join(OUTDIR, 'schema.json')
fs.writeFileSync(schemaFile, JSON.stringify(schema, null, 1))

function prompt(t) {
  const b = t.book, d = t.draft
  const pages = b.pages.map((p) => `[${p.illustration}] ${p.image ? `(그림 ${path.basename(p.image)} — 붙인 그림 ${p.illustration + 1}번째)` : '(그림 없음)'} ${p.text || '(글 없음)'}`).join('\n')
  return [
    '너는 한국 초등 1~4학년 영어 학습 앱의 두 번째 독립 판정자다(첫 판정자 = 다른 AI). 붙인 그림을 모두 직접 보고 판정한다. 파일을 고치지 않는다.',
    `책: ${b.title} (bookId ${b.bookId}) · 섬 ${b.island} · 코스 ${b.course} · 구간 ${b.band}${b.adds.includes('ra_sea') ? ' + 열린 바다' : ''}`,
    '쪽(삽화 번호 · 글) — 그림은 삽화 번호 차례대로 붙였다:', pages,
    '', '첫 판정자의 초안:', JSON.stringify({ title_pages: d.title_pages, text_picture: d.text_picture, question: d.question, usage: d.usage, premeet: d.premeet, names: d.names.final }, null, 1),
    '', '판정 기준:',
    '- title_pages: 이야기 없는 제목·판권 쪽 목록이 맞으면 agree.',
    '- text_picture: 이야기 쪽마다 그림이 글과 맞는가(인물·사물·행동 · 모순 없음) — 네가 직접 본 결과로 pass/fail(초안과 무관). fail 이면 쪽 번호와 어긋남.',
    '- question: 한국어 질문이 자연스럽고, 선택지 그림 2~3개 중 정답이 글 또는 그림으로 하나로 정해지며 오답이 분명히 아니고, 근거(evidence)가 정답 그림 쪽인가 → agree/reject.',
    '- usage: 들으며 읽기(낭독을 들으며 읽기)로 한국 초등 1~4학년에게 내용·길이·난도가 맞는가. 폭력·공포·죽음·종교 전도·성인 주제·지나친 길이만 reject. bands 는 섬 4→"3-4", 섬 5·6→"5-6", 열린 바다면 "open" 더함 — 네가 맞다고 보는 값을 적는다. mode 도 네 판단.',
    '- premeet: 낱말마다 point_illustration 이 그 낱말이 또렷이 보이는 이야기 쪽이면(또는 null 이 맞으면) agree.',
    '- names: 최종 이름 목록이 쪽 글의 고유 이름(사람·동물·장소 — 사전 낱말 아님)과 맞으면 agree.',
    '모든 note 는 한국어 한두 문장. pages_seen = 실제로 본 그림 수.',
  ].join('\n')
}

function runOne(t) {
  return new Promise((resolve) => {
    const outFile = path.join(OUTDIR, `${t.book.bookId}.json`)
    const images = t.book.pages.filter((p) => p.image).map((p) => p.image)
    const cmd = [codexBin(), 'exec', '--json', '--skip-git-repo-check', '-s', 'read-only', '-C', path.resolve(EXP), '--output-schema', schemaFile, '-o', outFile, ...images.flatMap((f) => ['-i', f]), '-']
    const p = prompt(t)
    const started = Date.now()
    const ch = spawn(cmd[0], cmd.slice(1), { stdio: ['pipe', 'pipe', 'pipe'] })
    let out = '', err = ''
    ch.stdout.on('data', (x) => { out += x })
    ch.stderr.on('data', (x) => { err += x })
    ch.stdin.end(p)
    const timer = setTimeout(() => ch.kill(), 25 * 60 * 1000)
    ch.on('close', (code) => {
      clearTimeout(timer)
      // 주간 = 창(window_minutes)이 가장 긴 rate limit
      let weekly = null, model = null
      for (const line of out.split('\n')) {
        let ev; try { ev = JSON.parse(line) } catch { continue }
        const s = JSON.stringify(ev)
        const m = s.match(/"model":"([^"]+)"/); if (m && !model) model = m[1]
        const rl = findKey(ev, 'rate_limits')
        if (rl) for (const v of Object.values(rl)) if (v && typeof v === 'object' && typeof v.used_percent === 'number') { const w = v.window_minutes ?? 0; if (!weekly || w >= weekly.window) weekly = { used: v.used_percent, window: w } }
      }
      const rec = { at: new Date().toISOString(), bookId: t.book.bookId, chunk: t.chunk, exit: code, seconds: Math.round((Date.now() - started) / 1000), images: images.length, input_sha: crypto.createHash('sha256').update(p).digest('hex'), weekly, model, ok: code === 0 && fs.existsSync(outFile) }
      fs.appendFileSync(RUNS, JSON.stringify(rec) + '\n')
      if (!rec.ok) fs.writeFileSync(path.join(OUTDIR, `${t.book.bookId}.err.txt`), err.slice(-4000))
      resolve(rec)
    })
  })
}
function findKey(o, k) {
  if (!o || typeof o !== 'object') return null
  if (k in o) return o[k]
  for (const v of Object.values(o)) { const r = findKey(v, k); if (r) return r }
  return null
}

const list = todo.slice(0, LIMIT)
console.log(JSON.stringify({ chunks: chunkIds, already_ran: ran.size, to_run: list.length, skipped, jobs: JOBS, stop_at_weekly: STOP_AT }))
if (!execute) { for (const t of list) console.log(t.chunk, t.book.bookId.slice(0, 8), t.book.title, t.book.pages.length); process.exit(0) }

// 주간 사용량 — codex app-server 의 account/rateLimits/read(모델 호출 없음). 창이 가장 긴(주간) 값. 못 읽으면 null.
function readWeekly() {
  return new Promise((resolve) => {
    const ch = spawn(codexBin(), ['app-server'], { stdio: ['pipe', 'pipe', 'pipe'] })
    let buf = '', done = false
    const fin = (v) => { if (done) return; done = true; clearTimeout(t); ch.kill(); resolve(v) }
    const t = setTimeout(() => fin(null), 30000)
    const send = (o) => ch.stdin.write(JSON.stringify(o) + '\n')
    ch.on('error', () => fin(null))
    ch.stdout.on('data', (d) => {
      buf += d
      let k
      while ((k = buf.indexOf('\n')) >= 0) {
        const line = buf.slice(0, k); buf = buf.slice(k + 1)
        let m; try { m = JSON.parse(line) } catch { continue }
        if (m.id === 1) { send({ method: 'initialized' }); send({ id: 2, method: 'account/rateLimits/read' }) }
        else if (m.id === 2) {
          const rl = m.result?.rateLimits
          const ws = [rl?.primary, rl?.secondary].filter((w) => w && typeof w.usedPercent === 'number')
          const w = ws.sort((a, b) => (b.windowDurationMins ?? 0) - (a.windowDurationMins ?? 0))[0]
          fin(w ? { used: w.usedPercent, window: w.windowDurationMins, resetsAt: w.resetsAt } : null)
        }
      }
    })
    send({ id: 1, method: 'initialize', params: { clientInfo: { name: 'vocaflow-codex-r17', version: '1' } } })
  })
}

// 한 권씩: 부르기 전에 주간 사용량을 읽고 80% 이상이거나 못 읽으면 멈춘다. 부른 뒤 값도 남긴다.
let stop = null, done = 0, lastWeekly = null
for (const t of list) {
  const before = await readWeekly()
  if (!before) { stop = '주간 사용량을 읽지 못함 — 멈춤'; break }
  lastWeekly = before.used
  if (before.used >= STOP_AT) { stop = `주간 사용량 ${before.used}% ≥ ${STOP_AT}% — 멈춤`; break }
  const r = await runOne(t)
  const after = await readWeekly()
  fs.appendFileSync(RUNS.replace('runs.jsonl', 'weekly.jsonl'), JSON.stringify({ bookId: t.book.bookId, before: before.used, after: after?.used ?? null, resetsAt: before.resetsAt }) + '\n')
  done++
  console.log(JSON.stringify({ book: t.book.title, ok: r.ok, exit: r.exit, seconds: r.seconds, weekly_before: before.used, weekly_after: after?.used ?? null }))
  if (after) lastWeekly = after.used
}
console.log(JSON.stringify({ done, of: list.length, stop, lastWeekly }))
