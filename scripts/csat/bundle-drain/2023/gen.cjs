// scripts/csat/bundle-drain/2023/gen.cjs
// 지시 10 · 2023 수능 독해 28문항 item-v1 작성본 생성기.
// 원천: input.json(case-line-export, 읽기 전용 DB export). 내용: part-a~d.cjs. 출력: items.out.json. 적재: merge.cjs.
// 결속(판본 · 지문 해시 · 유형)과 함정 이름은 input.json 에서만 가져온다 — 손으로 적지 않는다.
// 강의 조각 약식: cue 는 [t, ...s] — t 가 숫자면 sentence:k, 'R' 이면 reject:<오답 번호>. 문자열 안 {T} 는 그 오답의 분석 함정 이름.
const fs = require('fs')
const path = require('path')

const DIR = __dirname
const src = JSON.parse(fs.readFileSync(path.join(DIR, 'input.json'), 'utf8'))
const LINES = JSON.parse(fs.readFileSync(path.join(DIR, 'lines.json'), 'utf8'))
const bind = Object.fromEntries(src.items.map((i) => [i.id, i]))

const tOf = (t, n) => (typeof t === 'number' ? `sentence:${t}` : t === 'R' ? `reject:${n}` : t)
const segs = (s, T) => s.map((x) => (typeof x === 'string' ? x.replaceAll('{T}', T ?? '') : x))
function frag(cues, r, n, T) {
  return {
    cues: cues.map(([t, ...s]) => {
      const tt = tOf(t, n)
      const rr = r === 'lure' ? (tt.startsWith('reject') ? 'eliminate' : 'trap') : r
      return { r: rr, t: tt, p: rr === 'trap' ? 600 : 500, s: segs(s, T) }
    }),
  }
}

const VOICE = require('./voice.cjs')
function build(id, o0) {
  const b = bind[id]
  const o = voiced(id, o0, b)
  if (!b) throw new Error(`원천에 없음 ${id}`)
  const line = LINES[b.type_id]
  const tr = o.tr.map((c) => [...c])
  tr[tr.length - 1].push(line)
  const lures = {}
  for (const [n, l] of Object.entries(o.lures)) {
    const T = (b.choice_analysis ?? []).find((c) => String(c.n) === n)?.trap
    if (!o.noStamp && !T) throw new Error(`${id} 오답 ${n} 함정 이름 없음 — noStamp 확인`)
    lures[n] = { long: frag(l.long, 'lure', n, T), short: frag([['R', ...l.short]], 'lure', n, T) }
  }
  const note = { ...o.note }
  note.lureSpots = {}
  note.lureHow = {}
  note.pairs = { answer: o.note.pairs.answer, lures: {} }
  for (const [n, spots, how, ...prs] of o.lureNote) {
    note.lureSpots[n] = spots
    note.lureHow[n] = how
    note.pairs.lures[n] = prs.map(([from, to, k, kind, keep]) => ({ from, to, k, kind, keep }))
  }
  return {
    type_id: b.type_id,
    analysis_version: b.bind.version,
    passage_sha: b.bind.passage_sha,
    ...(o.noStamp ? { noStamp: true } : {}),
    note,
    case_line: o.case_line,
    lecture: { spec: 'v2.2', open: frag(o.open, 'intro'), transform: frag(tr, 'evidence'), lures },
  }
}

function voiced(id, o, b) {
  const v = VOICE[id]
  if (!v) return o
  const core = LINES[b.type_id].split('.')[0]
  const open = o.open.map((c) => [...c])
  open[0] = [open[0][0], v.i, ...open[0].slice(o.keepHead ? 1 : 2)]
  open[open.length - 1].push(...v.o)
  const tr = o.tr.map((c) => [...c])
  tr[0] = [tr[0][0], core + '.', ...v.t, ...tr[0].slice(1)]
  const lures = { ...o.lures }
  const [n, line] = v.l
  if (lures[n]) {
    const long = lures[n].long.map((c) => [...c])
    long[long.length - 1].push(line)
    lures[n] = { ...lures[n], long }
  }
  return { ...o, open, tr, lures }
}

const parts = ['part-a.cjs', 'part-b.cjs', 'part-c.cjs', 'part-d.cjs'].filter((f) => fs.existsSync(path.join(DIR, f)))
const items = {}
for (const f of parts) for (const [id, o] of Object.entries(require(path.join(DIR, f)))) items[id] = build(id, o)
const excluded = fs.existsSync(path.join(DIR, 'excluded.json')) ? JSON.parse(fs.readFileSync(path.join(DIR, 'excluded.json'), 'utf8')) : { items: [] }
for (const e of excluded.items ?? []) delete items[e.id]
fs.writeFileSync(path.join(DIR, 'items.out.json'), JSON.stringify({ exam: '2023', spec: 'item-v1', items }, null, 2) + '\n')
console.log('작성', Object.keys(items).length)
