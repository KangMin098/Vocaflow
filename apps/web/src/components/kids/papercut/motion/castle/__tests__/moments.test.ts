import { describe, expect, it } from 'vitest'
import { builtPieces, completesLevel, LEVEL_PARTS, momentLength, PIECES, UNITS_PER_LEVEL } from '../build'
import atlas from '../castle-atlas.json'
import { MOMENT_CATALOG, MOMENT_SEQUENCES } from '../moment-scene'
import { validateSequence } from '../sequence'
import { blockGrid, TRANSITION_S } from '../transition-scene'

describe('짓는 성', () => {
  it('레벨 다섯 × 유닛 여섯 = 30조각이고 이름이 겹치지 않으며 그림이 모두 있다', () => {
    expect(PIECES).toHaveLength(LEVEL_PARTS.length * UNITS_PER_LEVEL)
    expect(new Set(PIECES.map(p => p.id)).size).toBe(30)
    for (const p of PIECES) for (const b of p.bits) expect(Object.keys(atlas.frames)).toContain(b.art)
  })
  it('마친 만큼만 보이고, 한 유닛에 한 조각씩 늘며, 지은 것은 사라지지 않는다', () => {
    for (let n = 0; n < 30; n++) expect(builtPieces(n + 1).slice(0, n)).toEqual(builtPieces(n))
    expect(builtPieces(-3)).toHaveLength(0); expect(builtPieces(99)).toHaveLength(30); expect(builtPieces(NaN)).toHaveLength(0)
  })
  it('떠 있는 조각이 없다: 창·지붕·깃발·판자는 받치는 것 뒤에 온다', () => {
    const at = (id: string) => PIECES.findIndex(p => p.id === id)
    for (const [a, b] of [['wall', 'gate-left'], ['wall', 'window-1'], ['tower-left', 'tower-left-2'], ['tower-left-2', 'window-3'], ['tower-right-2', 'roof-right'], ['roof-left', 'flag-left'], ['piers', 'plank-1'], ['step', 'step-2']]) expect(at(a), `${a} < ${b}`).toBeLessThan(at(b))
  })
  it('여섯째 유닛마다 레벨이 끝난다', () => { expect([...Array(31).keys()].filter(completesLevel)).toEqual([6, 12, 18, 24, 30]) })
  it('같은 큰 연출은 하루 한 번만 길게', () => { expect(momentLength(null, '2026-12-25')).toBe('full'); expect(momentLength('2026-12-25', '2026-12-25')).toBe('short'); expect(momentLength('2026-12-24', '2026-12-25')).toBe('full') })
})
describe('큰 순간의 시간표', () => {
  it('있는 부품·동작만 부른다', () => { for (const s of Object.values(MOMENT_SEQUENCES)) expect(validateSequence(s, MOMENT_CATALOG)).toEqual([]) })
  it('길이 한도: 유닛 2.5초 · 레벨 4초 · 짧은 판 1초 · 손님 3초', () => {
    expect(Object.fromEntries(Object.entries(MOMENT_SEQUENCES).map(([k, s]) => [k, s.ms]))).toMatchObject({ 'unit-done': 2500, 'level-up': 4000, 'unit-done-short': 1000, 'level-up-short': 1000, 'guest-opens': 3000 })
  })
  it('유닛 마침과 레벨 승급은 말이 시작되면 새 움직임을 시작하지 않는다', () => {
    for (const k of ['unit-done', 'level-up'] as const) { const steps = MOMENT_SEQUENCES[k].steps, say = steps.find(s => s.part === 'line')!; expect(steps.filter(s => s.at > say.at)).toEqual([]) }
  })
})
describe('장면 전환', () => {
  it('0.5~0.8초 안에서 덮였다 열린다', () => { const t = TRANSITION_S.cover + TRANSITION_S.open; expect(t).toBeGreaterThanOrEqual(0.5); expect(t).toBeLessThanOrEqual(0.8 + 1e-9) })
  it('블록이 어느 화면이든 빈틈없이 덮는다', () => {
    for (const [w, h] of [[1024, 768], [844, 390], [390, 844], [1366, 1024]]) {
      const u = Math.max(1.15, Math.max(w, h) / 820), g = blockGrid(w, h, u), bw = 128 * u * 1.02, bh = 62 * u * 1.02
      for (let x = 1; x < w; x += 13) for (let y = 1; y < h; y += 13) if (!g.some(c => x >= c.x && x <= c.x + bw && y <= c.y && y >= c.y - bh)) throw new Error(`gap ${w}x${h} at ${x},${y}`)
    }
  })
})
