// art-src/game/tools/q/mk-h.mjs — 2차 남은 그림 대기열(탭별). 실패 그림은 다음 시도 번호(.rN)로 저장.
import fs from 'node:fs'
import { ITEMS } from '../prompts.mjs'
const pick = (id, rel) => { const it = ITEMS.find(x => x.id === id); if (!it) throw new Error(id); return { rel: rel ?? it.file, text: it.prompt } }
const Q = {
  'h-pip': ['pip-pose-listen', 'pip-pose-cheer', 'pip-pose-walk-a', 'pip-eyes-closed', 'pip-mouth-o', 'pip-mouth-a', 'pip-mouth-e'].map(id => pick(id)),
  'h-sea': [pick('map-island-2'), pick('map-island-5'), pick('map-island-open-sea', 'C/map-island-open-sea.r2.png'), pick('map-cloud-c')],
  'h-home': [pick('home1-front'), pick('home-piphouse'), pick('home-bookstand'), pick('home-playground', 'E/home-playground.r2.png')],
  'h-stage': [pick('stage-line-island1'), pick('stage-pond-island1'), pick('stage-cave-island1')],
}
for (const [k, v] of Object.entries(Q)) fs.writeFileSync(new URL(`./${k}.json`, import.meta.url), JSON.stringify(v))
console.log(Object.fromEntries(Object.entries(Q).map(([k, v]) => [k, v.map(x => x.rel)])))
