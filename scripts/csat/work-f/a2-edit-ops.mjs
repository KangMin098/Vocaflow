// scripts/csat/work-f/a2-edit-ops.mjs
//
// **작업 F · A-2 — 분석 칸 고침 연산과 「같은 문장 두 번」 검사(순수 함수).** a2-new-version · a2-next-version 이 함께 쓴다.
//
// 2026-11-17 독립 검수 결과로 드러난 결함: 검수자의 「고칠 문장 제안」 은 `current` 에 **메모 한 문장만** 적고 `proposed` 에는
// **그 칸의 나머지 내용까지 다시 쓴 글**을 적은 경우가 있었다. a2-new-version 이 이것을 글자 그대로 replace 해서
// 같은 내용이 두 번 들어갔다(H1803G1#20 · H1803G2#30 · H1804G3#30 · H1806G1#40 · H1811G1#40 · H1909G2#35 design_intent).
// 그래서 replace 는 이제 **넣을 글이 칸에 이미 남은 글과 겹치는지** 먼저 본다 — 겹치면 지우기로 바꾸고,
// 고친 뒤에도 같은(또는 거의 같은) 문장이 두 번 남으면 그 사실을 돌려준다.

// ── 필드 경로 ──────────────────────────────────────────────────────
export function parsePath(p) {
  let m
  if ((m = /^choice_analysis\[n=(\d)\]\.(\w+)$/.exec(p))) return { kind: 'choice', n: +m[1], key: m[2] }
  if ((m = /^solve_procedure\[(\d+)\]\.(step|on_fail)$/.exec(p))) return { kind: 'step', i: +m[1], key: m[2] }
  if ((m = /^answer_locus\.(quote|reasoning|sentence_index)$/.exec(p))) return { kind: 'locus', key: m[1] }
  if (['measured_ability', 'design_intent'].includes(p)) return { kind: 'top', key: p }
  if ((m = /^difficulty\.drivers\[(\d+)\]$/.exec(p))) return { kind: 'driver', i: +m[1] }
  if (p.startsWith('hint')) return { kind: 'hint' }
  return null
}
/** 경로가 가리키는 칸들(번호가 0부터인지 1부터인지 검수자마다 달라 solve_procedure 는 같은 key 전부를 후보로) */
export function slots(a, p) {
  const P = parsePath(p)
  if (!P || P.kind === 'hint') return []
  if (P.kind === 'top') return [{ get: () => a[P.key], set: (v) => (a[P.key] = v), path: p }]
  if (P.kind === 'driver') { const d = a.difficulty?.drivers ?? []; return P.i >= 1 && P.i <= d.length ? [{ get: () => d[P.i - 1], set: (v) => (d[P.i - 1] = v), path: p }] : [] }
  if (P.kind === 'locus') return [{ get: () => a.answer_locus?.[P.key], set: (v) => (a.answer_locus[P.key] = v), path: p }]
  if (P.kind === 'choice') {
    const c = (a.choice_analysis ?? []).find((x) => x.n === P.n)
    return c ? [{ get: () => c[P.key], set: (v) => (c[P.key] = v), path: p }] : []
  }
  const sp = a.solve_procedure ?? []
  const order = [P.i - 1, P.i, ...sp.keys()].filter((i, k, arr) => i >= 0 && i < sp.length && arr.indexOf(i) === k)
  return order.map((i) => ({ get: () => sp[i][P.key], set: (v) => (sp[i][P.key] = v), path: `solve_procedure[${i + 1}].${P.key}` }))
}
export const tidy = (s) => String(s).replace(/\s{2,}/g, ' ').replace(/\s+([.,])/g, '$1').trim()

// ── 문장 겹침 ──────────────────────────────────────────────────────
/** 학습자 칸 문장 나누기 — 「다.」 「요.」 「다)」 · 물음표 뒤 공백에서만(영어 인용 안의 마침표에서 자르지 않는다) */
export const sentences = (t) => String(t ?? '').split(/(?<=다\.|요\.|다\)|\?)\s+/).map((s) => s.trim()).filter(Boolean)
const grams = (s) => {
  const t = String(s).replace(/\s+/g, '')
  const g = new Set()
  for (let i = 0; i + 2 <= t.length; i += 1) g.add(t.slice(i, i + 2))
  return g
}
/**
 * 두 글의 글자 두 개씩 겹침(0~1) — 긴 쪽 기준. 짧은 쪽 기준으로 재면 「인용 + 대응」 문장 뒤의
 * 「A↔B, C↔D」 정리 문장처럼 같은 낱말을 다시 쓴 정상 문장까지 같은 문장으로 잡혔다(2026-11-17 6건 오탐).
 */
