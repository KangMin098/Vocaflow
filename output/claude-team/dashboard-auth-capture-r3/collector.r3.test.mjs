// output/claude-team/dashboard-auth-capture-r3/collector.r3.test.mjs
// R3 무인증 결정적 시험 — 실제 collector.r3.mjs 로 R2 결함(늦은 대시보드 모듈 · 닫힌 뒤 응답)을 재현하고 수집 · 중단 동작을 확인한다.
// 로그인 · 보호 라우트 · 세션 · --execute 없음. 브라우저 시험은 127.0.0.1 로컬 서버(합성 청크)만 쓴다.
// 실행: node --test output/claude-team/dashboard-auth-capture-r3/collector.r3.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import http from 'node:http'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createRequire } from 'node:module'

import { attestSources, compiledSources, createScriptCollector, sha } from './collector.r3.mjs'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const ORIGIN = 'http://127.0.0.1:3000'
const REL = 'apps/web/src/components/dashboard/RecentActivity.tsx'
const REL2 = 'apps/web/src/components/library/story/use-story-auth-guard.ts'
const SRC = { [REL]: '// recent\r\nexport const a = 1\r\n', [REL2]: '// guard\nexport const g = 2\n' }

const chunk = (sources) => {
  const map = { version: 3, sources: Object.keys(sources).map((r) => 'webpack://_N_E/./' + r.replace(/^apps\/web\//, '')), sourcesContent: Object.values(sources) }
  return `console.log(1)\n//# sourceMappingURL=data:application/json;charset=utf-8;base64,${Buffer.from(JSON.stringify(map)).toString('base64')}`
}
const fakeResponse = (pathname, textImpl, status = 200) => ({ url: () => ORIGIN + pathname, status: () => status, text: textImpl })
const deferred = () => {
  let resolve, reject
  const promise = new Promise((a, b) => { resolve = a; reject = b })
  return { promise, resolve, reject }
}
const tick = () => new Promise((r) => setImmediate(r))
let unhandled = 0
process.on('unhandledRejection', () => { unhandled += 1 })

test('R2 재현: load 시점까지의 응답만 모으면 늦은 대시보드 모듈이 빠져 검증이 MISSING', async () => {
  const c = createScriptCollector({ origin: ORIGIN })
  c.onResponse(fakeResponse('/_next/static/chunks/webpack.js', async () => 'console.log(0)'))
  await c.settleAll() // R2 의 Promise.all(pendingScripts) 시점
  const r = attestSources({ serverText: chunk({}), clientScripts: c.scripts, targets: [['client', REL]], expectedText: (rel) => SRC[rel] })
  assert.equal(r.pass, false)
  assert.equal(r.checks[0].code, 'DASHBOARD_CLIENT_MODULE_MISSING')
})

test('R3: 늦게 오는 대시보드 모듈을 기다려 캡처한 뒤 정확한 소스로 통과(CRLF 정규화만)', async () => {
  const c = createScriptCollector({ origin: ORIGIN })
  const late = deferred()
  const waiting = c.waitForSources([REL, REL2], 5000, 5)
  setTimeout(() => {
    c.onResponse(fakeResponse('/_next/static/chunks/app/(main)/dashboard/page.js', () => late.promise))
    setTimeout(() => late.resolve(chunk(SRC)), 20)
  }, 30)
  assert.equal(await waiting, true)
  const r = attestSources({ serverText: '', clientScripts: c.scripts, targets: [['client', REL], ['client', REL2]], expectedText: (rel) => SRC[rel] })
  assert.equal(r.pass, true)
  assert.deepEqual(c.codes, [])
})

test('없는 모듈: 기한이 지나면 false + DASHBOARD_CLIENT_MODULE_MISSING (결정적 시계)', async () => {
  let t = 0
  const c = createScriptCollector({ origin: ORIGIN, now: () => t, sleep: async (ms) => { t += ms } })
  c.onResponse(fakeResponse('/_next/static/chunks/other.js', async () => chunk({ 'apps/web/src/x.ts': 'x' })))
  assert.equal(await c.waitForSources([REL], 1000, 100), false)
  assert.deepEqual(c.codes, ['DASHBOARD_CLIENT_MODULE_MISSING'])
})

test('기한보다 늦게 오는 모듈: 기한에서 멈추고(false) 그 뒤 도착은 닫힌 뒤 무시', async () => {
  let t = 0
  const c = createScriptCollector({ origin: ORIGIN, now: () => t, sleep: async (ms) => { t += ms } })
  assert.equal(await c.waitForSources([REL], 300, 100), false)
  c.close()
  c.onResponse(fakeResponse('/_next/static/chunks/app/dash.js', async () => chunk(SRC)))
  await c.settleAll()
  assert.equal(c.scripts.length, 0)
  assert.deepEqual(c.codes, ['DASHBOARD_CLIENT_MODULE_MISSING', 'CAPTURE_AFTER_CLOSE_IGNORED'])
})

test('낡은 모듈: 캡처됐지만 내용이 다르면 SERVED_SOURCE_STALE · 서버 소스 없음은 SERVER_SOURCE_MISSING', async () => {
  const c = createScriptCollector({ origin: ORIGIN })
  c.onResponse(fakeResponse('/_next/static/chunks/app/dash.js', async () => chunk({ [REL]: '// old\nexport const a = 0\n' })))
  assert.equal(await c.waitForSources([REL], 100, 5), true)
  const r = attestSources({ serverText: 'no map', clientScripts: c.scripts, targets: [['server', 'apps/web/src/lib/learner/recent-activity-query.ts'], ['client', REL]], expectedText: (rel) => SRC[rel] ?? 'q' })
  assert.equal(r.pass, false)
  assert.deepEqual(r.checks.map((x) => x.code), ['SERVER_SOURCE_MISSING', 'SERVED_SOURCE_STALE'])
})

test('닫힌 뒤 응답: text() 가 닫은 뒤 성공 · 실패해도 처리되지 않은 거부 0, 본문은 버리고 코드만', async () => {
  const before = unhandled
  const c = createScriptCollector({ origin: ORIGIN })
  const ok = deferred()
  const bad = deferred()
  c.onResponse(fakeResponse('/_next/static/chunks/a.js', () => ok.promise))
  c.onResponse(fakeResponse('/_next/static/chunks/b.js', () => bad.promise))
  assert.equal(c.pendingCount, 2)
  c.close()
  ok.resolve(chunk(SRC))
  bad.reject(new Error('Target page, context or browser has been closed https://secret.example/token=abc'))
  await c.settleAll()
  await tick()
  assert.equal(unhandled, before)
  assert.equal(c.scripts.length, 0)
  assert.deepEqual([...c.codes].sort(), ['CAPTURE_AFTER_CLOSE_IGNORED', 'CAPTURE_BODY_UNAVAILABLE'])
  assert.equal(await c.waitForSources([REL], 100, 5), false)
  assert.ok(!JSON.stringify(c.codes).includes('secret'))
})

test('Root 반례: 끝나지 않는 본문 — waitForSources 는 기한에서 false, settleAll 은 기한에서 false + 코드(PASS 아님 · 무한 대기 아님)', async () => {
  let t = 0
  const c = createScriptCollector({ origin: ORIGIN, now: () => t, sleep: async (ms) => { t += ms } })
  const never = new Promise(() => {})
  c.onResponse(fakeResponse('/_next/static/chunks/app/dash.js', () => never))
  assert.equal(c.pendingCount, 1)
  const found = await Promise.race([c.waitForSources([REL], 1000, 100), new Promise((r) => setTimeout(() => r('HANG'), 2000))])
  assert.equal(found, false)
  assert.ok(t >= 1000 && t < 1200)
  c.close()
  const t0 = t
  const settled = await Promise.race([c.settleAll(500), new Promise((r) => setTimeout(() => r('HANG'), 2000))])
  assert.equal(settled, false)
  assert.ok(t - t0 >= 500 && t - t0 < 600)
  assert.deepEqual(c.codes, ['DASHBOARD_CLIENT_MODULE_MISSING', 'CAPTURE_SETTLE_TIMEOUT'])
  assert.equal(c.scripts.length, 0)
})

test('끝나지 않는 본문이 있어도 다른 응답의 모듈은 기한 안에 찾아 통과한다(기다림이 막히지 않음)', async () => {
  let t = 0
  const c = createScriptCollector({ origin: ORIGIN, now: () => t, sleep: async (ms) => { t += ms; await tick() } })
  c.onResponse(fakeResponse('/_next/static/chunks/hang.js', () => new Promise(() => {})))
  c.onResponse(fakeResponse('/_next/static/chunks/app/dash.js', async () => chunk(SRC)))
  assert.equal(await c.waitForSources([REL, REL2], 1000, 100), true)
  assert.ok(t < 1000)
})

test('기한 안에 늦게 거부되는 본문: 바로 코드로 처리 · 처리되지 않은 거부 0', async () => {
  const before = unhandled
  let t = 0
  const c = createScriptCollector({ origin: ORIGIN, now: () => t, sleep: async (ms) => { t += ms; await tick() } })
  const d = deferred()
  c.onResponse(fakeResponse('/_next/static/chunks/x.js', () => d.promise))
  setTimeout(() => d.reject(new Error('closed')), 5)
  await new Promise((r) => setTimeout(r, 20))
  assert.equal(await c.settleAll(1000), true)
  await tick()
  assert.equal(unhandled, before)
  assert.deepEqual(c.codes, ['CAPTURE_BODY_UNAVAILABLE'])
})

test('범위 밖 응답(다른 origin · 비 JS · 200 아님)은 읽지 않는다', async () => {
  const c = createScriptCollector({ origin: ORIGIN })
  let reads = 0
  const t = async () => { reads += 1; return '' }
  c.onResponse({ url: () => 'https://jajenrevcbmrpaliomxv.supabase.co/_next/static/x.js', status: () => 200, text: t })
  c.onResponse(fakeResponse('/_next/static/x.css', t))
  c.onResponse(fakeResponse('/_next/static/x.js', t, 304))
  c.onResponse(fakeResponse('/dashboard', t))
  await c.settleAll()
  assert.equal(reads, 0)
})

test('compiledSources: 경로 접미 · 쿼리 제거 · 깨진 base64 무시', () => {
  const body = chunk({ [REL]: 'x' }) + '\n//# sourceMappingURL=data:application/json;base64,@@@'
  assert.deepEqual(compiledSources(body, REL), ['x'])
  assert.deepEqual(compiledSources(body, 'apps/web/src/other.ts'), [])
})

test('실제 chromium + 실제 수집기: 늦은 대시보드 청크를 기다려 캡처하고, 응답 중 페이지를 닫아도 거부가 새지 않는다', async () => {
  const req = createRequire('D:/workspace/Vocaflow-main-serving/apps/web/package.json')
  const { chromium } = req('@playwright/test')
  const before = unhandled
  const server = http.createServer((q, s) => {
    if (q.url === '/dashboard') {
      s.writeHead(200, { 'content-type': 'text/html' })
      return s.end('<!doctype html><script>setTimeout(()=>{const e=document.createElement("script");e.src="/_next/static/chunks/app/dashboard.js";document.body.appendChild(e)},150);const h=document.createElement("script");h.src="/_next/static/chunks/hang.js";document.body.appendChild(h)</script>')
    }
    if (q.url === '/_next/static/chunks/app/dashboard.js') return setTimeout(() => { s.writeHead(200, { 'content-type': 'text/javascript' }); s.end(chunk(SRC)) }, 200)
    if (q.url === '/_next/static/chunks/hang.js') {
      s.writeHead(200, { 'content-type': 'text/javascript' })
      s.write('// partial body, never finished\n')
      return
    }
    s.writeHead(404); s.end()
  })
  await new Promise((r) => server.listen(0, '127.0.0.1', r))
  const origin = `http://127.0.0.1:${server.address().port}`
  const browser = await chromium.launch()
  try {
    const page = await browser.newPage()
    let external = 0
    await page.route('**/*', (r) => (r.request().url().startsWith(origin) ? r.continue() : (external++, r.abort())))
    const c = createScriptCollector({ origin })
    page.on('response', (r) => c.onResponse(r))
    page.on('close', () => c.close())
    await page.goto(origin + '/dashboard', { waitUntil: 'load' })
    // load 시점에는 대시보드 청크가 아직 없다(R2 가 검증하던 시점)
    assert.equal(c.scripts.some((s) => compiledSources(s.body, REL).length), false)
    assert.equal(await c.waitForSources([REL, REL2], 5000, 20), true)
    const r = attestSources({ serverText: '', clientScripts: c.scripts, targets: [['client', REL], ['client', REL2]], expectedText: (rel) => SRC[rel] })
    assert.equal(r.pass, true)
    // 끝나지 않는 hang.js 응답 본문이 남은 채로 닫는다
    c.close()
    await page.close()
    await browser.close()
    await c.settleAll()
    await tick()
    assert.equal(unhandled, before)
    assert.equal(c.pendingCount, 0)
    assert.equal(external, 0)
  } finally {
    await browser.close().catch(() => {})
    server.closeAllConnections?.()
    server.close()
  }
})

test('후보 스크립트 정적 계약: 예산 · 승인 · 일회성 · 순서 · 금지 유지', () => {
  const src = fs.readFileSync(path.join(HERE, 'run.r3.mjs'), 'utf8')
  const scope = JSON.parse(fs.readFileSync(path.join(HERE, 'scope.r3.json'), 'utf8'))
  assert.deepEqual(scope.max_auth_logins, { A: 1, B: 1 })
  assert.equal(scope.max_learner_writes, 0)
  assert.equal(scope.status, 'PREPARED_NOT_EXECUTED')
  assert.equal(scope.collector_sha256, sha(fs.readFileSync(path.join(HERE, 'collector.r3.mjs'))))
  for (const s of ["assert.deepEqual(approval.auth_logins_max, { A: 1, B: 1 }, 'WRONG_AUTH_BUDGET')", "assert.equal(approval.learner_writes_max, 0, 'APPLICATION_WRITES_FORBIDDEN')", "{ flag: 'wx' }", "'execution-used.r3.json'", "'result.r3.json'", "'scope.r3.json'", "proof.auth_logins[actor] !== 0", "grant_type') !== 'password'", "assert.equal(origin.hostname, '127.0.0.1', 'LOCAL_SERVER_ONLY')", "'WRONG_DEV_PROJECT'", "'NOT_SYNTHETIC_QA'"]) assert.ok(src.includes(s), s)
  for (const s of ['refresh_token', 'signOut', 'logout', 'storageState(', 'execution-used.json', "'result.json'", "'scope.json'", 'confirmed_by_caller', 'attested: true']) assert.ok(!src.includes(s), s)
  // 순서: 인증 준비 → 실제 모듈 캡처 → 검증 → 그 뒤 B
  const ready = src.indexOf("waitFor({ state: 'hidden'")
  const capture = src.indexOf('collector.waitForSources(CLIENT_TARGETS')
  const attest = src.indexOf('attestServedSources(collector.scripts)')
  const loginB = src.indexOf("await login('B')")
  assert.ok(ready > 0 && ready < capture && capture < attest && attest < loginB)
  // 닫기: 수집기 close → 브라우저 close → settleAll → 저장
  const fin = src.slice(src.indexOf('} finally {'))
  assert.ok(fin.indexOf('c.close()') < fin.indexOf('browser.close()') && fin.indexOf('browser.close()') < fin.indexOf('settleAll(5000)') && fin.indexOf('settleAll(5000)') < fin.indexOf('save()'))
  assert.ok(fin.indexOf("code: 'CAPTURE_SETTLE_TIMEOUT'") > 0 && fin.indexOf("code: 'CAPTURE_SETTLE_TIMEOUT'") < fin.indexOf('save()'))
  assert.ok(!/proof\.stop = \{[^}]*message/.test(src))
})

test('R2 입력 폴더는 바이트 그대로', () => {
  const dir = 'D:/workspace/Vocaflow-AI-Control/runtime/execution-coordinator/dashboard-auth-readonly-prep/'
  assert.equal(sha(fs.readFileSync(dir + 'run.mjs')), '0835b478bb625d70ac8f4136b3fa8847c4476b5b6ba5ced9545262a73454c642')
  assert.equal(sha(fs.readFileSync(dir + 'scope.json')), '79fb4008c9251ecfaaa01678c7a0e04b2f4f4eea3b71ec0a68482ebc7f55ebdf')
  assert.equal(sha(fs.readFileSync(dir + 'result.json')), '28d35525f1d527f88927c399abb5f56edcd8b9e4efef5b2579602b1e738649e5')
  assert.equal(sha(fs.readFileSync(dir + 'execution-used.json')), '296daf7c38d31dfceb8911663acc1887a4085cf2ada1de853a187fc8e07c8412')
  assert.equal(sha(fs.readFileSync(dir + 'approval.r2.json')), '4e2475a28e129f242b974b21548d1c638a8bafb5b44d0f4233a390952d0f1c12')
})
