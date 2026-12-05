// scripts/csat/bundle-drain/fast/lib.cjs — 빠른 노선(도장 없는 noStamp item-v1) 공용 도우미
// emit(exam, items): fast/<exam>/items.out.json 을 쓴다. 결속(판본 · 지문 해시)은 input.json 에서 그대로 옮긴다.
// merge(exam, ids): 통과한 문항만 apps/web/src/lib/csat/items/<exam>.json 에 더한다(기존 문항 보존 · 재실행 안전).
const fs = require('fs')
const path = require('path')

const en = (t) => ({ en: t })
const cue = (r, t, s, p = 500) => ({ r, t, p, s })
const frag = (...cues) => ({ cues })
const src = (exam) => JSON.parse(fs.readFileSync(path.join(__dirname, exam, 'input.json'), 'utf8'))
const line = (exam, id) => {
  const t = src(exam).items.find((i) => i.id === id).takeaway
  return `${t.core} ${t.method}`
}
function emit(exam, items) {
  const bind = Object.fromEntries(src(exam).items.map((i) => [i.id, i]))
  const out = { exam, spec: 'item-v1', items: {} }
  for (const [id, it] of Object.entries(items)) {
    const b = bind[id]
    if (!b) throw new Error(`원천에 ${id} 없음`)
    const { type_id, ...rest } = it
    out.items[id] = { type_id, noStamp: true, analysis_version: b.bind.version, passage_sha: b.bind.passage_sha, ...rest }
  }
  fs.writeFileSync(path.join(__dirname, exam, 'items.out.json'), JSON.stringify(out, null, 2) + '\n')
  return out
}
function merge(exam, ids) {
  const out = JSON.parse(fs.readFileSync(path.join(__dirname, exam, 'items.out.json'), 'utf8'))
  const f = path.resolve(__dirname, '../../../../apps/web/src/lib/csat/items', `${exam}.json`)
  const cur = fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : { exam, spec: 'item-v1', items: {} }
  for (const id of ids) {
    if (cur.items[id] && !cur.items[id].noStamp) throw new Error(`${id} 기존 문항 — 건드리지 않음`)
    cur.items[id] = out.items[id]
  }
  fs.writeFileSync(f, JSON.stringify(cur, null, 2) + '\n')
}
module.exports = { en, cue, frag, line, emit, merge }
