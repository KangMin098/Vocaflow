// apps/web/src/lib/play-content/pet-wish.ts
// 「오늘의 부탁」 — 하루 한 번 동료가 영어로 원하는 간식·장난감을 말하고, 아이가 듣고 맞는 것을 고르면 특별 반응을 한다.
// 부탁은 날짜(일 번호)와 동료로만 정한다(뽑기·무작위 없음). 물건마다 문장이 세 가지라 여드레마다 다른 말로 부탁한다.
// 영어 글자는 먼저 들은 뒤에만 보여 준다(화면 — PetWish.tsx). 틀려도 잃는 것 없이 다시 듣는다. 금화를 쓰지 않는다.
// 성장·숙달·기분·금화에 산입하지 않는다. 들었는지·들어줬는지는 이 기기 저장(everyen-play-wish:<아이>)에 낱말 표식 배열로 남긴다
// — 배열이라 hub-sync 합치기(합집합)에서 두 기기 기록이 함께 남는다. 시각은 인자(일 번호)로 받는다.

import { CARE_ITEMS, type CareId } from './pet-care'
import { COMPANIONS, type CompanionId } from './companions'
import type { Phrase } from './companion-phrases'

export interface PetWish {
  /** 동료가 원하는 것 */
  want: CareId
  /** 동료가 하는 영어 부탁(쉬운 낱말 · 짧은 문장) */
  en: string
  /** 들어준 뒤에 보여 주는 뜻 */
  ko: string
  /** 들어줬을 때 동료의 고마움 한 마디 */
  thanks: Phrase
}

type Line = Pick<PetWish, 'en' | 'ko'>

/** 아이템마다 부탁 세 줄 — 원하는 물건의 영어 낱말이 문장 안에 들어 있다. 여드레마다 다음 줄로 바뀐다 */
const LINES: Record<CareId, { lines: readonly [Line, Line, Line]; thanks: Phrase }> = {
  cookie: { lines: [{ en: 'I want a cookie!', ko: '쿠키가 먹고 싶어!' }, { en: 'Can I have a cookie, please?', ko: '쿠키 하나 줄래?' }, { en: 'A cookie for me, please!', ko: '나한테 쿠키 하나 줘!' }], thanks: { en: 'A cookie! Thank you!', ko: '쿠키다! 고마워!' } },
  berries: { lines: [{ en: 'Can I have some berries?', ko: '베리 좀 먹어도 돼?' }, { en: 'I want some berries!', ko: '베리가 먹고 싶어!' }, { en: 'I am hungry. Berries, please!', ko: '배고파. 베리 주세요!' }], thanks: { en: 'Berries! Yummy!', ko: '베리다! 맛있어!' } },
  milk: { lines: [{ en: 'Milk, please!', ko: '우유 주세요!' }, { en: 'Can I have some milk?', ko: '우유 좀 마셔도 돼?' }, { en: 'I am thirsty. I want milk!', ko: '목말라. 우유 마시고 싶어!' }], thanks: { en: 'Milk! Thank you!', ko: '우유다! 고마워!' } },
  cake: { lines: [{ en: 'I want some cake!', ko: '케이크가 먹고 싶어!' }, { en: 'Can I have a piece of cake?', ko: '케이크 한 조각 줄래?' }, { en: 'It is party time! Cake, please!', ko: '파티 시간이야! 케이크 주세요!' }], thanks: { en: 'Cake! I love it!', ko: '케이크다! 정말 좋아!' } },
  ball: { lines: [{ en: "Let's play with the ball!", ko: '공 가지고 놀자!' }, { en: 'Throw the ball to me!', ko: '나한테 공 던져 줘!' }, { en: 'Where is my ball?', ko: '내 공 어디 있어?' }], thanks: { en: 'The ball! Yay!', ko: '공이다! 신난다!' } },
  yarn: { lines: [{ en: "Let's roll the yarn!", ko: '털실 굴리면서 놀자!' }, { en: 'I want to play with the yarn!', ko: '털실 가지고 놀고 싶어!' }, { en: 'Can you give me the yarn?', ko: '털실 줄 수 있어?' }], thanks: { en: 'Yarn! Roll, roll!', ko: '털실이다! 데굴데굴!' } },
  duck: { lines: [{ en: 'Where is my duck?', ko: '내 오리 어디 있어?' }, { en: 'I want my duck!', ko: '내 오리 갖고 싶어!' }, { en: 'Can I play with the duck?', ko: '오리랑 놀아도 돼?' }], thanks: { en: 'My duck! Quack!', ko: '내 오리다! 꽥!' } },
  wand: { lines: [{ en: "Let's play with the magic wand!", ko: '요술봉으로 마법 놀이 하자!' }, { en: 'I want the magic wand!', ko: '요술봉 갖고 싶어!' }, { en: 'Can I have the wand, please?', ko: '요술봉 줄래?' }], thanks: { en: 'Magic! Thank you!', ko: '마법이다! 고마워!' } },
}

