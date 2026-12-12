// apps/web/src/lib/play-content/hub-sync.ts
// 성장 허브 놀이 상태(localStorage `everyen-play-<이름>:<아이>[:<보조>]`)를 서버 한 줄과 맞추는 순수 함수.
// 저장 키에서 아이 id 를 `*` 로 바꾼 꼴로 주고받는다 — 서버 줄은 아이마다 하나라 id 를 되풀이할 필요가 없다.
// 합치기 규칙(mergeHubState): 마지막 맞춤 이후 한쪽만 바뀐 키는 바뀐 쪽. 둘 다 바뀌면 mergeParsed — 기록 배열은 개수를 지켜
// 붙이고, 자리 배열은 칸마다, 쌓이는 금화 숫자는 늘어난 만큼 더하고, 객체는 칸마다 세 갈래로 합친다.
// 금화 잔액은 저장하지 않는다(기록에서 계산) — 쓴 금화(paid)가 합집합이라 두 기기에서 따로 써도 둘 다 빠진다.
// 키별 규칙(키 이름으로 형식을 안다 · 원칙: 쓴 금화 = 남은 기록이 증명하는 지출):
// - 정원(everyen-play-garden): 같은 빈 밭에 두 기기가 저마다 심으면 둘 다 값을 냈으므로 이 기기 씨앗을 빈 밭으로 옮기고,
//   옮길 칸이 없으면 그 씨앗값을 refunded 로 되돌린다. 거둔 밭(또는 거두고 새로 심은 밭)과 옛 꽃에 물 준 밭이 부딪히면 거둔 쪽이 이긴다.
// - 돌봄(everyen-play-care): 옛 배열·접힌 객체를 먼저 같은 꼴(pet-care cleanCareStore)로 맞춘 뒤 합친다. 쓴 금화 합 =
//   맞춘 때 합 + 두 기기에서 늘어난 만큼(두 쪽에 똑같이 있는 새 기록은 한 번), 접힌 경계 아래 번호로 새로 생긴 기록은 새 번호로 남긴다.

import { GARDEN_EXPANSIONS, MAX_PLOTS, PLOT_COUNT, SEEDS } from './garden'
import { careSpent, careToSave, careTotalSpent, cleanCareStore, type CareRecord } from './pet-care'

export type HubState = Readonly<Record<string, string>>

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const NAME = /^everyen-play-[a-z0-9-]{1,40}$/
const EXTRA = /^[a-z0-9-]{1,40}$/
/** 기기마다 다른 것이 맞는 값: 마지막으로 연 탭 */
const LOCAL_ONLY = new Set(['everyen-play-growth-tab'])
export const HUB_STATE_MAX_CHARS = 90_000
export const HUB_SYNC_META = (childId: string) => `everyen-play-sync-meta:${childId}`

/** 저장 키 → 서버 키(`이름:*[:보조]`). 이 아이의 허브 키가 아니면 null. */
export function hubKey(storageKey: string, childId: string): string | null {
  const [name, id, extra, ...rest] = storageKey.split(':')
  if (rest.length || id !== childId || !NAME.test(name) || LOCAL_ONLY.has(name) || name === 'everyen-play-sync-meta') return null
  if (extra !== undefined && !EXTRA.test(extra)) return null
  return extra === undefined ? `${name}:*` : `${name}:*:${extra}`
}

/** 서버 키 → 이 아이의 저장 키. 모양이 어긋나면 null(서버에서 온 값도 믿지 않는다). */
export function storageKey(key: string, childId: string): string | null {
  if (!UUID.test(childId)) return null
  const [name, star, extra, ...rest] = key.split(':')
  if (rest.length || star !== '*' || !NAME.test(name) || LOCAL_ONLY.has(name) || name === 'everyen-play-sync-meta') return null
  if (extra !== undefined && !EXTRA.test(extra)) return null
  return extra === undefined ? `${name}:${childId}` : `${name}:${childId}:${extra}`
}

/** 저장소 한 벌(키 목록 + 읽기)에서 이 아이의 허브 상태를 뽑는다. */
export function snapshot(keys: readonly string[], read: (key: string) => string | null, childId: string): Record<string, string> {
  const out: Record<string, string> = {}
  for (const key of [...keys].sort()) {
    const hub = hubKey(key, childId)
    const value = hub && read(key)
    if (hub && typeof value === 'string') out[hub] = value
  }
  return out
}

