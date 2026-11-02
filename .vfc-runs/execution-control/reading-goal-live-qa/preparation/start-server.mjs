// .vfc-runs/execution-control/reading-goal-live-qa/preparation/start-server.mjs
//
// 읽기 목표 실제 QA 용 루프백 Next dev 서버 시작기(T-0384) — 수용된 R3 시작기(T-0374 · T-0383
//   output/claude-team/r0-trial-link-r3-prep/packet/start-server.pilot.mjs)를 좁게 옮긴 것. 새 서버 엔진이 아니다.
//   node start-server.mjs           → 계획만 출력, 아무것도 시작하지 않는다
//   node start-server.mjs --start   → 고립 체크아웃(VFC_QA_SOURCE_ROOT, HEAD = source-pin.commit · 깨끗함)의 apps/web 에서
//                                      `node <next> dev -H 127.0.0.1 -p 3321` 을 새 NEXT_DIST_DIR(.next-pilot-trial-link-<8hex>)로 직접 띄우고
//                                      server-receipt.json 을 wx 로 쓴다(위생 처리 — env 값 · 비밀 없음)
//   distDir 이름은 앱의 기존 선택자(apps/web/scripts/pilot-tsconfig.mjs)가 허용하는 형식 그대로다 — 앱 · 패키지 의존은 바꾸지 않는다.
//   R3 와 다른 점: 제품 관문 env 를 더하지 않는다(읽기 목표에는 관문이 없다). 공유 :3000 · .next-dev 는 건드리지 않는다.
//   설정: main-serving apps/web/.env.local 을 메모리로만 읽어 자식 env 로 넘긴다 — 출력 · 복사 · 기록하지 않는다.
import { spawn, execFileSync } from 'node:child_process'
import { createHash, randomBytes } from 'node:crypto'
import fs from 'node:fs'
import net from 'node:net'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createRequire } from 'node:module'
import assert from 'node:assert/strict'

import { cleanupOwned, createPilotTsconfig, snapshot, TRACKED } from './lib/pilot-tsconfig-owned.mjs'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const manifest = JSON.parse(fs.readFileSync(path.join(HERE, 'source-pin.json'), 'utf8'))
const ROOT = String(process.env.VFC_QA_SOURCE_ROOT ?? '').replaceAll('\\', '/')
const CONFIG_ENV = 'D:/workspace/Vocaflow-main-serving/apps/web/.env.local'
const WEB = `${ROOT}/apps/web`
const HOST = '127.0.0.1'
const PORT = 3321
const sha = (v) => createHash('sha256').update(v).digest('hex')
const HEX = randomBytes(4).toString('hex')
const DIST = `.next-pilot-trial-link-${HEX}`
const NEXT_BIN = `${WEB}/node_modules/next/dist/bin/next`
const RECEIPT = path.join(HERE, 'server-receipt.json')

const plan = { source_root: ROOT || '(VFC_QA_SOURCE_ROOT required)', source_head: manifest.commit, cwd: WEB, command: `node ${NEXT_BIN} dev -H ${HOST} -p ${PORT}`, dist_dir_pattern: '.next-pilot-trial-link-<8 hex, fresh per start>', receipt: 'server-receipt.json (wx)', config_env: 'main-serving apps/web/.env.local (in memory only)', shared_server_untouched: 'http://127.0.0.1:3000' }
if (!process.argv.includes('--start')) {
  console.log(JSON.stringify({ status: 'PLAN_ONLY_NOT_STARTED', plan }, null, 2))
  process.exit(0)
}

