// scripts/play/gemini-judge/judge.mjs
// Gemini 그림 판정기(열리는 책 18차) — 그림 판정의 둘째 모델을 Codex 에서 Gemini 로 바꾸기 위한 판정기. 판정은 ai_review 로만 적는다.
//
// 열쇠: process.env.GEMINI_API_KEY 만 읽는다. 파일을 cat 하지 말고 node 가 읽게 한다:
//   node --env-file=D:/workspace/projects/vocaflow/main/apps/web/.env.local scripts/play/gemini-judge/judge.mjs <모드> …
//   열쇠는 요청 헤더 x-goog-api-key 로만 보낸다(URL·출력·runs.jsonl·결과 파일에 넣지 않음 · 오류 글은 가려서 적음).
// 모델: 기본 = 모델 목록 API 에서 gemini-<판>-flash 중 판이 가장 큰 것(2026-12-25 실측 gemini-3.8-flash). --model <이름> 으로 바꾼다(목록에 없으면 멈춤).
//
// 모드
//   art-intake   --packet <intake.mjs packet 폴더> --out <폴더> [--ids a,b | --pick <n> [--ledger <judge-ledger.json>]] [--model m] [--jobs 3]
//                판정표 = 그림 받기 규칙(16차) 칸 shows·word_from_picture·no_extra·people_ok·no_text·style(tables.mjs).
//                출력: <out>/<id>.json(page 판정 JSON 모양 — id·image·sha256·must_show·items·verdict·note·_meta · 그래픽 세션이 커밋하면 intake.mjs --adapter page 로 받음)
//                      <out>/results.json(Claude 판정 claude.json 과 같은 모양 { judge, model, date, results:[{id,sha256,verdict,items,note}] } — intake.mjs merge --claude 자리에 넣을 수 있음)
//                그림 바이트 sha256 이 packet 값과 다르면 그 그림은 판정하지 않는다.
//   text-picture --input <chunk-NN.json> --draft <chunk-NN.claude.json> --out <폴더> [--books id,…] [--judge-md <JUDGE.md>] [--model m] [--jobs 2]
//                판정표 = JUDGE.md + codex-r17.mjs 판정 기준(첫 판정자 초안을 agree/reject · 글그림은 직접 pass/fail).
//                출력: <out>/<bookId>.json — Codex 판정(reviews/r17/judge/codex/<bookId>.json)과 같은 모양 · responseSchema 로 강제 + 받은 뒤 다시 검사.
//   pick         --packet <폴더> [--ledger <장부>] --n <n>        장부에 codex·claude 가 모두 있는 그림 n 장 id(sha256(sha256) 차례) — 열쇠 불필요
//   agree        --packet <폴더> --claude <claude.json> --gemini <art-intake out 폴더> --ids a,b,… --out <폴더> [--title t] [--pick-rule 글] [--note 글]
//                세 모델 일치율 → <out>/agreement.json · agreement.md — 열쇠 불필요
// 그림: 투명 칸이 있으면 흰 바탕에 눕혀 PNG 로 보낸다(apps/web 의 sharp · 까닭은 gemini.mjs preparedImagePart). --raw-alpha 면 원본 그대로.
// 재실행 안전: 결과 파일이 이미 있으면(art-intake 는 같은 sha 일 때) 다시 부르지 않는다. 모델을 바꿔 다시 보려면 --out 을 다른 폴더로.
// 기록: <out>/runs.jsonl 한 줄 = { at, mode, model, id, sha256?, ok, seconds, tokens?, error? } — 열쇠 없음.
// 쓰기는 --out 폴더뿐(DB 쓰기 0 · Codex 호출 0).
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { buildRequest, generate, imagePart, preparedImagePart, resolveModel, runRecord, sha256, validate, INLINE_LIMIT } from './gemini.mjs'
import { ART_ITEMS, artCheck, artPrompt, artSchema, judgeCriteria, textPicturePrompt, textPictureSchema } from './tables.mjs'
import { agreement, agreementMarkdown, pickBoth } from './agreement.mjs'

const readJson = (f) => JSON.parse(fs.readFileSync(f, 'utf8'))
const writeJson = (f, v) => fs.writeFileSync(f, JSON.stringify(v, null, 1) + '\n')

