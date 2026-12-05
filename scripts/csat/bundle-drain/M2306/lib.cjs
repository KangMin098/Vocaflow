// scripts/csat/bundle-drain/M2306/lib.cjs — M2306 금표본 작성 도우미(작업용 · M2506/lib.cjs 와 같은 조각 모양)
// open(head · ability) · transform(sentence:k … answer + 유형 한 줄) · lures[n].long(trap · eliminate) / .short(eliminate)
const TK = require('./tk.json')
const en = (t) => ({ en: t })
const cue = (r, t, s, p = 500) => ({ r, t, p, s })
function open(head, ability, pause) {
  const f = { cues: [cue('intro', 'head', head), cue('intro', 'ability', ability)] }
  if (pause) f.pauses = [{ after: 'c1', ask: 'pick-option', prompt: pause[0], options: pause[1], accept: pause[2] ?? 0 }]
  return f
}
function transform(type, steps, pick) {
  const cues = steps.map(([k, s]) => cue('evidence', k === 'answer' ? 'answer' : `sentence:${k}`, s, k === 'answer' ? 900 : 700))
  const last = cues[cues.length - 1]
  if (last.t !== 'answer') throw new Error(`${type}: transform 끝은 answer`)
  last.s = [...last.s, TK[type]]
  const f = { cues }
  if (pick) f.pauses = [{ after: 'c1', ask: 'pick-sentence', prompt: pick[0], accept: pick[1] }]
  return f
}
function lure(n, k, trapS, elimS, shortS) {
  const long = { cues: [cue('trap', k != null ? `sentence:${k}` : 'head', trapS, 600), cue('eliminate', `reject:${n}`, elimS, 400)] }
  return { long, short: { cues: [cue('eliminate', `reject:${n}`, shortS, 400)] } }
}
module.exports = { en, cue, open, transform, lure, TK }
