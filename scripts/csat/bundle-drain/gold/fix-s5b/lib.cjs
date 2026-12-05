// 금표본 §5 재심사(s5b) 보정 — 조각 s 배열만 바꾼다(t · typeScene 보존)
const fs = require('fs')
const P = 'apps/web/src/lib/csat/items/'
const cache = {}
function file(ex) {
  if (!cache[ex]) cache[ex] = JSON.parse(fs.readFileSync(P + ex + '.json', 'utf8'))
  return cache[ex]
}
function item(id) {
  return file(id.split('#')[0]).items[id]
}
/** part: 'open' | 'transform' | 'L<k>long' | 'L<k>short' */
function set(id, part, i, s) {
  const lec = item(id).lecture
  let c
  if (part === 'open' || part === 'transform') c = lec[part]
  else {
    const m = part.match(/^L(\d)(long|short)$/)
    c = lec.lures[m[1]][m[2]]
  }
  if (!c.cues[i]) throw new Error(`${id} ${part} ${i} 없음`)
  c.cues[i].s = s
}
function save() {
  for (const [ex, d] of Object.entries(cache)) fs.writeFileSync(P + ex + '.json', JSON.stringify(d, null, 2) + '\n')
}
const en = (x) => ({ en: x })
module.exports = { set, save, en, item }
