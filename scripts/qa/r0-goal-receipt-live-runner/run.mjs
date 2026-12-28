// scripts/qa/r0-goal-receipt-live-runner/run.mjs
// Default (no args / `plan`): prints the plan and gate result, performs 0 Auth, 0 DB, 0 network, no browser. Exit 0.
// `check --before <json> --after <json>`: offline budget comparison of operator-taken read-only counts.
// `execute --approved-scope-sha <sha> --article <id> --base-url <scope origin> --preflight <snapshot.json>`: the ONE live entrypoint. Refuses unless source pins match AND
//   scope.proposed.json is status APPROVED with that exact raw-byte sha. This packet ships EXTERNAL_DECISION, so it refuses.
import { STOPS } from '../r0-goal-receipt-live/lib/packet.mjs'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { dirname, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { createRequire } from 'node:module'
import { loadPlaywright, prepareExecute, gate, preExecute, checkRun, finalize, checkAuthHttp, UNVERIFIED, sha256, redact, journey, CONTRACT } from './lib/runner.mjs'

const HERE = dirname(fileURLToPath(import.meta.url))
const ROOT = resolve(HERE, '../../..')
const arg = (k) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null }
const cmd = process.argv[2] ?? 'plan'
const scopeBytes = readFileSync(resolve(HERE, 'scope.proposed.json'))
const pins = JSON.parse(readFileSync(resolve(HERE, 'source-pins.json'), 'utf8'))

function actualPins() {
  const show = (p) => sha256(execFileSync('git', ['show', `HEAD:${p}`], { cwd: ROOT }))
  const out = { app: {}, reused_offline: {}, functions: {} }
  for (const g of ['app', 'reused_offline']) for (const p of Object.keys(pins[g])) out[g][p] = show(p)
  const fn = arg('--live-function-md5') // operator-supplied JSON file from a read-only pg_get_functiondef md5 query
  if (fn) out.functions = JSON.parse(readFileSync(fn, 'utf8'))
  return out
}

if (cmd === 'plan') {
  const scope = JSON.parse(scopeBytes.toString('utf8'))
  console.log(JSON.stringify({ contract: CONTRACT, status: scope.status, scope_sha256: sha256(scopeBytes), flow: scope.flow, budget: scope.write_budget_upper_bounds.budget_bounds_for_checkBudget, gate: gate({ execute: false }) }, null, 2))
} else if (cmd === 'check') {
  const scope = JSON.parse(scopeBytes.toString('utf8'))
  const r = checkRun(scope, JSON.parse(readFileSync(arg('--before'), 'utf8')), JSON.parse(readFileSync(arg('--after'), 'utf8')))
  console.log(JSON.stringify({ ...r, pass: false, unverified: UNVERIFIED })); process.exitCode = r.stop ? 1 : 0
} else if (cmd === 'execute') {
  const dir = resolve(ROOT, 'output/claude-team/core3-goal-fixture-runner-prep')
  let preflight = null
  try { preflight = JSON.parse(readFileSync(arg('--preflight'), 'utf8')) } catch { preflight = null }
  mkdirSync(dir, { recursive: true })
  // dependency preflight BEFORE preExecute/claimOneUse (a missing Playwright must not spend the approval)
  const g = await prepareExecute({
    loadDep: () => loadPlaywright({ appPackageJson: resolve(ROOT, 'apps/web/package.json'), createRequireFn: createRequire, importFn: (p) => import(pathToFileURL(p).href) }),
    pre: () => preExecute({ scopeBytes, approvedSha: arg('--approved-scope-sha'), pins, actualPins: actualPins(), baseURL: arg('--base-url'), preflight, articleId: arg('--article'), now: Date.now(), fs: { writeFileSync }, markerPath: resolve(dir, 'consumed-' + sha256(scopeBytes) + '.json') }),
  })
  if (g.stop) { console.log(JSON.stringify(g)); process.exitCode = 2 } else {
    // reached only after all pre-checks; credentials are read lazily inside journey after the login-page origin check
    const loadCreds = (who) => {
      const env = Object.fromEntries(readFileSync('D:/workspace/projects/vocaflow/main/.env.lcp-story-dev-e2e.local', 'utf8').split(/\r?\n/).filter((l) => /^[A-Z_]+=/.test(l)).map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1).replace(/^"|"$/g, '')]))
      const p = 'VFC_STORY_DEV_LEARNER_' + who
      return { email: env[p + '_EMAIL'], password: env[p + '_PASSWORD'] }
    }
    const steps = []
    const pw = g.pw
    const j = await journey({ pw, baseURL: arg('--base-url'), loadCreds, expectedIdentity: JSON.parse(scopeBytes.toString('utf8')).expected_identity, articleId: arg('--article'), log: (s) => steps.push(s) })
    const sc = JSON.parse(scopeBytes.toString('utf8'))
    const ah = j.authHttp ? checkAuthHttp(sc.auth_http_budget, sc.auth_http_budget.expected_outcome, j.authHttp) : { stop: STOPS.BUDGET_UNKNOWN, problems: ['auth_http_unobserved'] }
    const r = finalize(j.stop || !ah.stop ? { ...j, authRefresh: ah.refresh, authReadOnlyObserved: ah.readOnly } : { ...j, stop: ah.stop, problems: ah.problems }, null) // after counts come later via `check`; never a full PASS here
    writeFileSync(resolve(dir, 'live-run.redacted.json'), JSON.stringify(redact({ contract: CONTRACT, steps, result: r }), null, 2) + '\n')
    console.log(JSON.stringify(redact(r))); process.exitCode = r.stop ? 1 : 3
  }
} else { console.error('usage: plan | check --before f --after f | execute --approved-scope-sha s --article id'); process.exitCode = 64 }
