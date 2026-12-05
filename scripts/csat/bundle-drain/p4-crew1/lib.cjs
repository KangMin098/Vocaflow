// scripts/csat/bundle-drain/p4-crew1/lib.cjs — 묶음조 1 작성 도우미(조각 DSL)
const fs = require('fs')
const path = require('path')
const BUNDLES = path.resolve(__dirname, '../../../../apps/web/src/lib/csat/bundles')
/** 큐: r 역할 · t 타깃 · s 문장들 (영어는 {en}) */
const c = (r, t, ...s) => ({ r, t, p: { intro: 500, evidence: 700, trap: 600, eliminate: 400, wrapup: 700 }[r] ?? 500, s })
const en = (x) => ({ en: x })
const to = (x) => ({ to: x })
function write(id, def, lecture) {
  fs.writeFileSync(path.join(BUNDLES, `${id}.json`), JSON.stringify(def, null, 2) + '\n')
  fs.writeFileSync(path.join(BUNDLES, `${id}.lecture.json`), JSON.stringify(lecture, null, 2) + '\n')
  console.log('wrote', id)
}
module.exports = { c, en, to, write }
