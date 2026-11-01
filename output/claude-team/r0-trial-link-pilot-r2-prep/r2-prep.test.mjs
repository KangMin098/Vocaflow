// output/claude-team/r0-trial-link-pilot-r2-prep/r2-prep.test.mjs
//
// T-0374 합성 시험 — 실제 파일럿 · Auth · DB · Supabase · 비밀 설정 없음. 브라우저 요청은 전부 가로챈다.
//   node --test output/claude-team/r0-trial-link-pilot-r2-prep/r2-prep.test.mjs
import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath, pathToFileURL } from 'node:url'

import { DISARMED_COUNTERS, ERROR_CLASSES, STAGES, classifyError, gatedStart, runPreflightStages } from './preflight-stages.mjs'
import { cleanupOwned, createPilotTsconfig, deviations, sha, snapshot } from './pilot-tsconfig-owned.mjs'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const WEB = path.resolve(HERE, '../../../apps/web')
const req = createRequire(path.join(WEB, 'package.json'))
const { chromium } = req('@playwright/test')
const { selectPilotTsconfig } = await import(pathToFileURL(path.join(WEB, 'scripts/pilot-tsconfig.mjs')).href)

const ALLOWED_KEYS = new Set(['preflight_stages', 'counters', 'stage', 'status', 'error_class', 'armed', 'marker_written', 'events_total', 'trial_api_calls', 'auth_password_grants', 'A', 'B'])
/** 기록은 닫힌 키 · 닫힌 값만 */
function assertSanitized(rec) {
  const walk = (v) => {
    if (Array.isArray(v)) return v.forEach(walk)
    if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) { assert.ok(ALLOWED_KEYS.has(k), `key ${k}`); walk(x) }
    else if (typeof v === 'string') assert.ok(STAGES.includes(v) || ERROR_CLASSES.includes(v) || ['pass', 'fail'].includes(v), `value ${v}`)
  }
  walk(rec)
  assert.deepEqual(rec.counters, { ...DISARMED_COUNTERS, auth_password_grants: { A: 0, B: 0 } })
}

// ── 가짜 브라우저(단계별 결함 주입) ──
function fakeChromium({ hangAt = null, throwAt = null, evaluateResult = { error: null, read: true, removed: true }, onClose = () => {}, log = [], lateLaunchMs = null } = {}) {
  const hang = () => new Promise(() => {})
  const maybe = (stage, v) => (hangAt === stage ? hang() : throwAt?.stage === stage ? Promise.reject(throwAt.err) : Promise.resolve(v))
  const page = {
    goto: () => maybe('probe_navigate', { status: () => 200 }),
    url: () => 'http://127.0.0.1:3311/__vf-pilot-probe-x',
    evaluate: () => maybe('probe_cookie_set_read_remove', evaluateResult),
  }
  const context = { route: () => (log.push('route'), Promise.resolve()), unroute: () => (log.push('unroute'), Promise.resolve()), newPage: () => Promise.resolve(page) }
  const browser = { newContext: () => maybe('context_create', context), close: async () => onClose() }
  return {
    launch: (opts) => {
      log.push({ launch_timeout: opts?.timeout })
      // 기한 뒤에 늦게 성공하는 브라우저
      if (lateLaunchMs !== null) return new Promise((res) => setTimeout(() => res(browser), lateLaunchMs))
      return maybe('browser_launch', browser)
    },
  }
}

test('실제 Chromium: 루프백 정확 출처 탐침 → 단계 4개 통과 · 나머지 요청은 모두 차단(route abort)', async () => {
  const records = []
  const r = await runPreflightStages({ chromium, origin: 'http://127.0.0.1:3311', timeoutMs: 30000, persist: (x) => records.push(x) })
  assert.equal(r.ok, true, JSON.stringify(r.stages ?? r))
  await r.browser.close()
  assert.deepEqual(r.stages.map((s) => s.stage), STAGES)
  assert.ok(r.stages.every((s) => s.status === 'pass' && s.error_class === null))
  records.forEach(assertSanitized)
})

