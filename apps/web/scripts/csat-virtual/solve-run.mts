// apps/web/scripts/csat-virtual/solve-run.mts
//
// **가상 학습자(V1) 풀이 실행기 — VA1.** 묶음 폴더의 풀이 입력(vl-in-1 · 응답지 한 장씩)을 Claude Code 계열 또는
// Codex 계열 풀이자에게 **같은 지시 · 같은 출력 형식**으로 풀리고, 검사를 통과한 응답지만 풀이 출력(vl-out-1)으로 쓴다.
// 형식의 정본: 공유 폴더 `_v/io-format.md`(주인 트랙 B). DB 에는 쓰지 않는다(원장 = out 파일 · 적재는 B).
//
//   npx tsx scripts/csat-virtual/solve-run.mts --bundle <묶음 폴더> --solver claude:haiku --run pilot-1
//       [--in in] [--out out] [--only <sheet_id 접두>] [--limit N] [--concurrency 2] [--retries 2] [--timeout 900000] [--dry]
//   --solver  claude:<모델 별칭>  |  codex:<모델 이름>     (한 번 실행에 풀이자 하나 — 두 계열은 같은 입력으로 두 번 돌린다)
//   --in/--out  묶음 안의 폴더 이름. 기준선(VA4)은 --in in-baseline --out out-baseline
//   --dry     풀이자를 부르지 않고 응답지 수 · 문항 수 · 호출 수만 출력(1만 건 넘는 실행은 이 수를 STATUS 에 먼저 적는다)
//
// 재실행 안전: 같은 sheet_id · 같은 풀이자의 출력 파일이 있으면 건너뛴다(덮어쓰지 않는다).
// 응답지 한 장 = 호출 한 번. 빠지거나 검사에 걸린 문항만 다시 묻고(--retries), 끝까지 못 채운 응답지는
// 출력 폴더에 쓰지 않고 `<out>/_rejected/<sheet_id>.<solver>.json` 에 받은 답 · 사유와 함께 남긴다(빈 답을 채우지 않는다).
// 풀이자는 도구 없이 글만 받는다 — 작업 폴더는 빈 임시 폴더(저장소 · 열쇠 · 원문 파일이 보이지 않게).
// ⚠️ 입력에는 기출 원문이 실린다 — 묶음 폴더는 저장소 밖(공유 폴더)에 둔다.
import { spawn } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

import { buildPrompt, parseAnswers, sheetProblems, type OutAnswer, type Sheet } from '../../src/lib/csat/virtual/solve-format'

const arg = (n: string, d: string | null = null) => {
  const i = process.argv.indexOf(`--${n}`)
  return i >= 0 ? (process.argv[i + 1] ?? d) : d
}
const flag = (n: string) => process.argv.includes(`--${n}`)

function run(cmd: string, args: string[], input: string, cwd: string, timeoutMs: number): Promise<{ code: number; out: string; err: string }> {
  return new Promise((resolve) => {
    // Windows 의 npm 셔틀(.cmd)은 셸을 거쳐야 뜬다. 지시문은 인자가 아니라 stdin 으로 준다(인용 · 길이 문제 회피 · stdin 을 닫아 멈춤 방지)
    const p = spawn(cmd, args, { cwd, shell: process.platform === 'win32', windowsHide: true })
    let out = ''
    let err = ''
    const timer = setTimeout(() => p.kill(), timeoutMs)
    p.stdout.on('data', (d) => (out += d))
    p.stderr.on('data', (d) => (err += d))
    p.on('error', (e) => { clearTimeout(timer); resolve({ code: -1, out, err: String(e) }) })
    p.on('close', (code) => { clearTimeout(timer); resolve({ code: code ?? -1, out, err }) })
    p.stdin.on('error', () => {})
    p.stdin.end(input)
  })
}

async function callSolver(family: string, model: string, prompt: string, workDir: string, timeoutMs: number): Promise<{ text: string; error: string | null }> {
  if (family === 'claude') {
    const r = await run('claude', ['-p', '--output-format', 'text', '--max-turns', '1', '--model', model], prompt, workDir, timeoutMs)
    return { text: r.out, error: r.code === 0 ? null : `exit ${r.code} ${r.err.slice(0, 200)}` }
  }
  if (family === 'codex') {
    const outFile = path.join(workDir, `last-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.txt`)
    const r = await run('codex', ['exec', '-s', 'read-only', '--skip-git-repo-check', '-C', workDir, '-m', model, '-o', outFile, '-'], prompt, workDir, timeoutMs)
    const text = fs.existsSync(outFile) ? fs.readFileSync(outFile, 'utf8') : ''
    if (fs.existsSync(outFile)) fs.rmSync(outFile)
    return { text, error: r.code === 0 ? null : `exit ${r.code} ${r.err.slice(-200)}` }
  }
  return { text: '', error: `모르는 풀이자 계열 ${family}` }
}

