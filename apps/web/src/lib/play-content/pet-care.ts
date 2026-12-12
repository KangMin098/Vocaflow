// apps/web/src/lib/play-content/pet-care.ts
// 동료 돌보기 — 금화로 간식·장난감을 사서 주면 동료가 반응한다(먹기·놀기 모션·대사·기분).
// 하트는 오늘 받은 돌봄으로만 차고, 다음 날에는 빈 하트로 돌아갈 뿐 그 아래로 떨어지지 않는다(굶음·시듦·벌 없음).
// 돌봄은 성장(단계)에 산입하지 않는다 — 학습을 대신하지 못한다. 시각(일 번호)은 인자로 받는다.
// 저장(everyen-play-care:<아이>): 기록 배열(옛 형식) 또는 { log, cut, foldedCoins, toys }. 기록마다 차례 번호 n 을 붙이고,
// 최근 CARE_LOG_MAX 개를 넘으면 오래된 기록을 덜어 내되 그 금화를 foldedCoins 에, 그 번호 경계를 cut 에, 준 장난감을 toys 에 남긴다
// — 기록을 줄여도 쓴 금화 합이 줄지 않아(금화가 되살아나지 않는다) 지갑이 지출로 늘지 않고, 한 번 준 장난감도 사라지지 않는다.
// cut·foldedCoins 는 같은 기록 차례의 앞부분 합이라 두 기기를 합칠 때 큰 쪽을 고르면 맞는다(hub-sync 의 쌓기 규칙 낱말을 피한 이름).
// 구매 id(id): appendCare 가 구매마다 붙이는 짧은 무작위 글자 — 같은 날 같은 물건을 두 기기에서 따로 사도 합칠 때 두 번으로 남고,
// 떠날 때 먼저 올린 같은 구매는 id 로 한 번만 센다(옛 기록은 id 가 없다 — 내용으로 비교).

export type CareId = 'cookie' | 'berries' | 'milk' | 'cake' | 'ball' | 'yarn' | 'duck' | 'wand'
export type CareKind = 'snack' | 'toy'

export interface CareItem { id: CareId; name: string; kind: CareKind; price: number; line: string }

export const CARE_ITEMS: readonly CareItem[] = [
  { id: 'cookie', name: '별 꿀쿠키', kind: 'snack', price: 5, line: '바삭바삭, 달콤해!' },
  { id: 'berries', name: '반짝 베리', kind: 'snack', price: 8, line: '새콤달콤 힘이 나!' },
  { id: 'milk', name: '리본 우유', kind: 'snack', price: 6, line: '꿀꺽꿀꺽, 키가 클 것 같아' },
  { id: 'cake', name: '무지개 케이크', kind: 'snack', price: 20, line: '오늘은 파티다!' },
  { id: 'ball', name: '통통 공', kind: 'toy', price: 10, line: '공 던져 줘! 또또!' },
  { id: 'yarn', name: '방울 털실', kind: 'toy', price: 10, line: '딸랑딸랑, 데굴데굴' },
  { id: 'duck', name: '왕관 오리', kind: 'toy', price: 15, line: '꽥! 오리 왕이다' },
  { id: 'wand', name: '별 요술봉', kind: 'toy', price: 25, line: '반짝! 마법 놀이 하자' },
]

export interface CareRecord {
  item: CareId
  day: number
  /** 차례 번호(0부터, 저장값을 읽을 때 붙는다) — 덜어 낸 기록과 남은 기록을 가른다 */
  n?: number
  /** 구매 id(소문자·숫자 6~32자) — 기기 사이 합치기에서 구매 하나를 가린다. 옛 기록은 없다 */
  id?: string
}

const CARE_ID = /^[a-z0-9]{6,32}$/

/** 새 구매 id — 소문자 16진 16자(무작위 · 시계를 읽지 않는다) */
export function careRecordId(): string {
  const bytes = new Uint8Array(8)
  const cryptoApi = (globalThis as { crypto?: { getRandomValues?: (array: Uint8Array) => Uint8Array } }).crypto
  if (cryptoApi?.getRandomValues) cryptoApi.getRandomValues(bytes)
  else for (let i = 0; i < bytes.length; i += 1) bytes[i] = Math.floor(Math.random() * 256)
  return Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('')
}

