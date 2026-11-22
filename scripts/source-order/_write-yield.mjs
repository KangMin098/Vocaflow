// scripts/source-order/_write-yield.mjs
//
// 집필량 실측(지시판 02:16) — 순수 함수만. 입력 = write-yield.input.json(band_rounds · k1_rounds · 출처 행마다).
// 한 권(16문항)에 글 몇 편 = ceil(16 ÷ (띠 맞음 × 예비 거름 × K1)) — 유형 × 학년. 모르는 값은 null(「모름」)로 두고 0 으로 메우지 않는다.
// 길 둘: ① 예비 거름 있음(00:54 넣기 규격 뒤) = 띠 × 거름 × 거름 뒤 K1 ② 거름 없음(그 전) = 띠 × 거름 없이 들어간 K1. ①을 셀 수 있으면 ①.
// K1 은 W 주문 글만 쓴다(작업 E 설계 글 origin=e8 은 띠 판정이 없어 참고 열로만).

export const BOOK = 16
const RANK = { below: 0, hak1: 1, hak2: 2, top: 3, above: 4 }
const TYPE_ALIAS = { order_choice: 'order', purpose_mood: ['purpose', 'mood'] }

const rate = (pass, n) => (n > 0 ? pass / n : null)
const sum = (xs, f) => xs.reduce((s, x) => s + f(x), 0)

/** 띠 라운드 하나 → { target, judged, hit, easy, hard } (판정 없으면 null). */
export function bandOutcome(round, gradeBand) {
  const target = gradeBand[round.grade]
  if (!target || !round.judged) return null
  let hit = 0, easy = 0, hard = 0
  for (const [b, n] of Object.entries(round.bands ?? {})) {
    if (b === target) hit += n
    else if ((RANK[b] ?? -1) < RANK[target]) easy += n
    else hard += n
  }
  return { target, judged: round.judged, hit, easy, hard }
}

const typesOf = (t) => { const a = TYPE_ALIAS[t] ?? t; return Array.isArray(a) ? a : [a] }

/** 유형 × 학년 칸 → 띠 · 예비 거름 · K1 · 권당 글 수. */
export function yieldTable(input) {
  const cells = new Map()
  const cell = (type, grade) => {
    const k = `${type}|${grade}`
    if (!cells.has(k)) cells.set(k, { type, grade, band: [], k1: [] })
    return cells.get(k)
  }
  for (const r of input.band_rounds ?? []) {
    if (!r.type || !r.grade) continue
    const o = bandOutcome(r, input.grade_band)
    if (o) for (const t of typesOf(r.type)) cell(t, r.grade).band.push({ ...o, round: r.round_name })
  }
  for (const r of input.k1_rounds ?? []) for (const t of typesOf(r.type)) cell(t, r.grade).k1.push(r)
  const out = []
  for (const c of [...cells.values()].sort((a, b) => a.type.localeCompare(b.type) || a.grade.localeCompare(b.grade))) {
    const judged = sum(c.band, (x) => x.judged)
    const band = rate(sum(c.band, (x) => x.hit), judged)
    const w = c.k1.filter((r) => r.origin !== 'e8')
    const pre = w.filter((r) => r.prefilter && r.prefilter.in != null)
    const preIn = sum(pre, (r) => r.prefilter.in)
    const preRate = rate(sum(pre, (r) => r.prefilter.pass), preIn)
    const after = w.filter((r) => r.prefilter && r.k1_in != null)
    const afterIn = sum(after, (r) => r.k1_in)
    const k1After = rate(sum(after, (r) => r.k1_pass), afterIn)
    const none = w.filter((r) => !r.prefilter && r.k1_in != null)
    const noneIn = sum(none, (r) => r.k1_in)
    const k1None = rate(sum(none, (r) => r.k1_pass), noneIn)
    const e8 = c.k1.filter((r) => r.origin === 'e8' && r.k1_in != null)
    const e8In = sum(e8, (r) => r.k1_in)
    const per = (...fs) => (fs.some((f) => f == null) ? null : fs.reduce((p, f) => p * f, 1))
    const withPre = per(band, preRate, k1After)
    const withoutPre = per(band, k1None)
    const pick = withPre != null ? { path: 'prefilter', p: withPre } : withoutPre != null ? { path: 'no_prefilter', p: withoutPre } : null
    out.push({
      type: c.type, grade: c.grade,
      band: { rate: band, n: judged, rounds: c.band.length },
      prefilter: { rate: preRate, n: preIn },
      k1_after_prefilter: { rate: k1After, n: afterIn },
      k1_no_prefilter: { rate: k1None, n: noneIn },
      k1_e8_reference: { rate: rate(sum(e8, (r) => r.k1_pass), e8In), n: e8In },
      path: pick?.path ?? null,
      end_rate: pick?.p ?? null,
      texts_per_book: pick == null ? null : pick.p === 0 ? Infinity : Math.ceil(BOOK / pick.p - 1e-9),
    })
  }
  return out
}

/** 주문 결과 표(source_slot_order_result) dry-run 행 — W 띠 라운드마다(주문 id · 라운드 · 띠 판정이 있는 것만). */
export function orderResultRows(input) {
  const rows = [], skipped = []
  for (const r of input.band_rounds ?? []) {
    const o = r.type && r.grade ? bandOutcome(r, input.grade_band) : null
    if (!r.order_id || !o) { skipped.push({ round: r.round_name, why: !r.order_id ? 'no_order_id' : !r.type || !r.grade ? 'grade_unknown' : 'not_judged' }); continue }
    const reject_codes = {}
    if (o.easy) reject_codes.band_too_easy = o.easy
    if (o.hard) reject_codes.band_too_hard = o.hard
    rows.push({ order_id: r.order_id, round: r.round, route: 'P4', inserted: o.judged, passed: o.hit, reject_codes, note: `typed=${r.type} grade=${r.grade} target=${o.target} stage=band round=${r.round_name}` })
  }
  return { rows, skipped }
}
