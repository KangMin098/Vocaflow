// apps/web/src/lib/play-content/__tests__/companion-personality.test.ts
import { describe, expect, it } from 'vitest'
import { cleanPetName, favouriteSnack, isRecallTurn, PET_NAME_MAX, recallLine } from '../companion-phrases'
import { COMPANIONS } from '../companions'
import { CARE_ITEMS } from '../pet-care'

const skills = (today: Partial<Record<'listen' | 'speak' | 'read' | 'write', number>>) => ({
  skills: {
    listen: { total: 9, today: today.listen ?? 0, week: 9 },
    speak: { total: 9, today: today.speak ?? 0, week: 9 },
    read: { total: 9, today: today.read ?? 0, week: 9 },
    write: { total: 9, today: today.write ?? 0, week: 9 },
  },
})

describe('동료 성격 — 이름 · 좋아하는 간식 · 오늘 기억', () => {
  it('좋아하는 간식은 동료마다 정해져 있고(같은 입력 같은 결과) 간식 중 하나다', () => {
    const snacks = new Set(CARE_ITEMS.filter(item => item.kind === 'snack').map(item => item.id))
    for (const companion of COMPANIONS) {
      const fav = favouriteSnack(companion.id)
      expect(snacks.has(fav)).toBe(true)
      expect(favouriteSnack(companion.id)).toBe(fav)
    }
    expect(new Set(COMPANIONS.map(companion => favouriteSnack(companion.id))).size).toBeGreaterThan(1)
  })

  it('기억 한 마디는 오늘 실제 기록에서 가장 많이 한 영역을 말한다', () => {
    expect(recallLine(skills({ speak: 3 }))).toBe('오늘 말하기 3번 같이 했지!')
    expect(recallLine(skills({ listen: 2, read: 5, write: 1 }))).toBe('오늘 읽기 5번 같이 했지!')
    expect(recallLine(skills({ listen: 4, speak: 4 }))).toBe('오늘 듣기 4번 같이 했지!')
  })

  it('오늘 한 게 없으면 탓하지 않고 초대한다', () => {
    const line = recallLine(skills({}))
    expect(line).toBe('오늘은 뭐 하고 놀까? 같이 해 보자!')
    expect(line).not.toMatch(/안 했|왜|0번/)
  })

  it('기억은 세 번에 한 번, 이름은 10자까지 정리하고 비면 기본 이름', () => {
    expect([1, 2, 3, 4, 5, 6].map(isRecallTurn)).toEqual([false, false, true, false, false, true])
    expect(cleanPetName('  별  이  ')).toBe('별 이')
    expect(cleanPetName('가나다라마바사아자차카타')).toHaveLength(PET_NAME_MAX)
    expect(cleanPetName('   ')).toBeNull()
    expect(cleanPetName(null)).toBeNull()
  })
})
