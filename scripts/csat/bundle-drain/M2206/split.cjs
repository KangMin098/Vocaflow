// scripts/csat/bundle-drain/M2206/split.cjs — 한 cue 의 // 를 2개 이하로 나눈다(같은 r · t 를 잇는다)
const cnt = (x) => (typeof x === 'string' ? x.split('//').length - 1 : 0)
function splitCue(c) {
  const out = []
  let cur = { ...c, s: [] }, n = 0
  for (const x of c.s) {
    if (typeof x === 'string' && cnt(x) > 2) {
      const parts = x.split('//')
      const head = parts.slice(0, 3).join('//').trim(), tail = parts.slice(3).join('//').trim()
      for (const piece of [head, tail]) {
        if (n + cnt(piece) > 2 && cur.s.length) { out.push(cur); cur = { ...c, s: [] }; n = 0 }
        cur.s.push(piece); n += cnt(piece)
      }
      continue
    }
    if (n + cnt(x) > 2 && cur.s.length) { out.push(cur); cur = { ...c, s: [] }; n = 0 }
    cur.s.push(x); n += cnt(x)
  }
  if (cur.s.length) out.push(cur)
  return out.map((o, i) => (i ? { ...o, p: 300 } : o))
}
const splitFrag = (f) => ({ ...f, cues: f.cues.flatMap(splitCue) })
module.exports = { splitFrag }
