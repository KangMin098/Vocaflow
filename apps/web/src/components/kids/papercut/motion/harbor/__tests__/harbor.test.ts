import { describe, expect, it } from 'vitest'
import { berths, HULLS, moored, THEMES } from '../plan'

describe('열린 바다의 항구', () => {
  it('주제 열의 배가 겹치지 않고 화면 안에 닿는다', () => { expect(THEMES).toHaveLength(10); expect(HULLS).toHaveLength(10); for (let n = 1; n <= 10; n++) { const b = berths(n); expect(b).toHaveLength(n); for (const p of b) { expect(p.x - 180 * p.k).toBeGreaterThan(40); expect(p.x + 180 * p.k).toBeLessThan(1280) } for (const y of new Set(b.map(p => p.y))) { const row = b.filter(p => p.y === y).sort((a, c) => a.x - c.x); for (let i = 1; i < row.length; i++) expect(row[i].x - row[i - 1].x).toBeGreaterThan(330 * row[i].k) } } })
  it('책이 하나도 없는 주제는 배를 대지 않는다', () => { const t = (id: string, n: number) => ({ id, label: id, picture: '', levels: [[], Array.from({ length: n }, (_, i) => ({ id: `${id}${i}`, title: '', cover: '' })), [], []] }); expect(moored([t('a', 0), t('b', 2)]).map(x => x.id)).toEqual(['b']) })
})
