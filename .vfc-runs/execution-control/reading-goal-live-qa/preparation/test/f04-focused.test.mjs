// .vfc-runs/execution-control/reading-goal-live-qa/preparation/test/f04-focused.test.mjs
// Root 사전 제출 수정 4건(T-0384)의 집중 시험 두 묶음 — 로컬 대역 앱(127.0.0.1) · 합성 산출물만, 외부 요청 · Auth · DB 0.
//   (a) 소비 표식 재실행 · 응답 보류 POST(요청 이벤트 기록 → uncertain)
//   (b) 서버 원본 · 액션 결속 닫힘 판정(영수증 · 포트 소유 · 서빙 소스맵 · 이름 액션 id · 관측 id 불일치)
//   node --test test/f04-focused.test.mjs
import assert from 'node:assert/strict'
import { after, test } from 'node:test'
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'

import { createBrowserDriver, findNamedActionId } from '../lib/driver.mjs'
import { runFlow } from '../lib/flow.mjs'
import { containsSecretLike } from '../lib/guards.mjs'
import { SERVED_PATHS, probeOnce, proveServer } from '../lib/server-proof.mjs'
import { IDS, startFixture } from './fixture-app.mjs'

const here = path.dirname(fileURLToPath(import.meta.url))
const { chromium } = createRequire(process.env.PW_FROM ?? 'D:/workspace/Vocaflow-pilot-c/apps/web/package.json')('@playwright/test')
const manifest = JSON.parse(fs.readFileSync(path.join(here, '..', 'source-pin.json'), 'utf8'))
const scope = JSON.parse(fs.readFileSync(path.join(here, '..', 'scope.proposed.json'), 'utf8'))
const cfg = { manifest, approvedScope: scope, runScope: scope, now: () => new Date().toISOString(), approvalBound: true }
const fx = []
after(async () => {
  for (const f of fx) await f.close()
})

/** runner 의 hooks 와 같은 규칙(wx 표식 · wx 종료 기록)을 임시 폴더에 */
function fileHooks(dir) {
  return {
    serverProof: async () => ({ ok: true, problems: [], actionIds: { ...IDS } }),
    consumeAttempt: async () => {
      try {
        fs.writeFileSync(path.join(dir, 'attempt-consumed.json'), '{"status":"APPROVAL_CONSUMED_BY_ATTEMPT"}', { flag: 'wx' })
        return true
      } catch {
        return false
      }
    },
    recordTerminal: async (rec) => fs.writeFileSync(path.join(dir, 'attempt-terminal.json'), JSON.stringify(rec), { flag: 'wx' }),
  }
}
async function drive(f, dir, extra = {}) {
  const d = Object.assign(createBrowserDriver({ chromium, appOrigin: f.appOrigin, supabaseOrigin: f.sbOrigin, accounts: f.accounts, timeoutMs: 3000, sourceActual: async () => ({ commit: manifest.commit, files: manifest.files }) }), fileHooks(dir), extra)
  return runFlow(d, cfg)
}

test('(a) 응답 보류 POST = uncertain(attempted 1 · confirmed 0) → 종료 기록 보존 · 같은 승인 재실행은 Auth 전 STOP', { timeout: 120_000 }, async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 't0384-a-'))
  const f = await startFixture({ fault: { appendHold: true } })
  fx.push(f)
  const r1 = await drive(f, dir)
  assert.equal(r1.stopReason, 'create_unconfirmed')
  assert.equal(r1.counters.attempted.create, 1, 'recorded at the request event, before any response')
  assert.equal(r1.counters.confirmed.create, 0)
  assert.equal(r1.counters.uncertain, 1)
  assert.ok(r1.phasesCompleted.includes('attempt_marker'))
  const term1 = fs.readFileSync(path.join(dir, 'attempt-terminal.json'), 'utf8')
  assert.equal(JSON.parse(term1).stopReason, 'create_unconfirmed')
  assert.equal(containsSecretLike(JSON.parse(term1)), false)
  const tokensBefore = f.sbHits.token

  const r2 = await drive(f, dir)
  assert.equal(r2.stopReason, 'attempt_already_consumed')
  assert.equal(r2.counters.logins.A, 0)
  assert.equal(f.sbHits.token, tokensBefore, 'no Auth call on replay')
  assert.equal(fs.readFileSync(path.join(dir, 'attempt-terminal.json'), 'utf8'), term1, 'failed terminal preserved, not overwritten')
  assert.equal(r2.counters.attempted.create, 0)
})

