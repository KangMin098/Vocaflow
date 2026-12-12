// scripts/csat/bundle-drain/M2506/lib.cjs — M2506 금표본 작성 도우미(작업용)
// 조각 모양은 items/2026.json 과 같다: open(head · ability) · transform(sentence:k … answer + 유형 한 줄) · lures[n].long(trap · eliminate) / .short(eliminate).
const TK = require('./tk.json')

const en = (t) => ({ en: t })
const cue = (r, t, s, p = 500) => ({ r, t, p, s })

/** 여는 말 — 두 덩이(head · ability), 선택적 멈춤 질문 */
function open(head, ability, pause) {
  const f = { cues: [cue('intro', 'head', head), cue('intro', 'ability', ability)] }
  if (pause) f.pauses = [{ after: 'c1', ask: 'pick-option', prompt: pause[0], options: pause[1], accept: pause[2] ?? 0 }]
  return f
}

/** 근거 → 정답 — steps: [[k, s[]], …] (k 는 문장 번호 또는 'answer'), 끝에 유형 한 줄을 붙인다 */
function transform(type, steps, pick) {
  const cues = steps.map(([k, s], i) => cue('evidence', k === 'answer' ? 'answer' : `sentence:${k}`, s, k === 'answer' ? 900 : 700))
  const last = cues[cues.length - 1]
  if (last.t !== 'answer') throw new Error(`${type}: transform 끝은 answer`)
  last.s = [...last.s, TK[type]]
  const f = { cues }
  if (pick) f.pauses = [{ after: 'c1', ask: 'pick-sentence', prompt: pick[0], accept: pick[1] }]
  return f
}

/** 오답 조각 — n, 강조 문장 k(없으면 null), 긴 판 trap 줄 · eliminate 줄, 짧은 판 */
function lure(n, k, trapS, elimS, shortS) {
  const long = { cues: [] }
  if (k != null) long.cues.push(cue('trap', `sentence:${k}`, trapS, 600))
  else long.cues.push(cue('trap', 'head', trapS, 600))
  long.cues.push(cue('eliminate', `reject:${n}`, elimS, 400))
  return { long, short: { cues: [cue('eliminate', `reject:${n}`, shortS, 400)] } }
}

module.exports = { en, cue, open, transform, lure, TK }
