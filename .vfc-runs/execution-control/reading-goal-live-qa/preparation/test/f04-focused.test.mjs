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
import { SERVED_PATHS, proveServer } from '../lib/server-proof.mjs'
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
const named = (o = {}) =>
  [`registerServerReference)(loadReadingGoalsAction, "${o.load ?? IDS.load}", null)`, `registerServerReference)(appendReadingGoalAction, "${IDS.append}", null)`, o.noStatus ? '' : `registerServerReference)(readingGoalStatusAction, "${IDS.status}", null)`, o.dupStatus ? `registerServerReference)(readingGoalStatusAction, "${'e'.repeat(40)}", null)` : ''].join('\n')
const receipt = { pid: 100, host: '127.0.0.1', port: 3321, cwd: 'D:/w/apps/web', dist_dir: '.next-reading-goal-qa-0a1b2c3d', source_head: manifest.commit, source_pins_sha256: 'p', pins_verified_at_start: true }
const base = (o = {}) => ({
  receipt: { ...receipt, ...o.receipt },
  expect: { source_head: manifest.commit, host: '127.0.0.1', port: 3321, cwd: 'D:/w/apps/web', source_pins_sha256: 'p' },
  listenPid: o.listenPid ?? 120,
  ancestry: o.ancestry ?? [120, 110, 100],
  owner: o.owner ?? { pid: 120, cwd: 'D:\\w\\apps\\web' },
  artifactText: o.artifactText ?? `${named()}\n${sourcemap(srcs)}`,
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
  ]
  for (const [x, want] of cases) {
    const r = proveServer(x)
    assert.equal(r.ok, false)
    assert.ok(r.problems.includes(want), `${want} in ${r.problems}`)
    assert.equal(r.actionIds, null)
  }
  // 남은 hex 추측은 없다 — 이름 없는 id 는 찾지 않는다
  assert.equal(findNamedActionId(`x("${IDS.status}")`, 'readingGoalStatusAction'), null)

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
