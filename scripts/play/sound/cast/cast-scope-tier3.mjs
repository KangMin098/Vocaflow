// scripts/play/sound/cast/cast-scope-tier3.mjs
// 37차 21:20 조율 ③ — 판정이 없는 채 선생님 · 섬 1~3 이 끝나 섬 6 이야기꾼(ballad · tier3)으로 간다. 목록만(읽기만).
//   섬 6 이야기 낭독 = r37 지도 n6 의 줄(키 narr/<책>/<문장>-clear) + 만나는 장면 첫 말 hello-g3(§102).
// 실행: node scripts/play/sound/cast/cast-scope-tier3.mjs <out.json>
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
const HERE = path.dirname(fileURLToPath(import.meta.url))
const m = JSON.parse(fs.readFileSync(path.resolve(HERE, '../r37/map/map-n6.json'), 'utf8'))
const rows = m.entries.map((e) => ({ key: e.key, app_paths: e.app_paths, text: e.text, kind: 'narration', role: 'tier3', island: 6, book: e.key.split('/')[1], group: 'n6' }))
rows.push({ key: 'cast/hello-g3', app_paths: ['/kids/media/cast/hello-g3.wav'], text: 'Come and read with us!', kind: 'sentence', role: 'tier3', island: 6, group: 'hello' })
fs.writeFileSync(process.argv[2], JSON.stringify({ made: '2026-12-28 37차 21:20 ③ 섬 6', rows }, null, 1) + '\n')
console.log(rows.length, new Set(rows.map((r) => r.book)).size)
