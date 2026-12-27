// apps/web/src/lib/play-content/choice-order.ts
// R16(보완 11): 판정하는 듣기 활동의 보기 차례를 화면에서 섞는다. 발행본(꾸러미)은 그대로 두고 그릴 때만 바꾼다.
// 씨앗 = 「활동 id + 시도 번호」 — 같은 시도 안에서는 차례가 그대로(첫 시도 근거가 흔들리지 않게), 다시 하면 바뀐다.
// 시계·Math.random 을 쓰지 않는다(같은 씨앗 = 같은 차례 · 시험이 고정 씨앗으로 잰다).
import type { KidsActivity } from '@/components/kids/contracts'

/** 섞는 활동 — 정답 자리가 발행본에서 고정돼 있던 듣기 판정 활동 여섯(게시판 3). */
export const ORDERED_KINDS = ['listen', 'listen-find', 'listen-move', 'listen-order', 'listen-color', 'sound-compare'] as const
export type OrderedKind = typeof ORDERED_KINDS[number]
export type SoundCompareSide = 'same' | 'different'

/** FNV-1a 32비트 — 문자열 씨앗을 수로. */
function hash(text: string): number {
  let h = 0x811c9dc5
  for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 0x01000193) }
  return h >>> 0
}

/** mulberry32 — 씨앗 하나에서 [0,1) 수열. */
function stream(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function choiceSeed(activityId: string, attempt: number): string {
  return `${activityId}#${Math.max(0, Math.floor(attempt))}`
}

/** 씨앗으로 정한 차례(Fisher–Yates). 원본은 바꾸지 않는다. */
export function seededOrder<T>(items: readonly T[], seed: string): T[] {
  return shuffleChoices(items, stream(hash(seed)))
}

/** 퀴즈 시작 한 번에 화면용 보기만 섞는다. 난수는 호출자가 주입한다. */
export function shuffleChoices<T>(items: readonly T[], next: () => number): T[] {
  const out = [...items]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(next() * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

export function isOrderedKind(kind: KidsActivity['kind']): kind is OrderedKind {
  return (ORDERED_KINDS as readonly string[]).includes(kind)
}

/** 같은 소리·다른 소리 단추의 좌우. */
export function soundCompareSides(seed: string): [SoundCompareSide, SoundCompareSide] {
  return seededOrder<SoundCompareSide>(['same', 'different'], seed) as [SoundCompareSide, SoundCompareSide]
}

/**
 * 화면에 넘길 활동 — 보기(choices · palette)만 씨앗 차례로 바꾼다. 정답(target · answer · sequence · pair)은 그대로.
 * sound-compare 는 단추 좌우(sides)를 더한다(화면 전용 칸 · 저장하지 않음).
 * 다른 활동은 받은 그대로 돌려준다.
 */
export function orderActivityChoices(activity: KidsActivity, attempt: number): KidsActivity {
  if (!isOrderedKind(activity.kind)) return activity
  const seed = choiceSeed(activity.id, attempt)
  switch (activity.kind) {
    case 'listen': case 'listen-find': case 'listen-move': case 'listen-order':
      return { ...activity, choices: seededOrder(activity.choices, seed) } as KidsActivity
    case 'listen-color':
      return { ...activity, palette: seededOrder(activity.palette, seed) } as KidsActivity
    case 'sound-compare':
      return { ...activity, sides: soundCompareSides(seed) } as KidsActivity
  }
}

const TRY_KEY = 'everyen-play-choice-try:v1'

/**
 * 시도 번호 — 그 활동 화면이 열릴 때마다 하나씩(기기 안). 저장소를 못 쓰면 0(그래도 활동마다 씨앗이 달라 자리가 고정되지 않는다).
 * 학습 기록이 아니다 — 차례를 정하는 데만 쓴다.
 */
export function nextChoiceAttempt(storage: Pick<Storage, 'getItem' | 'setItem'> | null, activityId: string): number {
  if (!storage) return 0
  try {
    const raw = storage.getItem(TRY_KEY)
    const map: Record<string, number> = raw ? JSON.parse(raw) : {}
    const attempt = Number.isInteger(map[activityId]) && map[activityId] >= 0 ? map[activityId] : 0
    map[activityId] = attempt + 1
    const keys = Object.keys(map)
    // 오래된 활동부터 덜어 둔다(코스 수백 개 · 자리 몇 KB).
    if (keys.length > 2000) for (const key of keys.slice(0, keys.length - 2000)) delete map[key]
    storage.setItem(TRY_KEY, JSON.stringify(map))
    return attempt
  } catch {
    return 0
  }
}
