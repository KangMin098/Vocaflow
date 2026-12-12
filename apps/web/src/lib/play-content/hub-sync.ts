// apps/web/src/lib/play-content/hub-sync.ts
// 성장 허브 놀이 상태(localStorage `everyen-play-<이름>:<아이>[:<보조>]`)를 서버 한 줄과 맞추는 순수 함수.
// 저장 키에서 아이 id 를 `*` 로 바꾼 꼴로 주고받는다 — 서버 줄은 아이마다 하나라 id 를 되풀이할 필요가 없다.
// 합치기 규칙(mergeHubState): 마지막 맞춤 이후 한쪽만 바뀐 키는 바뀐 쪽. 둘 다 바뀌면 배열은 합집합(서버 순서 뒤에
// 기기에만 있던 것), 숫자는 큰 쪽(본 수·단계는 줄지 않는다), 객체는 얕게 합치되 같은 칸은 이 기기 값, 나머지는 이 기기 값.
// 금화 잔액은 저장하지 않는다(기록에서 계산) — 쓴 금화(paid)가 합집합이라 두 기기에서 따로 써도 둘 다 빠진다.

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

/** 파싱된 두 값을 합친다. base 가 있으면 객체는 칸마다 세 갈래로(한쪽만 바뀐 칸은 바뀐 쪽), 없으면 이 기기가 이긴다. */
function mergeParsed(a: unknown, b: unknown, base: unknown): unknown {
  if (Array.isArray(a) && Array.isArray(b)) {
    const seen = new Set<string>(), out: unknown[] = []
    for (const item of [...a, ...b]) {
      const id = JSON.stringify(item)
      if (!seen.has(id)) { seen.add(id); out.push(item) }
    }
    return out
  }
  if (typeof a === 'number' && typeof b === 'number') return Math.max(a, b)
  if (isPlain(a) && isPlain(b)) {
    const from = isPlain(base) ? base : null
    const out: Record<string, unknown> = {}
    for (const key of new Set([...Object.keys(a), ...Object.keys(b)])) {
      const s = a[key], l = b[key], o = from?.[key]
      if (s === undefined) { out[key] = l; continue }
      if (l === undefined) { out[key] = s; continue }
      // 정원 밭 배열처럼 자리 순서가 뜻인 배열은 합집합이 아니라 바뀐 쪽을 고른다
      out[key] = from && same(l, o) ? s : from && same(s, o) ? l : isPlain(s) && isPlain(l) ? mergeParsed(s, l, o) : Array.isArray(s) && Array.isArray(l) && from ? l : mergeParsed(s, l, undefined)
    }
    return out
  }
  return b
}

/** 같은 키의 두 값을 합친다(base: 마지막으로 맞춘 값). 결과는 저장 문자열. */
export function mergeValue(server: string, local: string, base?: string): string {
  if (server === local) return local
  const a = parse(server), b = parse(local)
  if (a === undefined || b === undefined) return local
  const merged = mergeParsed(a, b, base === undefined ? undefined : parse(base))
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
    const value = s === undefined ? l : l === undefined ? s : l === b ? s : s === b ? l : mergeValue(s, l, b)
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
