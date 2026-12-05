// scripts/csat/bundle-drain/M2206/common.cjs — M2206 작성 도우미(원천 input.json 읽기 전용 · 가공 없음)
const fs = require('fs')
const path = require('path')
const { splitFrag } = require('./split.cjs')

const src = JSON.parse(fs.readFileSync(path.join(__dirname, 'input.json'), 'utf8'))
const bind = Object.fromEntries(src.items.map((i) => [i.id, i]))
const en = (t) => ({ en: t })
const NUM = ['', '일', '이', '삼', '사', '오']

/**
 * 짧은 꼴 → item-v1.
 * o = { note, cl:[cue, evidence, quotes], O:[cue segs…], OP?:pauses, T:[[t, segs]…], TP?:pauses,
 *       L:{ n:{ k?:문장, long:[segs1, segs2], short:segs } }, noStamp? }
 * transform 끝에 유형 한 줄(takeaway line)을 붙인다.
 */
function item(id, o) {
  const b = bind[id]
  const line = `${b.takeaway.core} ${b.takeaway.method}`
  const open = { cues: o.O.map((s, i) => ({ r: 'intro', t: i === 0 ? 'head' : 'ability', p: 500, s })) }
  if (o.OP) open.pauses = o.OP
  const tcues = o.T.map(([t, s]) => ({ r: 'evidence', t, p: t === 'answer' ? 800 : 600, s: [...s] }))
  tcues[tcues.length - 1].s.push(line)
  const transform = { cues: tcues }
  if (o.TP) transform.pauses = o.TP
  const lures = {}
  for (const [n, l] of Object.entries(o.L)) {
    lures[n] = {
      long: {
        cues: [
          { r: 'trap', t: l.k != null ? `sentence:${l.k}` : `reject:${n}`, p: 600, s: l.long[0] },
          { r: 'eliminate', t: `reject:${n}`, p: 400, s: l.long[1] },
        ],
      },
      short: { cues: [{ r: 'eliminate', t: `reject:${n}`, p: 400, s: l.short }] },
    }
  }
  return {
    type_id: b.type_id,
    analysis_version: b.bind.version,
    passage_sha: b.bind.passage_sha,
    ...(o.noStamp ? { noStamp: true } : {}),
    note: o.note,
    case_line: { cue: o.cl[0], evidence: o.cl[1], quotes: o.cl[2] ?? [] },
    lecture: { spec: 'v2.2', open: splitFrag(open), transform: splitFrag(transform), lures: Object.fromEntries(Object.entries(lures).map(([n, l]) => [n, { long: splitFrag(l.long), short: splitFrag(l.short) }])) },
  }
}
const pick = (accept, prompt) => [{ after: 'c1', ask: 'pick-sentence', prompt, accept }]

module.exports = { src, bind, en, item, pick, NUM }
