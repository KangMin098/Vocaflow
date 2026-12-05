// scripts/csat/bundle-drain/M2606/build.cjs — part*.cjs 작성본을 모아 items.out.json(item-v1 꼴)으로 쓴다. 적재는 검사 통과 뒤 따로.
const fs = require('fs')
const path = require('path')
const { finalize } = require('./common.cjs')

const items = {}
for (const f of fs.readdirSync(__dirname).filter((x) => /^part\d+\.cjs$/.test(x)).sort()) Object.assign(items, require(path.join(__dirname, f)))
// 화법 하한 보강(voice.cjs) — 여는 말 첫 조각 교체 · 근거→정답 끝 조각 앞 삽입 · 오답 긴 판 끝에 출제자 조각
const VOICE = require('./voice.cjs')
for (const [id, v] of Object.entries(VOICE)) {
  const L = items[id].lecture
  L.open.cues[0] = { r: 'intro', t: 'head', p: 500, s: v.O }
  L.transform.cues.splice(L.transform.cues.length - 1, 0, { r: 'evidence', t: 'answer', p: 600, s: v.T })
  L.lures[v.L[0]].long.cues.push({ r: 'eliminate', t: `reject:${v.L[0]}`, p: 400, s: v.L[1] })
}
const ordered = Object.fromEntries(Object.entries(finalize(items)).sort((a, b) => Number(a[0].split('#')[1]) - Number(b[0].split('#')[1])))
fs.writeFileSync(path.join(__dirname, 'items.out.json'), JSON.stringify({ exam: 'M2606', spec: 'item-v1', items: ordered }, null, 2) + '\n')
console.log(Object.keys(ordered).length, 'items')
