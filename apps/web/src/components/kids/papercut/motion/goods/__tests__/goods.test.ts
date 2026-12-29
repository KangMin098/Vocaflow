import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { HERO_KITS, openKit } from '../../rig/heroes'
import { goodOf, MAX_BAG, outfitNow, setOutfit, spotsOf, tidy, toggleWear, watchOutfit } from '../../rig/goods'
import { faceOf, fits, inBasket, nearestSpot, put, settle, spotsIn } from '../room'

const kits = Object.keys(HERO_KITS).flatMap(k => [1, 2, 3].flatMap(n => { const a = openKit(k, n); return a ? [[`${k}-${n}`, a] as const] : [] }))
describe('굿즈를 다는 점', () => {
  it('들어온 주인공 벌은 모두, 자세 열여섯마다 머리 · 목 · 가방의 점이 있고 판 안에 있다', () => { expect(kits.length).toBeGreaterThanOrEqual(10); for (const [n, a] of kits) { const s = spotsOf(a); expect(s, n).toBeTruthy(); for (const p of Object.keys(a.poses)) { const w = s![p]; expect(w, `${n} ${p}`).toHaveLength(9); for (const i of [0, 2, 5]) expect(w[i]).toBeLessThan(560); expect(w[1]).toBeLessThan(w[3] + 1) } } })
  it('걷기 두 장에서 가방은 늘 보인다', () => { for (const [n, a] of kits) for (const p of ['walk-a', 'walk-b']) expect(spotsOf(a)![p][8], `${n} ${p}`).toBe(1) })
})
describe('차림', () => {
  it('가방에는 셋까지, 모자와 목도리는 하나씩', () => { let o = tidy({}); for (const g of ['pip-badge', 'tug-badge', 'mip-keyring', 'dov-badge', 'hat-old', 'hat-kit', 'scarf-mo', 'pip-doll']) o = toggleWear(o, g); expect(o.bag).toEqual(['tug-badge', 'mip-keyring', 'dov-badge']); expect(o.bag).toHaveLength(MAX_BAG); expect(o.hat).toBe('hat-kit'); expect(toggleWear(o, 'hat-kit').hat).toBeUndefined() })
  it('바뀐 때만 알린다', () => { let n = 0; const off = watchOutfit(() => { n++ }); setOutfit({ hat: 'hat-kit' }); setOutfit({ hat: 'hat-kit', bag: [] }); off(); setOutfit(null); expect(n).toBe(1); expect(outfitNow().bag).toEqual([]) })
  it('이름을 모르면 굿즈가 아니다', () => { expect(goodOf('pip-sword')).toBeNull(); expect(goodOf('pip-badge')?.friend).toBe('pip') })
})
describe('선실의 자리', () => {
  it('배가 자랄수록 자리가 는다. 자리는 겹치지 않고 방 안에 있다', () => { const n = [1, 2, 3].map(t => spotsIn(t as 1).length); expect(n[0]).toBeLessThan(n[1]); expect(n[1]).toBeLessThan(n[2]); for (const t of [1, 2, 3] as const) for (const s of spotsIn(t)) { expect(s.x).toBeGreaterThan(120); expect(s.x).toBeLessThan(1380); expect(s.cap).toBeGreaterThanOrEqual(80); expect(s.y - (s.wall ? s.cap / 2 : s.cap)).toBeGreaterThan(-1) } })
  it('포스터는 벽에만, 나머지는 선반에만', () => { for (const s of spotsIn(2)) { expect(fits('pip-poster', s)).toBe(s.wall); expect(fits('pip-doll', s)).toBe(!s.wall) } })
  it('놓인 자리에 놓으면 자리를 바꾼다. 아무것도 사라지지 않는다', () => { const a = put({ a: 's0-0', b: 's0-1' }, 'a', 's0-1'); expect(a).toEqual({ a: 's0-1', b: 's0-0' }); expect(put({ b: 's0-1' }, 'c', 's0-1')).toEqual({ c: 's0-1' }); expect(put({ b: 's0-1' }, 'b', null)).toEqual({}) })
  it('모르는 자리 · 없는 굿즈 · 몸에 단 것은 선반에서 빠져 바구니나 몸에 있다', () => { const own = ['pip-doll', 'tug-badge', 'mip-figure'], at = settle({ 'pip-doll': 's9-9', 'tug-badge': 's0-0', 'mip-figure': 's0-1', 'dov-doll': 's0-2' }, own, 1, { bag: ['tug-badge'] }); expect(at).toEqual({ 'mip-figure': 's0-1' }); expect(inBasket(own, at, { bag: ['tug-badge'] })).toEqual(['pip-doll']) })
  it('가까운 자리에 붙고, 멀면 바구니로 간다', () => { const s = spotsIn(1)[2]; expect(nearestSpot('pip-doll', s.x + 20, s.y - 80, 1)?.id).toBe(s.id); expect(nearestSpot('pip-doll', 200, 860, 1)).toBeNull() })
  it('돌린 각은 여덟 장 가운데 하나다', () => { expect([0, Math.PI / 4, -Math.PI / 4, Math.PI * 2].map(faceOf)).toEqual([0, 1, 7, 0]) })
  it('자리 그림이 있다', () => { for (const f of ['room/cabin1', 'room/cabin2', 'room/cabin3', 'room/deco-shelf-wood', 'room/basket', 'goods/pip-figure', 'goods/pip-figure-big', 'goods/pip-figure-spin', 'book/cover', 'book/open', 'book/page']) expect(existsSync(join(process.cwd(), `public/kids/papercut/anime/${f}.webp`)), f).toBe(true) })
})