test('실제 Chromium: 비루프백 http 출처는 Secure __Host- 쿠키 거부 → cookie_rejected · 브라우저 정리', async () => {
  const records = []
  const r = await runPreflightStages({ chromium, origin: 'http://pilot-probe.invalid', timeoutMs: 30000, persist: (x) => records.push(x) })
  assert.deepEqual(r, { ok: false, stage: 'probe_cookie_set_read_remove', error_class: 'cookie_rejected' })
  const last = records.at(-1)
  assertSanitized(last)
  assert.deepEqual(last.preflight_stages.at(-1), { stage: 'probe_cookie_set_read_remove', status: 'fail', error_class: 'cookie_rejected' })
})

for (const stage of STAGES) {
  test(`기한: ${stage} 가 끝나지 않으면 timeout · 그 단계에서 멈춤`, async () => {
    let closed = 0
    const records = []
    const r = await runPreflightStages({ chromium: fakeChromium({ hangAt: stage, onClose: () => closed++ }), origin: 'http://127.0.0.1:3311', timeoutMs: 50, persist: (x) => records.push(x) })
    assert.deepEqual(r, { ok: false, stage, error_class: 'timeout' })
    assert.equal(closed, stage === 'browser_launch' ? 0 : 1)
    records.forEach(assertSanitized)
    assert.equal(records.at(-1).preflight_stages.filter((x) => x.status === 'pass').length, STAGES.indexOf(stage))
  })
}

test('SecurityError(페이지 안) → security · 원문 없음', async () => {
  const records = []
  const r = await runPreflightStages({ chromium: fakeChromium({ evaluateResult: { error: 'SecurityError', read: false, removed: false } }), origin: 'http://127.0.0.1:3311', timeoutMs: 200, persist: (x) => records.push(x) })
  assert.deepEqual(r, { ok: false, stage: 'probe_cookie_set_read_remove', error_class: 'security' })
  records.forEach(assertSanitized)
})

test('SecurityError(던짐) · 기타 예외 분류', async () => {
  const sec = Object.assign(new Error('C:\\secret\\path token=abc'), { name: 'SecurityError' })
  const r = await runPreflightStages({ chromium: fakeChromium({ throwAt: { stage: 'probe_navigate', err: sec } }), origin: 'http://127.0.0.1:3311', timeoutMs: 200 })
  assert.deepEqual(r, { ok: false, stage: 'probe_navigate', error_class: 'security' })
  const launch = await runPreflightStages({ chromium: fakeChromium({ throwAt: { stage: 'browser_launch', err: new Error('Executable doesn\'t exist at C:\\x') } }), origin: 'http://127.0.0.1:3311', timeoutMs: 200 })
  assert.deepEqual(launch, { ok: false, stage: 'browser_launch', error_class: 'browser_unavailable' })
  const ctx = await runPreflightStages({ chromium: fakeChromium({ throwAt: { stage: 'context_create', err: new Error('boom') } }), origin: 'http://127.0.0.1:3311', timeoutMs: 200 })
  assert.deepEqual(ctx, { ok: false, stage: 'context_create', error_class: 'unexpected' })
  assert.equal(classifyError('probe_navigate', { name: 'TimeoutError' }), 'timeout')
})

test('쿠키 거부 · 지우기 실패 모두 cookie_rejected(남은 쿠키를 성공으로 넘기지 않음)', async () => {
  for (const ev of [{ error: null, read: false, removed: true }, { error: null, read: true, removed: false }]) {
    let closed = 0
    const r = await runPreflightStages({ chromium: fakeChromium({ evaluateResult: ev, onClose: () => closed++ }), origin: 'http://127.0.0.1:3311', timeoutMs: 200 })
    assert.deepEqual(r, { ok: false, stage: 'probe_cookie_set_read_remove', error_class: 'cookie_rejected' })
    assert.equal(closed, 1)
  }
})

