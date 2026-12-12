// apps/web/src/lib/play-content/__tests__/companions.test.ts
import { describe, expect, it } from 'vitest'
import { availableCompanions, companionState, COMPANIONS } from '../companions'
import { cleanEquipped, DECORATIONS, decorationsFor, decorationStates, placeOf, toggleEquipped } from '../decorations'
import type { PlayGrowth } from '../growth'

function growth({ listen = 0, speak = 0, read = 0, write = 0, known = 0, days = 0 } = {}): PlayGrowth {
  const s = (total: number) => ({ total, today: 0, week: 0 })
  return { skills: { listen: s(listen), speak: s(speak), read: s(read), write: s(write) }, words: { known, met: known, next: 10, previous: 0 }, listening: { week: null, lastWeek: null }, daysThisWeek: days }
}
const byId = (id: string) => COMPANIONS.find(companion => companion.id === id)!

describe('애니풍 동료 — 담당 기능의 실제 놀이(훈련)로만 자란다', () => {
  it('그 기능을 한 번도 안 했으면 알도 없다', () => {
    const state = companionState(byId('lumi'), growth({ speak: 50 }), 1)
    expect(state.stage).toBe(0)
    expect(state.next).toBe('듣기 훈련 1번이면 알을 받아요')
  })
  it('문턱(1·10·30·60·100)마다 한 단계, 남은 횟수는 실제 값', () => {
    expect(companionState(byId('momo'), growth({ read: 1 }), 1)).toMatchObject({ stage: 1, trained: 1, next: '읽기 훈련 9번 더' })
    expect(companionState(byId('momo'), growth({ read: 59 }), 1)).toMatchObject({ stage: 3, next: '읽기 훈련 1번 더' })
    expect(companionState(byId('kiko'), growth({ write: 140 }), 1)).toMatchObject({ stage: 5, next: null })
  })
  it('노바는 기억한 낱말(FSRS) 수로만 자란다', () => {
    expect(companionState(byId('nova'), growth({ listen: 99 }), 1)).toMatchObject({ stage: 0, next: '낱말 1개를 기억하면 알을 받아요' })
    expect(companionState(byId('nova'), growth({ known: 45 }), 1)).toMatchObject({ stage: 2, trained: 45, next: '낱말 15개 더 기억하기' })
  })
  it('또래 파트너(세라·준)는 네 기능 놀이 합(모험)으로 자란다', () => {
    expect(companionState(byId('sera'), growth({ listen: 10, speak: 5, read: 3, write: 2 }), 1)).toMatchObject({ stage: 2, trained: 20, next: '모험 40번 더' })
    expect(companionState(byId('sera'), growth({ listen: 40 }), 1).progress).toBe(0.5)
    expect(companionState(byId('jun'), growth(), 1)).toMatchObject({ stage: 0, next: '어떤 놀이든 1번이면 함께해요' })
  })
  it('아기형만 두지 않는다 — 꼬마 동료·저학년 친구·고학년 파트너가 모두 있다', () => {
    const ages = new Set(COMPANIONS.map(companion => companion.age))
    expect(ages).toEqual(new Set(['little', 'junior', 'older']))
    expect(companionState(byId('mina'), growth({ read: 10 }), 1).stage).toBe(2)
  })
  it('드래곤은 길들이기 규칙을 그대로 쓴다', () => {
    expect(companionState(byId('dragon'), growth({ speak: 5, listen: 1 }), 1).stage).toBe(2)
  })
  it('원화가 없는 동료는 장면에 나오지 않는다', () => {
    const shown = availableCompanions(growth({ speak: 5, listen: 5, read: 5, write: 5, known: 5 }), 1).map(state => state.companion.id)
    expect(shown).toEqual(COMPANIONS.filter(companion => companion.hasArt).map(companion => companion.id))
  })
})

describe('꾸미기 아이템 — 실제 이정표로만 해금, 장착은 최대 3개', () => {
  it('조건에 닿은 아이템만 열린다', () => {
    const open = decorationStates(growth({ known: 12, days: 3, read: 10 })).filter(state => state.unlocked).map(state => state.decoration.id)
    expect(open).toEqual(['star-lamp', 'ribbon-cushion', 'flower-pot'])
    expect(decorationStates(growth({ known: 25 })).find(state => state.decoration.id === 'rainbow-mat')?.left).toBe(5)
  })
  it('리본 방석은 누적 논 날로 열려 주가 바뀌어도 다시 잠기지 않는다', () => {
    const g = { ...growth({ days: 0 }), playDays: 5 }
    expect(decorationStates(g).find(state => state.decoration.id === 'ribbon-cushion')?.unlocked).toBe(true)
    expect(decorationsFor('home', g)).toContain('ribbon-cushion')
  })
  it('저장값에서 잠긴·모르는·중복·착용이 아닌(옛 집·정원) 아이템을 뺀다', () => {
    expect(cleanEquipped(['explorer-hat', 'crown', 'nope', 'explorer-hat'], { ...growth({ known: 12 }), playDays: 7 })).toEqual(['explorer-hat'])
    expect(cleanEquipped(['star-lamp', 'moon-lantern', 'new-year-kite', 'abc-bag'], growth({ known: 25 }), ['moon-lantern', 'new-year-kite'])).toEqual(['abc-bag'])
  })
  it('토글: 넣고 빼고, 다섯째는 가장 오래된 것을 밀어내고, 같은 착용 자리는 바꿔 쓴다', () => {
    expect(toggleEquipped(['crown'], 'crown')).toEqual([])
    expect(toggleEquipped(['crown', 'red-glasses', 'green-scarf', 'abc-bag'], 'star-cape')).toEqual(['red-glasses', 'green-scarf', 'abc-bag', 'star-cape'])
    expect(toggleEquipped(['crown', 'red-glasses'], 'wizard-hat')).toEqual(['red-glasses', 'wizard-hat'])
    expect(toggleEquipped(['crown'], 'red-glasses')).toEqual(['crown', 'red-glasses'])
  })
  it('집·정원 아이템은 동료에게 입히지 못한다', () => {
    expect(toggleEquipped(['crown'], 'holiday-tree')).toEqual(['crown'])
    expect(toggleEquipped([], 'star-lamp')).toEqual([])
  })
  it('아이템마다 쓰는 곳이 정해져 있다 — 착용 자리가 있는 것만 wear', () => {
    for (const item of DECORATIONS) expect(item.place === 'wear').toBe(Boolean(item.wear))
    expect(DECORATIONS.filter(item => item.place === 'garden').map(item => item.id)).toEqual(['mic-flag', 'pencil-fence', 'new-year-kite', 'holiday-tree', 'pumpkin-lantern'])
    expect(placeOf('moon-lantern')).toBe('home')
    expect(placeOf('treasure')).toBe('home')
    expect(decorationsFor('garden', growth({}), ['holiday-tree', 'crown'])).toEqual(['holiday-tree'])
  })
  it('등급은 해금 문턱을 따라 단계적으로 오른다(같은 종류 조건 안에서 문턱이 높으면 등급도 같거나 높다)', () => {
    const key = (rule: (typeof DECORATIONS)[number]['rule']) => rule.kind === 'skill' ? `skill-${rule.skill}` : rule.kind
    for (const a of DECORATIONS) for (const b of DECORATIONS) {
      if (key(a.rule) === key(b.rule) && a.rule.at < b.rule.at) expect(a.tier).toBeLessThanOrEqual(b.tier)
    }
    expect(DECORATIONS.filter(item => item.tier === 4).map(item => item.id)).toEqual(['treasure', 'tiara'])
  })
})