/** 그림 한 장 판정 → page 판정 JSON(아직 파일에 안 씀). deps = { key, model, fetchImpl, sleep, now } */
export async function judgeArt(entry, imageFile, deps) {
  const bytes = fs.readFileSync(imageFile)
  const sha = sha256(bytes)
  if (entry.sha256 && sha !== entry.sha256) throw new Error(`sha_mismatch: 그림 바이트 ${sha.slice(0, 12)} ≠ 판정 대상 ${entry.sha256.slice(0, 12)}`)
  const img = deps.rawAlpha ? { part: imagePart(imageFile, bytes), flattened: false } : await preparedImagePart(imageFile, bytes, { sharp: deps.sharp })
  const body = buildRequest({ prompt: artPrompt(entry), images: [img.part], schema: artSchema })
  const r = await generate({ key: deps.key, model: deps.model, body, fetchImpl: deps.fetchImpl, sleep: deps.sleep })
  const errs = validate(r.json, artSchema)
  if (errs.length) throw new Error(`출력 모양 어긋남: ${errs.slice(0, 3).join('; ')}`)
  const out = {
    id: entry.id, image: entry.image ?? null, sha256: sha, must_show: entry.must_show,
    items: Object.fromEntries(ART_ITEMS.map((k) => [k, r.json.items[k]])), verdict: r.json.verdict, seen: r.json.seen ?? [], note: r.json.note,
    _meta: { judge: 'gemini (ai_review · 만들지 않은 판정 · 다른 판정 안 봄)', model: deps.model, modelVersion: r.modelVersion, at: deps.now(), table: 'art-intake-r16', consistent: artCheck(r.json).consistent, flattened_on_white: img.flattened },
  }
  return { out, usage: r.usage }
}

/** 책 한 권 글그림 대조 → Codex 모양 JSON. */
export async function judgeBook(book, draft, criteria, deps) {
  const images = []
  for (const p of book.pages.filter((q) => q.image)) images.push(deps.rawAlpha ? imagePart(p.image) : (await preparedImagePart(p.image, undefined, { sharp: deps.sharp })).part)
  const body = buildRequest({ prompt: textPicturePrompt(book, draft, criteria), images, schema: textPictureSchema })
  const r = await generate({ key: deps.key, model: deps.model, body, fetchImpl: deps.fetchImpl, sleep: deps.sleep })
  const errs = validate(r.json, textPictureSchema)
  if (r.json?.bookId !== book.bookId) errs.push(`bookId 다름: ${r.json?.bookId}`)
  const want = (draft.premeet ?? []).map((p) => p.word), got = (r.json?.premeet ?? []).map((p) => p.word)
  if (want.join('|') !== got.join('|')) errs.push(`premeet 낱말 차례 다름: ${got.join(',')}`)
  if (errs.length) throw new Error(`출력 모양 어긋남: ${errs.slice(0, 3).join('; ')}`)
  return { out: r.json, usage: r.usage }
}

/** results.json(claude.json 모양) — out 폴더의 판정 파일 중 packet 에 있는 것. */
export function collectResults(dir, packet, model, date) {
  const results = []
  for (const e of packet.entries) {
    const f = path.join(dir, `${e.id}.json`)
    if (!fs.existsSync(f)) continue
    const j = readJson(f)
    if (j.sha256 !== e.sha256) continue
    results.push({ id: j.id, sha256: j.sha256, verdict: j.verdict, items: j.items, note: j.note })
  }
  return { judge: 'gemini (ai_review · 만들지 않은 판정 · Codex·Claude 판정 안 봄)', model, date, results }
}

async function pool(list, jobs, fn) {
  let i = 0
  await Promise.all(Array.from({ length: Math.max(1, Math.min(jobs, list.length)) }, async () => { while (i < list.length) { const t = list[i++]; await fn(t) } }))
}

function arg(n, rest) { const i = rest.indexOf(`--${n}`); return i >= 0 ? rest[i + 1] : null }
const ledgerDefault = (packetDir) => path.resolve(packetDir, '..', '..', 'judge-ledger.json')

