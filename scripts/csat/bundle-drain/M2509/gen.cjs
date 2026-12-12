// scripts/csat/bundle-drain/M2509/gen.cjs
// 2025-09 모의평가(M2509) 독해 28문항 item-v1 작성본 — 원천 input.json(case-line-export, 읽기 전용).
// 조각: p1~p4.cjs. 출력: items.out.json · 적재 대상 apps/web/src/lib/csat/items/M2509.json(검사 통과분만, check.cjs 가 옮김).
// transform 끝에는 그 유형의 takeaway 한 줄(core + method)을 붙인다.
const fs = require('fs')
const path = require('path')

const DIR = __dirname
const src = JSON.parse(fs.readFileSync(path.join(DIR, 'input.json'), 'utf8'))
const bind = Object.fromEntries(src.items.map((i) => [i.id, i]))
const parts = ['p1', 'p2', 'p3', 'p4'].filter((p) => fs.existsSync(path.join(DIR, p + '.cjs'))).map((p) => require('./' + p + '.cjs'))

const items = {}
for (const part of parts)
  for (const [id, it] of Object.entries(part)) {
    const s = bind[id]
    const line = `${s.takeaway.core} ${s.takeaway.method}`
    const tr = it.lecture.transform.cues
    tr[tr.length - 1].s.push(line)
    items[id] = {
      type_id: s.type_id,
      analysis_version: s.bind.version,
      passage_sha: s.bind.passage_sha,
      ...(it.noStamp ? { noStamp: true } : {}),
      note: it.note,
      case_line: it.case_line,
      lecture: { spec: 'v2.2', ...it.lecture },
    }
  }
const ordered = Object.fromEntries(Object.keys(items).sort((a, b) => Number(a.split('#')[1]) - Number(b.split('#')[1])).map((k) => [k, items[k]]))
fs.writeFileSync(path.join(DIR, 'items.out.json'), JSON.stringify({ exam: 'M2509', spec: 'item-v1', items: ordered }, null, 2) + '\n')
console.log('작성', Object.keys(ordered).length)