test('사전 점검이 모두 끝나기 전에는 표식 · 무장 · 쓰기 0', async () => {
  const calls = []
  const io = { writeMarker: () => calls.push('marker'), arm: () => calls.push('arm'), firstWrite: () => calls.push('write') }
  for (const failAt of [0, 1, 2]) {
    calls.length = 0
    const pre = [0, 1, 2].map((i) => async () => (i === failAt ? { ok: false } : { ok: true }))
    assert.deepEqual(await gatedStart({ preflights: pre, ...io }), { started: false })
    assert.deepEqual(calls, [])
  }
  const thrown = gatedStart({ preflights: [async () => { throw new Error('x') }], ...io })
  await assert.rejects(thrown)
  assert.deepEqual(calls, [])
  assert.deepEqual(await gatedStart({ preflights: [async () => ({ ok: true })], ...io }), { started: true })
  assert.deepEqual(calls, ['marker', 'arm', 'write'])
})

// ── P2: 선택자 ──
function tmpWeb() {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'vf-r2-prep-'))
  fs.copyFileSync(path.join(WEB, 'tsconfig.json'), path.join(d, 'tsconfig.json'))
  return d
}

test('선택자: 기본(없음 · 빈 값)은 null — 지금 동작 그대로', () => {
  for (const env of [{}, { VOCAFLOW_PILOT_TSCONFIG: '' }]) {
    assert.equal(selectPilotTsconfig({ isDev: true, env, cwd: WEB }), null)
    assert.equal(selectPilotTsconfig({ isDev: false, env, cwd: WEB }), null)
  }
})

test('선택자: 운영 · 형식 밖 · 경로 이동 · distDir 불일치 · 없는 파일은 닫힌 실패', () => {
  const d = tmpWeb()
  try {
    const ok = createPilotTsconfig({ webDir: d, hex: 'a1b2c3d4' })
    const env = { VOCAFLOW_PILOT_TSCONFIG: ok.name, NEXT_DIST_DIR: ok.dist_dir }
    assert.equal(selectPilotTsconfig({ isDev: true, env, cwd: d }), 'tsconfig.pilot-a1b2c3d4.json')
    assert.throws(() => selectPilotTsconfig({ isDev: false, env, cwd: d }))
    for (const bad of ['../tsconfig.pilot-a1b2c3d4.json', 'sub/tsconfig.pilot-a1b2c3d4.json', 'tsconfig.json', 'tsconfig.pilot-A1B2C3D4.json', 'tsconfig.pilot-a1b2c3d.json', 'tsconfig.pilot-a1b2c3d4.json/..', '/abs/tsconfig.pilot-a1b2c3d4.json', 'tsconfig.pilot-a1b2c3d4.json ']) {
      assert.throws(() => selectPilotTsconfig({ isDev: true, env: { ...env, VOCAFLOW_PILOT_TSCONFIG: bad }, cwd: d }), undefined, bad)
    }
    for (const dist of [undefined, '.next-dev', '.next-pilot-trial-link-ffffffff', '../.next-pilot-trial-link-a1b2c3d4']) {
      assert.throws(() => selectPilotTsconfig({ isDev: true, env: { ...env, NEXT_DIST_DIR: dist }, cwd: d }))
    }
    assert.throws(() => selectPilotTsconfig({ isDev: true, env: { VOCAFLOW_PILOT_TSCONFIG: 'tsconfig.pilot-00000000.json', NEXT_DIST_DIR: '.next-pilot-trial-link-00000000' }, cwd: d }))
    fs.mkdirSync(path.join(d, 'tsconfig.pilot-11111111.json'))
    assert.throws(() => selectPilotTsconfig({ isDev: true, env: { VOCAFLOW_PILOT_TSCONFIG: 'tsconfig.pilot-11111111.json', NEXT_DIST_DIR: '.next-pilot-trial-link-11111111' }, cwd: d }))
  } finally {
    fs.rmSync(d, { recursive: true, force: true })
  }
})

