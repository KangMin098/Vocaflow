// scripts/play/art-intake/intake.mjs
// 그림 받기 규칙(열리는 책 16차 · 2026-12-24 사용자 지시) — 그래픽 세션이 커밋한 그림과 그 판정 JSON 을 받아 Codex 판정으로 쓰고,
// 다른 AI 하나(Claude)만 더 돌려 두 AI 일치를 본다.
//   ① 커밋 해시가 적힌 그림만: 모든 파일은 `git show <commit>:<path>` 로 읽는다(작업 트리 파일은 읽지 않는다 · 해시가 움직이는 미커밋 그림은 받지 않음).
//   ② 판정 JSON 의 그림 sha256 이 그 커밋의 그림 바이트 sha256 과 같아야 한다(다르면 그 항목 거절).
//   ③ 같은 sha 를 Codex 로 다시 판정하지 않는다: 장부(judge-ledger.json)에 sha → codex 판정 출처를 적고, 이미 있으면 codex 칸을 덮지 않는다.
//      이 도구는 Codex 를 부르지 않는다. codexAllowed(ledger, sha) 가 false 인 sha 는 어떤 도구도 Codex 판정을 다시 돌리지 않는다.
//   ④ Claude 판정은 꾸러미(packet) 그림·보여야 할 것 목록만 보고 따로 낸다(ai_review · 만들지 않은 세션). merge 가 두 판정을 견준다 — 둘 다 pass 라야 받음.
// 판정 JSON 모양(그래픽 세션 → 어드민 · 계약 문서 「그림 받기 규칙」):
//   page 형식: { id, image(저장소 경로), sha256, must_show:[…], items:{항목: 값}, verdict:'pass'|'fail', note?, _meta:{judge, model?, date} }
//   words-isl3 형식(12회차 기존): record.json(words[w].pic_sha256·judge·from) + judge/words-<sheet>-r<k>.json(cells[] · checks) + prompts.mjs 장면 글 = 보여야 할 것.
// 사용(어드민 작업 공간 루트에서 · 쓰기는 --out 폴더와 장부뿐 · DB 쓰기 0):
//   node scripts/play/art-intake/intake.mjs packet --repo <그래픽 저장소> --commit <해시> --adapter words-isl3|page [--judges <커밋 안 판정 경로,…>] --out <폴더>
//   node scripts/play/art-intake/intake.mjs merge --packet <폴더> --claude <claude 판정 json> [--gemini <gemini results.json>] [--ledger <장부>]
//     --gemini 를 주면 Claude + Gemini 받기(보완 3 · Codex 주간 한도 동안): 둘 다 pass 받음 · Gemini 만 fail = Codex 대기 · Claude fail 보류.
//   Gemini 판정(18차 · main scripts/play/gemini-judge/judge.mjs): node --env-file=<main>/apps/web/.env.local <main>/scripts/play/gemini-judge/judge.mjs art-intake --packet <폴더> --out <폴더> → <out>/results.json(claude.json 과 같은 모양) · 일치율은 judge.mjs agree.
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

export const HERE = path.dirname(fileURLToPath(import.meta.url))
export const LEDGER_FILE = path.join(HERE, 'judge-ledger.json')
export const sha256 = (buf) => crypto.createHash('sha256').update(buf).digest('hex')

/** 커밋 해시가 실제 커밋인지(짧은 해시면 전체 해시로). 아니면 throw. */
export function resolveCommit(repo, commit, run = gitRun) {
  if (!/^[0-9a-f]{7,40}$/.test(String(commit ?? ''))) throw new Error(`커밋 해시가 아니다: ${commit}`)
  const full = run(repo, ['rev-parse', '--verify', `${commit}^{commit}`]).toString('utf8').trim()
  if (!/^[0-9a-f]{40}$/.test(full)) throw new Error(`커밋을 못 찾음: ${commit}`)
  return full
}
function gitRun(repo, args) { return execFileSync('git', ['-C', repo, ...args], { maxBuffer: 256 * 1024 * 1024 }) }
/** 커밋 안 파일 바이트(작업 트리 아님). */
export function blobAt(repo, commit, p, run = gitRun) { return run(repo, ['show', `${commit}:${p.replace(/\\/g, '/')}`]) }