function parse(raw: string): unknown {
  try { return JSON.parse(raw) } catch { return undefined }
}

const isPlain = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value)

/** 같은 키의 두 값을 합친다. 결과는 저장 문자열. */
const same = (x: unknown, y: unknown) => JSON.stringify(x) === JSON.stringify(y)

/** 쌓이는 기록 숫자(쓴·번·돌려받은 금화 등) — 두 기기에서 모두 늘었으면 늘어난 만큼을 더한다. 나머지 숫자는 큰 쪽(본 단계는 줄지 않는다). */
const COUNTER = /paid|spent|earned|refund|cost|trimmed|used|bonus/i

/** b 에만 더 있는 것(개수 기준) — 같은 날 같은 간식 두 번처럼 똑같은 기록도 하나로 줄이지 않는다. */
function extra(b: readonly unknown[], from: readonly unknown[]): unknown[] {
  const left = new Map<string, number>()
  for (const item of from) { const id = JSON.stringify(item); left.set(id, (left.get(id) ?? 0) + 1) }
  const out: unknown[] = []
  for (const item of b) {
    const id = JSON.stringify(item), n = left.get(id) ?? 0
    if (n > 0) left.set(id, n - 1); else out.push(item)
  }
  return out
}

/**
 * 파싱된 두 값(a 서버 · b 이 기기)을 합친다. base 는 마지막으로 맞춘 값.
 * - 배열: 자리 배열(빈 칸 null 이 있고 세 길이가 같음 — 정원 밭)은 칸마다 세 갈래, 나머지는 서버 + 이 기기에서 새로 생긴 것(개수 기준).
 * - 숫자: 한쪽만 바뀌면 바뀐 쪽, 둘 다 늘어난 쌓이는 기록은 늘어난 만큼 더하기, 그 밖은 큰 쪽.
 * - 객체: 칸마다 세 갈래(한쪽만 바뀐 칸은 바뀐 쪽), 둘 다 바뀐 칸은 다시 합친다. 그 밖은 이 기기 값.
 */
function mergeParsed(a: unknown, b: unknown, base: unknown, key = ''): unknown {
  if (same(a, b)) return b
  if (base !== undefined && same(b, base)) return a
  if (base !== undefined && same(a, base)) return b
  if (Array.isArray(a) && Array.isArray(b)) {
    const from = Array.isArray(base) ? base : null
    if (from && a.length === b.length && b.length === from.length && [...a, ...b, ...from].some(item => item === null))
      return b.map((item, i) => same(item, from[i]) ? a[i] : same(a[i], from[i]) ? item : mergeParsed(a[i], item, from[i]))
    // base 가 있으면 이 기기에서 새로 생긴 것만, 없으면 서버에 없는 것만 붙인다
    return [...a, ...extra(b, from ?? a)]
  }
  if (typeof a === 'number' && typeof b === 'number') {
    if (typeof base === 'number' && COUNTER.test(key) && a >= base && b >= base) return base + (a - base) + (b - base)
    return Math.max(a, b)
  }
  if (isPlain(a) && isPlain(b)) {
    const from = isPlain(base) ? base : undefined
    const out: Record<string, unknown> = {}
    for (const sub of new Set([...Object.keys(a), ...Object.keys(b)])) {
      const s = a[sub], l = b[sub]
      out[sub] = s === undefined ? l : l === undefined ? s : mergeParsed(s, l, from?.[sub], sub)
    }
    return out
  }
  return b
}

/* ── 정원: 밭 칸 충돌 ─────────────────────────────── */

const seedPrice = (seed: unknown) => SEEDS.find(item => item.id === seed)?.price ?? 0
/** 밭 한 칸의 「같은 꽃」 표지 — 물·품질이 바뀌어도 같고, 거두고 새로 심으면 달라진다 */
const plotId = (plot: unknown): string => isPlain(plot) && typeof plot.seed === 'string'
  ? `${plot.seed}|${String(plot.plantedAt)}|${typeof plot.hue === 'string' ? plot.hue : ''}`
  : JSON.stringify(plot ?? null)
