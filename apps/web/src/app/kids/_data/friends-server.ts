// apps/web/src/app/kids/_data/friends-server.ts
// 61차 말벗(PLAY_WORD_FRIENDS_WORLD_DESIGN 「지금 하는 범위」) — 서버 스위치와 홈에 넘길 말벗 모양.
// 켜기: 서버 환경값 PLAY_FRIENDS === '1'. 꺼져 있으면 홈 · 코스 · 승급 화면 어디에도 friends 키를 싣지 않는다 → 지금과 같다.
// 새 저장 · DB 쓰기 없음: 만난 말벗은 마친 레벨에서, 자람은 다시 만나기 기록(FSRS 안정도 · 명단 grows_when)에서 셈한다(되돌리지 않음은 기기의 자란 표).
import 'server-only'
import { CURRICULUM_UNITS } from '@/lib/play-content/curriculum-plan'
import { growthOf } from '@/components/kids/papercut/motion/grow/progress'
import { ROSTER } from '@/lib/play-world/friends/roster'
import { wordStabilities, wordFriendsView, type WordFriendsView } from '@/lib/play-world/friends/friends'
import { guardianClient, ownedChild } from './profiles'
import { readPlayWordEvidence } from './word-memory-server'
import { kstDayStartOf, wordMemory } from './word-memory'
import { earnedShards } from '@/lib/play-world/friends/goods'

export function playFriendsEnabled(env: Record<string, string | undefined> = process.env): boolean { return env.PLAY_FRIENDS === '1' }

/** 그 레벨 유닛의 새 낱말(말벗의 낱말 묶음) */
export const levelWords = (level: number): string[] => [...new Set(CURRICULUM_UNITS.filter(u => u.levelOrder === level).flatMap(u => u.newWords).map(w => w.toLowerCase()))]

/** 홈의 말벗. 기록을 못 읽으면 자람만 처음 모습으로 두고 만남은 그대로(마친 레벨은 이미 확인된 값) */
export async function loadWordFriends(childId: string, completedUnitIds: readonly string[], now: Date): Promise<WordFriendsView> {
  const { levelsDone } = growthOf(new Set(completedUnitIds), CURRICULUM_UNITS)
  let stabilities = new Map<string, number>(), reviewDays = 0
  try {
    const { db, guardianId } = await guardianClient()
    await ownedChild(db, guardianId, childId)
    const { evidence, reviews } = await readPlayWordEvidence(db, guardianId, childId)
    stabilities = wordStabilities(wordMemory(evidence, now))
    reviewDays = recallDays(reviews)
  } catch { /* 자람만 처음 모습 · 복습 빛조각은 0 */ }
  const done = new Set(completedUnitIds)
  const earned = earnedShards({ unitsDone: CURRICULUM_UNITS.filter(u => done.has(u.id)).length, reviewDays, booksDone: 0, promotionsPassed: promotionsPassed(levelsDone, done) })
  return { ...wordFriendsView(levelsDone, ROSTER, levelWords, stabilities), earned, levelsDone }
}

/** 63차 빛조각: 복습에서 낱말을 기억해 낸 날(KST 하루 한 번). 장면 응답(choice scene-*)은 빼고 맞힌 것만 */
export function recallDays(reviews: readonly { correct: boolean; created_at: string; choice?: string }[]): number {
  const days = new Set<number>()
  for (const r of reviews) { const at = new Date(r.created_at); if (r.correct && !r.choice?.startsWith('scene-') && Number.isFinite(at.getTime())) days.add(kstDayStartOf(at).getTime()) }
  return days.size
}
/** 승급 통과로 치는 레벨: 마친 레벨 가운데 다음 레벨의 유닛을 하나라도 마친 것(통과해야 다음 레벨로 간다 — 넘치게 세지 않는다) */
export function promotionsPassed(levelsDone: number, done: ReadonlySet<string>): number {
  let n = 0
  for (let level = 1; level <= Math.min(levelsDone, 29); level++) if (CURRICULUM_UNITS.some(u => u.levelOrder === level + 1 && done.has(u.id))) n++
  return n
}
