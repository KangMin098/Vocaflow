// .vfc-runs/execution-control/reading-goal-live-qa/preparation/runner.mjs
//
// 실행 진입(T-0384). 기본(인자 없음) = 준비 확인: approval_not_bound 로 쓰기 전에 멈춘다(브라우저 · 네트워크 0).
//   실제 실행(--execute)은 아래가 **모두** 맞을 때만 실제 브라우저 드라이버를 만든다:
//   ① source-pin.json runnable=true — 실제 승인(live grant)이 생기기 전까지 false 다(원본 고정 provisional=false 와 별개)
//   ② --approval <file>: { execution_sha: 지금 HEAD, packet_sha256: PACKET.sha256 의 sha256, scope_sha256: scope.proposed.json 의 sha256 }
//   ③ --server-receipt <file>: start-server.mjs --start 가 쓴 server-receipt.json(wx) — R3(T-0374 · T-0383) 시작기 형식
//      { pid, host, port, cwd, dist_dir, source_head, source_pins_sha256, pins_verified_at_start }
//   ④ 환경(호출자가 넣는다 — 이 파일은 .env 를 읽지 않는다): VFC_QA_APP_ORIGIN · NEXT_PUBLIC_SUPABASE_URL ·
//      VFC_STORY_DEV_LEARNER_{A,B}_{EMAIL,PASSWORD} · PW_FROM(선택)
//   첫 쓰기 전 서버 증명(lib/server-proof.mjs): 영수증 일치 · 영수증 프로세스가 포트 소유 · 사전 probe(비로그인 GET 1회, 쿠키 없음 · 표식 전) ·
//   서빙 원본 소스맵 = 고정 blob · Next 14.2.35 라벨의 이름 액션 id(서버 · 클라이언트 · manifest 일치).
//   첫 Auth 가능 호출 전 attempt-consumed.json 을 wx 로 만든다 — 이미 있으면 STOP, 종료 기록은 attempt-terminal.json(wx). 지우지 않는다.
//   한 번만 — 재시도 · 재무장 없음. 출력은 위생 처리된 종료 기록뿐이다.
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'

import { createBrowserDriver } from './lib/driver.mjs'
import { runFlow } from './lib/flow.mjs'
import { sha256 } from './lib/guards.mjs'
import { probeOnce, proveServer } from './lib/server-proof.mjs'

const here = path.dirname(fileURLToPath(import.meta.url))
const read = (f) => fs.readFileSync(path.join(here, f))
const manifest = JSON.parse(read('source-pin.json').toString('utf8'))
const scope = JSON.parse(read('scope.proposed.json').toString('utf8'))
const arg = (k) => {
  const i = process.argv.indexOf(k)
  return i > 0 ? process.argv[i + 1] : null
}
const execute = process.argv.includes('--execute')
export const MARKER = 'attempt-consumed.json'
export const TERMINAL = 'attempt-terminal.json'

function gitBlobHashes(commit, files) {
  const out = {}
  for (const p of files) {
    try {
      out[p] = sha256(execFileSync('git', ['show', `${commit}:${p}`], { cwd: here, maxBuffer: 64 << 20 }))
    } catch {
      out[p] = null
    }
  }
  return out
}
const head = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: here }).toString().trim()
// 저장소 blob 자기 점검 — 서빙을 증명하지 않는다(그것은 serverProof)
const sourceActual = async () => ({ commit: manifest.commit, files: gitBlobHashes(manifest.commit, [...new Set([...Object.keys(manifest.files), ...manifest.required])]) })

function approvalBound() {
  const f = arg('--approval')
  if (!execute || !f || manifest.runnable !== true) return false
  try {
    const a = JSON.parse(fs.readFileSync(f, 'utf8'))
    return a.execution_sha === head && a.packet_sha256 === sha256(read('PACKET.sha256')) && a.scope_sha256 === sha256(read('scope.proposed.json'))
  } catch {
    return false
  }
}

const ps = (cmd) => execFileSync('powershell', ['-NoProfile', '-Command', cmd], { encoding: 'utf8' }).trim()