assert.ok(ROOT, 'SOURCE_ROOT_REQUIRED')
assert.notEqual(path.resolve(ROOT), path.resolve('D:/workspace/Vocaflow-main-serving'), 'SHARED_WORKTREE_FORBIDDEN')
assert.equal(execFileSync('git', ['rev-parse', 'HEAD'], { cwd: ROOT, encoding: 'utf8' }).trim(), manifest.commit, 'SOURCE_HEAD_CHANGED')
assert.equal(execFileSync('git', ['status', '--porcelain', '--untracked-files=no'], { cwd: ROOT, encoding: 'utf8' }).trim(), '', 'SOURCE_TREE_DIRTY')
assert.ok(!fs.existsSync(`${WEB}/.env.local`), 'SOURCE_HAS_ITS_OWN_ENV_LOCAL')
const installedNext = JSON.parse(fs.readFileSync(`${WEB}/node_modules/next/package.json`, 'utf8')).version
assert.equal(installedNext, manifest.next_version_installed?.version, 'NEXT_VERSION_DIFFERS_FROM_PACKET')
const { parse } = createRequire(`${WEB}/package.json`)('dotenv')
const config = parse(fs.readFileSync(CONFIG_ENV)) // 메모리만
assert.equal(new URL(config.NEXT_PUBLIC_SUPABASE_URL).hostname, 'jajenrevcbmrpaliomxv.supabase.co', 'WRONG_DEV_PROJECT')
assert.ok(!fs.existsSync(path.join(WEB, DIST)), 'DIST_DIR_NOT_FRESH')
const lfSha = (b) => sha(Buffer.from(b.toString('utf8').replace(/\r\n/g, '\n'), 'utf8'))
for (const [rel, hash] of Object.entries(manifest.files)) assert.equal(lfSha(fs.readFileSync(`${ROOT}/${rel}`)), hash, 'SOURCE_CHANGED_REQUIRES_REVIEW')
assert.ok(!fs.existsSync(RECEIPT), 'RECEIPT_EXISTS_USE_A_NEW_PREP')
await new Promise((resolve, reject) => {
  const s = net.createServer().once('error', () => reject(new Error('PORT_IN_USE'))).once('listening', () => s.close(resolve))
  s.listen(PORT, HOST)
})
const trackedBefore = snapshot(WEB, TRACKED)
const pilotTs = createPilotTsconfig({ webDir: WEB, hex: HEX })
const owned = [{ rel: pilotTs.name, sha256: pilotTs.sha256 }]
// next CLI 를 직접(셸 · pnpm 없음) — 영수증 pid 가 next CLI 자신, 그 자식이 포트를 듣는다
const child = spawn(process.execPath, [NEXT_BIN, 'dev', '-H', HOST, '-p', String(PORT)], {
  cwd: WEB,
  env: { ...process.env, ...config, NEXT_DIST_DIR: DIST, PORT: String(PORT), VOCAFLOW_PILOT_TSCONFIG: pilotTs.name },
  stdio: 'inherit',
  shell: false,
})
fs.writeFileSync(RECEIPT, JSON.stringify({
  pid: child.pid,
  cwd: WEB,
  host: HOST,
  port: PORT,
  dist_dir: DIST,
  source_head: manifest.commit,
  source_pins_sha256: sha(JSON.stringify(manifest.files)),
  pins_verified_at_start: true,
  next_version: installedNext,
  tsconfig: { selector_env: 'VOCAFLOW_PILOT_TSCONFIG', name: pilotTs.name, sha256: pilotTs.sha256, base_sha256: pilotTs.base_sha256, bound_dist_dir: DIST },
  tracked_before: trackedBefore,
  config_source: 'main-serving apps/web/.env.local (values passed in memory, not recorded)',
  started_at: new Date().toISOString(),
}, null, 2), { flag: 'wx' })
const stop = () => child.kill()
process.on('SIGINT', stop)
process.on('SIGTERM', stop)
child.on('exit', (c) => {
  const extra = trackedBefore['next-env.d.ts'] === 'absent' && fs.existsSync(`${WEB}/next-env.d.ts`) ? [{ rel: 'next-env.d.ts', sha256: sha(fs.readFileSync(`${WEB}/next-env.d.ts`)) }] : []
  const r = cleanupOwned({ webDir: WEB, owned: [...owned, ...extra] })
  fs.writeFileSync(path.join(HERE, 'server-cleanup.json'), JSON.stringify({ removed: r.removed, kept: r.kept, dist_dir_left_for_operator: DIST }, null, 2), { flag: 'wx' })
  process.exit(c ?? 0)
})
