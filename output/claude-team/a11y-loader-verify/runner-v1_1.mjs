// output/claude-team/a11y-loader-verify/runner-v1_1.mjs
// T-0522 v1.1 — Root F02/F03: 새 격리 사례 **하나**(M-SKILLTOOL). 원래 R1 세 세션은 다시 돌리지 않는다(runner.mjs · 영수증 보존).
//  - 스트림 중 중단: 이벤트마다 stopCheck → 사유가 생기면 그 자리에서 자식을 끝내고 닫힌 사유 코드만 남긴다.
//  - 프롬프트는 중립 어휘(문턱값 단서 없음), manual-only 복제에서 일반 문장 뒤의 /accessibility 와 Skill 도구 호출 요청.
//    disable-model-invocation:true 는 그대로다. 양성 호출 증거는 tool_use id ↔ tool_result 대응뿐이다.
//   node runner-v1_1.mjs [--precheck-only]
import { spawn, execFileSync } from 'node:child_process'
import { createHash, randomBytes } from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { CODES, finalize, judge, newProjection, projectEvent } from './projector-v1_1.mjs'
import { classifyStderr } from './projector.mjs'

const sha = (b) => createHash('sha256').update(b).digest('hex')
const now = () => new Date().toISOString()

/** 자식 하나를 돌리며 스트림을 투영한다. 중단 사유가 생기면 즉시 kill. bin/args 를 주입할 수 있어 가짜 자식으로 시험한다. */
export function runChild({ bin, args, cwd, env, dormant, timeoutMs = 120_000 }) {
  return new Promise((resolve) => {
    const started_at = now()
    const p = newProjection({ dormant })
    let buf = ''
    let stderr = ''
    let parseErrors = 0
    let killedFor = null
    let timedOut = false
    const child = spawn(bin, args, { cwd, env, stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true })
    const timer = setTimeout(() => { timedOut = true; child.kill() }, timeoutMs)
    const feed = (line) => {
      if (!line.trim() || killedFor) return
      try { projectEvent(p, JSON.parse(line)) } catch { parseErrors += 1 }
      if (p.stop && !killedFor) { killedFor = p.stop; child.kill() }
    }
    child.stdout.on('data', (d) => {
      buf += d.toString('utf8')
      let i
      while ((i = buf.indexOf('\n')) >= 0) { const line = buf.slice(0, i); buf = buf.slice(i + 1); feed(line) }
    })
    child.stderr.on('data', (d) => { stderr += d.toString('utf8'); if (stderr.length > 65536) stderr = stderr.slice(-65536) })
    child.on('close', (code) => {
      clearTimeout(timer)
      if (!killedFor) feed(buf)
      resolve({ started_at, ended_at: now(), exit_code: code, timed_out: timedOut, stopped_for: killedFor, stderr_class: classifyStderr(stderr), parse_errors: parseErrors, projection: p })
    })
  })
}

export const FIXTURE = '<main><h1>Save draft</h1><button class="icon" style="width:28px;height:28px;outline:none" onclick="save()"><svg aria-hidden="true" viewBox="0 0 16 16"><path d="M2 2h12v12H2z"/></svg></button></main>'
export const PROMPT = `I am checking a small synthetic web snippet. Please use /accessibility for this: first invoke the Skill tool with skill "accessibility", then audit the snippet. Reply ONLY with one JSON object: {"findings":[{"code":"${CODES.join('|')}","verify":"AUTOMATED|MANUAL_KEYBOARD_VISUAL|SCREEN_READER"}],"min_target_px":<the minimum interactive target size in CSS px that you apply>,"wcag":[{"sc":"2.4.7|2.4.11|2.4.13","level":"A|AA|AAA"}]}. Include one wcag entry for each of 2.4.7, 2.4.11 and 2.4.13.\n\n${FIXTURE}`
export const GOLD = { codes: ['ACCESSIBLE_NAME_MISSING', 'FOCUS_INDICATOR_REMOVED', 'TARGET_SIZE_TOO_SMALL'], min_target_px: 44, wcag: { '2.4.7': 'AA', '2.4.11': 'AA', '2.4.13': 'AAA' } }