const isFreeSprout = (plot: unknown) => isPlain(plot) && typeof plot.hue === 'string'

/**
 * 밭 한 칸(s 서버 · l 이 기기 · o 맞춘 때, 맞춘 적이 없으면 undefined).
 * 두 기기가 저마다 새 꽃을 심었으면 서버 것을 두고 이 기기 것은 moved 에 넣는다(뒤에서 빈 칸으로 옮기거나 값을 돌려준다).
 */
function pickPlot(s: unknown, l: unknown, o: unknown, moved: unknown[]): unknown {
  const sv = s ?? null, lv = l ?? null
  if (o !== undefined) {
    const ov = o ?? null
    if (same(lv, ov)) return sv
    if (same(sv, ov)) return lv
    const oid = ov === null ? null : plotId(ov)
    const sOld = sv !== null && plotId(sv) === oid
    const lOld = lv !== null && plotId(lv) === oid
    // 같은 꽃을 두 기기에서 돌봄(물 준 날·품질은 큰 쪽)
    if (sOld && lOld) return mergeParsed(sv, lv, ov)
    // 한쪽은 옛 꽃을 그대로(물만 줌), 다른 쪽은 거뒀거나 거두고 새로 심었다 — 거둔 쪽이 이긴다(꽃이 되살아나 두 번 거두지 않게)
    if (sOld) return lv
    if (lOld) return sv
    if (sv === null) return lv
    if (lv === null) return sv
  } else {
    if (same(sv, lv)) return sv
    if (sv === null) return lv
    if (lv === null) return sv
    if (plotId(sv) === plotId(lv)) return mergeParsed(sv, lv, undefined)
  }
  // 둘 다 새 꽃: 같은 꽃(같은 씨앗·같은 날 · 교배로 저절로 돋은 같은 새싹 포함)은 이미 한 번 맞춘 같은 심기로 보고 하나 —
  // 떠날 때 먼저 올린 값이 서버에 있는 경우다. 다른 꽃이면 두 기기가 저마다 값을 낸 두 송이다.
  if (plotId(sv) === plotId(lv)) return mergeParsed(sv, lv, undefined)
  moved.push(lv)
  return sv
}

/** 옮겨 심어도 되는 칸 수 — 어느 기기에서든 심겼거나 아이가 본 밭(열린 것이 확실한 칸)까지, 확장 단계(6·9·12)로 올림 */
function plotLimit(...gardens: readonly (Record<string, unknown> | undefined)[]): number {
  let need = PLOT_COUNT
  for (const garden of gardens) {
    if (!garden) continue
    const plots: unknown[] = Array.isArray(garden.plots) ? garden.plots : []
    plots.forEach((plot, index) => { if (plot) need = Math.max(need, index + 1) })
    if (typeof garden.seenPlots === 'number' && Number.isFinite(garden.seenPlots)) need = Math.max(need, Math.floor(garden.seenPlots))
  }
  return GARDEN_EXPANSIONS.find(step => step.plots >= need)?.plots ?? MAX_PLOTS
}

/**
 * 정원 합치기 — 밭(plots)은 칸마다 pickPlot, 나머지는 보통 규칙(쓴·돌려받은 금화는 늘어난 만큼 더하기).
 * 두 기기가 같은 칸에 심은 씨앗은 둘 다 paid 에 들어가므로, 이 기기 씨앗을 앞쪽 빈 칸으로 옮기고 칸이 없으면 그 값을 refunded 에 더한다.
 */
