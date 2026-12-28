// apps/web/src/lib/play-content/__tests__/open-sea-harbor.test.ts
import { describe, expect, it } from 'vitest'
import { OPEN_SEA_HARBOR_THEMES, openSeaAfterRead, openSeaHarbor, retellLines, seededShuffle, type OpenSeaMenu } from '../open-sea-harbor'
import type { OpenSeaShelfBook } from '../open-sea-shelf'
import { THEMES } from '@/components/kids/papercut/motion/harbor/plan'
import menuCopy from '../open-sea-menu-r33.generated.json'

const shelfBook = (id: string, stage: 1 | 2 | 3 | 4): OpenSeaShelfBook => ({ id, title: `T-${id}`, cover: `https://x/${id}.png`, stage })
const menu = (rows: OpenSeaMenu['menu']): OpenSeaMenu => ({ menu: rows, after: {} })

describe('열린 바다 항구 차림(57차)', () => {
  it('차림표 주제 차례 · 칸 안은 차림표 차례 · 단계는 책장 단계 칸에', () => {
    const shelf = [shelfBook('a', 1), shelfBook('b', 1), shelfBook('c', 3), shelfBook('d', 2), shelfBook('e', 4)]
    const { themes, dropped } = openSeaHarbor(shelf, menu([
      { theme: 'food', stages: [['b', 'a'], [], ['c'], []] },
      // 차림표는 1단계라 적었지만 책장 단계(2)가 정한다
      { theme: 'animals', stages: [['d'], [], [], ['e']] },
    ]), () => null)
    expect(themes.map(t => t.id)).toEqual(['food', 'animals'])
    expect(themes[0].levels.map(l => l.map(b => b.id))).toEqual([['b', 'a'], [], ['c'], []])
    expect(themes[1].levels.map(l => l.map(b => b.id))).toEqual([[], ['d'], [], ['e']])
    expect(themes[0].levels[0][0]).toEqual({ id: 'b', title: 'T-b', cover: 'https://x/b.png' })
    expect(dropped).toBe(0)
  })
  it('차림표에 없는 책은 놓지 않고 수만 센다 · 책장에 없는 차림표 책은 건너뛴다 · 한 책은 한 배에만', () => {
    const { themes, dropped } = openSeaHarbor([shelfBook('a', 1), shelfBook('lost', 2)], menu([
      { theme: 'nature', stages: [['a', 'gone'], [], [], []] },
      { theme: 'feelings', stages: [['a'], [], [], []] },
    ]), () => null)
    expect(themes.map(t => t.id)).toEqual(['nature'])
    expect(themes.flatMap(t => t.levels.flat()).map(b => b.id)).toEqual(['a'])
    expect(dropped).toBe(1)
  })
  it('책 없는 주제 · 모르는 주제는 배를 대지 않는다 · 돛 그림이 없으면 첫 표지', () => {
    const { themes } = openSeaHarbor([shelfBook('a', 2)], menu([
      { theme: 'mystery', stages: [['a'], [], [], []] },
      { theme: 'stem', stages: [[], [], [], []] },
      { theme: 'folk_tale', stages: [[], ['a'], [], []] },
    ]), word => (word === 'castle' ? null : `/w/${word}.webp`))
    expect(themes).toEqual([{ id: 'tales', label: 'Old tales', picture: 'https://x/a.png', levels: [[], [{ id: 'a', title: 'T-a', cover: 'https://x/a.png' }], [], []] }])
  })
  it('차림표 주제 열 = 항구 배 열(plan.ts THEMES) · 사본은 272권 모두 한 번씩 · 읽은 뒤 한 가지가 모두 있다', () => {
    const rows = (menuCopy as unknown as OpenSeaMenu).menu
    expect(rows.map(r => OPEN_SEA_HARBOR_THEMES[r.theme]?.id)).toEqual(THEMES.map(t => t.id))
    for (const r of rows) { const meta = OPEN_SEA_HARBOR_THEMES[r.theme]; expect(THEMES.find(t => t.id === meta.id)).toMatchObject({ label: meta.label, word: meta.word }); expect(r.stages).toHaveLength(4) }
    const ids = rows.flatMap(r => r.stages.flat())
    expect(ids).toHaveLength(272)
    expect(new Set(ids).size).toBe(272)
    const after = (menuCopy as unknown as OpenSeaMenu).after
    expect(ids.every(id => after[id] && after[id].frame.includes('___') && retellLines(after[id].frame).length > 0)).toBe(true)
    // 아이에게 가는 사본에는 한국어 · 아는 낱말 비율이 없다
    expect(JSON.stringify({ menu: rows, after })).not.toMatch(/[가-힣]|known_ratio/)
  })
})

describe('읽은 뒤 한 가지(57차)', () => {
  const ills = Array.from({ length: 8 }, (_, i) => ({ idx: i, url: `https://x/p${i}.png` }))
  const pages = ills.slice(1).map(ill => ({ image: ill.url! }))
  const source = { page: 4, question: 'What color is the big fish?', frame: 'Kicchu wanted ___. Her mother asks, "Shouldn\'t it be ___?" At the end, the rods ___.', hints: ['fish', 'pond', 'fish'] }

  it('그림 셋 = 물음 쪽 + 멀리 떨어진 쪽 둘 · 섞은 차례는 책마다 같다 · 정답 표시는 담지 않는다', () => {
    const item = openSeaAfterRead('book-1', source, ills, pages)!
    expect(item.pictures).toHaveLength(3)
    expect(new Set(item.pictures)).toEqual(new Set(['https://x/p4.png', 'https://x/p1.png', 'https://x/p7.png']))
    expect(openSeaAfterRead('book-1', source, [...ills].reverse(), pages)).toEqual(item)
    expect(Object.keys(item).sort()).toEqual(['pictures', 'question', 'retell'])
    expect(item.retell).toEqual({ lines: ['Kicchu wanted ___.', 'Her mother asks, "Shouldn\'t it be ___?"', 'At the end, the rods ___.'], hints: ['fish', 'pond'] })
  })
  it('자료가 없거나 · 물음 쪽 그림이 없거나 · 다른 보기가 없거나 · 빈칸 문장이 없으면 건너뛴다', () => {
    expect(openSeaAfterRead('b', undefined, ills, pages)).toBeNull()
    expect(openSeaAfterRead('b', { ...source, page: 20 }, ills, pages)).toBeNull()
    expect(openSeaAfterRead('b', source, ills, [{ image: 'https://x/p4.png' }])).toBeNull()
    expect(openSeaAfterRead('b', { ...source, frame: 'No blanks here.' }, ills, pages)).toBeNull()
  })
  it('섞기는 원소를 잃지 않고 씨앗마다 같다', () => {
    const xs = ['a', 'b', 'c', 'd']
    expect(seededShuffle(xs, 7)).toEqual(seededShuffle(xs, 7))
    expect([...seededShuffle(xs, 7)].sort()).toEqual(xs)
    const firsts = new Set(Array.from({ length: 40 }, (_, s) => seededShuffle(xs, s)[0]))
    expect(firsts.size).toBeGreaterThan(1)
  })
})
