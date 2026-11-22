// apps/web/src/lib/factory/source-slots/write-yield.ts
//
// 「수요」 탭 머리 — 「써야 함」 모자람을 집필 편수로(지시판 02:56 ③). 순수 함수만.
//   권당 글 수(WRITE_YIELD) = ceil(16 ÷ (띠 맞음 × 예비 거름 × K1)) — scripts/source-order/_write-yield.mjs 의 yieldTable 을 TS 로 옮긴 것
//   (같은 입력 write-yield.input.json · 같은 결과 — 시험이 두 쪽을 대 본다). 모르는 값은 null(「모름」) · 0 으로 메우지 않는다.
//   집필 편수 = 써서 칸 모자람 × 권당 글 ÷ 16(올림) — 유형 × 학년(hak1=g1 · hak2=g2 · top=g3) 칸마다.

export const BOOK = 16
const TYPE_ALIAS: Record<string, string | string[]> = { order_choice: 'order', purpose_mood: ['purpose', 'mood'] }

interface BandRound { round_name?: string; type?: string | null; grade?: string | null; judged?: number | null; bands?: Record<string, number> | null }
interface K1Round { type: string; grade: string; origin?: string | null; prefilter?: { in: number | null; pass: number } | null; k1_in?: number | null; k1_pass?: number }
export interface WriteYieldInput { grade_band: Record<string, string>; band_rounds?: BandRound[]; k1_rounds?: K1Round[] }
export interface YieldRow { type: string; grade: string; path: 'prefilter' | 'no_prefilter' | null; end_rate: number | null; texts_per_book: number | null }

const rate = (pass: number, n: number) => (n > 0 ? pass / n : null)
const sum = <T,>(xs: readonly T[], f: (x: T) => number) => xs.reduce((s, x) => s + f(x), 0)
const typesOf = (t: string) => { const a = TYPE_ALIAS[t] ?? t; return Array.isArray(a) ? a : [a] }

function bandOutcome(round: BandRound, gradeBand: Record<string, string>) {
  const target = round.grade ? gradeBand[round.grade] : undefined
  if (!target || !round.judged) return null
  let hit = 0
  for (const [b, n] of Object.entries(round.bands ?? {})) if (b === target) hit += n
  return { judged: round.judged, hit }
}

/** 유형 × 학년 → 끝 통과율 · 권당 글 수(_write-yield.mjs yieldTable 과 같은 셈 · 필요한 열만). */
export function yieldTable(input: WriteYieldInput): YieldRow[] {
  const cells = new Map<string, { type: string; grade: string; band: { judged: number; hit: number }[]; k1: K1Round[] }>()
  const cell = (type: string, grade: string) => {
    const k = `${type}|${grade}`
    if (!cells.has(k)) cells.set(k, { type, grade, band: [], k1: [] })
    return cells.get(k)!
  }
  for (const r of input.band_rounds ?? []) {
    if (!r.type || !r.grade) continue
    const o = bandOutcome(r, input.grade_band)
    if (o) for (const t of typesOf(r.type)) cell(t, r.grade).band.push(o)
  }
  for (const r of input.k1_rounds ?? []) for (const t of typesOf(r.type)) cell(t, r.grade).k1.push(r)
  const out: YieldRow[] = []
  for (const c of Array.from(cells.values()).sort((a, b) => a.type.localeCompare(b.type) || a.grade.localeCompare(b.grade))) {
    const band = rate(sum(c.band, (x) => x.hit), sum(c.band, (x) => x.judged))
    const w = c.k1.filter((r) => r.origin !== 'e8')
    const pre = w.filter((r) => r.prefilter && r.prefilter.in != null)
    const preRate = rate(sum(pre, (r) => r.prefilter!.pass), sum(pre, (r) => r.prefilter!.in ?? 0))
    const after = w.filter((r) => r.prefilter && r.k1_in != null)
    const k1After = rate(sum(after, (r) => r.k1_pass ?? 0), sum(after, (r) => r.k1_in ?? 0))
    const none = w.filter((r) => !r.prefilter && r.k1_in != null)
    const k1None = rate(sum(none, (r) => r.k1_pass ?? 0), sum(none, (r) => r.k1_in ?? 0))
    const per = (...fs: (number | null)[]) => (fs.some((f) => f == null) ? null : fs.reduce<number>((p, f) => p * (f as number), 1))
    const withPre = per(band, preRate, k1After)
    const withoutPre = per(band, k1None)
    const pick = withPre != null ? { path: 'prefilter' as const, p: withPre } : withoutPre != null ? { path: 'no_prefilter' as const, p: withoutPre } : null
    out.push({
      type: c.type, grade: c.grade, path: pick?.path ?? null, end_rate: pick?.p ?? null,
      texts_per_book: pick == null ? null : pick.p === 0 ? Infinity : Math.ceil(BOOK / pick.p - 1e-9),
    })
  }
  return out
}

/** 자리 띠 → 집필량 학년 · 자리 유형 → 집필량 유형(순서만 이름이 다름). 대응 없으면 null. */
const BAND_GRADE: Record<string, string> = { hak1: 'g1', hak2: 'g2', top: 'g3' }
const yieldType = (t: string) => (t === 'order_choice' ? 'order' : t)

export interface WriteTotal {
  /** 통과율을 아는 칸의 집필 편수 합 */
  texts: number
  /** 그 칸들의 모자람 합 · 칸 수 */
  knownShort: number
  knownCells: number
  /** 통과율 모름(값 없음 · 학년 대응 없음) 칸 수 · 모자람 합 — 0 으로 메우지 않는다 */
  unknownCells: number
  unknownShort: number
  /** 끝 통과율 0(지금 길로는 못 채움) 칸 수 · 모자람 합 */
  zeroCells: number
  zeroShort: number
}

/** 「써야 함」(verdict=write) 칸 모자람 → 권당 글 수로 다시 센 총 집필 편수. */
export function writeTotal(cells: Iterable<{ band: string; type: string; verdict: string; needed: number; have: number }>, yields: readonly YieldRow[]): WriteTotal {
  const by = new Map(yields.map((y) => [`${y.type}|${y.grade}`, y]))
  const t: WriteTotal = { texts: 0, knownShort: 0, knownCells: 0, unknownCells: 0, unknownShort: 0, zeroCells: 0, zeroShort: 0 }
  for (const c of Array.from(cells)) {
    if (c.verdict !== 'write') continue
    const short = Math.max(0, c.needed - c.have)
    if (short <= 0) continue
    const g = BAND_GRADE[c.band]
    const y = g ? by.get(`${yieldType(c.type)}|${g}`) : undefined
    const tpb = y?.texts_per_book ?? null
    if (tpb == null) { t.unknownCells++; t.unknownShort += short; continue }
    if (!Number.isFinite(tpb)) { t.zeroCells++; t.zeroShort += short; continue }
    t.knownCells++
    t.knownShort += short
    t.texts += Math.ceil((short * tpb) / BOOK)
  }
  return t
}