// ── (b) 닫힘 판정 ──
const sha = (s) => createHash('sha256').update(s).digest('hex')
const srcs = Object.fromEntries(SERVED_PATHS.map((p, i) => [p, `// ${p}\nexport const v${i} = ${i}\n`]))
const pins = Object.fromEntries(Object.entries(srcs).map(([p, t]) => [p, sha(t)]))
const sourcemap = (contents) => {
  const map = { version: 3, sources: Object.keys(contents).map((p) => `webpack://_N_E/./${p.replace(/^apps\/web\//, '')}`), sourcesContent: Object.values(contents) }
  return `//# sourceMappingURL=data:application/json;charset=utf-8;base64,${Buffer.from(JSON.stringify(map)).toString('base64')}`
}
// Next 14.2.35 'use server' 모듈 라벨 — 서버 dev 산출물은 eval 문자열 안이라 \" escape, 클라이언트 청크도 같은 eval 형식 · 평문 둘 다 시험
const labelObj = (o = {}) => {
  const m = { [o.load ?? IDS.load]: 'loadReadingGoalsAction', [IDS.append]: 'appendReadingGoalAction' }
  if (!o.noStatus) m[o.status ?? IDS.status] = 'readingGoalStatusAction'
  if (o.dupStatus) m['e'.repeat(40)] = 'readingGoalStatusAction'
  return JSON.stringify(m)
}
const named = (o = {}) => `eval("/* __next_internal_action_entry_do_not_use__ ${labelObj(o).replace(/"/g, '\\"')} */ export ...")`
const plainLabel = (o = {}) => `/* __next_internal_action_entry_do_not_use__ ${labelObj(o)} */`
const refManifest = (ids = IDS, worker = 'app/(main)/library/scripts/page') => ({ node: Object.fromEntries(Object.values(ids).map((id) => [id, { workers: { [worker]: 1 }, layer: { [worker]: 'rsc' } }])) })
const receipt = { pid: 100, host: '127.0.0.1', port: 3321, cwd: 'D:/w/apps/web', dist_dir: '.next-reading-goal-qa-0a1b2c3d', source_head: manifest.commit, source_pins_sha256: 'p', pins_verified_at_start: true }
const base = (o = {}) => ({
  receipt: { ...receipt, ...o.receipt },
  expect: { source_head: manifest.commit, host: '127.0.0.1', port: 3321, cwd: 'D:/w/apps/web', source_pins_sha256: 'p' },
  listenPid: o.listenPid ?? 120,
  ancestry: o.ancestry ?? [120, 110, 100],
  owner: o.owner ?? { pid: 120, cwd: 'D:\\w\\apps\\web' },
  artifactText: o.artifactText ?? `${named()}\n${sourcemap(srcs)}`,
  clientText: o.clientText ?? plainLabel(),
  referenceManifest: 'referenceManifest' in o ? o.referenceManifest : refManifest(),
  nextVersion: o.nextVersion ?? manifest.next_version_installed.version,
  expectedNextVersion: manifest.next_version_installed.version,
  pins,
})

