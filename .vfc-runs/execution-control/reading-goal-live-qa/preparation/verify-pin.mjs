// .vfc-runs/execution-control/reading-goal-live-qa/preparation/verify-pin.mjs
// 고정된 원본 sha256 을 그 커밋의 git blob 과 대조한다(읽기 전용 git, 네트워크 없음). 잠정(provisional) 표시는 그대로 보고한다.
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { checkSourcePin, sha256 } from './lib/guards.mjs'

const here = path.dirname(fileURLToPath(import.meta.url))
const m = JSON.parse(fs.readFileSync(path.join(here, 'source-pin.json'), 'utf8'))
const files = {}
for (const p of Object.keys(m.files)) {
  try {
    files[p] = sha256(execFileSync('git', ['show', `${m.commit}:${p}`], { cwd: here, maxBuffer: 64 << 20 }))
  } catch {
    files[p] = null
  }
}
const r = checkSourcePin(m, { commit: m.commit, files })
const hashProblems = r.problems.filter((x) => x !== 'pin_provisional')
console.log(JSON.stringify({ commit: m.commit, files: Object.keys(files).length, hashProblems, provisional: m.provisional, unresolved: m.unresolved_bindings.length }))
process.exit(hashProblems.length === 0 ? 0 : 1)
