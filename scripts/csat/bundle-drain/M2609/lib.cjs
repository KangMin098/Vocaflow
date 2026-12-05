// scripts/csat/bundle-drain/M2609/lib.cjs — M2609 금표본 작성 도우미(작성조 공용)
// 원천: input.json(case-line-export, 읽기 전용). 결속(분석 판본 · 지문 해시 · 유형)은 원천에서만 가져온다.
const fs = require('fs')
const path = require('path')

const src = JSON.parse(fs.readFileSync(path.join(__dirname, 'input.json'), 'utf8'))
const bind = Object.fromEntries(src.items.map((i) => [i.id, i]))

const en = (t) => ({ en: t })
const c = (r, t, s, p = 500) => ({ r, t, p, s })
const F = (...cues) => ({ cues })
/** 오답 조각 — 긴 판: 기대는 문장 → 버리기 / 짧은 판: 한 줄 상기 */
const lure = (spot, n, a, b, short) => ({
  long: F(c('trap', `sentence:${spot}`, a, 600), c('eliminate', `reject:${n}`, b, 400)),
  short: F(c('eliminate', `reject:${n}`, short, 400)),
})
/** 문장 기대 없이 버리기만 하는 오답 조각(선지 안 표현만 다룰 때) */
const lureR = (n, a, b, short) => ({
  long: F(c('trap', `reject:${n}`, a, 600), c('eliminate', `reject:${n}`, b, 400)),
  short: F(c('eliminate', `reject:${n}`, short, 400)),
})
function item(id, body) {
  const s = bind[id]
  if (!s) throw new Error('원천에 없음 ' + id)
  return { type_id: s.type_id, analysis_version: s.bind.version, passage_sha: s.bind.passage_sha, ...body }
}
module.exports = { en, c, F, lure, lureR, item, bind }