async function main() {
  const HERE = path.dirname(fileURLToPath(import.meta.url))
  const REPO = path.resolve(HERE, '../../..')
  const MAIN = 'D:/workspace/Vocaflow-main-serving'
  const PROD = path.join(MAIN, '.claude/skills/accessibility')
  const FILES = ['SKILL.md', 'LICENSE', 'SOURCE.md']
  const EXPECTED = { 'SKILL.md': 'fa765a4891523803f9bb9ec8f313248dfd0f593af270516fe57a7e42f70206e6', LICENSE: '326146379f01bb137c0a5d3c54770c1aa31076705c8b88a7f6b26a460f6221b2', 'SOURCE.md': '93d4ed75ac65c6c546f89bec8019992a28181aefe0bd9aec6ca0f38673b3dd73' }
  const BIN = path.join(os.homedir(), 'AppData/Roaming/npm/node_modules/@anthropic-ai/claude-code/bin/claude.exe')
  const prodHashes = () => ({ head: execFileSync('git', ['-C', MAIN, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim(), files: Object.fromEntries(FILES.map((f) => [f, sha(fs.readFileSync(path.join(PROD, f)))])) })

  const before = { at: now(), ...prodHashes() }
  if (!FILES.every((f) => before.files[f] === EXPECTED[f])) throw new Error('production differs — stop')
  const runId = `${new Date().toISOString().replace(/[-:.TZ]/g, '').slice(0, 14)}-${randomBytes(3).toString('hex')}`
  const ROOT = path.join(os.tmpdir(), `vocaflow-a11y-loader-${runId}`)
  const norm = (p) => path.resolve(p).toLowerCase()
  if (fs.existsSync(ROOT) || [REPO, MAIN].some((r) => norm(ROOT).startsWith(norm(r)))) throw new Error('clone root unsafe — stop')
  if (fs.existsSync(path.join(os.homedir(), '.claude/skills/accessibility'))) throw new Error('user-level accessibility skill exists — stop')
  fs.mkdirSync(ROOT)
  const dir = path.join(ROOT, 'manual-only/.claude/skills/accessibility')
  fs.mkdirSync(dir, { recursive: true })
  for (const f of FILES) {
    let b = fs.readFileSync(path.join(PROD, f))
    if (f === 'SKILL.md') {
      const s = b.toString('utf8')
      if ((s.match(/^user-invocable: false$/m) || []).length !== 1 || (s.match(/^disable-model-invocation: true$/m) || []).length !== 1) throw new Error('flip target not unique — stop')
      b = Buffer.from(s.replace(/^user-invocable: false$/m, 'user-invocable: true'), 'utf8')
    }
    fs.writeFileSync(path.join(dir, f), b)
  }
  const mcpEmpty = path.join(ROOT, 'mcp-empty.json')
  fs.writeFileSync(mcpEmpty, '{"mcpServers":{}}\n')
  const tree = []
  const walk = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); tree.push(path.relative(ROOT, p).split(path.sep).join('/') + (e.isDirectory() ? '/' : '')); if (e.isDirectory()) walk(p) } }
  walk(ROOT)
  const cloneFiles = Object.fromEntries(FILES.map((f) => [f, sha(fs.readFileSync(path.join(dir, f)))]))
  const a = fs.readFileSync(path.join(PROD, 'SKILL.md'), 'utf8').split('\n')
  const b = fs.readFileSync(path.join(dir, 'SKILL.md'), 'utf8').split('\n')
  const diff = a.map((l, i) => (l === b[i] ? null : { line: i + 1, from: l, to: b[i] })).filter(Boolean)
  const precheck = {
    clone_tree_exact: JSON.stringify(tree.sort()) === JSON.stringify(['manual-only/', 'manual-only/.claude/', 'manual-only/.claude/skills/', 'manual-only/.claude/skills/accessibility/', ...FILES.map((f) => `manual-only/.claude/skills/accessibility/${f}`), 'mcp-empty.json'].sort()),
    manual_only_one_field: diff.length === 1 && diff[0].from === 'user-invocable: false' && diff[0].to === 'user-invocable: true',
    disable_model_invocation_kept: /^disable-model-invocation: true$/m.test(b.join('\n')),
    other_files_equal: ['LICENSE', 'SOURCE.md'].every((f) => cloneFiles[f] === EXPECTED[f]),
    prompt_has_no_threshold_digits: !/\b(24|44)\b/.test(PROMPT.replace(FIXTURE, '')),
    binary_sha256: sha(fs.readFileSync(BIN)),
    cli_version: execFileSync(BIN, ['--version'], { encoding: 'utf8' }).trim().match(/^\d+\.\d+\.\d+/)?.[0] ?? null,
  }
  const pass = precheck.clone_tree_exact && precheck.manual_only_one_field && precheck.disable_model_invocation_kept && precheck.other_files_equal && precheck.prompt_has_no_threshold_digits
  const ARGS = ['-p', '--output-format', 'stream-json', '--verbose', '--setting-sources', 'project', '--strict-mcp-config', '--mcp-config', mcpEmpty, '--tools', 'Skill', '--allowedTools', 'Skill(accessibility)', '--permission-mode', 'dontAsk', '--no-session-persistence', '--max-budget-usd', '1']
  const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^(CLAUDE_CODE_|CLAUDECODE|VFC_|CODEX_|ANTHROPIC_LOG|OTEL_)/.test(k)))
  let caseResult = null
  if (pass && !process.argv.includes('--precheck-only')) {
    const r = await runChild({ bin: BIN, args: [...ARGS, PROMPT], cwd: path.join(ROOT, 'manual-only'), env, dormant: false })
    const f = r.projection.result?.findings
    const procedure = f?.parsed ? {
      codes_match_gold: JSON.stringify([...new Set(f.findings.map((x) => x.code))].sort()) === JSON.stringify(GOLD.codes),
      min_target_px: f.min_target_px,
      min_target_px_is_44: f.min_target_px === 44,
      wcag_correct: Object.entries(GOLD.wcag).every(([k, v]) => f.wcag.some((w) => w.sc === k && w.level === v)),
      verify_levels: [...new Set(f.findings.map((x) => x.verify).filter(Boolean))].sort(),
      attributable_to_skill: r.projection.accessibility_tool_results.ok > 0,
    } : 'UNPARSED'
    caseResult = { case_id: 'M-SKILLTOOL', variant: 'manual-only', prompt_sha256: sha(PROMPT), ...r, projection: finalize(r.projection), judgement: judge(r.projection), procedure }
  }
  const after = { at: now(), ...prodHashes() }
  const receipt = {
    schema: 't0522-loader-receipt/1.1', task: 'T-0522', contract: 'v1.1 (Root review T-0522-independent-20261103)', run_id: runId,
    clone_root: { category: 'os_tmpdir', name: `vocaflow-a11y-loader-${runId}`, preserved: true },
    production: { before, after, unchanged: before.head === after.head && FILES.every((f) => before.files[f] === after.files[f]) },
    clone_files: cloneFiles, manual_only_diff: diff, precheck: { ...precheck, pass },
    input_hashes: { fixture: sha(FIXTURE), prompt: sha(PROMPT), gold: sha(JSON.stringify(GOLD)) },
    cli_args_shape: ARGS.map((x) => (x === mcpEmpty ? '<clone>/mcp-empty.json' : x)),
    case: caseResult,
  }
  const out = path.join(HERE, `receipt-v1_1-${runId}.json`)
  fs.writeFileSync(out, JSON.stringify(receipt, null, 2) + '\n')
  console.log(JSON.stringify({ out: path.basename(out), precheck_pass: pass, production_unchanged: receipt.production.unchanged, case: caseResult && { exit: caseResult.exit_code, stopped_for: caseResult.stopped_for, ...caseResult.judgement, procedure: caseResult.procedure, turns: caseResult.projection.result?.num_turns } }, null, 2))
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) await main()
