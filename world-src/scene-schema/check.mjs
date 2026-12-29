// world-src/scene-schema/check.mjs
// 장면 자료 검사기: node world-src/scene-schema/check.mjs [장면 id …]
// ① 자료 모양·이름 자리·문장 틀–상태 표(scene-core.checkScene) ② 빌드가 만든 묶음(있으면, checkBundle)
// 하나라도 걸리면 종료 3. 핵심 판정은 웹과 같은 파일(apps/web/src/lib/play-world/scene-core.mjs)을 쓴다.
import { readFileSync, existsSync, readdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { checkBundle, checkScene } from '../../apps/web/src/lib/play-world/scene-core.mjs'

const here = dirname(fileURLToPath(import.meta.url))
const root = join(here, '..')
const repo = join(root, '..')
const ids = process.argv.slice(2).length ? process.argv.slice(2) : readdirSync(join(root, 'scenes')).filter((f) => f.endsWith('.json')).map((f) => f.replace(/\.json$/, ''))
let bad = 0
for (const id of ids) {
  const scene = JSON.parse(readFileSync(join(root, 'scenes', `${id}.json`), 'utf8'))
  const set = JSON.parse(readFileSync(join(root, 'sets', `${scene.set}.json`), 'utf8'))
  const errs = checkScene(scene, Object.keys(set.hosts || {}))
  const bpath = join(repo, 'apps/web/public/kids/world/scenes', id, 'scene.bundle.json')
  let bundleNote = '묶음 없음(아직 빌드 전)'
  if (existsSync(bpath)) {
    const bundle = JSON.parse(readFileSync(bpath, 'utf8'))
    if (JSON.stringify(bundle.scene) !== JSON.stringify(scene)) errs.push('묶음이 지금 장면 자료로 만든 것이 아니다(다시 빌드)')
    errs.push(...checkBundle(bundle))
    bundleNote = `묶음 표 ${bundle.truth.filter((r) => r.ok).length}/${bundle.truth.length} 참 · 심은 결함 ${bundle.planted.caught ? '잡음' : '못 잡음'}`
  }
  console.log(`${errs.length ? 'FAIL' : 'PASS'} ${id} · ${bundleNote}`)
  for (const e of errs) console.log('  - ' + e)
  if (errs.length) bad++
}
process.exit(bad ? 3 : 0)
