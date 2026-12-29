import { describe, expect, it } from 'vitest'
import { along, breathe, Curve, lookEye, Strand, turnFace } from '../bend'
import { artSheet, castSheet } from '../../grow/cast'
import { checkArt, layeredOf, layerFor, NEEDED_LAYERS, NEEDED_PINS, wearLayered, type LayeredArt } from '../layered-art'
import { paperOnly } from './paper'

paperOnly()

const layer = { frame: [0, 0, 8, 8], at: [0, 0], size: [8, 8], grid: [1, 1], cells: '1' } as const
const art: LayeredArt = { sheet: '/x.webp', pins: Object.fromEntries(NEEDED_PINS.map(n => [n, [1, 1] as const])), layers: Object.fromEntries(NEEDED_LAYERS.map(n => [n, layer])), skull: { mid: 0, top: 0, bottom: 1, half: [1, 1] }, strands: {} }
describe('층 그림의 약속', () => {
  it('빠진 층 · 점 · 가닥의 뿌리를 말해 준다', () => { expect(checkArt(art)).toEqual([]); const { body: _b, ...rest } = art.layers; void _b; expect(checkArt({ ...art, layers: rest, strands: { tail: { on: 'body', soft: 0.5, z: 0 } } })).toHaveLength(3) })
  it('없는 표정과 손은 가까운 것으로', () => { expect(layerFor(art, 'eyes-happy')).toBe('eyes-closed'); expect(layerFor(art, 'mouth-sad')).toBe('mouth-smile'); expect(layerFor(art, 'hand-point-l')).toBe('hand-l'); expect(layerFor(art, 'hand-fist-r')).toBe('hand-r') })
  it('그림을 받은 「누구」만 바뀌고, 장면이 미리 받는 주소도 저절로 바뀐다', () => {
    const was = castSheet('bix'); expect(layeredOf('bix')).toBeNull(); expect(artSheet('pip')).toBeNull(); wearLayered('bix', art); wearLayered('pip', art); expect(castSheet('bix')).toBe('/x.webp'); expect(artSheet('pip')).toBe('/x.webp'); expect(castSheet('rok')).toContain('cast-rok'); wearLayered('bix', null); wearLayered('pip', null); expect(castSheet('bix')).toBe(was)
  })
})
describe('그물 살의 셈', () => {
  const out = new Float32Array(2)
  it('팔은 어깨에서 시작해 손에서 끝나고, 팔꿈치에서 꺾이지 않는다', () => {
    const c = new Curve().set({ x: 0, y: 0 }, { x: 0, y: 100 }, { x: 100, y: 100 }); c.at(0, 0, out, 0); expect([...out]).toEqual([0, 0]); c.at(1, 0, out, 0); expect(out[0]).toBeCloseTo(100, 3); expect(out[1]).toBeCloseTo(100, 3)
    for (let i = 1; i < c.a.length; i++) expect(Math.abs(Math.atan2(Math.sin(c.a[i] - c.a[i - 1]), Math.cos(c.a[i] - c.a[i - 1])))).toBeLessThan(0.25) // 한 번에 90도 꺾이는 곳이 없다
  })
  it('그림의 점은 꺾은선 위에서 잰다', () => { const line = [[0, 0], [0, 50], [0, 100]] as const; expect(along(line, 0, 50).s).toBeCloseTo(0.5); expect(along(line, 0, -20).s).toBeCloseTo(-0.2); expect(Math.abs(along(line, 9, 70).n)).toBeCloseTo(9) })
  it('가닥은 늦게 따라와 넘쳤다가 쉬는 자리로 돌아온다. 멈춘 화면에서는 움직이지 않는다', () => {
    const s = new Strand(100, 0.5); s.settle(0, 0, -Math.PI / 2); const tip = () => s.px[3]; for (let i = 0; i < 20; i++) s.step(0, 0, -Math.PI / 2, 1 / 60); expect(Math.abs(tip())).toBeLessThan(0.01)
    let low = 0, high = 0; for (let i = 0; i < 12; i++) { s.step(i * 8, 0, -Math.PI / 2, 1 / 60); low = Math.min(low, tip() - i * 8) } for (let i = 0; i < 200; i++) { s.step(88, 0, -Math.PI / 2, 1 / 60); high = Math.max(high, tip() - 88) }
    expect(low).toBeLessThan(-15); expect(high).toBeGreaterThan(1); expect(Math.abs(tip() - 88)).toBeLessThan(0.5)
  })
  it('고개를 돌려도 얼굴의 것은 머리 밖으로 나가지 않는다', () => { for (const yaw of [-0.52, 0.52]) for (let x = -100; x <= 100; x += 10) expect(Math.abs(turnFace(x, 0, 100, 120, 0, yaw, 0)[0])).toBeLessThanOrEqual(100.01) })
  it('시선은 눈의 테두리를 옮기지 않고, 감으면 아래로 접힌다', () => { expect(lookEye(30, 0, 0, 0, 30, 14, 0, 0)).toEqual([30, 0]); expect(lookEye(0, 0, 0, 0, 30, 14, 0, 0)[0]).toBeCloseTo(14); expect(Math.abs(lookEye(0, -20, 0, 0, 30, 0, 0, 1)[1] - lookEye(0, 20, 0, 0, 30, 0, 0, 1)[1])).toBeLessThan(5) })
  it('숨을 쉬어도 목과 엉덩이의 자리는 그대로', () => { expect(breathe(0, 0, 40, 1)).toBeCloseTo(0); expect(breathe(0, 1, 40, 1)).toBeCloseTo(0) })
})
