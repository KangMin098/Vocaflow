// apps/web/src/lib/play-content/weekly-box.ts
// 주간 응원 상자 — 한 주에 3일 이상 놀면 그 주에 한 번 열린다.
// 아이 화면에는 남은 날을 세지 않는다(열렸는지 · 모은 카드만). 응원 문구는 영어.
// 내용은 정해진 순서(응원 카드 앨범의 다음 장)라서 뽑기·확률·구매가 없다. 열기는 성장에 산입하지 않는다.

import type { CompanionId } from './companions'
import type { PlayGrowth } from './growth'

export const BOX_DAYS = 3

export interface CheerCard { companion: CompanionId; line: string; /** 1 = 첫 앨범, 2 = 두 번째 앨범(다 자란 모습) */ season: 1 | 2 }

/** 응원 카드 앨범 — 동료마다 한 장, 이 순서대로 모인다 */
export const CHEER_CARDS: readonly CheerCard[] = [
  { companion: 'mina', line: "You came three times this week! Let's add a sticker", season: 1 },
  { companion: 'dragon', line: "Your voice made my wings strong", season: 1 },
  { companion: 'doha', line: "A lightning badge for a steady explorer", season: 1 },
  { companion: 'lumi', line: "A moon note for such good ears", season: 1 },
  { companion: 'sera', line: "Great week! Next time, a farther word island", season: 1 },
  { companion: 'momo', line: "Your wisdom sparkled with every page", season: 1 },
  { companion: 'jun', line: "A salute to a knight who never gives up", season: 1 },
  { companion: 'kiko', line: "Your letters are getting clearer", season: 1 },
  { companion: 'nova', line: "Your words became a star map", season: 1 },
  { companion: 'mina', line: "Sing the next song with rainbow star me", season: 2 },
  { companion: 'dragon', line: "Your voice made me a sky dragon", season: 2 },
  { companion: 'doha', line: "Two lightning heroes. Hard words are easy", season: 2 },
  { companion: 'lumi', line: "With star ears I hear you clearly", season: 2 },
  { companion: 'sera', line: "Word masters, let's find a new story island", season: 2 },
  { companion: 'momo', line: "Wise Momo says: reading champ!", season: 2 },
  { companion: 'jun', line: "Your sentence shines more than my cape", season: 2 },
  { companion: 'kiko', line: "I wrote your name on a star", season: 2 },
  { companion: 'nova', line: "Your word galaxy grew so big", season: 2 },
]

/** 첫 앨범 장 수 — 다 모으면 두 번째 앨범(다 자란 모습·새 대사)으로 이어진다 */
export const ALBUM_SIZE = 9

export interface WeeklyBoxState {
  /** 이번 주 식별(주 시작 일 번호) — 기록이 없으면 null */
  weekId: number | null
  ready: boolean
  openedThisWeek: boolean
  /** 이번에 열면 받을(또는 받은) 카드 */
  card: CheerCard
  /** 모은 카드 수 */
  collected: number
  /** 첫 앨범을 막 다 모았는지(이번 카드가 9번째) */
  albumDone: boolean
}

export function weeklyBox(growth: PlayGrowth, opened: readonly number[]): WeeklyBoxState {
  const weekId = growth.weeks?.at(-1)?.start ?? null
  const openedThisWeek = weekId !== null && opened.includes(weekId)
  const collected = Math.min(opened.length, CHEER_CARDS.length)
  const index = openedThisWeek ? (opened.indexOf(weekId!) % CHEER_CARDS.length) : (opened.length % CHEER_CARDS.length)
  return {
    albumDone: index === ALBUM_SIZE - 1 && openedThisWeek,
    weekId,
    ready: weekId !== null && !openedThisWeek && growth.daysThisWeek >= BOX_DAYS,
    openedThisWeek,
    card: CHEER_CARDS[index],
    collected,
  }
}

/** 저장값 정리: 숫자만, 중복 제거 */
export function cleanOpened(saved: unknown): number[] {
  return Array.isArray(saved) ? [...new Set(saved.filter((item): item is number => Number.isInteger(item)))] : []
}
