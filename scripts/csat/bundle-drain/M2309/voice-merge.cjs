// scripts/csat/bundle-drain/M2309/voice-merge.cjs — 화법조 voice-part1..4 를 회차 파일에 합친다(문장 말고 바뀐 게 있으면 옛 문항 유지)
const fs = require('fs')
const path = require('path')
const F = path.resolve(__dirname, '../../../../apps/web/src/lib/csat/items/M2309.json')
const cur = JSON.parse(fs.readFileSync(F, 'utf8'))
// cue 의 s 안 한국어 문자열만 지운 골격(영어 인용 객체·r/t/p/k·근거·정답·장면 자료는 남는다)
function skel(x, inS) {
  if (Array.isArray(x)) return x.filter((v) => !(inS && typeof v === 'string')).map((v) => skel(v, false))
  if (x && typeof x === 'object') {
    const o = {}
    for (const k of Object.keys(x).sort()) o[k] = skel(x[k], k === 's')
    return o
  }
  return x
}
const merged = []
const kept = []
for (let i = 1; i <= 4; i++) {
  const part = JSON.parse(fs.readFileSync(path.join(__dirname, `voice-part${i}.json`), 'utf8'))
  for (const [id, it] of Object.entries(part.items)) {
    const old = cur.items[id]
    if (!old) { kept.push(`${id}(없음)`); continue }
    if (JSON.stringify(skel(old)) !== JSON.stringify(skel(it))) { kept.push(id); continue }
    cur.items[id] = it
    merged.push(id)
  }
}
fs.writeFileSync(F, JSON.stringify(cur, null, 2) + '\n')
console.log(JSON.stringify({ merged, kept }))
