// apps/web/src/lib/play-content/weekly-box.ts
// 주간 응원 상자 — 한 주에 3일 이상 놀면 그 주에 한 번 열린다.
// 내용은 정해진 순서(응원 카드 앨범의 다음 장)라서 뽑기·확률·구매가 없다. 열기는 성장에 산입하지 않는다.

import type { CompanionId } from './companions'
import type { PlayGrowth } from './growth'

export const BOX_DAYS = 3

export interface CheerCard { companion: CompanionId; line: string; /** 1 = 첫 앨범, 2 = 두 번째 앨범(다 자란 모습) */ season: 1 | 2 }

/** 응원 카드 앨범 — 동료마다 한 장, 이 순서대로 모인다 */
export const CHEER_CARDS: readonly CheerCard[] = [
  { companion: 'mina', line: '이번 주 세 번이나 왔네! 같이 스티커 붙이자', season: 1 },
  { companion: 'dragon', line: '네 목소리 덕분에 날개가 튼튼해졌어', season: 1 },
  { companion: 'doha', line: '꾸준한 탐험가에게 주는 번개 배지야', season: 1 },
  { companion: 'lumi', line: '잘 들어 준 귀에 달빛 음표를 줄게', season: 1 },
  { companion: 'sera', line: '이번 주도 멋졌어. 다음엔 더 먼 낱말 섬으로 가자', season: 1 },
  { companion: 'momo', line: '책장을 넘길 때마다 지혜가 반짝였어', season: 1 },
  { companion: 'jun', line: '포기하지 않는 기사에게 경례!', season: 1 },
  { companion: 'kiko', line: '네 글씨가 점점 또렷해지고 있어', season: 1 },
  { companion: 'nova', line: '기억한 낱말이 별자리가 되었어', season: 1 },
  { companion: 'mina', line: '무지개 별이 된 나랑 다음 노래 부르자', season: 2 },
  { companion: 'dragon', line: '하늘 드래곤이 된 건 네 목소리 덕분이야', season: 2 },
  { companion: 'doha', line: '번개 영웅 둘이서 어려운 낱말도 문제없어', season: 2 },
  { companion: 'lumi', line: '별빛 귀로 네 발음이 또렷이 들려', season: 2 },
  { companion: 'sera', line: '낱말 마스터끼리 새 이야기 섬을 찾자', season: 2 },
  { companion: 'momo', line: '현자 모모가 인정한 독서왕!', season: 2 },
  { companion: 'jun', line: '네가 쓴 문장이 내 망토보다 빛나', season: 2 },
  { companion: 'kiko', line: '마법 붓으로 네 이름을 별에 새겼어', season: 2 },
  { companion: 'nova', line: '네 낱말 은하가 이렇게 넓어졌어', season: 2 },
]

/** 첫 앨범 장 수 — 다 모으면 두 번째 앨범(다 자란 모습·새 대사)으로 이어진다 */
export const ALBUM_SIZE = 9

export interface WeeklyBoxState {
  /** 이번 주 식별(주 시작 일 번호) — 기록이 없으면 null */
  weekId: number | null
  ready: boolean
  openedThisWeek: boolean
  daysLeft: number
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
    daysLeft: Math.max(0, BOX_DAYS - growth.daysThisWeek),
    card: CHEER_CARDS[index],
    collected,
  }
}

/** 저장값 정리: 숫자만, 중복 제거 */
export function cleanOpened(saved: unknown): number[] {
  return Array.isArray(saved) ? [...new Set(saved.filter((item): item is number => Number.isInteger(item)))] : []
}
