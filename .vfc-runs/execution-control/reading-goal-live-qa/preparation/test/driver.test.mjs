// .vfc-runs/execution-control/reading-goal-live-qa/preparation/test/driver.test.mjs
// 실제 브라우저 드라이버(lib/driver.mjs)를 **로컬 대역 앱**(test/fixture-app.mjs, 127.0.0.1)에 붙여 runFlow 전체를 돌린다.
//   외부 요청 0(출처 허용 목록 밖은 막고 센다). 실제 Auth · Supabase · Next · DB 통과를 주장하지 않는다.
//   Playwright 는 이 작업 공간에 node_modules 가 없어 기존 Vocaflow-pilot-c/apps/web 설치본을 읽기 전용으로 빌려 쓴다(PW_FROM 로 바꿀 수 있다).
//   node --test test/driver.test.mjs
import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'

import { createBrowserDriver, findNamedActionId, parseFlight } from '../lib/driver.mjs'
import { runFlow } from '../lib/flow.mjs'
import { containsSecretLike } from '../lib/guards.mjs'
import { IDS, startFixture } from './fixture-app.mjs'

const here = path.dirname(fileURLToPath(import.meta.url))
const req = createRequire(process.env.PW_FROM ?? 'D:/workspace/Vocaflow-pilot-c/apps/web/package.json')
const { chromium } = req('@playwright/test')
const pinned = JSON.parse(fs.readFileSync(path.join(here, '..', 'source-pin.json'), 'utf8'))
const scope = JSON.parse(fs.readFileSync(path.join(here, '..', 'scope.proposed.json'), 'utf8'))
// 드라이버 시험은 원본 고정이 아닌 브라우저 동작을 본다 — 고정은 잠정 해제한 사본으로 통과시킨다(실제 runner 는 잠정이면 STOP)
const manifest = { ...pinned, provisional: false }
const cfg = { manifest, approvedScope: scope, runScope: scope, now: () => new Date().toISOString(), approvalBound: true }

let fx = []
after(async () => {
  for (const f of fx) await f.close()
})

async function run(o = {}) {
  const f = await startFixture(o)
  fx.push(f)
  const d = createBrowserDriver({ chromium, appOrigin: f.appOrigin, supabaseOrigin: f.sbOrigin, accounts: f.accounts, timeoutMs: 8000, sourceActual: async () => ({ commit: manifest.commit, files: manifest.files }) })
  Object.assign(d, hooks())
  const r = await runFlow(d, cfg)
  return { r, f }
}
/** run 2 이후 flow 가 요구하는 훅 — 서버 증명(대역: 이름 id 그대로) · wx 소비 표식 · 종료 기록. 실행마다 새 임시 폴더 */
function hooks() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 't0384-d-'))
  return {
    serverProof: async () => ({ ok: true, problems: [], actionIds: { ...IDS }, probe: { requests: 1, status: 200, setCookies: 0 } }),
    consumeAttempt: async () => {
      try {
        fs.writeFileSync(path.join(dir, 'attempt-consumed.json'), '{}', { flag: 'wx' })
        return true
      } catch {
        return false
      }
    },
    recordTerminal: async (rec) => fs.writeFileSync(path.join(dir, 'attempt-terminal.json'), JSON.stringify(rec), { flag: 'wx' }),
  }
}
const rows = (f, who) => f.ledgerRows().find((x) => x.who === who)?.n ?? 0

