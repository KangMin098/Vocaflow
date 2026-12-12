// scripts/csat/bundle-drain/2019/runs.cjs — 강의 · case_line 의 영어 덩어리 가운데 지문 · 선지에 없는 것을 찍는다(작성 도우미): node runs.cjs 2019#25 ...
const src = require('./input.json')
const st = require('./stage.json')
const norm = (t) => t.toLowerCase().replace(/[’‘]/g, "'").replace(/[“”]/g, '"').replace(/[^a-z0-9'.,\- ]+/g, ' ').replace(/\s+/g, ' ')
for (const id of process.argv.slice(2)) {
  const x = src.items.find((i) => i.id === id)
  const hay = norm([x.sentences.map((s) => s.text).join(' '), ...(x.choices ?? []), x.stem].join(' '))
  const strs = []
  const walk = (v) => {
    if (typeof v === 'string') strs.push(v)
    else if (Array.isArray(v)) v.forEach(walk)
    else if (v && typeof v === 'object') for (const [k, w] of Object.entries(v)) if (k !== 'pauses') walk(w)
  }
  walk(st.items[id].lecture)
  walk(st.items[id].case_line.cue)
  for (const s of strs) {
    for (const m of s.match(/[A-Za-z0-9][A-Za-z0-9'’,.\- ]*[A-Za-z0-9]/g) ?? []) {
      if (!/[A-Za-z]/.test(m)) continue
      const n = norm(m).replace(/[.,]+$/, '').trim()
      if (!hay.includes(n)) console.log(id, '|', m)
    }
  }
}