test('next.config.mjs 기본 export: 선택자 없으면 typescript 에 tsconfigPath 없음, 운영 phase 에 선택자 있으면 던짐', async () => {
  const saved = { ...process.env }
  try {
    delete process.env.VOCAFLOW_PILOT_TSCONFIG
    delete process.env.NEXT_DIST_DIR
    const mod = await import(pathToFileURL(path.join(WEB, 'next.config.mjs')).href + '?t=' + Date.now())
    // 'phase-export' — dev/build/server 가 아니어서 distDir 소유 · 정리 부작용이 없다
    const cfg = mod.default('phase-export')
    assert.equal(cfg.distDir, '.next')
    assert.equal('tsconfigPath' in cfg.typescript, false)
    process.env.VOCAFLOW_PILOT_TSCONFIG = 'tsconfig.pilot-a1b2c3d4.json'
    process.env.NEXT_DIST_DIR = '.next-pilot-trial-link-a1b2c3d4'
    assert.throws(() => mod.default('phase-export'))
  } finally {
    for (const k of ['VOCAFLOW_PILOT_TSCONFIG', 'NEXT_DIST_DIR']) if (k in saved) process.env[k] = saved[k]; else delete process.env[k]
  }
})

// ── P2: 설치된 Next 14.2.35 의 실제 설정 기록기 ──
test('설치된 Next writeConfigurationDefaults: 파일럿 설정만 대상 · 기본 tsconfig 바이트 보존', async () => {
  assert.equal(req('next/package.json').version, '14.2.35')
  const { writeConfigurationDefaults } = req('next/dist/lib/typescript/writeConfigurationDefaults.js')
  const ts = req('typescript')
  const d = tmpWeb()
  try {
    const baseBefore = sha(fs.readFileSync(path.join(d, 'tsconfig.json')))
    // 미리 넣은 파일럿 설정 → Next 가 고칠 것이 없다
    const pre = createPilotTsconfig({ webDir: d, hex: 'a1b2c3d4' })
    await writeConfigurationDefaults(ts, path.join(d, pre.name), false, true, pre.dist_dir, false)
    assert.equal(sha(fs.readFileSync(path.join(d, pre.name))), pre.sha256)
    // 대조군: 미리 넣지 않은 파일럿 설정이면 Next 가 바로 그 파일에 dist/types 를 더한다(기본은 그대로)
    const ctrl = 'tsconfig.pilot-0f0f0f0f.json'
    fs.writeFileSync(path.join(d, ctrl), fs.readFileSync(path.join(d, 'tsconfig.json')))
    await writeConfigurationDefaults(ts, path.join(d, ctrl), false, true, '.next-pilot-trial-link-0f0f0f0f', false)
    assert.ok(fs.readFileSync(path.join(d, ctrl), 'utf8').includes('.next-pilot-trial-link-0f0f0f0f/types/**/*.ts'))
    assert.equal(sha(fs.readFileSync(path.join(d, 'tsconfig.json'))), baseBefore)
    // 그리고 선택자 없이(기본 tsconfig.json) 같은 distDir 이면 추적 파일이 바뀐다 — P2 가 막는 원인
    await writeConfigurationDefaults(ts, path.join(d, 'tsconfig.json'), false, true, '.next-pilot-trial-link-0f0f0f0f', false)
    assert.notEqual(sha(fs.readFileSync(path.join(d, 'tsconfig.json'))), baseBefore)
  } finally {
    fs.rmSync(d, { recursive: true, force: true })
  }
})

test('설치된 Next writeAppTypeDeclarations: next-env.d.ts 는 distDir 와 무관 · 같은 내용이면 다시 쓰지 않음', async () => {
  const { writeAppTypeDeclarations } = req('next/dist/lib/typescript/writeAppTypeDeclarations.js')
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'vf-r2-env-'))
  try {
    await writeAppTypeDeclarations({ baseDir: d, imageImportsEnabled: true, hasPagesDir: false, hasAppDir: true })
    const f = path.join(d, 'next-env.d.ts')
    const first = sha(fs.readFileSync(f))
    const mtime = fs.statSync(f).mtimeMs
    await new Promise((r) => setTimeout(r, 20))
    await writeAppTypeDeclarations({ baseDir: d, imageImportsEnabled: true, hasPagesDir: false, hasAppDir: true })
    assert.equal(sha(fs.readFileSync(f)), first)
    assert.equal(fs.statSync(f).mtimeMs, mtime)
  } finally {
    fs.rmSync(d, { recursive: true, force: true })
  }
})

