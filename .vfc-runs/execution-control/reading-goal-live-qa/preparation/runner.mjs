// .vfc-runs/execution-control/reading-goal-live-qa/preparation/runner.mjs
//
// 실행 진입(T-0384). 기본(인자 없음) = 준비 확인: 원본 고정 대조만 하고 approval_not_bound 로 쓰기 전에 멈춘다.
//   실제 실행(--execute)은 아래가 **모두** 맞을 때만 실제 브라우저 드라이버를 만든다:
//   ① source-pin.json provisional=false · runnable=true(main 통합 뒤 다시 고정) — 아니면 checkSourcePin 이 STOP
//   ② --approval <file>: { execution_sha: 지금 HEAD, packet_sha256: 지금 PACKET.sha256 의 sha256, scope_sha256: scope.proposed.json } — 하나라도 다르면 STOP
//   ③ 환경(호출자가 넣는다 — 이 파일은 .env 를 읽지 않는다): VFC_QA_APP_ORIGIN · NEXT_PUBLIC_SUPABASE_URL ·
//      VFC_STORY_DEV_LEARNER_{A,B}_{EMAIL,PASSWORD}
//   한 번만 — 재시도 · 재무장 없음. 출력은 위생 처리된 종료 기록뿐이다.
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'

import { createBrowserDriver } from './lib/driver.mjs'
import { runFlow } from './lib/flow.mjs'
import { sha256 } from './lib/guards.mjs'

const here = path.dirname(fileURLToPath(import.meta.url))
const read = (f) => fs.readFileSync(path.join(here, f))
const manifest = JSON.parse(read('source-pin.json').toString('utf8'))
const scope = JSON.parse(read('scope.proposed.json').toString('utf8'))
const arg = (k) => {
  const i = process.argv.indexOf(k)
  return i > 0 ? process.argv[i + 1] : null
}
const execute = process.argv.includes('--execute')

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
const sourceActual = async () => ({ commit: manifest.commit, files: gitBlobHashes(manifest.commit, [...new Set([...Object.keys(manifest.files), ...manifest.required])]) })

function approvalBound() {
  const f = arg('--approval')
  if (!execute || !f) return false
  try {
    const a = JSON.parse(fs.readFileSync(f, 'utf8'))
    return a.execution_sha === head && a.packet_sha256 === sha256(read('PACKET.sha256')) && a.scope_sha256 === sha256(read('scope.proposed.json'))
  } catch {
    return false
  }
}

const bound = approvalBound()
let driver
if (bound) {
  const env = process.env
  const { chromium } = createRequire(env.PW_FROM ?? path.join(here, 'package.json'))('@playwright/test')
  driver = createBrowserDriver({
    chromium,
    appOrigin: env.VFC_QA_APP_ORIGIN,
    supabaseOrigin: env.NEXT_PUBLIC_SUPABASE_URL,
    accounts: {
      A: { email: env.VFC_STORY_DEV_LEARNER_A_EMAIL, password: env.VFC_STORY_DEV_LEARNER_A_PASSWORD },
      B: { email: env.VFC_STORY_DEV_LEARNER_B_EMAIL, password: env.VFC_STORY_DEV_LEARNER_B_PASSWORD },
    },
    sourceActual,
  })
} else {
  // 승인 결속 없음 — 드라이버를 만들지 않는다(브라우저 · 네트워크 0). 흐름은 preflight 에서 멈춘다
  driver = { pagePath: null, sourceActual, newContext: async () => { throw new Error('not_bound') } }
}
const rec = await runFlow(driver, { manifest, approvedScope: bound ? scope : null, runScope: scope, now: () => new Date().toISOString(), approvalBound: bound })
process.stdout.write(JSON.stringify(rec, null, 2) + '\n')
// 준비 확인의 정상 종료 = 쓰기 전 정지. 실제 실행은 completed 만 0
process.exit(bound ? (rec.result === 'completed' ? 0 : 3) : rec.result === 'stopped' && rec.phasesCompleted.length === 0 ? 0 : 2)
