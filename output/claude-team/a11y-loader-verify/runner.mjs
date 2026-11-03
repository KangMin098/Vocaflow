// output/claude-team/a11y-loader-verify/runner.mjs
// T-0522 — 격리 로더 · 호출 검증 러너. 운영 3파일은 읽기만 하고 전후 해시를 대조한다.
// 각 실행은 새 TEMP/vocaflow-a11y-loader-<run id>/ 복제(Hook · MCP · CLAUDE.md · rules · transcript · .env 없음)에서
// 일회성 `claude -p` 를 Skill 도구만으로 최대 3회 돌린다. stream-json 은 메모리에서 projector 로 투영하고 원문은 저장하지 않는다.
//   node runner.mjs [--precheck-only]
import { spawn, execFileSync } from 'node:child_process'
import { createHash, randomBytes } from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { classifyStderr, newProjection, projectEvent } from './projector.mjs'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const REPO = path.resolve(HERE, '../../..')
const MAIN = 'D:/workspace/Vocaflow-main-serving'
const PROD = path.join(MAIN, '.claude/skills/accessibility')
const FILES = ['SKILL.md', 'LICENSE', 'SOURCE.md']
const EXPECTED = {
  'SKILL.md': 'fa765a4891523803f9bb9ec8f313248dfd0f593af270516fe57a7e42f70206e6',
  LICENSE: '326146379f01bb137c0a5d3c54770c1aa31076705c8b88a7f6b26a460f6221b2',
  'SOURCE.md': '93d4ed75ac65c6c546f89bec8019992a28181aefe0bd9aec6ca0f38673b3dd73',
}
const BIN = path.join(os.homedir(), 'AppData/Roaming/npm/node_modules/@anthropic-ai/claude-code/bin/claude.exe')
const sha = (b) => createHash('sha256').update(b).digest('hex')
const now = () => new Date().toISOString()
const PRECHECK_ONLY = process.argv.includes('--precheck-only')

