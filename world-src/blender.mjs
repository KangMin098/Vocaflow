// world-src/blender.mjs
// 세계 공장 실행 한 줄: node world-src/blender.mjs <명령> [인자…]
//   → blender -b --factory-startup --python-exit-code 1 --python world-src/run.py -- <명령> [인자…]
// Blender 경로: 환경 변수 BLENDER, 없으면 ENV.md 에 적은 기본 설치 경로.
// 종료 코드는 run.py 의 것을 그대로 돌려준다(0 통과 · 1 오류 · 2 환경 거부 · 3 검사 불통과).
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const DEFAULT = 'C:/Program Files/Blender Foundation/Blender 5.3/blender.exe'
const exe = process.env.BLENDER || DEFAULT
if (!fs.existsSync(exe)) {
  console.error(`Blender 없음: ${exe} — ENV.md 의 판을 설치하거나 BLENDER 를 지정한다`)
  process.exit(2)
}
const args = process.argv.slice(2)
if (!args.length) {
  console.error('명령: env | thing <낱말…|all> | pip | scene <id> | selftest | sheet')
  process.exit(1)
}
const r = spawnSync(exe, ['-b', '--factory-startup', '--python-exit-code', '1', '--python', path.join(here, 'run.py'), '--', ...args], {
  stdio: 'inherit',
  env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1', BLENDER_USER_CONFIG: path.join(here, '.blender-user'), BLENDER_USER_SCRIPTS: path.join(here, '.blender-user') },
})
process.exit(r.status ?? 1)
