// art-src/game/tools/q/mk-r3.mjs — 3차 §2·§3·§4: 평면 조각 대신 종이 소품, 바다 늘 움직임(갈매기·게), 영어 나무 시트·나무 아래 집 시트
import fs from 'node:fs'
import { ITEMS, TREE_SHEET, HOUSE_SHEET } from '../prompts.mjs'
const ids = ['prop-rainbow', 'prop-tag', 'prop-ring', 'prop-ribbon', 'prop-gull', 'prop-crab', 'prop-fruit', 'prop-bookblank']
const q = ids.map((id) => { const it = ITEMS.find((x) => x.id === id); if (!it) throw new Error(id); return { rel: it.file, text: it.prompt } })
q.push({ rel: 'R3/tree-sheet.png', text: TREE_SHEET }, { rel: 'R3/house-sheet.png', text: HOUSE_SHEET })
fs.writeFileSync(new URL('./r3.json', import.meta.url), JSON.stringify(q))
console.log(q.map((x) => x.rel))