test('(b) 서버 원본 · 액션 결속 — 모두 맞을 때만 통과, 하나라도 어긋나면 닫힘 · 관측 id 불일치는 쓰기 전 멈춤', { timeout: 120_000 }, async () => {
  const ok = proveServer(base())
  assert.equal(ok.ok, true, ok.problems.join())
  assert.deepEqual(ok.actionIds, IDS)
  const cases = [
    [base({ receipt: { source_head: '0'.repeat(40) } }), 'SERVER_RECEIPT_MISMATCH'],
    [base({ ancestry: [120, 110] }), 'RECEIPT_PROCESS_NOT_PORT_OWNER'],
    [base({ owner: { pid: 999, cwd: 'D:/w/apps/web' } }), 'RECEIPT_PROCESS_NOT_PORT_OWNER'],
    [base({ artifactText: `${named()}\n${sourcemap({ ...srcs, [SERVED_PATHS[3]]: 'changed' })}` }), 'NOT_SERVED_FROM_PINNED_SOURCE'],
    [base({ artifactText: `${named()}\n${sourcemap(Object.fromEntries(Object.entries(srcs).slice(1)))}` }), 'NOT_SERVED_FROM_PINNED_SOURCE'],
    [base({ artifactText: `${named({ noStatus: true })}\n${sourcemap(srcs)}` }), 'ACTION_BINDING_UNRESOLVED'],
    [base({ artifactText: `${named({ dupStatus: true })}\n${sourcemap(srcs)}` }), 'ACTION_BINDING_UNRESOLVED'],
    [base({ clientText: plainLabel({ status: 'e'.repeat(40) }) }), 'ACTION_LABEL_CLIENT_MISMATCH'],
    [base({ clientText: '' }), 'ACTION_LABEL_CLIENT_MISMATCH'],
    [base({ referenceManifest: refManifest(IDS, 'app/(main)/other/page') }), 'ACTION_NOT_IN_ROUTE_MANIFEST'],
    [base({ referenceManifest: null }), 'ACTION_NOT_IN_ROUTE_MANIFEST'],
    [base({ nextVersion: '14.2.36' }), 'NEXT_VERSION_DIFFERS_FROM_PACKET'],
  ]
  for (const [x, want] of cases) {
    const r = proveServer(x)
    assert.equal(r.ok, false, want)
    assert.ok(r.problems.includes(want), `${want} in ${r.problems}`)
    assert.equal(r.actionIds, null)
  }
  // 남은 hex 추측은 없다 — 이름 없는 id 는 찾지 않는다
  assert.equal(findNamedActionId(`x("${IDS.status}")`, 'readingGoalStatusAction'), null)
  // 두 형식(escape · 평문) 모두 같은 매핑으로 읽는다
  assert.equal(findNamedActionId(named(), 'readingGoalStatusAction'), IDS.status)
  assert.equal(findNamedActionId(plainLabel(), 'readingGoalStatusAction'), IDS.status)

  // 사전 probe — 정확히 한 번의 쿠키 없는 GET, 그 전의 쓰기 가능 요청은 막고 STOP, 리다이렉트 · 쿠키 · 실패도 STOP
  assert.equal(manifest.next_version_installed.version, '14.2.35')
  const calls = []
  const fake = (status, cookies = []) => async (u, init) => {
    calls.push({ path: new URL(u).pathname, method: init.method, credentials: init.credentials, redirect: init.redirect, cookie: init.headers?.cookie ?? null })
    return { status, headers: { getSetCookie: () => cookies }, text: async () => '' }
  }
  const p1 = await probeOnce({ fetchImpl: fake(200), origin: 'http://127.0.0.1:3321' })
  assert.equal(p1.ok, true)
  assert.deepEqual(calls, [{ path: '/library/scripts', method: 'GET', credentials: 'omit', redirect: 'manual', cookie: null }])
  for (const [args, why] of [
    [{ fetchImpl: fake(307), origin: 'http://127.0.0.1:3321' }, 'redirect'],
    [{ fetchImpl: fake(200, ['x=1']), origin: 'http://127.0.0.1:3321' }, 'set-cookie'],
    [{ fetchImpl: async () => { throw new Error('down') }, origin: 'http://127.0.0.1:3321' }, 'unavailable'],
  ]) assert.equal((await probeOnce(args)).ok, false, why)
  calls.length = 0
  const p2 = await probeOnce({ fetchImpl: fake(200), origin: 'http://127.0.0.1:3321', plan: [{ method: 'POST', path: '/library/scripts' }] })
  assert.equal(p2.ok, false)
  assert.equal(p2.blockedWrites, 1)
  assert.equal(calls.length, 0, 'nothing sent when a write-capable request was queued before the probe')
  assert.equal((await probeOnce({ fetchImpl: fake(307), origin: 'http://127.0.0.1:3321' })).redirected, true)

  // 서버 증명 실패 → 표식 · Auth 전 STOP
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 't0384-b-'))
  const f = await startFixture()
  fx.push(f)
  const r1 = await drive(f, dir, { serverProof: async () => proveServer(base({ ancestry: [1] })) })
  assert.equal(r1.stopReason, 'server:RECEIPT_PROCESS_NOT_PORT_OWNER')
  assert.equal(fs.existsSync(path.join(dir, 'attempt-consumed.json')), false)
  assert.equal(f.sbHits.token, 0)
  // 브라우저가 실제로 보낸 Next-Action 이 이름 id 와 다르면 그 쓰기는 확인으로 치지 않는다
  const dir2 = fs.mkdtempSync(path.join(os.tmpdir(), 't0384-b2-'))
  const r2 = await drive(f, dir2, { serverProof: async () => ({ ok: true, problems: [], actionIds: { ...IDS, append: 'f'.repeat(40) } }) })
  assert.equal(r2.stopReason, 'create_action_id_mismatch')
  assert.equal(r2.counters.confirmed.create, 0)
  assert.equal(r2.pass, false)
})
