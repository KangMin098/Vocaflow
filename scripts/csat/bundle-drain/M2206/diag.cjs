// scripts/csat/bundle-drain/M2206/diag.cjs — 내용 낱말 없는 되묻기 목록(검사기 ㉡ 재현)
const out = require('./items.out.json'), src = require('./input.json')
const S = Object.fromEntries(src.items.map((i) => [i.id, i]))
const EN_STOP = new Set('the a an of to in on for and or but with by from as at is are was were be been being that this these those it its their they them he she his her we our you your not no can could will would should may might must do does did have has had which who whom what when where how than then so such into about more most less very also only just'.split(' '))
const TAG_STOP = new Set(['왜','봐','봐요','됐지','됐죠','됐어','됐어요','그렇지','그렇죠','그래','그래요','다음','문장','문장은','이거','이게','그거','그게','뭐','뭐야','뭐죠','뭘까','맞지','맞죠','맞아','맞아요','아니','아니야','아니죠','근데','그럼','여러분','이제','여기','거기','어디','이건','그건','정답','선지','지문','번째'])
const KO_TAIL = /(?:으로는|으로|에서|에게|까지|부터|처럼|보다|이라는|라는|이에요|예요|이다|하다|한다|했다|된다|되는|하는|하고|이고|에는|이야|과|와|은|는|이|가|을|를|의|에|도|만|로|요|죠|야|지)$/
const words = (s) => s.toLowerCase().replace(/[^a-z0-9' ]/g, ' ').split(/\s+/).filter(Boolean)
const ct = (s) => [...words(s).filter((w) => w.length >= 2 && !EN_STOP.has(w)), ...(s.match(/[가-힣]+/g) ?? []).map((w) => w.replace(KO_TAIL, '')).filter((w) => w.length >= 2 && !TAG_STOP.has(w))]
const ch = (c) => (Array.isArray(c) ? c.map((x) => (typeof x === 'string' ? x : JSON.stringify(x))) : [])
const hit = (w, h) => h.some((x) => w === x || (Math.min(w.length, x.length) >= 2 && (x.startsWith(w) || w.startsWith(x))))
const segText = (x) => typeof x === 'string' ? x : null
function pairs(f) { const ss = f.cues.flatMap((c) => c.s.filter((x) => typeof x === 'string')); const o = []
  ss.forEach((s, i) => { const p = s.split('//').map((x) => x.trim()); for (let j = 0; j + 1 < p.length; j++) o.push({ q: p[j], a: p[j + 1] })
    if (/\?\s*$/.test(s) && i + 1 < ss.length && !/\?\s*$/.test(ss[i + 1])) o.push({ q: p.at(-1), a: ss[i + 1].split('//')[0].trim() }) }); return o }
const only = process.argv[2]
for (const [id, it] of Object.entries(out.items)) {
  if (only && !id.endsWith(only)) continue
  const s = S[id], t = [it.case_line.cue, ...it.case_line.quotes, ...Object.values(it.note.lureHow ?? {})]
  for (const p of [...(it.note.pairs?.answer ?? []), ...Object.values(it.note.pairs?.lures ?? {}).flat()]) t.push(p.from, p.to, p.k)
  t.push(...s.sentences.map((x) => x.text), ...ch(s.choices), s.stem ?? '')
  const hay = [...new Set(t.flatMap(ct))]
  for (const k of ['open', 'transform']) { const ps = pairs(it.lecture[k]); const e = ps.filter((p) => !ct(p.q + ' ' + p.a).some((w) => hit(w, hay)))
    console.log(id, k, 'ok', ps.length - e.length, 'empty', e.map((p) => p.q + ' → ' + p.a).join(' | ')) }
}
