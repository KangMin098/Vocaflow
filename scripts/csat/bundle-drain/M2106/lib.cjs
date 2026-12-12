// scripts/csat/bundle-drain/M2106/lib.cjs — M2106 item-v1 작성 도우미(결속 · 함정 이름 · 유형 한 줄은 input.json 에서만 읽는다)
// 문자열 약속: '>…' = 영어 인용 {en} · '=k' = 문장 k 로 옮겨 가리킴 {to} · '@T' = 그 오답의 분석 함정 이름 그대로
const fs = require('fs')
const path = require('path')

const src = JSON.parse(fs.readFileSync(path.join(__dirname, 'input.json'), 'utf8'))
const bind = Object.fromEntries(src.items.map((i) => [i.id, i]))

const seg = (x, trap) => {
  if (typeof x !== 'string') return x
  if (x.startsWith('>')) return { en: x.slice(1) }
  if (/^=\d+$/.test(x)) return { to: `sentence:${x.slice(1)}` }
  return trap != null ? x.split('@T').join(trap) : x
}
const cue = (r, t, s, p, trap) => ({ r, t, p, s: s.map((x) => seg(x, trap)) })

/**
 * d: { ev, sup?, accept?, acceptWhy?, spots, how, pairs, cue, cueEv, quotes, open:[[t, s]...], tr:[[t, s]...],
 *      pause?: [prompt, accept[]], openPause?, lures: { n: { at, a, b, short } } }
 * transform 마지막 조각 끝에 유형 한 줄(core + method)을 글자 그대로 붙인다.
 */
function item(id, d) {
  const b = bind[id]
  if (!b) throw new Error(id)
  const tk = `${b.takeaway.core} ${b.takeaway.method}`
  const trapOf = (n) => (b.choice_analysis.find((c) => String(c.n) === String(n)) || {}).trap || ''
  const open = { cues: d.open.map(([t, s], i) => cue('intro', t, s, 500)) }
  if (d.openPause) open.pauses = [{ after: 'c1', ask: 'pick-option', prompt: d.openPause[0], options: d.openPause[1], accept: d.openPause[2] }]
  const trc = d.tr.map(([t, s], i) => cue('evidence', t, s, i === d.tr.length - 1 ? 900 : 650))
  trc[trc.length - 1].s.push(tk)
  const transform = { cues: trc }
  if (d.pause) transform.pauses = [{ after: 'c1', ask: 'pick-sentence', prompt: d.pause[0], accept: d.pause[1] }]
  const lures = {}
  for (const [n, l] of Object.entries(d.lures)) {
    const T = trapOf(n)
    lures[n] = {
      long: { cues: [cue('trap', l.at != null ? `sentence:${l.at}` : `reject:${n}`, l.a, 600, T), cue('eliminate', `reject:${n}`, l.b, 400, T)] },
      short: { cues: [cue('eliminate', `reject:${n}`, l.short, 400, T)] },
    }
  }
  const note = {
    ...(d.speechAct ? { speechAct: d.speechAct } : {}),
    evidence: d.ev,
    ...(d.sup ? { support: d.sup } : {}),
    lureSpots: d.spots,
    lureHow: d.how,
    pairs: d.pairs,
    ...(d.accept ? { accept_evidence: d.accept, accept_why: d.acceptWhy } : {}),
  }
  return {
    type_id: b.type_id,
    ...(d.noStamp ? { noStamp: true } : {}),
    analysis_version: b.bind.version,
    passage_sha: b.bind.passage_sha,
    note,
    case_line: { cue: d.cue, evidence: d.cueEv, quotes: d.quotes },
    lecture: { spec: 'v2.2', open, transform, lures },
  }
}
const P = (from, to, k) => ({ from, to, k })
const L = (from, to, k, kind, keep) => [{ from, to, k, kind, keep }]

module.exports = { item, P, L, bind }