/** 오늘 받은 돌봄 하트 0~4 — 오늘 돌봄 수(간식·장난감 둘 다 받으면 +1). 표정(companion-mood)과 다른 값이라 기분 이름을 붙이지 않는다 */
export const CARE_HEARTS = 4

export function moodToday(records: readonly CareRecord[], today: number): number {
  const todays = records.filter(record => record.day === today)
  const kinds = new Set(todays.map(record => CARE_ITEMS.find(item => item.id === record.item)?.kind))
  return Math.min(CARE_HEARTS, todays.length + (kinds.size >= 2 ? 1 : 0))
}

/** 하트 줄의 글 — 「오늘 받은 돌봄 n/4」. 표정 말풍선(기분 좋아요·느긋해요 등)과 어긋나지 않게 기분 낱말을 쓰지 않는다 */
export function careHeartsLabel(hearts: number): string {
  const n = Number.isFinite(hearts) ? Math.min(CARE_HEARTS, Math.max(0, Math.floor(hearts))) : 0
  return `오늘 받은 돌봄 ${n}/${CARE_HEARTS}`
}

const priceOf = (id: CareId) => CARE_ITEMS.find(item => item.id === id)?.price ?? 0

/** 기록에 남은 돌봄에 쓴 금화 합(덜어 낸 기록은 빠진다 — 지갑은 careTotalSpent 를 쓴다) */
export function careSpent(records: readonly CareRecord[]): number {
  return records.reduce((sum, record) => sum + priceOf(record.item), 0)
}

/** 기기에 남기는 최근 기록 수 — 넘치면 오래된 것부터 덜어 내되 그 금화는 foldedCoins 로 옮긴다 */
export const CARE_LOG_MAX = 200

export interface CareStore {
  /** 최근 돌봄 기록(차례 번호순) */
  log: CareRecord[]
  /** 이 번호보다 작은 기록은 덜어 냈다(foldedCoins 에 들어 있다) */
  cut: number
  /** 덜어 낸 기록에 쓴 금화 합 — 줄지 않는다 */
  foldedCoins: number
  /** 덜어 낸 기록에 있던 장난감(한 번 준 장난감은 계속 논다) */
  toys: CareId[]
}

export const EMPTY_CARE: CareStore = { log: [], cut: 0, foldedCoins: 0, toys: [] }

const isCareId = (id: unknown): id is CareId => CARE_ITEMS.some(item => item.id === id)
const isToyId = (id: unknown): id is CareId => CARE_ITEMS.some(item => item.id === id && item.kind === 'toy')
const isRecord = (record: unknown): record is CareRecord =>
  !!record && typeof record === 'object' && isCareId((record as CareRecord).item) && Number.isInteger((record as CareRecord).day)
const count = (value: unknown) => (typeof value === 'number' && Number.isFinite(value) ? Math.max(0, Math.floor(value)) : 0)

/** 차례 번호 붙이기 — 없는 기록은 앞 기록 다음 번호(옛 배열은 자리 순서, 객체는 cut 부터라 덜어 낸 것으로 잘못 버리지 않는다).
 *  구매 id 는 모양이 맞을 때만 남기고, 같은 id 가 두 번 오면(같은 구매가 겹쳐 들어옴) 앞의 것 하나만 둔다. */
function numbered(records: readonly CareRecord[], start: number): CareRecord[] {
  let next = start
  const ids = new Set<string>()
  return records.flatMap(record => {
    const n = Number.isInteger(record.n) && (record.n as number) >= 0 ? (record.n as number) : next
    next = Math.max(next, n + 1)
    const id = typeof record.id === 'string' && CARE_ID.test(record.id) ? record.id : undefined
    if (id && ids.has(id)) return []
    if (id) ids.add(id)
    return [id ? { item: record.item, day: record.day, n, id } : { item: record.item, day: record.day, n }]
  })
}

/**
 * 정리·덜어 내기. 이미 덜어 낸 번호(n < cut)는 다시 세지 않고 버린다. 남은 기록이 max 를 넘으면
 * 번호순 앞부분을 덜어 내 그 금화·장난감을 옮긴다(같은 번호는 함께 남기거나 함께 덜어 낸다). 금화 합은 그대로다.
 */
