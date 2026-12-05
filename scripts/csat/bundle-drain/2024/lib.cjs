// scripts/csat/bundle-drain/2024/lib.cjs
// 2024 수능 item-v1 작성 도우미 — 결속(판본 · 지문 해시 · 유형)은 src/input.json(case-line-export, 읽기 전용)에서만 온다.
const fs = require('fs')
const path = require('path')

const src = JSON.parse(fs.readFileSync(path.join(__dirname, 'src', 'input.json'), 'utf8'))
const VOICE = require('./voice.cjs')
const bind = Object.fromEntries(src.items.map((i) => [i.id, i]))

const en = (t) => ({ en: t })
const cue = (r, t, s, p = 500) => ({ r, t, p, s })
const roleOf = (t) => (t.startsWith('reject') ? 'eliminate' : 'trap')

/**
 * d = { note, top?, noStamp?, cl: [cue, evidence[], quotes[]], open: [s1[], s2[]], openPause, tr: [[t, s[]], …], trPause, lures: { n: [[[t, s[]], …], [t, s[]]] } }
 */
function mk(id, d) {
  const b = bind[id]
  if (!b) throw new Error(`원천에 없음 ${id}`)
  const core = CORES[b.type_id]
  if (!core || !VOICE[id]) throw new Error(`화법 재료 없음 ${id}`)
  d = { ...d, open: [[`「${VOICE[id]}」 근데 아니야. // 왜? // 봐 봐. // 됐지?`, ...d.open[0]], d.open[1]], tr: d.tr.map(([t, s], i) => (i === 0 ? [t, [`${core} // 왜? // 봐 봐. // 그렇지.`, ...s]] : [t, s])), lures: Object.fromEntries(Object.entries(d.lures).map(([n, [long, short]], i) => [n, [i === 0 ? long.map(([t, s], j) => (j === 0 ? [t, ['출제자가 여기 판 자리야. // 봐 봐.', ...s]] : [t, s])) : long, short]])) }
  const it = {
    type_id: b.type_id,
    ...(d.noStamp ? { noStamp: true } : {}),
    analysis_version: b.bind.version,
    passage_sha: b.bind.passage_sha,
    note: d.note,
    ...(d.top ?? {}),
    case_line: { cue: d.cl[0], evidence: d.cl[1], quotes: d.cl[2] },
    lecture: {
      spec: 'v2.2',
      open: {
        cues: [cue('intro', 'head', d.open[0]), cue('intro', 'ability', d.open[1])],
        pauses: [{ after: 'c1', ask: 'pick-option', ...d.openPause }],
      },
      transform: {
        cues: d.tr.map(([t, s], i) => cue('evidence', t, s, t === 'answer' ? 900 : i === 0 ? 700 : 600)),
        pauses: [{ after: 'c1', ask: 'pick-sentence', ...d.trPause }],
      },
      lures: Object.fromEntries(
        Object.entries(d.lures).map(([n, [long, short]]) => [
          n,
          {
            long: { cues: long.map(([t, s]) => cue(roleOf(t), t, s, roleOf(t) === 'trap' ? 600 : 400)) },
            short: { cues: [cue('eliminate', short[0] ?? `reject:${n}`, short[1], 400)] },
          },
        ]),
      ),
    },
  }
  return [id, it]
}

const CORES = JSON.parse(fs.readFileSync(path.join(__dirname, 'cores.json'), 'utf8'))
module.exports = { en, mk, bind }
