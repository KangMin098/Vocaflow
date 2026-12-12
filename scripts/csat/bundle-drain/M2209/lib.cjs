// scripts/csat/bundle-drain/M2209/lib.cjs — M2209 item-v1 작성 도우미(결속 · 함정 이름은 input.json 에서만 읽는다)
const fs = require('fs')
const path = require('path')

const src = JSON.parse(fs.readFileSync(path.join(__dirname, 'input.json'), 'utf8'))
const bind = Object.fromEntries(src.items.map((i) => [i.id, i]))
const TK = JSON.parse(fs.readFileSync(path.join(__dirname, 'takeaway.json'), 'utf8'))

const en = (t) => ({ en: t })
const C = (r, t, s, p = 500) => ({ r, t, p, s })
const F = (...cues) => ({ cues })
/** 분석 choice_analysis 의 함정 이름 그대로 */
const trap = (id, n) => (bind[id].choice_analysis.find((c) => c.n === n) || {}).trap || ''

/** 여는 말 — 두 조각 */
const open = (head, ability) => F(C('intro', 'head', head), C('intro', 'ability', ability))
/** 근거 → 정답 — 마지막 조각 끝에 유형 한 줄 */
const transform = (id, parts, last) => {
  const cues = parts.map(([t, s]) => C('evidence', t, s, 700))
  cues.push(C('evidence', 'answer', [...last, TK[bind[id].type_id]], 900))
  return F(...cues)
}
/** 오답 — 긴 판(앞 조각 t · 뒤 조각 reject) · 짧은 판 */
const lure = (n, t, a, b, short) => ({
  long: F(C('trap', t || `reject:${n}`, a, 600), C('eliminate', `reject:${n}`, b, 400)),
  short: F(C('eliminate', `reject:${n}`, short, 400)),
})

/** 유형 한 줄의 core(끝 마침표 뺌) — 화법 하한 ④ 용 */
const CORE = Object.fromEntries(Object.entries(TK).map(([k, v]) => [k, v.split('. ')[0] + '.']))

/**
 * 화법 하한(item-check ①~⑥)을 채운다 — 학습자 속말 뒤 「근데 …」(문항마다 다른 문장 d.but), 되묻기 //,
 * 장치 문구(봐 봐 · 됐지 · 뭘 맞춘다 · 출제자가 뭘 노렸어), 유형 한 줄 core 한 번 더.
 */
function voice(id, d) {
  const o = d.open.cues
  const q = o[0].s[0].replace(/「([^」]*)」/g, (m, c) => '「' + c.replace(/[.?!]+(\s)/g, ',$1').replace(/[.?!]+$/, '') + '」')
  o[0].s[0] = `${q} // ${d.but}`
  o[1].s.unshift('봐 봐. //')
  o[1].s.splice(o[1].s.length - 1, 0, '됐지? //')
  const t = d.transform.cues
  t[0].s.unshift('봐 봐. //')
  const last = t[t.length - 1].s
  last.splice(0, 0, `그럼 선지에서 뭘 맞춘다? // ${CORE[bind[id].type_id]}`, '됐지? //')
  const firstLure = Object.keys(d.lures).sort()[0]
  const b2 = d.lures[firstLure].long.cues[1].s
  b2[b2.length - 1] = `출제자가 뭘 노렸어? // ${b2[b2.length - 1]}`
}

function item(id, d) {
  const b = bind[id]
  if (!b) throw new Error(id)
  if (!d.but) throw new Error(`${id} but 없음`)
  if (d.quick) d.transform.cues[d.quick.at ?? 1].s.push(...d.quick.s)
  voice(id, d)
  const tr = d.transform
  if (d.pause) tr.pauses = [{ after: 'c1', ask: 'pick-sentence', prompt: d.pause, accept: d.note.evidence }]
  return {
    type_id: b.type_id,
    ...(d.noStamp ? { noStamp: true } : {}),
    analysis_version: b.bind.version,
    passage_sha: b.bind.passage_sha,
    note: d.note,
    case_line: d.case_line,
    lecture: { spec: 'v2.2', open: d.open, transform: tr, lures: d.lures },
  }
}

module.exports = { en, C, F, trap, open, transform, lure, item, bind }
