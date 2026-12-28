// apps/web/src/lib/play-world/friends/hero-looks.ts
// 61차(PLAY_WORD_FRIENDS_WORLD_DESIGN 「지금 하는 범위」) — 주인공은 처음에 넷 가운데 하나를 고르고, 그 아이가 섬 3 · 5 를 마치며 자란다.
// 모습(귀여움 → 씩씩함 → 멋짐)은 저장하지 않는다: 마친 섬 수에서 매번 셈한다(섬 1~3 · 섬 4~5 · 섬 6 과 열린 바다).
// 이미 저장된 값(hero_picks 의 무리별 picks)은 마이그레이션 없이 「첫 모습의 고른 아이」로 읽는다.
// PLAY_FRIENDS 가 켜졌을 때만 쓰인다. 꺼져 있으면 hero-picks 의 무리별 고르기가 지금 그대로다.
import { castOf, firstOf, groupOf, INTRO_NAME, isWho, TEMPER, type Group, type Temper, type Who } from '@/components/kids/papercut/motion/grow/cast'
import { groupAt, type Picks } from '@/components/kids/papercut/motion/grow/growth'

export type Look = Group

/** 마친 섬 수 → 모습. 0~2(섬 1~3 을 하는 중) → 1 · 3~4 → 2 · 5~ → 3. 무리 셈(groupAt)과 같은 경계다 */
export const lookAt = (islandsDone: number): Look => groupAt(islandsDone)

/** 그 아이가 그 모습으로 자란 이름: 같은 결(TEMPER)의 그 무리 주인공 */
export function grownAs(first: Who, look: Look): Who {
  const temper = TEMPER[first]
  return castOf(look).find(w => TEMPER[w] === temper) ?? firstOf(look)
}

/** 저장된 picks 에서 첫 모습의 고른 아이를 읽는다.
 *  ① picks[1] 이 있으면 그것 ② 없으면 뒤 무리에서 고른 아이를 같은 결의 첫 모습으로 되돌린다 ③ 아무것도 없으면 null(아직 안 골랐다) */
export function firstLookOf(picks: Picks): Who | null {
  for (const g of [1, 2, 3] as const) {
    const w = picks[g]
    if (isWho(w) && groupOf(w) === g) return g === 1 ? w : grownAs(w, 1)
  }
  return null
}

/** 장면에 넘길 무리별 이름: 한 아이의 세 모습. 고르지 않았으면 첫째의 세 모습 */
export function grownPicks(picks: Picks): Picks {
  const first = firstLookOf(picks) ?? firstOf(1)
  return { 1: first, 2: grownAs(first, 2), 3: grownAs(first, 3) }
}

/** 지금 모습의 이름 */
export const heroNow = (picks: Picks, islandsDone: number): Who => grownPicks(picks)[lookAt(islandsDone)]!

/** 앱을 열 때 띄울 고르기: 첫 모습을 아직 고르지 않았고 본 적도 없으면 1. 섬 3 · 5 뒤에는 고르기가 없다(자란다) */
export const pickOnOpen = (picks: Picks, met: readonly Group[]): Group | null => (firstLookOf(picks) || met.includes(1) ? null : 1)

/** 62차 네 주인공의 이름(가칭 · PLAY_WORD_FRIENDS_STORY §3). 결(TEMPER)로 잇는다 — 세 모습이 같은 이름이다.
 *  Kit 탐험가 = curious · Jun 돌봄이 = brave · Ari 웃음꾼 = playful · Mo 생각쟁이 = calm.
 *  옛 이름(Pip · Tug …)은 이제 말벗 명단의 이름이라 PLAY_FRIENDS 가 켜지면 주인공에 쓰지 않는다 */
export const HERO_NAMES: Readonly<Record<Temper, string>> = { curious: 'Kit', brave: 'Jun', playful: 'Ari', calm: 'Mo' }
export const heroNameOf = (who: Who): string => HERO_NAMES[TEMPER[who]]

/** PLAY_FRIENDS 가 켜졌는가(아이 화면 · 이 탭). PlayHeroes 가 홈 · 코스를 열 때 넘긴다 */
let named = false
export function setHeroNames(on: boolean): void { named = on }
export const heroNames = (): boolean => named
/** 화면 읽기 · 장면에 쓰는 주인공 이름: 켜져 있으면 Kit · Jun · Ari · Mo, 꺼져 있으면 지금 그대로(INTRO_NAME) */
export const leadName = (who: Who): string => (named ? heroNameOf(who) : INTRO_NAME[who])
