// scripts/csat/bundle-drain/2022/lib.cjs
// 2022 수능 item-v1 작성 도우미 — 결속(판본 · 지문 해시 · 유형)은 input.json(case-line-export, 읽기 전용)에서 가져온다.
const fs = require('fs')
const path = require('path')

const src = JSON.parse(fs.readFileSync(path.join(__dirname, 'input.json'), 'utf8'))
const bind = Object.fromEntries(src.items.map((i) => [i.id, i]))
const TK = JSON.parse(fs.readFileSync(path.join(__dirname, 'lines.json'), 'utf8'))
/** 화법 하한(item-check ①~⑥) 보강 — 문항마다 여는 말 · 근거→정답 앞머리 · 오답 긴 판 한 줄(aug.cjs) */
const AUG = require('./aug.cjs')
const coreOf = (line) => line.slice(0, line.indexOf('. ') + 1)
/** item-check 의 길이 추정(speakable RATE)을 따라 한 조각 초를 어림한다 — 보강 뒤 상한을 넘으면 원래 문장을 덜어 내는 데 쓴다 */
const segSec = (x) => {
  if (typeof x !== 'string') { const t = 'en' in x ? x.en : x.to; return 'en' in x ? t.split(/\s+/).length / 2.6 + 0.3 : (t.match(/[가-힣0-9]/g) ?? []).length / 4 }
  const t = x.split('//').join(' ')
  return (t.match(/[가-힣0-9]/g) ?? []).length / 4 + 2 * (t.match(/[A-Za-z]+/g) ?? []).length / 4 + (t.match(/[^.?!]+[.?!]*/g) ?? []).length * 0.3 + (x.split('//').length - 1) * 0.5
}
const fragSec = (cues) => cues.reduce((n, c) => n + c.p / 1000 + c.s.reduce((m, x) => m + segSec(x), 0), 0)
/** 상한을 넘으면 지울 수 있는 자리(cue 번호 · 그 안 최소 개수)에서 끝 문장부터 덜어 낸다 */
function trim(cues, max, spots) {
  for (const [ci, keep] of spots) while (fragSec(cues) > max && cues[ci].s.length > keep && typeof cues[ci].s[cues[ci].s.length - 1] === 'string') cues[ci].s.pop()
}

const en = (t) => ({ en: t })
const C = (r, t, s, p = 500) => ({ r, t, p, s })

/**
 * o.open: [headSegs, abilitySegs] · o.tr: [[target, segs], ...] (끝에 유형 한 줄을 붙인다) · o.trAsk: [prompt, k[]]
 * o.lures[n]: [k, trapSegs, rejectSegs, shortSegs]
 */
function item(id, o) {
  const b = bind[id]
  if (!b) throw new Error('원천 없음 ' + id)
  const line = TK[b.type_id]
  const aug = AUG[id]
  if (!aug) throw new Error('aug 없음 ' + id)
  const tr = o.tr.map(([t, s]) => C('evidence', t, s, t === 'answer' ? 900 : 700))
  tr[0].s.unshift(aug.t[0], aug.t[1], `${aug.t[2]} // ${coreOf(line)}`)
  tr[tr.length - 1].s.push(line)
  const lures = {}
  const lureSpots = { ...(o.note.lureSpots ?? {}) }
  for (let [n, [k, trap, rej, short]] of Object.entries(o.lures)) {
    if (!lureSpots[n]) lureSpots[n] = [k]
    else if (!lureSpots[n].includes(k)) lureSpots[n] = [...lureSpots[n], k]
    if (String(aug.l[0]) === n) rej = [...rej, aug.l[1]]
    lures[n] = {
      long: { cues: [C('trap', `sentence:${k}`, trap, 600), C('eliminate', `reject:${n}`, rej, 400)] },
      short: { cues: [C('eliminate', `reject:${n}`, short, 400)] },
    }
  }
  // 근거→정답: 첫 cue(보강 + 근거) · 끝 cue(유형 한 줄)는 두고 가운데 cue 끝 문장부터 덜어 낸다
  trim(tr, 70, tr.slice(1, -1).map((c, i) => [i + 1, Math.max(1, c.s.filter((x) => typeof x !== 'string').length * 2)]))
  const transform = { cues: tr }
  if (o.trAsk) transform.pauses = [{ after: 'c1', ask: 'pick-sentence', prompt: o.trAsk[0], accept: o.trAsk[1] }]
  return {
    type_id: b.type_id,
    ...(o.noStamp ? { noStamp: true } : {}),
    analysis_version: b.bind.version,
    passage_sha: b.bind.passage_sha,
    note: { ...o.note, lureSpots },
    case_line: o.case_line,
    lecture: {
      spec: 'v2.2',
      open: (() => { const cues = [C('intro', 'head', [...aug.o, ...o.open[0]]), C('intro', 'ability', [...o.open[1]])]; trim(cues, 43, [[1, 1], [0, aug.o.length + 1]]); return { cues } })(),
      transform,
      lures,
    },
  }
}

module.exports = { en, item, bind }
