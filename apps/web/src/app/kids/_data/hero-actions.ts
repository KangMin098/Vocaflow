// apps/web/src/app/kids/_data/hero-actions.ts
'use server'
// 57차 — 고른 주인공 · 지은 말을 서버 칸(kids_child_profiles.hero_picks)에도 둔다. 기기를 바꿔도 이어진다.
// 보호자 본인 아이만(set_kids_child_hero_picks 가 auth.uid() 로 확인). 늦게 고친 값(at)만 들어가고, 남은 값을 돌려준다.
// 횟수 · 점수 · 기록은 보내지 않는다(picks · me · say · met · at 만).
import { guardianClient, UUID } from './profiles'
import { cleanHeroes, heroesForServer, type HeroStore } from '@/lib/play-device/hero-picks'

/** 서버에 올리고 서버에 남은 값을 돌려준다. 칸이 없는 옛 DB · 실패는 null — 기기 값만으로 그대로 돈다 */
export async function saveHeroPicks(childId: string, value: unknown): Promise<HeroStore | null> {
  if (typeof childId !== 'string' || !UUID.test(childId)) return null
  const body = heroesForServer(cleanHeroes(value))
  if (!body) return null
  try {
    const { db } = await guardianClient()
    const { data, error } = await db.rpc('set_kids_child_hero_picks', { p_child: childId, p_value: body })
    if (error) return null
    return cleanHeroes(data)
  } catch {
    return null
  }
}
