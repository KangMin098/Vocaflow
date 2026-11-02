// .vfc-runs/execution-control/reading-goal-live-qa/preparation/runner.mjs
//
// 실행 진입(T-0384 준비본). 이 준비 단계에서는 실제 드라이버가 없고 승인 결속도 없다 — 그래서 항상 쓰기 전에 멈춘다.
//   node runner.mjs            → 원본 고정을 지금 저장소 커밋과 대조(읽기 전용 git) 후 approval_not_bound 로 종료, 위생 처리된 종료 기록만 출력
//   실제 실행에 필요한 것(지금 없음): 최종 고정 source-pin(provisional=false) · 사용자 승인 파일(이 패킷 sha256 + 실행 SHA) · 실제 드라이버
//   네트워크 · Auth · DB 를 열지 않는다. 옛 토큰 · 옛 승인(E438 · R2 · SQL 11ac5171)을 읽지 않는다.
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { runFlow } from './lib/flow.mjs'
import { sha256 } from './lib/guards.mjs'

const here = path.dirname(fileURLToPath(import.meta.url))
const manifest = JSON.parse(fs.readFileSync(path.join(here, 'source-pin.json'), 'utf8'))
const scope = JSON.parse(fs.readFileSync(path.join(here, 'scope.proposed.json'), 'utf8'))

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

const commit = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: here }).toString().trim()
const pinCommit = process.argv.includes('--pin-commit') ? manifest.commit : commit
const driver = {
  pagePath: null,
  sourceActual: async () => ({ commit: pinCommit, files: gitBlobHashes(pinCommit, [...Object.keys(manifest.files), ...manifest.required]) }),
  newContext: async () => {
    throw new Error('driver_unbound')
  },
}
const rec = await runFlow(driver, { manifest, approvedScope: null, runScope: scope, now: () => new Date().toISOString(), approvalBound: false })
process.stdout.write(JSON.stringify(rec, null, 2) + '\n')
// 준비 단계의 정상 종료 = 쓰기 전 정지. 완료(PASS)가 나오면 그것이 이상이다.
process.exit(rec.result === 'stopped' && rec.phasesCompleted.length === 0 ? 0 : 2)
