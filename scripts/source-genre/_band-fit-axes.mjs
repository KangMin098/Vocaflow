// scripts/source-genre/_band-fit-axes.mjs
//
// 띠 맞음 축(지시판 03:18) — W 집필 주문 글을 유형 × 목표 띠로 묶고, 판정 띠가 목표와 「맞은 글」 과 「벗어난 글」 의 축별 차이를 잰다.
//   순수 함수만 둔다(파일 · DB 없음). writing-band-fit.mjs 가 읽어 집필 맞춤 표(bandGuidance 가 읽는 표)의 raise · lower 를 고친다.
//
// 근거 규칙(INSERT_TOP_LOSS 와 같은 방식 — 전량 · 표본 수):
//   - 칸의 맞은 글 · 벗어난 글이 각각 MIN_SIDE 편 이상이어야 잰다.
//   - 벗어난 글은 한쪽(아래 또는 위)으로 MIN_SIDE_SHARE 이상 몰려야 방향이 선다(양쪽으로 흩어지면 축 방향을 못 정한다).
//   - 축마다 칸 전체 중앙값으로 위 · 아래를 가르고, 두 쪽의 맞음 비율 차이(갈림)를 낸다.
//     갈림 ≥ STRONG_SPLIT 이고 맞은 글 중앙값이 벗어난 글 중앙값과 같은 쪽으로 다르면 그 축은 「근거 강함」.
//   - 근거 강함 축만 지시를 바꾼다: 벗어난 글이 아래(너무 쉬움)이고 맞은 글이 그 축에서 더 높으면 올림, 더 낮으면 내림(위로 벗어난 칸은 반대).
//   - 그 밖의 축은 고치지 않는다(표의 기존 지시 그대로).

export const MIN_SIDE = 5
export const MIN_SIDE_SHARE = 0.75
export const STRONG_SPLIT = 0.25
/** 수치 축의 맞은 글 · 벗어난 글 중앙값 상대 차이 하한 — 이보다 작으면 갈림이 커도 축이 아니라 우연이다. */
export const MIN_REL = 0.05
export const RANK = Object.freeze({ below: 0, hak1: 1, hak2: 2, top: 3, above: 4 })
/** 잴 축 — 본문 수치(G 측정기) · 판정 축(v21). */
export const AXES = Object.freeze(['words', 'sent_mean', 'vl_avg', 'hard_ratio', 'clauses_per_sent', 'abstract_ratio', 'judge_abstraction', 'judge_inference'])
/** 집필 표의 raise · lower 이름(words 는 지시 줄이 없어 표에 넣지 않는다 — 수치만 남긴다). */
export const TABLE_NAME = Object.freeze({ sent_mean: 'sent_mean', vl_avg: 'vl_avg', hard_ratio: 'hard_ratio', clauses_per_sent: 'clauses_per_sent', abstract_ratio: 'abstract_ratio', judge_abstraction: 'judge_abstraction', judge_inference: 'judge_inference' })

const med = (xs) => {
  const s = xs.filter((x) => typeof x === 'number' && Number.isFinite(x)).sort((a, b) => a - b)
  if (!s.length) return null
  const m = Math.floor(s.length / 2)
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2
}
const r3 = (x) => (x == null ? null : Math.round(x * 1000) / 1000)

/**
 * rows: [{ target_band, band(판정), ...AXES 값 }] — 한 칸(유형 × 목표 띠)의 글 전부.
 * 결과: { n, hit, under, over, side, axes: { [axis]: { hit_median, miss_median, split, hi, lo, strong, dir } } }
 */
export function cellAxes(rows, target) {
  const hit = rows.filter((r) => r.band === target)
  const miss = rows.filter((r) => r.band !== target)
  const under = miss.filter((r) => (RANK[r.band] ?? -1) < RANK[target]).length
  const over = miss.length - under
  const side = miss.length && under / miss.length >= MIN_SIDE_SHARE ? 'under' : miss.length && over / miss.length >= MIN_SIDE_SHARE ? 'over' : 'mixed'
  const enough = hit.length >= MIN_SIDE && miss.length >= MIN_SIDE
  const axes = {}
  for (const a of AXES) {
    const all = rows.filter((r) => typeof r[a] === 'number')
    const m = med(all.map((r) => r[a]))
    const hm = med(hit.map((r) => r[a]))
    const mm = med(miss.map((r) => r[a]))
    if (m == null || hm == null || mm == null) { axes[a] = { hit_median: r3(hm), miss_median: r3(mm), split: null, strong: false, dir: null }; continue }
    // 중앙값과 같은 값이 몰리는 판정 축(1~5 정수)은 「중앙값 초과」 로 가른다 — 같으면 아래 쪽.
    const hiRows = all.filter((r) => r[a] > m)
    const loRows = all.filter((r) => r[a] <= m)
    const rate = (g) => (g.length ? g.filter((r) => r.band === target).length / g.length : null)
    const hiRate = rate(hiRows)
    const loRate = rate(loRows)
    const split = hiRate == null || loRate == null ? null : hiRate - loRate
    const sameWay = split != null && Math.sign(split) === Math.sign(hm - mm) && hm !== mm
    // 가른 두 쪽도 각각 MIN_SIDE 편 이상(판정 축은 값이 몰려 한쪽이 1~3편이 되기 쉽다) · 수치 축은 중앙값 차이 MIN_REL 이상.
    const bothSides = hiRows.length >= MIN_SIDE && loRows.length >= MIN_SIDE
    const isJudge = a.startsWith('judge_')
    const relOk = isJudge || Math.abs(hm - mm) / Math.max(Math.abs(mm), 1e-9) >= MIN_REL
    const strong = enough && bothSides && relOk && side !== 'mixed' && split != null && Math.abs(split) >= STRONG_SPLIT && sameWay
    // 맞은 글이 더 높으면 up(올려야 맞음) · 더 낮으면 down.
    const dir = strong ? (hm > mm ? 'up' : 'down') : null
    axes[a] = {
      hit_median: r3(hm), miss_median: r3(mm), split: r3(split),
      hi: `${hiRows.filter((r) => r.band === target).length}/${hiRows.length}`,
      lo: `${loRows.filter((r) => r.band === target).length}/${loRows.length}`,
      strong, dir,
    }
  }
  return { n: rows.length, hit: hit.length, miss: miss.length, under, over, side, enough, axes }
}

/**
 * 표 칸(raise · lower)에 근거 강한 축만 반영한다. 근거 강한 축은 반대 목록에서 빼고 맞는 목록에 넣는다.
 * 근거가 약한 축은 손대지 않는다. 바뀐 것은 changes 로 돌려준다.
 */
export function applyAxes(cell, res) {
  const raise = [...(cell.raise ?? [])]
  const lower = [...(cell.lower ?? [])]
  const changes = []
  for (const [a, v] of Object.entries(res.axes)) {
    const name = TABLE_NAME[a]
    if (!v.strong || !name) continue
    const [to, from] = v.dir === 'up' ? [raise, lower] : [lower, raise]
    const i = from.indexOf(name)
    if (i >= 0) { from.splice(i, 1); changes.push({ axis: name, op: 'drop', from: v.dir === 'up' ? 'lower' : 'raise' }) }
    if (!to.includes(name)) { to.push(name); changes.push({ axis: name, op: 'add', to: v.dir === 'up' ? 'raise' : 'lower' }) }
  }
  return { raise, lower, changes }
}
