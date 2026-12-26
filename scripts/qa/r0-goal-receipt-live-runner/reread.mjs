// scripts/qa/r0-goal-receipt-live-runner/reread.mjs
// T-0517 READ-ONLY re-read entrypoint for the EXISTING goal-bound receipt. Separate from run.mjs: it cannot run the write
// journey (it imports only lib/reread.mjs), uses its own scope (reread/scope.proposed.json) and its own one-use marker.
// Default (no args / `plan`): prints plan and gate, 0 Auth / 0 DB / 0 network / no browser. Exit 0.
// `check --before f --after f`: offline 0-delta comparison of operator-taken read-only counts.
// `execute --approved-scope-sha <sha> --base-url <origin> --preflight <snapshot.json> --live-function-md5 <file>`: the one
//   live entrypoint. Order: Playwright dependency -> source/scope gate -> origin -> fresh preflight -> one-use claim -> journey.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { dirname, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { createRequire } from 'node:module'
import { gate, checkOrigin, claimOneUse, loadPlaywright, prepareExecute, redact, sha256 } from './lib/runner.mjs'
import { REREAD_CONTRACT, checkRereadPreflight, checkRereadAfter, rereadJourney, finalizeReread } from './lib/reread.mjs'

const HERE = dirname(fileURLToPath(import.meta.url))
const ROOT = resolve(HERE, '../../..')
const arg = (k) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null }
const cmd = process.argv[2] ?? 'plan'
const scopeBytes = readFileSync(resolve(HERE, 'reread/scope.proposed.json'))
const pins = JSON.parse(readFileSync(resolve(HERE, 'source-pins.json'), 'utf8'))

function actualPins() {
  const show = (p) => sha256(execFileSync('git', ['show', `HEAD:${p}`], { cwd: ROOT }))
  const out = { app: {}, reused_offline: {}, functions: {} }
  for (const g of ['app', 'reused_offline']) for (const p of Object.keys(pins[g])) out[g][p] = show(p)
  const fn = arg('--live-function-md5')
  if (fn) out.functions = JSON.parse(readFileSync(fn, 'utf8'))
  return out
}

if (cmd === 'plan') {
  const scope = JSON.parse(scopeBytes.toString('utf8'))
  console.log(JSON.stringify({ contract: REREAD_CONTRACT, status: scope.status, scope_sha256: sha256(scopeBytes), flow: scope.flow, budget: scope.budget, gate: gate({ execute: false }) }, null, 2))
} else if (cmd === 'check') {
  const r = checkRereadAfter(JSON.parse(readFileSync(arg('--before'), 'utf8')), JSON.parse(readFileSync(arg('--after'), 'utf8')))
  console.log(JSON.stringify({ ...r, pass: false })); process.exitCode = r.stop ? 1 : 0
} else if (cmd === 'execute') {
  const dir = resolve(ROOT, 'output/claude-team/core3-qa-refresh-0513/reread-live')
  let preflight = null
  try { preflight = JSON.parse(readFileSync(arg('--preflight'), 'utf8')) } catch { preflight = null }
  mkdirSync(dir, { recursive: true })
  let attemptId = null
  const g = await prepareExecute({
    loadDep: () => loadPlaywright({ appPackageJson: resolve(ROOT, 'apps/web/package.json'), createRequireFn: createRequire, importFn: (p) => import(pathToFileURL(p).href) }),
    pre: () => {
      const gs = gate({ execute: true, scopeBytes, approvedSha: arg('--approved-scope-sha'), pins, actualPins: actualPins() })
      if (gs) return gs
      const scope = JSON.parse(scopeBytes.toString('utf8'))
      if (scope.mode !== 'reread_readonly') return { stop: 'STOP_SCOPE_MISMATCH', problems: ['not_a_reread_scope'] }
      const o = checkOrigin(scope, arg('--base-url'))
      if (o.stop) return o
      const pf = checkRereadPreflight(scope, sha256(scopeBytes), preflight, { now: Date.now(), sourceCommit: pins.commit })
      if (pf.stop) return pf
      attemptId = pf.attemptId
      return claimOneUse({ writeFileSync }, resolve(dir, 'consumed-reread-' + sha256(scopeBytes) + '.json'), JSON.stringify({ scope_sha256: sha256(scopeBytes), claimed_at: new Date().toISOString() }) + '\n')
    },
  })
  if (g.stop) { console.log(JSON.stringify(g)); process.exitCode = 2 } else {
    const loadCreds = (who) => {
      const env = Object.fromEntries(readFileSync('D:/workspace/projects/vocaflow/main/.env.lcp-story-dev-e2e.local', 'utf8').split(/\r?\n/).filter((l) => /^[A-Z_]+=/.test(l)).map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1).replace(/^"|"$/g, '')]))
      const p = 'VFC_STORY_DEV_LEARNER_' + who
      return { email: env[p + '_EMAIL'], password: env[p + '_PASSWORD'] }
    }
    const steps = []
    const j = await rereadJourney({ pw: g.pw, baseURL: arg('--base-url'), loadCreds, expectedIdentity: JSON.parse(scopeBytes.toString('utf8')).expected_identity, attemptId, log: (s) => steps.push(s) })
    const r = finalizeReread(j)
    writeFileSync(resolve(dir, 'reread-run.redacted.json'), JSON.stringify(redact({ contract: REREAD_CONTRACT, steps, result: r }), null, 2) + '\n')
    console.log(JSON.stringify(redact(r))); process.exitCode = r.stop ? 1 : 3
  }
} else { console.error('usage: plan | check --before f --after f | execute --approved-scope-sha s --base-url u --preflight f --live-function-md5 f'); process.exitCode = 64 }