test('추적 바이트 비교 · 소유 파일만 정리', () => {
  const d = tmpWeb()
  try {
    fs.writeFileSync(path.join(d, 'next.config.mjs'), 'x')
    const before = snapshot(d)
    assert.equal(before['next-env.d.ts'], 'absent')
    const own = createPilotTsconfig({ webDir: d, hex: 'a1b2c3d4' })
    assert.throws(() => createPilotTsconfig({ webDir: d, hex: 'a1b2c3d4' })) // wx: 이미 있으면 실패
    assert.deepEqual(deviations(before, snapshot(d)), [])
    fs.appendFileSync(path.join(d, 'tsconfig.json'), ' ')
    assert.deepEqual(deviations(before, snapshot(d)).map((x) => x.path), ['tsconfig.json'])
    // 해시가 바뀐 파일 · 다른 디렉터리 · 디렉터리는 지우지 않는다
    fs.writeFileSync(path.join(d, 'tsconfig.pilot-22222222.json'), 'changed')
    const r = cleanupOwned({ webDir: d, owned: [
      { rel: own.name, sha256: own.sha256 },
      { rel: 'tsconfig.pilot-22222222.json', sha256: sha('original') },
      { rel: '../tsconfig.json', sha256: before['tsconfig.json'] },
      { rel: 'missing.json', sha256: 'x' },
    ] })
    assert.deepEqual(r.removed, [own.name])
    assert.deepEqual(r.kept.map((k) => k.reason), ['hash_changed_not_owned', 'not_same_directory', 'absent'])
    assert.ok(fs.existsSync(path.join(d, 'tsconfig.json')))
  } finally {
    fs.rmSync(d, { recursive: true, force: true })
  }
})

test('launch: 네이티브 기한 전달 · 기한 뒤 늦게 성공한 브라우저도 닫는다(고아 없음)', async () => {
  let closed = 0
  const log = []
  // 바깥 안전망은 timeoutMs + 1000 이므로, 그보다 늦게 성공하는 경우를 만든다
  const r = await runPreflightStages({ chromium: fakeChromium({ lateLaunchMs: 1300, onClose: () => closed++, log }), origin: 'http://127.0.0.1:3311', timeoutMs: 50 })
  assert.deepEqual(r, { ok: false, stage: 'browser_launch', error_class: 'timeout' })
  assert.deepEqual(log[0], { launch_timeout: 50 })
  assert.equal(closed, 0) // 아직 도착 전
  await new Promise((res) => setTimeout(res, 1500))
  assert.equal(closed, 1) // 늦게 도착한 브라우저를 닫았다
})

test('성공 시 탐침 전용 catch-all route 를 걷어 낸 뒤 넘긴다(route → unroute 순서)', async () => {
  const log = []
  const r = await runPreflightStages({ chromium: fakeChromium({ log }), origin: 'http://127.0.0.1:3311', timeoutMs: 200 })
  assert.equal(r.ok, true)
  assert.deepEqual(log.filter((x) => typeof x === 'string'), ['route', 'unroute'])
})

test('실제 Chromium: 성공 뒤 탐침 route 가 남지 않는다 — 같은 탐침 URL 이 더는 채워지지 않음', async () => {
  // 루프백 discard 포트(9) — 리스너가 없어 route 가 없으면 연결 거부, 탐침 route 가 남아 있으면 200 이 된다(외부 네트워크 없음)
  const r = await runPreflightStages({ chromium, origin: 'http://127.0.0.1:9', timeoutMs: 30000 })
  assert.equal(r.ok, true)
  const again = await r.page.goto(r.page.url(), { timeout: 10000 }).then((res) => res?.status() ?? null, () => 'failed')
  await r.browser.close()
  assert.equal(again, 'failed')
})