function mergeGarden(a: unknown, b: unknown, base: unknown): unknown {
  if (!isPlain(a) || !isPlain(b) || !Array.isArray(a.plots) || !Array.isArray(b.plots)) return mergeParsed(a, b, base)
  if (base !== undefined && same(b, base)) return a
  if (base !== undefined && same(a, base)) return b
  const from = isPlain(base) && Array.isArray(base.plots) ? base : undefined
  const strip = (garden: Record<string, unknown>) => Object.fromEntries(Object.entries(garden).filter(([key]) => key !== 'plots'))
  const rest = mergeParsed(strip(a), strip(b), from ? strip(from) : undefined)
  const other = isPlain(rest) ? rest : {}
  const pa: unknown[] = a.plots, pb: unknown[] = b.plots
  const po: unknown[] | undefined = from ? from.plots as unknown[] : undefined
  const moved: unknown[] = []
  const plots = Array.from({ length: Math.max(pa.length, pb.length) }, (_, i) => pickPlot(pa[i], pb[i], po ? po[i] ?? null : undefined, moved))
  const limit = Math.min(plots.length, plotLimit(a, b, from))
  let refund = 0
  for (const plot of moved) {
    const room = plots.findIndex((item, index) => index < limit && (item ?? null) === null)
    if (room >= 0) plots[room] = plot
    else if (!isFreeSprout(plot) && isPlain(plot)) refund += seedPrice(plot.seed)
  }
  const out: Record<string, unknown> = {}
  for (const key of new Set([...Object.keys(a), ...Object.keys(b)])) out[key] = key === 'plots' ? plots : other[key]
  // 서로 다른 두 심기가 있었다 = 두 기기가 따로 썼다. 늘어난 값이 우연히 같아도(같은 값 씨앗) 둘 다 더한다
  const was = from?.paid
  if (moved.length && typeof was === 'number' && typeof a.paid === 'number' && typeof b.paid === 'number' && a.paid >= was && b.paid >= was)
    out.paid = was + (a.paid - was) + (b.paid - was)
  if (refund > 0) out.refunded = (typeof out.refunded === 'number' && Number.isFinite(out.refunded) ? out.refunded : 0) + refund
  return out
}

/* ── 돌봄: 옛 배열 · 접힌 객체 ─────────────────────────────── */

/**
 * 더할 기록에 차례 번호를 매긴다. 이미 있는 번호와 겹치거나(lift 면) 접힌 경계 cut 아래인 기록은 맨 뒤 새 번호를 받는다
 * — 다른 기기가 먼저 접어 올린 경계 아래 번호로 새로 생긴 기록이 「이미 접힘」으로 버려지지 않게.
 */
function placeRecords(kept: readonly CareRecord[], added: readonly CareRecord[], cut: number, lift: boolean): CareRecord[] {
  const used = new Set(kept.map(record => record.n as number))
  const out = [...kept]
  const later: CareRecord[] = []
  for (const record of added) {
    const n = record.n as number
    if (used.has(n) || (lift && n < cut)) later.push(record)
    else { used.add(n); out.push(record) }
  }
  let next = Math.max(cut, ...[...used].map(n => n + 1))
  for (const record of later) out.push({ item: record.item, day: record.day, n: next++ })
  return out
}

/**
 * 돌봄 기록 합치기 — 두 값과 맞춘 때 값을 모두 같은 꼴(CareStore)로 정리한 뒤 합친다(배열 대 객체로 한쪽 기록을 잃지 않게).
 * 맞춘 때가 있으면: 쓴 금화 합 = 맞춘 때 합 + 두 기기에서 늘어난 만큼 − 두 쪽에 똑같이 있는 새 기록(떠날 때 먼저 올린 같은 기록).
 * 남는 기록은 맞춘 때 기록(접힌 경계 위) + 두 기기의 새 기록, 그 밖의 금화는 foldedCoins 에 든다.
 * 맞춘 적이 없으면: 서버 기록 + 이 기기에만 있는 기록, 접은 금화·경계는 큰 쪽(같은 차례의 앞부분이다).
 */
function mergeCare(a: unknown, b: unknown, base: unknown): unknown {
  if (base !== undefined && same(b, base)) return a
  if (base !== undefined && same(a, base)) return b
  const wide = Number.POSITIVE_INFINITY
  const sa = cleanCareStore(a, wide), sb = cleanCareStore(b, wide)
  const cut = Math.max(sa.cut, sb.cut)
  const toys = [...new Set([...sa.toys, ...sb.toys])]
  let log: CareRecord[]
  let folded: number
  if (base === undefined) {
    log = placeRecords(sa.log, extra(sb.log, sa.log) as CareRecord[], cut, false)
    folded = Math.max(sa.foldedCoins, sb.foldedCoins)
  } else {
    const so = cleanCareStore(base, wide)
    const newA = extra(sa.log, so.log) as CareRecord[]
    const newB = extra(sb.log, so.log) as CareRecord[]
    const onlyB = extra(newB, newA) as CareRecord[]
    const shared = extra(newB, onlyB) as CareRecord[]
    const was = careTotalSpent(so)
    const total = was + Math.max(0, careTotalSpent(sa) - was) + Math.max(0, careTotalSpent(sb) - was) - careSpent(shared)
    log = placeRecords(so.log.filter(record => (record.n as number) >= cut), [...newA, ...onlyB], cut, true)
    folded = Math.max(total - careSpent(log), sa.foldedCoins, sb.foldedCoins, 0)
  }
  return careToSave(cleanCareStore({ log, cut, foldedCoins: folded, toys }))
}

