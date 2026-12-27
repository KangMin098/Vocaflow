import { describe, expect, it } from 'vitest'
import { PART_USES, validateSequence } from '../../castle/sequence'
import { fitStage } from '../../castle/gate-scene'
import { coverShape, inside, type CoverKind } from '../covers'
import { BOOK, cardRect, coverQuad, STAGE_PARTS, STAGE_SCENE_CATALOG, STAGE_SEQUENCES, trainLayout } from '../stage-scenes'

const SIZES = [[1180, 820], [1024, 768], [844, 390], [768, 1024], [1366, 1024]] as const, KINDS: CoverKind[] = ['page', 'roll', 'fold']
const share = (kind: CoverKind, phase: 'cover' | 'open', k: number, w: number, h: number) => { const c = coverShape(kind, phase, k, w, h); let n = 0, all = 0; for (let x = 0.5; x < w; x += 17) for (let y = 0.5; y < h; y += 17) { all++; if (c.polys.some(p => inside(p.points, x, y))) n++ } return n / all }
describe('장면 전환 셋', () => {
  it('다 덮인 순간에는 어느 화면에서도 빈틈이 없다', () => { for (const k of KINDS) for (const [w, h] of SIZES) { expect(share(k, 'cover', 1, w, h), `${k} ${w}`).toBe(1); expect(share(k, 'open', 0, w, h), `${k} ${w}`).toBe(1) } })
  it('처음과 끝에는 아무것도 가리지 않는다', () => { for (const k of KINDS) for (const [w, h] of SIZES) { expect(share(k, 'cover', 0, w, h)).toBeLessThanOrEqual(0.025); expect(share(k, 'open', 1, w, h)).toBeLessThanOrEqual(0.025) } })
  it('덮는 동안 되돌아가지 않는다', () => { for (const k of KINDS) { let last = -1; for (let t = 0; t <= 1.0001; t += 0.1) { const s = share(k, 'cover', Math.min(1, t), 1024, 768); expect(s).toBeGreaterThanOrEqual(last - 1e-9); last = s } } })
  it('구슬은 구른 거리만큼만 돈다', () => { const a = coverShape('roll', 'cover', 0.2, 1000, 700).ball!, b = coverShape('roll', 'cover', 0.7, 1000, 700).ball!; expect((b.turn - a.turn) * a.r).toBeCloseTo(b.x - a.x, 6) })
})
describe('문장 기차', () => {
  it('낱말 1~8개가 모두 화면 안에 들어온다', () => { for (let n = 1; n <= 8; n++) { const l = trainLayout(n); expect(l.cars).toHaveLength(n); expect(l.stop).toBeGreaterThanOrEqual(0); expect(l.stop + (l.engine + 156) * l.scale).toBeLessThanOrEqual(1280); expect(l.scale).toBeGreaterThan(0.6) } })
  it('낱말은 읽는 차례대로 왼쪽부터', () => { const c = trainLayout(6).cars; expect([...c].sort((a, b) => a - b)).toEqual(c) })
})
describe('팝업 책', () => {
  it('닫힌 표지는 오른쪽, 펼친 표지는 왼쪽에 눕는다', () => { expect(coverQuad(0)[2]).toBeGreaterThan(BOOK.x + 300); expect(coverQuad(1)[2]).toBeLessThan(BOOK.x - 300); expect(coverQuad(0.5)[3]).toBeLessThan(BOOK.y - 300) })
  it('들어간 끝은 영상이 놓이는 자리(3:2 를 다 보이게)와 같다', () => { for (const [w, h] of SIZES) { const r = cardRect(1, fitStage(w, h), w, h); expect(r.w / r.h).toBeCloseTo(1.5, 6); expect(Math.max(r.w / w, r.h / h)).toBeCloseTo(1, 6); expect(r.x).toBeCloseTo((w - r.w) / 2, 6) } })
})
describe('시간표', () => {
  it('있는 부품·동작만 부르고 길이 한도를 지킨다', () => { for (const s of Object.values(STAGE_SEQUENCES)) { expect(validateSequence(s, STAGE_SCENE_CATALOG)).toEqual([]); expect(s.ms).toBeLessThanOrEqual(2000) } })
  it('기차: 말하는 동안에는 새 움직임이 없고, 떠나는 것은 따로 있다', () => { const s = STAGE_SEQUENCES['train-comes'].steps, say = s.find(x => x.part === 'line')!; expect(s.filter(x => x.at > say.at)).toEqual([]); expect(say.at).toBeGreaterThanOrEqual(1200) })
  it('부품마다 쓰는 자리가 셋 이상', () => { for (const p of Object.values(STAGE_PARTS)) { expect(new Set(p.uses).size).toBeGreaterThanOrEqual(3); for (const u of p.uses) expect(PART_USES).toContain(u) } })
})
