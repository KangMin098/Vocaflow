// art-src/game/tools/scene-status.mjs
// 화면별 완성/누락 표(그림 보완 지시 §6) — scenes.ts 의 SCENE_ART 와 assets.generated.ts(판정 통과 그림만)를 그대로 읽어
//   화면마다 필요한 그림 수 · 통과 수 · 빠진 그림을 적는다. 새 그림으로 바뀌는 화면 = 빠진 그림 0.
// 실행: node art-src/game/tools/scene-status.mjs [--md 출력.md]
import path from 'node:path'
import fs from 'node:fs'
import { createRequire } from 'node:module'
import { fileURLToPath, pathToFileURL } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..')
const web = path.join(ROOT, 'apps/web')
const requireWeb = createRequire(path.join(web, 'package.json'))
const { build } = requireWeb(requireWeb.resolve('esbuild', { paths: [path.join(ROOT, 'node_modules/.pnpm/node_modules')] }))

const out = await build({
  entryPoints: [path.join(web, 'src/components/kids/papercut/game-art/scenes.ts')],
  bundle: true, write: false, format: 'esm', platform: 'node', logLevel: 'silent',
})
const tmp = path.join(ROOT, 'art-src/game/tools/.scene-status.tmp.mjs')
fs.writeFileSync(tmp, out.outputFiles[0].text)
const m = await import(pathToFileURL(tmp).href)
fs.rmSync(tmp)

const rows = Object.keys(m.SCENE_ART).map(name => {
  const need = m.SCENE_ART[name]
  const miss = m.sceneMissing(name)
  return { name, need: need.length, have: need.length - miss.length, ready: miss.length === 0, miss }
})
const md = [
  '| 화면 | 필요 | 통과 | 상태 | 빠진 그림 |', '| --- | --- | --- | --- | --- |',
  ...rows.map(r => `| ${r.name} | ${r.need} | ${r.have} | ${r.ready ? '새 그림' : '임시 SVG 유지'} | ${r.miss.join(', ') || '—'} |`),
].join('\n')
console.log(md)
const i = process.argv.indexOf('--md')
if (i > 0) fs.writeFileSync(path.resolve(process.argv[i + 1]), md + '\n')