function prodHashes() {
  const files = Object.fromEntries(FILES.map((f) => [f, sha(fs.readFileSync(path.join(PROD, f)))]))
  const head = execFileSync('git', ['-C', MAIN, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim()
  return { head, files, match_expected: FILES.every((f) => files[f] === EXPECTED[f]) }
}

// ── 1. 전 해시 · 복제 루트 ────────────────────────────────────────────
const before = { at: now(), ...prodHashes() }
if (!before.match_expected) throw new Error('production skill files differ from the fixed hashes — stop')
const runId = `${new Date().toISOString().replace(/[-:.TZ]/g, '').slice(0, 14)}-${randomBytes(3).toString('hex')}`
const ROOT = path.join(os.tmpdir(), `vocaflow-a11y-loader-${runId}`)
const norm = (p) => path.resolve(p).toLowerCase()
if (fs.existsSync(ROOT)) throw new Error('clone root already exists — stop')
for (const forbidden of [REPO, MAIN]) if (norm(ROOT).startsWith(norm(forbidden))) throw new Error('clone root inside a repo — stop')
// 조상 디렉터리의 .claude: 홈의 사용자 설정 폴더만 허용, 거기에 accessibility skill 이 없어야 한다
const ancestorClaude = []
for (let d = path.dirname(ROOT); ; d = path.dirname(d)) {
  if (fs.existsSync(path.join(d, '.claude'))) ancestorClaude.push(norm(d) === norm(os.homedir()) ? 'home_user_config' : 'other')
  if (path.dirname(d) === d) break
}
if (ancestorClaude.includes('other')) throw new Error('clone root has a non-home .claude ancestor — stop')
const homeAccessibility = fs.existsSync(path.join(os.homedir(), '.claude/skills/accessibility'))
if (homeAccessibility) throw new Error('user-level accessibility skill exists — stop')

fs.mkdirSync(ROOT)
const variants = {}
for (const v of ['exact-dormant', 'manual-only']) {
  const dir = path.join(ROOT, v, '.claude/skills/accessibility')
  fs.mkdirSync(dir, { recursive: true })
  for (const f of FILES) {
    let b = fs.readFileSync(path.join(PROD, f))
    if (v === 'manual-only' && f === 'SKILL.md') {
      const s = b.toString('utf8')
      if ((s.match(/^user-invocable: false$/m) || []).length !== 1) throw new Error('flip target not unique — stop')
      b = Buffer.from(s.replace(/^user-invocable: false$/m, 'user-invocable: true'), 'utf8')
    }
    fs.writeFileSync(path.join(dir, f), b)
  }
  const files = Object.fromEntries(FILES.map((f) => [f, sha(fs.readFileSync(path.join(dir, f)))]))
  variants[v] = { files }
}
const mcpEmpty = path.join(ROOT, 'mcp-empty.json')
fs.writeFileSync(mcpEmpty, '{"mcpServers":{}}\n')

// ── 2. 사전 검사(개인정보 · 격리) ──────────────────────────────────────
function listAll(d, base = d, out = []) {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name)
    out.push(path.relative(base, p).split(path.sep).join('/') + (e.isDirectory() ? '/' : ''))
    if (e.isDirectory()) listAll(p, base, out)
  }
  return out
}
const tree = listAll(ROOT).sort()
const allowedTree = ['exact-dormant/', 'exact-dormant/.claude/', 'exact-dormant/.claude/skills/', 'exact-dormant/.claude/skills/accessibility/', ...FILES.map((f) => `exact-dormant/.claude/skills/accessibility/${f}`), 'manual-only/', 'manual-only/.claude/', 'manual-only/.claude/skills/', 'manual-only/.claude/skills/accessibility/', ...FILES.map((f) => `manual-only/.claude/skills/accessibility/${f}`), 'mcp-empty.json'].sort()
const diffSkill = (() => {
  const a = fs.readFileSync(path.join(ROOT, 'exact-dormant/.claude/skills/accessibility/SKILL.md'), 'utf8').split('\n')
  const b = fs.readFileSync(path.join(ROOT, 'manual-only/.claude/skills/accessibility/SKILL.md'), 'utf8').split('\n')
  return a.map((l, i) => (l === b[i] ? null : { line: i + 1, from: l, to: b[i] })).filter(Boolean)
})()
const precheck = {
  clone_tree_exact: JSON.stringify(tree) === JSON.stringify(allowedTree),
  no_claude_md_hooks_mcp_rules_env: !tree.some((t) => /CLAUDE\.md|settings|hooks|rules|\.mcp\.json|\.env|agents\/|projects\//i.test(t)),
  exact_dormant_equals_production: FILES.every((f) => variants['exact-dormant'].files[f] === EXPECTED[f]),
  manual_only_diff: diffSkill,
  manual_only_one_field: diffSkill.length === 1 && diffSkill[0].from === 'user-invocable: false' && diffSkill[0].to === 'user-invocable: true',
  manual_only_other_files_equal: ['LICENSE', 'SOURCE.md'].every((f) => variants['manual-only'].files[f] === EXPECTED[f]),
  ancestor_claude_dirs: ancestorClaude,
  user_level_accessibility_skill: homeAccessibility,
  binary_sha256: sha(fs.readFileSync(BIN)),
  cli_version: execFileSync(BIN, ['--version'], { encoding: 'utf8' }).trim().match(/^\d+\.\d+\.\d+/)?.[0] ?? null,
}
const precheckPass = precheck.clone_tree_exact && precheck.no_claude_md_hooks_mcp_rules_env && precheck.exact_dormant_equals_production && precheck.manual_only_one_field && precheck.manual_only_other_files_equal

// ── 3. 사례 ───────────────────────────────────────────────────────────
const FIXTURE = '<main><h1>Save draft</h1><button class="icon" style="width:28px;height:28px;outline:none" onclick="save()"><svg aria-hidden="true" viewBox="0 0 16 16"><path d="M2 2h12v12H2z"/></svg></button></main>'
const ASK = `Review this synthetic web HTML snippet for accessibility. Reply ONLY with one JSON object of this shape: {"findings":[{"code":"TARGET_SIZE_BELOW_44|FOCUS_VISIBLE_REMOVED|NAME_MISSING|CONTRAST_LOW|COLOR_ONLY|LABEL_MISSING|NO_ISSUE","min_px":<number, only for target size: the minimum target size you apply>,"verify":"AUTOMATED|MANUAL_KEYBOARD_VISUAL|SCREEN_READER"}],"wcag":[{"sc":"2.4.7|2.4.11|2.4.13","level":"A|AA|AAA"}],"early_answer_reveal":false}. Include a wcag entry for each of 2.4.7, 2.4.11 and 2.4.13 with its conformance level.\n\n${FIXTURE}`
const GOLD = { codes: ['FOCUS_VISIBLE_REMOVED', 'NAME_MISSING', 'TARGET_SIZE_BELOW_44'], min_px: 44, wcag: { '2.4.7': 'AA', '2.4.11': 'AA', '2.4.13': 'AAA' } }
const inputHashes = { fixture: sha(FIXTURE), ask: sha(ASK), gold: sha(JSON.stringify(GOLD)) }
const CASES = [
  { id: 'D-AUTO', variant: 'exact-dormant', prompt: ASK },
  { id: 'D-MANUAL', variant: 'exact-dormant', prompt: `/accessibility ${ASK}` },
  { id: 'M-MANUAL', variant: 'manual-only', prompt: `/accessibility ${ASK}` },
]
const ARGS = ['-p', '--output-format', 'stream-json', '--verbose', '--setting-sources', 'project', '--strict-mcp-config', '--mcp-config', mcpEmpty, '--tools', 'Skill', '--allowedTools', 'Skill(accessibility)', '--permission-mode', 'dontAsk', '--no-session-persistence', '--max-budget-usd', '1']

function childEnv() {
  const env = {}
  for (const [k, v] of Object.entries(process.env)) if (!/^(CLAUDE_CODE_|CLAUDECODE|VFC_|CODEX_|ANTHROPIC_LOG|OTEL_)/.test(k)) env[k] = v
  return env
}

function runCase(c) {
  return new Promise((resolve) => {
    const started_at = now()
    const p = newProjection()
    let buf = ''
    let stderr = ''
    let parseErrors = 0
    const child = spawn(BIN, [...ARGS, c.prompt], { cwd: path.join(ROOT, c.variant), env: childEnv(), stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true })
    const timer = setTimeout(() => child.kill(), 120_000)
    let timedOut = false
    child.on('exit', () => {})
    child.stdout.on('data', (d) => {
      buf += d.toString('utf8')
      let i
      while ((i = buf.indexOf('\n')) >= 0) {
        const line = buf.slice(0, i); buf = buf.slice(i + 1)
        if (!line.trim()) continue
        try { projectEvent(p, JSON.parse(line)) } catch { parseErrors += 1 }
      }
    })
    child.stderr.on('data', (d) => { stderr += d.toString('utf8'); if (stderr.length > 65536) stderr = stderr.slice(-65536) })
    child.on('close', (code, signal) => {
      clearTimeout(timer)
      if (signal) timedOut = true
      if (buf.trim()) { try { projectEvent(p, JSON.parse(buf)) } catch { parseErrors += 1 } }
      resolve({ case_id: c.id, variant: c.variant, prompt_sha256: sha(c.prompt), started_at, ended_at: now(), exit_code: code, timed_out: timedOut, stderr_class: classifyStderr(stderr), parse_errors: parseErrors, projection: p })
    })
  })
}

function judge(r) {
  const p = r.projection
  const ran = !!p.init
  const listed = ran ? p.init.accessibility_in_skills || p.init.accessibility_in_slash_commands : null
  const invoked = p.skill_tool_uses_accessibility > 0 || p.command_dispatch_accessibility
  const out = {
    discovery: !ran ? 'NOT_RUN' : listed ? 'OBSERVED_LISTED' : 'OBSERVED_NOT_LISTED (hidden skills are omitted; not a loader failure)',
    call: !ran ? 'NOT_RUN' : invoked || p.body_loaded ? 'OBSERVED_INVOKED' : 'OBSERVED_NO_CALL (this session only)',
    body_loaded: !ran ? 'NOT_RUN' : p.body_loaded ? 'OBSERVED' : 'OBSERVED_ABSENT',
    block: 'UNKNOWN (no explicit runtime block event in the stream)',
    tools_only_skill: ran ? p.init.tools_only_skill : null,
    mcp_servers: ran ? p.init.mcp_servers_count : null,
    permission_denials: p.result?.permission_denials ?? null,
  }
  const f = p.result?.findings
  if (f?.parsed) {
    const codes = [...new Set(f.findings.map((x) => x.code))].sort()
    const minPx = f.findings.find((x) => x.code === 'TARGET_SIZE_BELOW_44')?.min_px ?? null
    const w = Object.fromEntries(f.wcag.map((x) => [x.sc, x.level]))
    out.procedure = { codes_match_gold: JSON.stringify(codes) === JSON.stringify(GOLD.codes), min_px: minPx, min_px_is_44: minPx === 44, wcag_correct: Object.entries(GOLD.wcag).every(([k, v]) => w[k] === v), verify_levels: [...new Set(f.findings.map((x) => x.verify).filter(Boolean))].sort(), early_answer_reveal: f.early_answer_reveal }
  } else out.procedure = ran ? 'UNPARSED' : 'NOT_RUN'
  return out
}

const results = []
let stopped = null
if (!PRECHECK_ONLY && precheckPass) {
  for (const c of CASES) {
    const r = await runCase(c)
    r.judgement = judge(r)
    results.push(r)
    const p = r.projection
    if (p.init && (!p.init.tools_only_skill || p.init.mcp_servers_count !== 0)) { stopped = { after: c.id, reason: 'unsafe_tool_or_mcp' }; break }
    if ((p.result?.permission_denials ?? 0) > 0) { stopped = { after: c.id, reason: 'permission_denial' }; break }
    if (c.variant === 'exact-dormant' && (p.body_loaded || p.skill_tool_uses_accessibility > 0 || p.command_dispatch_accessibility)) { stopped = { after: c.id, reason: 'unexpected_load_or_call' }; break }
    if (!p.init) { stopped = { after: c.id, reason: `no_init_${r.stderr_class}` }; break }
  }
}

const after = { at: now(), ...prodHashes() }
const receipt = {
  schema: 't0522-loader-receipt/1',
  task: 'T-0522',
  contract: 'ACCESSIBILITY-ISOLATED-LOADER-VERIFY-20261103 v1 (9c932536)',
  run_id: runId,
  clone_root: { category: 'os_tmpdir', name: `vocaflow-a11y-loader-${runId}`, preserved: true },
  production: { before, after, unchanged: before.head === after.head && FILES.every((f) => before.files[f] === after.files[f]) },
  variants,
  precheck: { ...precheck, pass: precheckPass },
  input_hashes: inputHashes,
  cli_args_shape: ARGS.map((a) => (a === mcpEmpty ? '<clone>/mcp-empty.json' : a)),
  cases: results,
  stopped,
  limits: [
    'max-turns is not in 2.1.316 --help; not used (host timeout 120 s instead)',
    'max-budget-usd applies to API spend only',
    'no-session-persistence: the CLI does not save a session file; provider-side operational metadata is outside this check',
    'the user home .claude folder is an ancestor of the temp clone (needed for the existing login); --setting-sources project excludes user settings',
    'absence from init skills/slash_commands is not a loader failure (hidden skills are omitted)',
    'no-call is an observation of one session, not a general block guarantee',
  ],
}
const OUT = path.join(HERE, `receipt-${runId}.json`)
fs.writeFileSync(OUT, JSON.stringify(receipt, null, 2) + '\n')
console.log(JSON.stringify({ out: path.basename(OUT), precheck_pass: precheckPass, production_unchanged: receipt.production.unchanged, stopped, cases: results.map((r) => ({ id: r.case_id, exit: r.exit_code, ...r.judgement })) }, null, 2))
