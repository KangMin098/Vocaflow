// D:/workspace/Vocaflow-AI-Control/runtime/execution-coordinator/r0-trial-link-pilot-prep/start-server.pilot.mjs
// R0-TRIAL-LINK-LOOPBACK-PILOT-R2-E4387638 — the separate loopback Next dev process for the pilot. PREPARED ONLY.
//
//   node start-server.pilot.mjs            → prints the exact plan, starts nothing
//   node start-server.pilot.mjs --start    → starts `next dev -H 127.0.0.1 -p 3311` from apps/web with a FRESH unique NEXT_DIST_DIR
//                                            (.next-pilot-trial-link-<8 hex>) and writes server-receipt.pilot.json (wx, sanitized)
//
// Only three flags are added to the child's environment. Nothing else is changed:
//   NEXT_PUBLIC_FIT_READING_TRIAL=1 · NEXT_PUBLIC_FIT_TRIAL_LINK=1 · FIT_TRIAL_LINK_ENABLED=1
// The isolated checkout has no .env.local. This script reads CONFIG_ENV (main-serving apps/web/.env.local) into memory with dotenv.parse and
// passes those values to the child environment only — never printed, copied or written. The three flags are applied last and win.
// Never touches the shared :3000 server or its .next-dev distDir; next.config.mjs claims the separate distDir and refuses a rival dev server on it.
import { spawn, execFileSync } from 'node:child_process'
import { createHash, randomBytes } from 'node:crypto'
import fs from 'node:fs'
import net from 'node:net'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createRequire } from 'node:module'
import assert from 'node:assert/strict'
// R2 (T-0374 P2): owned sibling tsconfig bound to the fresh distDir; tracked bytes snapshot before start
import { cleanupOwned, createPilotTsconfig, snapshot, TRACKED } from './pilot-tsconfig-owned.mjs'

// Isolated source checkout (detached at scope.source_head); private config is read from main-serving into memory only
const ROOT = 'D:/workspace/vocaflow-u03'
const CONFIG_ENV = 'D:/workspace/Vocaflow-main-serving/apps/web/.env.local'
const WEB = `${ROOT}/apps/web`
const HOST = '127.0.0.1'
const PORT = 3311
const HERE = path.dirname(fileURLToPath(import.meta.url))
const scope = JSON.parse(fs.readFileSync(path.join(HERE, 'scope.pilot.json'), 'utf8'))
const sha = (v) => createHash('sha256').update(v).digest('hex')
// F03 — a fresh distDir per start: the runner can tie the served build to this exact start
const HEX = randomBytes(4).toString('hex')
const DIST = `.next-pilot-trial-link-${HEX}`
const FLAGS = { NEXT_PUBLIC_FIT_READING_TRIAL: '1', NEXT_PUBLIC_FIT_TRIAL_LINK: '1', FIT_TRIAL_LINK_ENABLED: '1' }
const SOURCE_HEAD = scope.source_head

const NEXT_BIN = `${WEB}/node_modules/next/dist/bin/next`
const plan = { source_root: ROOT, config_env: 'main-serving apps/web/.env.local (in memory only)', cwd: WEB, command: `node ${NEXT_BIN} dev -H ${HOST} -p ${PORT}`, dist_dir_pattern: '.next-pilot-trial-link-<8 hex, fresh per start>', receipt: 'server-receipt.pilot.json', env_added: { ...FLAGS, NEXT_DIST_DIR: DIST, PORT: String(PORT) }, shared_server_untouched: 'http://127.0.0.1:3000' }
if (!process.argv.includes('--start')) {
  console.log(JSON.stringify({ status: 'PLAN_ONLY_NOT_STARTED', plan }, null, 2))
  process.exit(0)
}