function fold(records: readonly CareRecord[], cut: number, foldedCoins: number, toys: readonly CareId[], max: number): CareStore {
  const owned = new Set(toys)
  const log = numbered(records, cut).filter(record => (record.n as number) >= cut)
    .map((record, index) => ({ record, index }))
    .sort((a, b) => (a.record.n as number) - (b.record.n as number) || a.index - b.index)
    .map(entry => entry.record)
  const limit = Math.max(1, Math.floor(max))
  if (log.length <= limit) return { log, cut, foldedCoins, toys: [...owned] }
  const boundary = log[log.length - limit].n as number
  const dropped = log.filter(record => (record.n as number) < boundary)
  for (const record of dropped) if (isToyId(record.item)) owned.add(record.item)
  return { log: log.filter(record => (record.n as number) >= boundary), cut: Math.max(cut, boundary), foldedCoins: foldedCoins + careSpent(dropped), toys: [...owned] }
}

/**
 * 저장값 정리 — 옛 배열·새 객체 모두 읽는다. 아는 아이템·정수 일 번호만 남기고, CARE_LOG_MAX 를 넘는 기록(두 기기 합치기 등)은
 * 버리지 않고 덜어 내어 그 금화를 foldedCoins 에 더한다(쓴 금화 합이 읽을 때 줄지 않는다).
 */
export function cleanCareStore(saved: unknown, max = CARE_LOG_MAX): CareStore {
  if (Array.isArray(saved)) return fold(saved.filter(isRecord), 0, 0, [], max)
  if (!saved || typeof saved !== 'object') return { ...EMPTY_CARE, log: [], toys: [] }
  const value = saved as { log?: unknown; cut?: unknown; foldedCoins?: unknown; toys?: unknown }
  const log = Array.isArray(value.log) ? value.log.filter(isRecord) : []
  const toys = Array.isArray(value.toys) ? value.toys.filter(isToyId) : []
  return fold(log, count(value.cut), count(value.foldedCoins), toys, max)
}

/** 최근 돌봄 기록만(장부·일기·하트가 본다) — 옛 배열·새 객체 모두 */
export function cleanCare(saved: unknown): CareRecord[] {
  return cleanCareStore(saved).log
}

/** 돌봄에 쓴 금화 전체(덜어 낸 기록 포함) — 지갑 정본. 기록을 하나 더해도 줄지 않는다 */
export function careTotalSpent(store: CareStore): number {
  return store.foldedCoins + careSpent(store.log)
}

/** 한 번이라도 준 장난감(덜어 낸 기록 포함) */
export function ownedToys(store: CareStore): Set<CareId> {
  const owned = new Set<CareId>(store.toys)
  for (const record of store.log) if (isToyId(record.item)) owned.add(record.item)
  return owned
}

/** 돌봄 하나 더하기 — 다음 차례 번호와 구매 id(없으면 새로)를 붙이고, 넘치면 오래된 기록을 덜어 내 그 금화를 foldedCoins 로 옮긴다 */
export function appendCare(store: CareStore, record: CareRecord, max = CARE_LOG_MAX): CareStore {
  const last = store.log.reduce((top, entry) => Math.max(top, (entry.n ?? -1) + 1), store.cut)
  const id = typeof record.id === 'string' && CARE_ID.test(record.id) ? record.id : careRecordId()
  return fold([...store.log, { item: record.item, day: record.day, n: last, id }], store.cut, store.foldedCoins, store.toys, max)
}

/** 저장할 값 — 덜어 낸 적이 없으면 옛 배열 그대로(예전 화면·기기도 읽는다), 덜어 냈으면 객체 */
export function careToSave(store: CareStore): CareRecord[] | CareStore {
  return store.cut === 0 && store.foldedCoins === 0 && store.toys.length === 0 ? store.log : store
}

/** 날짜 → 일 번호(로컬 자정 기준) */
export function dayNumber(date: Date): number {
  return Math.floor((date.getTime() - date.getTimezoneOffset() * 60_000) / 86_400_000)
}
