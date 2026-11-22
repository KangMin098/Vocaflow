// scripts/source-genre/_shortfall.mjs
//
// 갈래별 모자람 — 순수 함수(DB · 파일 없음).
//   갈래 묶음(bundle) — 판정 값(mode · register) 기준:
//     chart 도표 · practical 실용(안내 · 편지) · biography 전기 · narrative 서사·이야기 · news 기사
//     · essay 에세이(설명 · 논증 가운데 register essay) · academic 설명·학술(설명 · 논증 가운데 register academic)
//   기출 쪽(csat_item_genre)과 표본 판정 쪽은 이 규칙(bundleOf)으로 같이 묶는다.
//   원장 쪽은 지금 genre 를 그대로 열쇠로 두고(학술/에세이를 genre 로는 못 가름), 묶음으로 옮기는 길이 둘:
//     보정 없음 = LEDGER_DEFAULT_BUNDLE(대응표 어림) · 보정 = 혼동표 { 지금 genre: { 판정 묶음: 수 } } 비율로 나눔(표본 판정 기준).
//   필요(묶음) = 자리 필요량 × 기출 기준 그 유형의 묶음 비율(올림) · 모자람 = max(0, 필요 − 보유).

import { GENRE_TO_MODE } from './_ledger-map.mjs'

export const BUNDLES = ['chart', 'practical', 'biography', 'narrative', 'news', 'essay', 'academic']
export const BUNDLE_LABEL = {
  chart: '도표', practical: '실용(안내·편지)', biography: '전기', narrative: '서사·이야기', news: '기사', essay: '에세이(설명·논증)', academic: '설명·학술',
}

/** 판정 값(mode, register) → 묶음. mode 가 없으면 null(모름). register 가 없을 때 논증은 에세이 · 설명은 학술로 어림. */
export function bundleOf(mode, register) {
  if (mode == null) return null
  if (mode === 'chart') return 'chart'
  if (mode === 'practical' || register === 'notice') return 'practical'
  if (mode === 'biography') return 'biography'
  if (mode === 'narrative' || register === 'story') return 'narrative'
  if (register === 'news') return 'news'
  if (register === 'essay') return 'essay'
  if (register === 'academic') return 'academic'
  if (mode === 'argument') return 'essay'
  if (mode === 'exposition') return 'academic'
  return null
}

/** 보정 없을 때 원장 genre → 묶음(대응표 어림). other 는 null. */
export const LEDGER_DEFAULT_BUNDLE = {
  expository: 'academic', argumentative: 'essay', research_report: 'academic', news_report: 'news',
  narrative: 'narrative', biography: 'biography', letter_notice: 'practical', other: null,
}
export const ledgerBundle = (genre) => LEDGER_DEFAULT_BUNDLE[genre] ?? null

/** register 다시 붙이기가 있는 구간 → 묶음. mode 는 지금 genre 대응(대응 없으면 설명으로 어림) · register 가 묶음을 가른다. */
export function registerBundle(genre, register) {
  return bundleOf(GENRE_TO_MODE[genre] ?? 'exposition', register)
}

/** 기출 문항 갈래 행들 → 유형(type_id)별 묶음 비율 { type_id: { n, judged, count, ratio } }. 묶음이 없는(mode 없음) 문항은 분모에서 뺀다. */
export function baselineRatios(rows) {
  const by = {}
  for (const r of rows) {
    const t = (by[r.type_id] ??= { n: 0, judged: 0, count: {} })
    t.n++
    const b = bundleOf(r.mode, r.register)
    if (!b) continue
    t.judged++
    t.count[b] = (t.count[b] ?? 0) + 1
  }
  for (const t of Object.values(by)) t.ratio = Object.fromEntries(BUNDLES.map((b) => [b, t.judged ? (t.count[b] ?? 0) / t.judged : 0]))
  return by
}

/** 표본 판정 → 혼동표 { 지금 genre: { 판정 묶음: 수 } }. pairs = [{ current:{genre}, judged:{mode, register} | null }] */
export function bundleConfusion(pairs) {
  const out = {}
  for (const { current, judged } of pairs) {
    if (!judged) continue
    const to = bundleOf(judged.mode, judged.register)
    if (!to) continue
    const row = (out[current.genre] ??= {})
    row[to] = (row[to] ?? 0) + 1
  }
  return out
}

/** 지금 genre 별 보유 → 묶음별 보유. confusion 줄이 있으면 그 비율로 나누고(합 보존), 없으면 기본 대응. 둘 다 없으면 unknown. */
export function haveByBundle(haveByGenre, confusion = null) {
  const out = Object.fromEntries([...BUNDLES, 'unknown'].map((b) => [b, 0]))
  for (const [genre, n] of Object.entries(haveByGenre)) {
    const row = confusion?.[genre]
    const tot = row ? Object.values(row).reduce((s, v) => s + v, 0) : 0
    if (tot) { for (const [to, c] of Object.entries(row)) if (to in out) out[to] += (n * c) / tot; continue }
    out[ledgerBundle(genre) ?? 'unknown'] += n
  }
  return Object.fromEntries(Object.entries(out).map(([k, v]) => [k, Math.round(v * 10) / 10]))
}

/** 한 자리의 갈래별 표. needed 가 null(계획 미정)이면 need · short 도 null. */
export function slotShortfall({ needed, ratio, have }) {
  return BUNDLES.map((b) => {
    const need = needed == null || !ratio ? null : Math.ceil(needed * (ratio[b] ?? 0))
    const hv = have[b] ?? 0
    return { bundle: b, need, have: hv, short: need == null ? null : Math.max(0, Math.ceil(need - hv)) }
  })
}

/** 묶음별 모자람 합(band 제외 조건은 호출자가 거른다). */
export function shortByBundle(slots) {
  const t = Object.fromEntries(BUNDLES.map((b) => [b, 0]))
  for (const s of slots) for (const r of s.rows) t[r.bundle] += r.short ?? 0
  return t
}

/** md 조각 — 자리마다 한 줄(묶음별 모자람 (보유/필요) · 0 은 ·). */
export function shortfallMarkdown(slots) {
  const head = `| 띠 | 유형 | 필요 | ${BUNDLES.map((b) => BUNDLE_LABEL[b]).join(' | ')} |`
  const sep = `|---|---|---:|${BUNDLES.map(() => '---:').join('|')}|`
  const lines = slots.map((s) => `| ${s.band} | ${s.type} | ${s.needed ?? '—'} | ${s.rows.map((r) => (r.short == null ? '—' : r.short === 0 ? '·' : `${r.short} (${r.have}/${r.need})`)).join(' | ')} |`)
  return [head, sep, ...lines].join('\n')
}