/** R3 방식 서버 증명 — 읽기만(프로세스 · 영수증 · 산출물). 실패는 problems 로 */
async function serverProof() {
  try {
    const receipt = JSON.parse(fs.readFileSync(arg('--server-receipt'), 'utf8'))
    const web = String(receipt.cwd).replaceAll('\\', '/')
    const listenPid = Number(ps(`(Get-NetTCPConnection -LocalAddress ${receipt.host} -LocalPort ${Number(receipt.port)} -State Listen | Select-Object -First 1 -ExpandProperty OwningProcess)`))
    const ancestry = []
    for (let p = listenPid, i = 0; p && i < 6; i += 1) {
      ancestry.push(p)
      p = Number(ps(`(Get-CimInstance Win32_Process -Filter "ProcessId=${p}").ParentProcessId`)) || 0
    }
    const owner = JSON.parse(fs.readFileSync(path.join(web, receipt.dist_dir, '.dev-server-owner.json'), 'utf8'))
    // 사전 probe — dev 지연 컴파일 산출물을 만들기 위한 비로그인 · 쿠키 없는 GET 정확히 한 번(표식 · Auth 전). 예산: pre_auth_probe_requests 1
    const probeInfo = await probeOnce({ fetchImpl: (u, init) => fetch(u, { ...init, signal: AbortSignal.timeout(180_000) }), origin: process.env.VFC_QA_APP_ORIGIN })
    if (!probeInfo.ok) return { ok: false, problems: [probeInfo.redirected ? 'PRE_AUTH_PROBE_REDIRECTED' : 'PRE_AUTH_PROBE_UNAVAILABLE'], actionIds: null, probe: probeInfo }
    const dist = path.join(web, receipt.dist_dir)
    const artifactText = fs.readFileSync(path.join(dist, 'server/app/(main)/library/scripts/page.js'), 'utf8')
    const clientText = fs.readFileSync(path.join(dist, 'static/chunks/app/(main)/library/scripts/page.js'), 'utf8')
    const referenceManifest = JSON.parse(fs.readFileSync(path.join(dist, 'server/server-reference-manifest.json'), 'utf8'))
    const nextVersion = JSON.parse(fs.readFileSync(path.join(web, 'node_modules/next/package.json'), 'utf8')).version
    const r = proveServer({
      receipt,
      expect: { source_head: manifest.commit, host: '127.0.0.1', port: Number(new URL(process.env.VFC_QA_APP_ORIGIN).port), cwd: web, source_pins_sha256: sha256(JSON.stringify(manifest.files)) },
      listenPid,
      ancestry,
      owner,
      artifactText,
      clientText,
      referenceManifest,
      nextVersion,
      expectedNextVersion: manifest.next_version_installed?.version,
      pins: manifest.files,
    })
    return { ...r, probe: probeInfo }
  } catch {
    return { ok: false, problems: ['SERVER_PROOF_UNREADABLE'], actionIds: null, probe: null }
  }
}

const hooks = {
  serverProof,
  consumeAttempt: async () => {
    try {
      fs.writeFileSync(path.join(here, MARKER), JSON.stringify({ execution_sha: head, packet_sha256: sha256(read('PACKET.sha256')), status: 'APPROVAL_CONSUMED_BY_ATTEMPT', at: new Date().toISOString() }), { flag: 'wx' })
      return true
    } catch {
      return false // 이미 있음(또는 쓸 수 없음) — 이 승인으로는 다시 시도하지 않는다
    }
  },
  recordTerminal: async (rec) => fs.writeFileSync(path.join(here, TERMINAL), JSON.stringify(rec, null, 2), { flag: 'wx' }),
}

const bound = approvalBound()
let driver
if (bound) {
  const env = process.env
  const { chromium } = createRequire(env.PW_FROM ?? path.join(here, 'package.json'))('@playwright/test')
  driver = Object.assign(
    createBrowserDriver({
      chromium,
      appOrigin: env.VFC_QA_APP_ORIGIN,
      supabaseOrigin: env.NEXT_PUBLIC_SUPABASE_URL,
      accounts: {
        A: { email: env.VFC_STORY_DEV_LEARNER_A_EMAIL, password: env.VFC_STORY_DEV_LEARNER_A_PASSWORD },
        B: { email: env.VFC_STORY_DEV_LEARNER_B_EMAIL, password: env.VFC_STORY_DEV_LEARNER_B_PASSWORD },
      },
      sourceActual,
    }),
    hooks,
  )
} else {
  // 승인 결속 없음 — 드라이버 · 표식 · 서버 증명을 만들지 않는다. 흐름은 preflight 에서 멈춘다
  driver = { pagePath: null, sourceActual, newContext: async () => { throw new Error('not_bound') } }
}
const rec = await runFlow(driver, { manifest, approvedScope: bound ? scope : null, runScope: scope, now: () => new Date().toISOString(), approvalBound: bound })
process.stdout.write(JSON.stringify(rec, null, 2) + '\n')
process.exit(bound ? (rec.result === 'completed' ? 0 : 3) : rec.result === 'stopped' && rec.phasesCompleted.length === 0 ? 0 : 2)
