// scripts/csat/bundle-drain/2014A/lib.cjs
// 2014A 수능 item-v1 작성 도우미 — 결속(판본 · 지문 해시 · 유형)은 input.json(case-line-export, 읽기 전용)에서 가져온다.
// 화법 하한 숫자를 맞추는 보강은 하지 않는다(INBOX 20:20 ③). 유형 한 줄만 transform 끝에 붙인다.
const fs = require('fs')
const path = require('path')

const src = JSON.parse(fs.readFileSync(path.join(__dirname, 'input.json'), 'utf8'))
const bind = Object.fromEntries(src.items.map((i) => [i.id, i]))
const LINES = JSON.parse(fs.readFileSync(path.join(__dirname, 'lines.json'), 'utf8'))

const en = (t) => ({ en: t })
const to = (t) => ({ to: t })
const C = (r, t, s, p = 500) => ({ r, t, p, s })

/**
 * o.open: [headSegs, abilitySegs] · o.openAsk: {prompt, options, accept} · o.tr: [[target, segs], ...] (끝 cue 에 유형 한 줄) · o.trAsk: [prompt, k[]]
 * o.lures[n]: [k, trapSegs, rejectSegs, shortSegs]
 */
function item(id, o) {
  const b = bind[id]
  if (!b) throw new Error('원천 없음 ' + id)
  const line = LINES[b.type_id]
  const tr = o.tr.map(([t, s]) => C('evidence', t, [...s], t === 'answer' ? 900 : 700))
  tr[tr.length - 1].s.push(line)
  const lures = {}
  const lureSpots = { ...(o.note.lureSpots ?? {}) }
  for (const [n, [k, trap, rej, short]] of Object.entries(o.lures)) {
    if (!lureSpots[n]) lureSpots[n] = [k]
    else if (!lureSpots[n].includes(k)) lureSpots[n] = [...lureSpots[n], k]
    lures[n] = {
      long: { cues: [C('trap', `sentence:${k}`, trap, 600), C('eliminate', `reject:${n}`, rej, 400)] },
      short: { cues: [C('eliminate', `reject:${n}`, short, 400)] },
    }
  }
  const open = { cues: [C('intro', 'head', o.open[0]), C('intro', 'ability', o.open[1])] }
  if (o.openAsk) open.pauses = [{ after: 'c1', ask: 'pick-option', ...o.openAsk }]
  const transform = { cues: tr }
  if (o.trAsk) transform.pauses = [{ after: 'c1', ask: 'pick-sentence', prompt: o.trAsk[0], accept: o.trAsk[1] }]
  return {
    type_id: b.type_id,
    ...(o.noStamp ? { noStamp: true } : {}),
    analysis_version: b.bind.version,
    passage_sha: b.bind.passage_sha,
    note: { ...o.note, lureSpots },
    case_line: o.case_line,
    lecture: { spec: 'v2.2', open, transform, lures },
  }
}

module.exports = { en, to, item, bind }