assert.equal(execFileSync('git', ['rev-parse', 'HEAD'], { cwd: ROOT, encoding: 'utf8' }).trim(), SOURCE_HEAD, 'SOURCE_HEAD_CHANGED')
assert.equal(execFileSync('git', ['status', '--porcelain', '--untracked-files=no'], { cwd: ROOT, encoding: 'utf8' }).trim(), '', 'SOURCE_TREE_DIRTY')
assert.ok(!fs.existsSync(`${WEB}/.env.local`), 'SOURCE_HAS_ITS_OWN_ENV_LOCAL')
const { parse } = createRequire(`${WEB}/package.json`)('dotenv')
const config = parse(fs.readFileSync(CONFIG_ENV)) // in memory only
assert.equal(new URL(config.NEXT_PUBLIC_SUPABASE_URL).hostname, 'jajenrevcbmrpaliomxv.supabase.co', 'WRONG_DEV_PROJECT')
assert.notEqual(PORT, 3000, 'SHARED_PORT_FORBIDDEN')
assert.notEqual(DIST, '.next-dev', 'SHARED_DIST_DIR_FORBIDDEN')
assert.ok(!fs.existsSync(path.join(WEB, DIST)), 'DIST_DIR_NOT_FRESH')
// pins verified once here against the frozen scope (never re-pinned)
const lfSha = (b) => sha(Buffer.from(b.toString('utf8').replace(/\r\n/g, '\n'), 'utf8'))
for (const [rel, hash] of Object.entries(scope.source_sha256_lf)) assert.equal(lfSha(fs.readFileSync(`${ROOT}/${rel}`)), hash, 'SOURCE_CHANGED_REQUIRES_REVIEW')
const RECEIPT = path.join(HERE, 'server-receipt.pilot.json')
assert.ok(!fs.existsSync(RECEIPT), 'RECEIPT_EXISTS_USE_A_NEW_PREP')
// the port must be free (a stale pilot or anything else on 3311 stops the start)
await new Promise((resolve, reject) => {
  const s = net.createServer().once('error', () => reject(new Error('PORT_IN_USE'))).once('listening', () => s.close(resolve))
  s.listen(PORT, HOST)
})
// P2 — snapshot tracked bytes, then create the owned sibling tsconfig (wx) pre-including this fresh dist/types
const trackedBefore = snapshot(WEB, TRACKED)
const pilotTs = createPilotTsconfig({ webDir: WEB, hex: HEX })
const owned = [{ rel: pilotTs.name, sha256: pilotTs.sha256 }]
// node directly (no shell/pnpm wrapper) so the receipt PID is the next CLI itself; its start-server child owns the port
const child = spawn(process.execPath, [NEXT_BIN, 'dev', '-H', HOST, '-p', String(PORT)], {
  cwd: WEB,
  // only the narrow selector is added for P2; no global sandbox/env override, no ignoreBuildErrors change
  env: { ...process.env, ...config, ...FLAGS, NEXT_DIST_DIR: DIST, PORT: String(PORT), VOCAFLOW_PILOT_TSCONFIG: pilotTs.name },
  stdio: 'inherit',
  shell: false,
})
// sanitized receipt — no env values, no secrets
fs.writeFileSync(RECEIPT, JSON.stringify({
  request_id: scope.request_id,
  pid: child.pid,
  cwd: WEB,
  host: HOST,
  port: PORT,
  dist_dir: DIST,
  source_head: SOURCE_HEAD,
  source_pins_sha256: sha(JSON.stringify(scope.source_sha256_lf)),
  pins_verified_at_start: true,
  flags_set: Object.keys(FLAGS),
  tsconfig: { selector_env: 'VOCAFLOW_PILOT_TSCONFIG', name: pilotTs.name, sha256: pilotTs.sha256, base_sha256: pilotTs.base_sha256, bound_dist_dir: DIST },
  tracked_before: trackedBefore,
  config_source: 'main-serving apps/web/.env.local (values passed in memory, not recorded)',
  started_at: new Date().toISOString(),
}, null, 2), { flag: 'wx' })
const stop = () => child.kill()
process.on('SIGINT', stop)
process.on('SIGTERM', stop)
// cleanup only proven-owned generated files (name + hash); next-env.d.ts only if it was absent before this start
child.on('exit', (c) => {
  const extra = trackedBefore['next-env.d.ts'] === 'absent' && fs.existsSync(`${WEB}/next-env.d.ts`) ? [{ rel: 'next-env.d.ts', sha256: sha(fs.readFileSync(`${WEB}/next-env.d.ts`)) }] : []
  const r = cleanupOwned({ webDir: WEB, owned: [...owned, ...extra] })
  fs.writeFileSync(path.join(HERE, 'server-cleanup.pilot.json'), JSON.stringify({ request_id: scope.request_id, removed: r.removed, kept: r.kept, dist_dir_left_for_operator: DIST }, null, 2), { flag: 'wx' })
  process.exit(c ?? 0)
})