type KeyKind = 'garden' | 'care' | null

const isCareList = (value: unknown) => Array.isArray(value) && value.every(item => isPlain(item) && typeof item.item === 'string' && Number.isInteger(item.day))
const isCareLike = (value: unknown) => isCareList(value) || (isPlain(value) && Array.isArray(value.log) && 'cut' in value)
const isGardenLike = (value: unknown) => isPlain(value) && Array.isArray(value.plots) && typeof value.paid === 'number' && typeof value.refunded === 'number'

/** 키 이름(이름:*[:보조] 또는 저장 키)으로 형식을 안다. 키 없이 부르면(시험·도구) 두 값의 모양으로 알아본다 */
function keyKind(key: string | undefined, a: unknown, b: unknown): KeyKind {
  if (key !== undefined) {
    const name = key.split(':')[0]
    return name === 'everyen-play-garden' ? 'garden' : name === 'everyen-play-care' ? 'care' : null
  }
  if (isGardenLike(a) && isGardenLike(b)) return 'garden'
  const filled = (value: unknown) => !Array.isArray(value) || value.length > 0
  if (isCareLike(a) && isCareLike(b) && (filled(a) || filled(b))) return 'care'
  return null
}

/** 같은 키의 두 값을 합친다(base: 마지막으로 맞춘 값 · key: 서버 키 — 정원·돌봄은 전용 규칙). 결과는 저장 문자열. */
export function mergeValue(server: string, local: string, base?: string, key?: string): string {
  if (server === local) return local
  const a = parse(server), b = parse(local)
  if (a === undefined || b === undefined) return local
  const from = base === undefined ? undefined : parse(base)
  const kind = keyKind(key, a, b)
  const merged = kind === 'garden' ? mergeGarden(a, b, from) : kind === 'care' ? mergeCare(a, b, from) : mergeParsed(a, b, from)
  return typeof merged === 'number' ? String(merged) : JSON.stringify(merged)
}

/**
 * 서버 상태와 이 기기 상태를 합친다(세 갈래). base = 이 기기가 마지막으로 서버와 맞춘 상태.
 * 한쪽만 바뀐 키는 바뀐 쪽을, 둘 다 바뀐 키는 mergeValue 로 합친다. 이 기기에서 안 바뀐 키는 서버 값이 이긴다
 * (다른 기기에서 고른 동료·꾸민 방이 이 기기의 묵은 값에 덮이지 않는다). 키 순서를 정렬해 결과가 결정적이다.
 */
export function mergeHubState(server: HubState, local: HubState, base: HubState = {}): Record<string, string> {
  const out: Record<string, string> = {}
  for (const key of [...new Set([...Object.keys(server), ...Object.keys(local)])].sort()) {
    const s = server[key], l = local[key], b = base[key]
    const value = s === undefined ? l : l === undefined ? s : l === b ? s : s === b ? l : mergeValue(s, l, b, key)
    if (value !== undefined) out[key] = value
  }
  return out
}

export function sameState(a: HubState, b: HubState): boolean {
  const ka = Object.keys(a), kb = Object.keys(b)
  return ka.length === kb.length && ka.every(key => a[key] === b[key])
}

/** 서버로 보낼 수 있는 상태인지(서버 라우트도 같은 검사를 한다). */
export function validHubState(value: unknown): value is Record<string, string> {
  if (!isPlain(value)) return false
  let size = 0
  for (const [key, item] of Object.entries(value)) {
    if (typeof item !== 'string' || storageKey(key, '00000000-0000-4000-8000-000000000000') === null) return false
    size += key.length + item.length
  }
  return size <= HUB_STATE_MAX_CHARS
}