async function main() {
  const [mode, ...rest] = process.argv.slice(2)
  const now = () => new Date().toISOString()
  if (mode === 'pick') {
    const dir = arg('packet', rest)
    console.log(pickBoth(readJson(path.join(dir, 'packet.json')), readJson(arg('ledger', rest) ?? ledgerDefault(dir)), Number(arg('n', rest) ?? 20)).join(','))
    return
  }
  if (mode === 'agree') {
    const dir = arg('packet', rest), out = arg('out', rest)
    const packet = readJson(path.join(dir, 'packet.json'))
    const claude = readJson(arg('claude', rest))
    const gdir = arg('gemini', rest)
    const gemini = readJson(path.join(gdir, 'results.json'))
    const ids = String(arg('ids', rest) ?? '').split(',').filter(Boolean)
    const res = agreement({ ids, packet, claude, gemini })
    const pickRule = arg('pick-rule', rest) ?? '지정 id'
    const models = { claude: claude.model ?? '?', codex: packet.entries.find((e) => ids.includes(e.id))?.codex?.meta?.model ?? '?', gemini: gemini.model ?? '?' }
    const cg = res.table.verdict['claude-gemini']
    const rate = cg.d ? cg.n / cg.d : 0
    const decision = `Claude–Gemini verdict 일치 ${cg.n}/${cg.d} = ${(100 * rate).toFixed(1)}% → ${rate >= 0.9 ? '90% 이상: 그림 판정 = Claude + Gemini, Codex 안 씀' : '90% 미만: 아직 Codex 를 Gemini 로 바꾸지 않음'}`
    const meta = { note: arg('note', rest), title: arg('title', rest) ?? path.basename(dir), unit: `그림 한 장(낱말 그림 · packet ${path.basename(dir)} · commit ${packet.commit.slice(0, 9)}) ${ids.length}장`, pick: pickRule, models, decision }
    fs.mkdirSync(out, { recursive: true })
    writeJson(path.join(out, 'agreement.json'), { ...meta, ids, decision_rate: rate, table: res.table, total: res.total, rows: res.rows.map(({ values, ...r }) => r) })
    fs.writeFileSync(path.join(out, 'agreement.md'), agreementMarkdown(res, meta))
    console.log(decision)
    return
  }
  if (mode !== 'art-intake' && mode !== 'text-picture') { console.error('사용: judge.mjs art-intake|text-picture|pick|agree … (파일 머리 주석)'); process.exit(1) }

  const key = process.env.GEMINI_API_KEY
  if (!key) { console.error('GEMINI_API_KEY 없음 — node --env-file=<apps/web/.env.local> 로 실행'); process.exit(1) }
  const out = arg('out', rest)
  if (!out) throw new Error('--out <폴더>')
  fs.mkdirSync(out, { recursive: true })
  const RUNS = path.join(out, 'runs.jsonl')
  const model = await resolveModel({ key, model: arg('model', rest) })
  const deps = { key, model, now, rawAlpha: rest.includes('--raw-alpha') }
  const log = (rec) => fs.appendFileSync(RUNS, JSON.stringify(runRecord({ ...rec, mode, model, at: now() }, key)) + '\n')
  let done = 0, skipped = 0, failed = 0

  if (mode === 'art-intake') {
    const dir = arg('packet', rest)
    const packet = readJson(path.join(dir, 'packet.json'))
    let ids = arg('ids', rest)?.split(',').filter(Boolean)
    if (!ids && arg('pick', rest)) ids = pickBoth(packet, readJson(arg('ledger', rest) ?? ledgerDefault(dir)), Number(arg('pick', rest)))
    const list = packet.entries.filter((e) => !ids || ids.includes(e.id))
    await pool(list, Number(arg('jobs', rest) ?? 3), async (e) => {
      const f = path.join(out, `${e.id}.json`)
      if (fs.existsSync(f) && readJson(f).sha256 === e.sha256) { skipped++; return }
      const t0 = Date.now()
      try {
        const { out: j, usage } = await judgeArt(e, path.join(dir, e.file), deps)
        writeJson(f, j)
        log({ id: e.id, sha256: e.sha256, ok: true, seconds: Math.round((Date.now() - t0) / 1000), usage })
        done++
      } catch (err) { failed++; log({ id: e.id, sha256: e.sha256, ok: false, seconds: Math.round((Date.now() - t0) / 1000), error: String(err?.message ?? err) }) }
    })
    writeJson(path.join(out, 'results.json'), collectResults(out, packet, model, now().slice(0, 10)))
  } else {
    const input = arg('input', rest), draftFile = arg('draft', rest)
    const books = readJson(input).items, drafts = readJson(draftFile).items
    const mdFile = arg('judge-md', rest) ?? path.join(path.dirname(input), 'JUDGE.md')
    const criteria = fs.existsSync(mdFile) ? judgeCriteria(fs.readFileSync(mdFile, 'utf8')) : ''
    const only = arg('books', rest)?.split(',').filter(Boolean)
    const list = books.filter((b) => (!only || only.includes(b.bookId)) && drafts.some((d) => d.bookId === b.bookId))
    await pool(list, Number(arg('jobs', rest) ?? 2), async (b) => {
      const f = path.join(out, `${b.bookId}.json`)
      if (fs.existsSync(f)) { skipped++; return }
      const t0 = Date.now()
      try {
        const size = b.pages.filter((p) => p.image).reduce((s, p) => s + fs.statSync(p.image).size, 0)
        if (size > INLINE_LIMIT) throw new Error(`그림 합계 ${size} 바이트 > 인라인 상한 ${INLINE_LIMIT}`)
        const { out: j, usage } = await judgeBook(b, drafts.find((d) => d.bookId === b.bookId), criteria, deps)
        writeJson(f, j)
        log({ id: b.bookId, ok: true, seconds: Math.round((Date.now() - t0) / 1000), usage })
        done++
      } catch (err) { failed++; log({ id: b.bookId, ok: false, seconds: Math.round((Date.now() - t0) / 1000), error: String(err?.message ?? err) }) }
    })
  }
  console.log(JSON.stringify({ mode, model, done, skipped, failed, out }))
  if (failed) process.exitCode = 2
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main().catch((e) => { console.error(String(e?.message ?? e).replace(/AIza[0-9A-Za-z_-]{20,}/g, '[REDACTED]')); process.exit(1) })