test('실제 브라우저 · 로컬 대역 — 전체 흐름 완료: A 3행 · B 0 · 분석 차단(탐색 전) · 외부 요청 0 통과 · 정리 대기', async () => {
  const { r, f } = await run()
  assert.equal(r.result, 'completed', `${r.stopReason} @ ${r.phase}`)
  assert.equal(rows(f, 'A'), 3)
  assert.equal(rows(f, 'B'), 0)
  assert.deepEqual(r.counters.confirmed, { create: 1, pause: 1, resume: 1 })
  assert.deepEqual(r.counters.attempted, { create: 1, pause: 1, resume: 1 })
  assert.equal(r.counters.uncertain, 0)
  assert.equal(r.analytics.A.armedBeforeNavigation, true)
  assert.equal(r.analytics.B.armedBeforeNavigation, true)
  assert.ok(r.analytics.A.blocked >= 1, 'posthog/analytics requests were blocked')
  assert.equal(r.analytics.unblockedAnalytics, 0)
  assert.equal(f.writes.app, 0, 'no analytics write reached the app')
  assert.ok(r.authEffects.sessionMarginMinutes.A >= 30)
  assert.deepEqual(r.cleanup, ['context_closed', 'context_closed', 'browser_closed'])
  assert.equal(containsSecretLike(r), false)
}, { timeout: 120_000 })

test('커밋 뒤 응답 유실 — create_unconfirmed 정지 · attempted 1 · confirmed 0 · uncertain 1 · 다시 보내지 않음', async () => {
  const { r, f } = await run({ fault: { appendDrop: true } })
  assert.equal(r.stopReason, 'create_unconfirmed')
  assert.equal(r.pass, false)
  assert.equal(r.counters.attempted.create, 1)
  assert.equal(r.counters.confirmed.create, 0)
  assert.equal(r.counters.uncertain, 1)
  assert.equal(rows(f, 'A'), 1, 'server committed once; no resend')
  assert.ok(r.cleanup.includes('browser_closed'))
}, { timeout: 120_000 })

test('같은 클릭이 두 번 보냄 — create_duplicate_send 정지 · 전체 PASS 아님', async () => {
  const { r } = await run({ fault: { dupConfirm: true } })
  assert.equal(r.stopReason, 'create_duplicate_send')
  assert.equal(r.counters.attempted.create, 2)
  assert.equal(r.pass, false)
}, { timeout: 120_000 })

test('A 에 기존 C-RD1 목표 — 만들기 전 정지 · 원장 그대로', async () => {
  const { r, f } = await run({ aExisting: true })
  assert.equal(r.stopReason, 'a_existing_goal')
  assert.equal(rows(f, 'A'), 1)
  assert.equal(r.counters.attempted.create, 0)
}, { timeout: 120_000 })

test('로그인 실패 — 쓰기 전 정지(재시도 없음)', async () => {
  const f = await startFixture()
  fx.push(f)
  const d = createBrowserDriver({ chromium, appOrigin: f.appOrigin, supabaseOrigin: f.sbOrigin, accounts: { A: { email: 'a@qa.test', password: 'wrong' } }, timeoutMs: 3000, sourceActual: async () => ({ commit: manifest.commit, files: manifest.files }) })
  Object.assign(d, hooks())
  const r = await runFlow(d, cfg)
  assert.equal(r.stopReason, 'login_a_failed')
  assert.equal(r.counters.logins.A, 1)
}, { timeout: 60_000 })

test('상태 액션 id — 같은 빌드 라벨의 이름으로만(남은 hex 추측 없음) · 응답 줄 해석', () => {
  const label = (m) => `/* __next_internal_action_entry_do_not_use__ ${JSON.stringify(m)} */`
  assert.equal(findNamedActionId(label({ [IDS.load]: 'loadReadingGoalsAction', [IDS.status]: 'readingGoalStatusAction' }), 'readingGoalStatusAction'), IDS.status)
  assert.equal(findNamedActionId(label({ [IDS.status]: 'readingGoalStatusAction', ['e'.repeat(40)]: 'readingGoalStatusAction' }), 'readingGoalStatusAction'), null)
  assert.equal(findNamedActionId(`x("${IDS.load}") y("${IDS.append}") z("${IDS.status}")`, 'readingGoalStatusAction'), null)
  assert.deepEqual(parseFlight('0:{"a":"$@1"}\n1:{"status":"absent","ownerId":"x"}\n'), { status: 'absent', ownerId: 'x' })
  assert.equal(parseFlight('garbage'), null)
})