export function similarity(x, y) {
  const a = grams(x)
  const b = grams(y)
  if (!a.size || !b.size) return 0
  let both = 0
  for (const g of a) if (b.has(g)) both += 1
  return both / Math.max(a.size, b.size)
}
/** 한 칸 안에서 같은(또는 거의 같은) 문장이 두 번 나오는 쌍. 짧은 문장(20자 미만)은 보지 않는다 */
export function duplicateSentences(text, threshold = 0.75) {
  const ss = sentences(text).filter((s) => s.length >= 20)
  const out = []
  for (let i = 0; i < ss.length; i += 1) for (let j = i + 1; j < ss.length; j += 1) {
    const sim = similarity(ss[i], ss[j])
    if (sim >= threshold) out.push({ a: ss[i], b: ss[j], sim: +sim.toFixed(2) })
  }
  return out
}
/** 분석 전체의 학습자 칸마다 겹친 문장 */
export function duplicatesIn(a) {
  const fields = [['measured_ability', a.measured_ability], ['design_intent', a.design_intent], ['answer_locus.reasoning', a.answer_locus?.reasoning]]
  for (const c of a.choice_analysis ?? a.choices ?? []) for (const k of ['why_correct', 'why_tempting', 'how_to_reject']) fields.push([`choice_analysis[n=${c.n}].${k}`, c[k]])
  ;(a.solve_procedure ?? []).forEach((s, i) => { fields.push([`solve_procedure[${i + 1}].step`, s.step]); fields.push([`solve_procedure[${i + 1}].on_fail`, s.on_fail]) })
  return fields.filter(([, t]) => typeof t === 'string').map(([field, t]) => ({ field, pairs: duplicateSentences(t) })).filter((x) => x.pairs.length)
}

/**
 * 한 고침 적용 — 성공하면 기록을 돌려준다.
 * replace 일 때: 넣을 글(text)의 문장 대부분이 지울 글(find) 밖에 이미 있으면(검수자가 칸 나머지를 다시 써 넣은 제안)
 * 겹치는 부분을 두 번 넣지 않도록 **지우기로 바꾼다**(mode: 'replace_as_delete'). 겹치지 않는 문장은 남은 글 앞에 넣는다.
 */
export function applyOp(a, op) {
  for (const sl of slots(a, op.field)) {
    const cur = sl.get()
    if (typeof cur !== 'string' && op.op !== 'set') continue
    if (op.op === 'set') { sl.set(op.text); return { ...op, field: sl.path, applied: true } }
    if (!cur.includes(op.find)) continue
    if (op.op === 'delete' || (op.op === 'replace' && !String(op.text).trim())) {
      sl.set(tidy(cur.replace(op.find, '')))
      return { ...op, field: sl.path, applied: true }
    }
    const rest = cur.replace(op.find, '')
    const restS = sentences(rest)
    const newS = sentences(op.text)
    const already = newS.filter((s) => restS.some((r) => similarity(s, r) >= 0.75))
    if (newS.length && already.length) {
      const fresh = newS.filter((s) => !already.includes(s))
      sl.set(tidy(cur.replace(op.find, fresh.join(' '))))
      return { ...op, field: sl.path, applied: true, mode: fresh.length ? 'replace_partial' : 'replace_as_delete', dropped: already.length }
    }
    sl.set(tidy(cur.replace(op.find, op.text)))
    return { ...op, field: sl.path, applied: true }
  }
  return { ...op, applied: false }
}

// ── 정답 근거 인용의 선지 표지 ─────────────────────────────────────
// 2026-11-17 독립 검수: 「잘린 인용」(밑줄 표지 앞에서 끊긴 quote)을 문장 끝까지 늘렸더니 인용 속에 **정답이 아닌 선지 번호**(①)가 들어가
// 학습자 화면의 근거 강조가 다른 선지를 가리켰다(H2109G2#30 등 7판). 인용에 표지가 들어간다면 그것은 정답의 표지여야 한다.
const CIRC = ['①', '②', '③', '④', '⑤']
const LETTER = ['(a)', '(b)', '(c)', '(d)', '(e)']
export const markersIn = (t) => [...CIRC, ...LETTER].filter((m) => String(t ?? '').includes(m))
export const answerMarkers = (answers) => answers.flatMap((n) => [CIRC[n - 1], LETTER[n - 1]]).filter(Boolean)
/** 선지가 지문 속 밑줄 표지(① · (a))인 유형 — 이 유형에서만 표지 번호가 곧 선지 번호다.
 * 장문 제목(41)처럼 지문의 (a)~(e) 가 **다른 문항(42 어휘)**의 표지인 경우는 해당하지 않는다 */
export const OWN_MARKER_TYPES = new Set(['R-VOCAB', 'R-GRAMMAR', 'X-VOCAB', 'R-REFER', 'X-REFER'])
/** 인용 속 표지가 모두 정답 표지가 아니면 true(표지가 없거나 표지가 선지가 아닌 유형이면 false) */
export function quoteHasForeignMarker(quote, answers, typeId = null) {
  if (typeId && !OWN_MARKER_TYPES.has(typeId)) return false
  const ms = markersIn(quote)
  return ms.length > 0 && !ms.some((m) => answerMarkers(answers).includes(m))
}
/**
 * 정답 표지가 든 문장을 정답 근거 인용으로 고른다 — 학평은 근거 단위(units)에서, 평가원은 지문 문장에서.
 * @returns {{ quote: string, unit: number | null } | null}
 */
export function answerMarkerQuote({ passage, units, answers }) {
  const own = answerMarkers(answers)
  if (Array.isArray(units) && units.length) {
    const u = units.find((x) => own.some((m) => String(x.text).includes(m)))
    if (u) return { quote: String(u.text).trim(), unit: u.n }
  }
  const p = String(passage ?? '')
  const at = own.map((m) => p.indexOf(m)).filter((i) => i >= 0).sort((x, y) => x - y)[0]
  if (at === undefined) return null
  const start = Math.max(p.lastIndexOf('. ', at), p.lastIndexOf('? ', at), p.lastIndexOf('! ', at))
  const rest = p.slice(at)
  const end = rest.search(/[.?!](?=\s|$|["”’])/)
  return { quote: p.slice(start >= 0 ? start + 2 : 0, end >= 0 ? at + end + 1 : p.length).trim(), unit: null }
}