const bundle = arg('bundle')
const solver = arg('solver')
const runName = arg('run')
if (!bundle || !solver || !runName) throw new Error('--bundle · --solver · --run 이 필요하다')
const [family, model] = solver.split(':')
if (!['claude', 'codex'].includes(family) || !model) throw new Error('--solver 는 claude:<모델> 또는 codex:<모델>')
const inDir = path.join(path.resolve(bundle), arg('in', 'in')!)
const outDir = path.join(path.resolve(bundle), arg('out', 'out')!)
const only = arg('only')
const limit = Number(arg('limit', '0'))
const concurrency = Math.max(1, Number(arg('concurrency', '2')))
const retries = Number(arg('retries', '2'))
const timeoutMs = Number(arg('timeout', '900000'))
const tag = `${family}-${model.replace(/[^A-Za-z0-9.]+/g, '')}`

const files = fs.readdirSync(inDir).filter((f) => f.endsWith('.json') && (!only || f.startsWith(only))).sort()
const sheets: Sheet[] = []
let invalid = 0
let skipped = 0
for (const f of files) {
  const s = JSON.parse(fs.readFileSync(path.join(inDir, f), 'utf8')) as Sheet
  const problems = sheetProblems(s)
  if (problems.length || `${s.sheet_id}.json` !== f) {
    invalid += 1
    console.log(`입력 거절 ${f}: ${problems.slice(0, 3).join(' · ') || 'sheet_id 와 파일 이름이 다르다'}`)
    continue
  }
  if (fs.existsSync(path.join(outDir, `${s.sheet_id}.${tag}.json`))) { skipped += 1; continue }
  sheets.push(s)
}
const todo = limit > 0 ? sheets.slice(0, limit) : sheets
const itemsN = todo.reduce((n, s) => n + s.items.length, 0)
console.log(JSON.stringify({ solver: tag, run: runName, in: inDir, sheets_in: files.length, invalid, already_done: skipped, to_solve_sheets: todo.length, to_solve_items: itemsN, calls_min: todo.length }))

if (!flag('dry') && todo.length) {
  fs.mkdirSync(path.join(outDir, '_rejected'), { recursive: true })
  // Codex 읽기 전용 샌드박스는 %TEMP% 를 읽지 못한다 — 작업 폴더를 묶음 폴더 옆(저장소 밖)에 둔다. 빈 폴더라 열쇠 · 원문이 보이지 않는다
  const workDir = fs.mkdtempSync(path.join(family === 'codex' ? path.dirname(path.resolve(bundle)) : os.tmpdir(), 'vl-solve-'))
  let ok = 0
  let rejected = 0
  let calls = 0
  const queue = todo.slice()
  const worker = async () => {
    for (;;) {
      const s = queue.shift()
      if (!s) return
      const got = new Map<string, OutAnswer>()
      let lastError: string | null = null
      let lastProblems: string[] = []
      for (let attempt = 1; attempt <= retries + 1 && got.size < s.items.length; attempt++) {
        const rest = s.items.filter((it) => !got.has(it.item_id))
        calls += 1
        const { text, error } = await callSolver(family, model, buildPrompt(s.instructions, rest), workDir, timeoutMs)
        const parsed = parseAnswers(text, rest)
        for (const a of parsed.ok) got.set(a.item_id, a)
        lastError = error
        lastProblems = parsed.problems
      }
      const answers = s.items.map((it) => got.get(it.item_id)).filter((a): a is OutAnswer => Boolean(a))
      const body = { format: 'vl-out-1', sheet_id: s.sheet_id, solver: { family, model, run: runName }, answers }
      if (answers.length === s.items.length) {
        fs.writeFileSync(path.join(outDir, `${s.sheet_id}.${tag}.json`), JSON.stringify(body, null, 1) + '\n')
        ok += 1
      } else {
        fs.writeFileSync(path.join(outDir, '_rejected', `${s.sheet_id}.${tag}.json`), JSON.stringify({ ...body, rejected: { missing: s.items.length - answers.length, error: lastError, problems: lastProblems.slice(0, 10), at: new Date().toISOString() } }, null, 1) + '\n')
        rejected += 1
      }
      console.log(JSON.stringify({ sheet: s.sheet_id, answered: answers.length, of: s.items.length, done: ok + rejected, total: todo.length, calls }))
    }
  }
  await Promise.all(Array.from({ length: concurrency }, worker))
  fs.rmSync(workDir, { recursive: true, force: true })
  console.log(JSON.stringify({ finished: true, solver: tag, written: ok, rejected, calls, out: outDir }))
}