/** 장부: { version:1, shas: { <sha>: { codex?:{commit,judge,verdict,date}, claude?:{…} } } } */
export function readLedger(file = LEDGER_FILE) { try { return JSON.parse(fs.readFileSync(file, 'utf8')) } catch { return { version: 1, shas: {} } } }
/** 같은 sha 를 Codex 로 다시 판정해도 되는가 — 장부에 codex 판정이 있으면 false. */
export function codexAllowed(ledger, sha) { return !ledger?.shas?.[sha]?.codex }
/** codex 판정 출처를 장부에 적는다(이미 있으면 그대로 — 덮지 않는다). 적었으면 true. */
export function recordCodex(ledger, sha, src) {
  ledger.shas ??= {}
  const e = (ledger.shas[sha] ??= {})
  if (e.codex) return false
  e.codex = src
  return true
}

/** prompts.mjs 의 WORDS 표를 실행하지 않고 읽는다: ['낱말', 시트, x, y, i, '장면'] */
export function parseWordsTable(src) {
  const out = {}
  const re = /\[\s*'([a-z][a-z' -]*)'\s*,\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*,\s*'((?:[^'\\]|\\.)*)'\s*\]/g
  for (const m of src.matchAll(re)) out[m[1]] = { sheet: Number(m[2]), x: Number(m[3]), y: Number(m[4]), i: Number(m[5]), scene: m[6].replace(/\\'/g, "'") }
  return out
}

/** words-isl3 형식 → 항목 목록. 그림 = 앱 자리 pics/<낱말>.webp(커밋 안) · Codex 판정 = record 가 가리키는 시트 판정의 그 낱말 칸 + 시트 검사. */
export function wordsIsl3Entries({ repo, commit, run = gitRun, base = 'art-src/game/words-isl3', pics = 'apps/web/public/kids/papercut/phonics-island/pics' }) {
  const rec = JSON.parse(blobAt(repo, commit, `${base}/record.json`, run).toString('utf8'))
  const table = parseWordsTable(blobAt(repo, commit, `${base}/prompts.mjs`, run).toString('utf8'))
  const judges = new Map()
  const entries = [], rejected = []
  for (const [word, w] of Object.entries(rec.words ?? {})) {
    const image = `${pics}/${word}.webp`
    let bytes
    try { bytes = blobAt(repo, commit, image, run) } catch { rejected.push({ id: word, why: 'image_not_in_commit' }); continue }
    const sha = sha256(bytes)
    if (sha !== w.pic_sha256) { rejected.push({ id: word, why: 'sha_mismatch', want: w.pic_sha256, got: sha }); continue }
    const jp = `art-src/game/${w.judge}`.replace('art-src/game/art-src/game/', 'art-src/game/')
    if (!judges.has(jp)) { try { judges.set(jp, JSON.parse(blobAt(repo, commit, jp, run).toString('utf8'))) } catch { judges.set(jp, null) } }
    const j = judges.get(jp)
    if (!j) { rejected.push({ id: word, why: 'judge_not_in_commit', judge: jp }); continue }
    const cell = (j.cells ?? []).find((c) => c.word === word)
    if (!cell) { rejected.push({ id: word, why: 'no_cell_in_judge', judge: jp }); continue }
    const sheetOk = ['style', 'grid', 'no-text'].every((k) => j.checks?.[k] === true)
    const scene = table[word]?.scene
    if (!scene) { rejected.push({ id: word, why: 'no_scene' }); continue }
    entries.push({
      id: word, image, sha256: sha, bytes,
      must_show: [scene],
      codex: { verdict: cell.pass === true && sheetOk ? 'pass' : 'fail', items: { cell: cell.pass === true, ...Object.fromEntries(['style', 'grid', 'no-text'].map((k) => [k, j.checks?.[k] === true])) }, note: cell.note ?? '', fix: cell.fix ?? null, judge: jp, judged_image: w.from, meta: j._meta ?? null },
    })
  }
  return { entries, rejected, sheets: rec.sheets ?? {} }
}

/** page 형식 → 항목 목록(새 그래픽 판정 JSON). 그림 sha·보여야 할 것이 없으면 거절. */
export function pageEntries({ repo, commit, judges, run = gitRun }) {
  const entries = [], rejected = []
  for (const jp of judges) {
    let j
    try { j = JSON.parse(blobAt(repo, commit, jp, run).toString('utf8')) } catch { rejected.push({ id: jp, why: 'judge_not_in_commit' }); continue }
    const id = j.id ?? path.basename(jp, '.json')
    if (!/^[0-9a-f]{64}$/.test(j.sha256 ?? '')) { rejected.push({ id, why: 'no_sha256' }); continue }
    if (!Array.isArray(j.must_show) || !j.must_show.length) { rejected.push({ id, why: 'no_must_show' }); continue }
    if (!j.image) { rejected.push({ id, why: 'no_image' }); continue }
    let bytes
    try { bytes = blobAt(repo, commit, j.image, run) } catch { rejected.push({ id, why: 'image_not_in_commit' }); continue }
    const sha = sha256(bytes)
    if (sha !== j.sha256) { rejected.push({ id, why: 'sha_mismatch', want: j.sha256, got: sha }); continue }
    entries.push({ id, image: j.image, sha256: sha, bytes, must_show: j.must_show, codex: { verdict: j.verdict === 'pass' ? 'pass' : 'fail', items: j.items ?? j.checks ?? {}, note: j.note ?? '', fix: j.fix ?? null, judge: jp, meta: j._meta ?? null } })
  }
  return { entries, rejected }
}

/** 두 판정 견주기. claude = { results:[{id, sha256, verdict, items?, note}] }. 둘 다 pass 만 받음. */
export function mergeVerdicts(packet, claude) {
  const byId = new Map((claude.results ?? []).map((r) => [r.id, r]))
  const rows = packet.entries.map((e) => {
    const c = byId.get(e.id)
    if (!c) return { id: e.id, sha256: e.sha256, codex: e.codex.verdict, claude: null, agree: false, accept: false, why: 'claude_missing' }
    if (c.sha256 !== e.sha256) return { id: e.id, sha256: e.sha256, codex: e.codex.verdict, claude: c.verdict, agree: false, accept: false, why: 'claude_sha_mismatch' }
    const agree = c.verdict === e.codex.verdict
    return { id: e.id, sha256: e.sha256, codex: e.codex.verdict, claude: c.verdict, agree, accept: e.codex.verdict === 'pass' && c.verdict === 'pass', why: agree ? null : 'disagree', claude_note: c.note ?? '', codex_note: e.codex.note }
  })
  return { rows, accepted: rows.filter((r) => r.accept).map((r) => r.id), held: rows.filter((r) => !r.accept).map((r) => r.id), agree: rows.filter((r) => r.agree).length, of: rows.length }
}

/**
 * Claude + Gemini 받기(PLAY_GAME_ART_DESIGN 보완 3 · 19차): Codex 가 주간 한도에 묶인 동안. 그리지 않은 두 모델이 따로 본다.
 * 둘 다 pass(그림 sha 같음) = 받음 · Gemini 만 fail(더 엄한 쪽) = 「Codex 대기」(codex_wait — 받지 않고 Codex 풀리면 Codex 로 판정) · Claude fail = 보류.
 * 그래픽 세션 판정(packet codex 칸)은 기록만 하고 받기 판단에 쓰지 않는다. 모두 ai_review.
 */
export function mergeClaudeGemini(packet, claude, gemini) {
  const cBy = new Map((claude.results ?? []).map((r) => [r.id, r])), gBy = new Map((gemini.results ?? []).map((r) => [r.id, r]))
  const rows = packet.entries.map((e) => {
    const c = cBy.get(e.id), g = gBy.get(e.id)
    const base = { id: e.id, sha256: e.sha256, claude: c?.verdict ?? null, gemini: g?.verdict ?? null, graphics: e.codex?.verdict ?? null }
    if (!c || !g) return { ...base, accept: false, codex_wait: false, why: !c ? 'claude_missing' : 'gemini_missing' }
    if (c.sha256 !== e.sha256 || g.sha256 !== e.sha256) return { ...base, accept: false, codex_wait: false, why: 'sha_mismatch' }
    const accept = c.verdict === 'pass' && g.verdict === 'pass'
    const wait = c.verdict === 'pass' && g.verdict !== 'pass'
    return { ...base, accept, codex_wait: wait, why: accept ? null : wait ? 'gemini_only_fail' : 'claude_fail', claude_note: c.note ?? '', gemini_note: g.note ?? '' }
  })
  return { rule: 'claude+gemini (보완 3)', rows, accepted: rows.filter((r) => r.accept).map((r) => r.id), codex_wait: rows.filter((r) => r.codex_wait).map((r) => r.id), held: rows.filter((r) => !r.accept && !r.codex_wait).map((r) => r.id), agree: rows.filter((r) => r.claude && r.claude === r.gemini).length, of: rows.length }
}

function arg(n, rest) { const i = rest.indexOf(`--${n}`); return i >= 0 ? rest[i + 1] : null }

async function main() {
  const [cmd, ...rest] = process.argv.slice(2)
  if (cmd === 'packet') {
    const repo = arg('repo', rest), out = arg('out', rest), adapter = arg('adapter', rest) ?? 'page'
    const commit = resolveCommit(repo, arg('commit', rest))
    const r = adapter === 'words-isl3' ? wordsIsl3Entries({ repo, commit }) : pageEntries({ repo, commit, judges: String(arg('judges', rest) ?? '').split(',').filter(Boolean) })
    fs.mkdirSync(path.join(out, 'images'), { recursive: true })
    const ledger = readLedger(arg('ledger', rest) ?? LEDGER_FILE)
    let added = 0
    const entries = r.entries.map((e) => {
      const file = `images/${e.id}${path.extname(e.image)}`
      fs.writeFileSync(path.join(out, file), e.bytes)
      if (recordCodex(ledger, e.sha256, { commit, judge: e.codex.judge, verdict: e.codex.verdict, date: e.codex.meta?.date ?? null, repo: path.basename(repo) })) added++
      const { bytes, ...rest2 } = e
      return { ...rest2, file }
    })
    const packet = { rule: 'art-intake-r16', repo: path.basename(repo), commit, adapter, entries, rejected: r.rejected, sheets: r.sheets ?? null }
    const body = JSON.stringify(packet, null, 1) + '\n'
    fs.writeFileSync(path.join(out, 'packet.json'), body)
    fs.writeFileSync(arg('ledger', rest) ?? LEDGER_FILE, JSON.stringify(ledger, null, 1) + '\n')
    console.log(JSON.stringify({ commit, entries: entries.length, rejected: r.rejected.length, codex_pass: entries.filter((e) => e.codex.verdict === 'pass').length, ledger_added: added, packet_sha: sha256(body) }))
    return
  }
  if (cmd === 'merge') {
    const dir = arg('packet', rest)
    const packet = JSON.parse(fs.readFileSync(path.join(dir, 'packet.json'), 'utf8'))
    const claude = JSON.parse(fs.readFileSync(arg('claude', rest), 'utf8'))
    const gemini = arg('gemini', rest) ? JSON.parse(fs.readFileSync(arg('gemini', rest), 'utf8')) : null
    const m = gemini ? mergeClaudeGemini(packet, claude, gemini) : mergeVerdicts(packet, claude)
    const ledgerFile = arg('ledger', rest) ?? LEDGER_FILE
    const ledger = readLedger(ledgerFile)
    for (const r of m.rows) if (r.claude) { const e = (ledger.shas[r.sha256] ??= {}); e.claude ??= { verdict: r.claude, date: claude.date ?? null, model: claude.model ?? null, packet: path.basename(dir) } }
    if (gemini) for (const r of m.rows) if (r.gemini) { const e = (ledger.shas[r.sha256] ??= {}); e.gemini ??= { verdict: r.gemini, date: gemini.date ?? null, model: gemini.model ?? null, packet: path.basename(dir) }; if (r.codex_wait) e.codex_wait = true }
    fs.writeFileSync(ledgerFile, JSON.stringify(ledger, null, 1) + '\n')
    fs.writeFileSync(path.join(dir, 'merge.json'), JSON.stringify({ commit: packet.commit, ...m }, null, 1) + '\n')
    console.log(JSON.stringify({ rule: m.rule ?? 'claude+codex', agree: m.agree, of: m.of, accepted: m.accepted.length, codex_wait: m.codex_wait ?? [], held: m.held }))
    return
  }
  console.error('사용: intake.mjs packet|merge …'); process.exit(1)
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main().catch((e) => { console.error(String(e.message ?? e)); process.exit(1) })
