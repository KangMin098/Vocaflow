// art-src/game/tools/q/mk-i.mjs — 3차 소품(섞임 0): 달팽이·꽃·풀·해·나비·책 언덕
import fs from 'node:fs'
import { ITEMS } from '../prompts.mjs'
const pick = id => { const it = ITEMS.find(x => x.id === id); if (!it) throw new Error(id); return { rel: it.file, text: it.prompt } }
const ids = ['prop-snail', 'prop-flower', 'prop-grass', 'prop-sun', 'prop-butterfly', 'prop-bookmound']
fs.writeFileSync(new URL('./i.json', import.meta.url), JSON.stringify(ids.map(pick)))
console.log(ids)