/** 아이템마다 부탁 세 가지(같은 물건·다른 문장) — 미리 만들어 둬 같은 날·같은 동료면 늘 같은 객체다 */
export const WISH_LINES = {} as Record<CareId, readonly PetWish[]>
/** 아이템마다 첫 부탁(예전 이름 그대로) */
export const WISHES = {} as Record<CareId, PetWish>
for (const id of Object.keys(LINES) as CareId[]) {
  WISH_LINES[id] = LINES[id].lines.map(line => ({ want: id, en: line.en, ko: line.ko, thanks: LINES[id].thanks }))
  WISHES[id] = WISH_LINES[id][0]
}

const ORDER: readonly CareId[] = CARE_ITEMS.map(item => item.id)
const mod = (value: number, n: number) => ((value % n) + n) % n
const safeDay = (day: number) => (Number.isInteger(day) ? day : 0)

/** 동료마다 다른 출발점(id 로 결정) */
function seed(id: CompanionId): number {
  let hash = 0
  for (const char of id) hash = (hash * 31 + char.charCodeAt(0)) >>> 0
  return hash
}

/** 여드레 묶음 번호 — 묶음마다 물건 순서가 한 칸 밀리고 문장이 바뀐다 */
const cycleOf = (day: number) => Math.floor(safeDay(day) / ORDER.length)

/**
 * 오늘 이 동료의 부탁(무작위 없음).
 * - 물건: 3은 아이템 수 8과 서로소라 여드레 묶음 안에서 여덟 물건이 한 번씩 나오고, 묶음마다 한 칸씩 밀려 같은 요일에 같은 물건이 오지 않는다.
 *   묶음 안에서는 하루에 3칸, 묶음 경계에서는 4칸 움직여 바로 앞날과 같은 물건이 이어지지 않는다.
 * - 문장: 묶음마다 다음 줄 — 같은 물건·같은 문장은 세 묶음(약 24일)에 한 번 돌아온다.
 */
export function wishFor(day: number, id: CompanionId): PetWish {
  const d = safeDay(day)
  const cycle = cycleOf(d)
  const want = ORDER[mod(d * 3 + cycle + seed(id), ORDER.length)]
  const lines = WISH_LINES[want]
  return lines[mod(cycle + seed(id), lines.length)]
}

/** 고를 카드 네 장 — 원하는 것 하나와 다른 셋. 순서·구성은 날짜와 동료로 정해진다 */
export const WISH_CHOICES = 4
export function wishChoices(day: number, id: CompanionId): CareId[] {
  const want = wishFor(day, id).want
  const others = ORDER.filter(item => item !== want)
  const start = mod(safeDay(day) * 2 + seed(id), others.length)
  const picked = Array.from({ length: WISH_CHOICES - 1 }, (_, index) => others[(start + index) % others.length])
  const at = mod(safeDay(day) + seed(id), WISH_CHOICES)
  return [...picked.slice(0, at), want, ...picked.slice(at)]
}

/** 고른 것이 부탁한 것인지 — 틀려도 잃는 것 없이 다시 들어 본다 */
export function isWished(wish: PetWish, picked: CareId): boolean { return wish.want === picked }

// ── 저장(everyen-play-wish:<아이>) ─────────────────────────────

export type WishMark = 'heard' | 'done'
export const WISH_LOG_MAX = 60
const TOKEN = /^(-?\d{1,7}):([a-z]{1,20}):(heard|done)$/
const COMPANION_IDS = new Set<string>(COMPANIONS.map(companion => companion.id))

export function wishToken(day: number, id: CompanionId, mark: WishMark): string { return `${safeDay(day)}:${id}:${mark}` }

/** 저장값 정리: 아는 동료·정수 일 번호·두 표식만, 겹침 없이 날짜순, 최근 60개 */
export function cleanWishLog(saved: unknown): string[] {
  if (!Array.isArray(saved)) return []
  const seen = new Set<string>()
  const out: { token: string; day: number }[] = []
  for (const entry of saved) {
    if (typeof entry !== 'string' || seen.has(entry)) continue
    const match = TOKEN.exec(entry)
    if (!match || !COMPANION_IDS.has(match[2])) continue
    seen.add(entry)
    out.push({ token: entry, day: Number(match[1]) })
  }
  // 같은 날 안에서는 들어온 순서를 지킨다(정렬은 안정)
  return out.sort((a, b) => a.day - b.day).slice(-WISH_LOG_MAX).map(entry => entry.token)
}

export function hasWishMark(log: readonly string[], day: number, id: CompanionId, mark: WishMark): boolean {
  if (mark === 'heard' && log.includes(wishToken(day, id, 'done'))) return true
  return log.includes(wishToken(day, id, mark))
}

/** 표식 하나 더하기(이미 있으면 그대로) */
export function markWish(log: readonly string[], day: number, id: CompanionId, mark: WishMark): string[] {
  if (log.includes(wishToken(day, id, mark))) return [...log]
  return cleanWishLog([...log, wishToken(day, id, mark)])
}
