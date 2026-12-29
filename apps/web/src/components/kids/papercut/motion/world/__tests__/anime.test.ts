import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { ARRIVAL_S, arrivalPlace, beats } from '../arrival'
import { homePlace, islandOfLevel, PLACE_H, PLACE_W, PLACES, placeUrls, tokenUrl, type PlaceName } from '../anime'
import { metFriends, stroll } from '../anime-home'
import { DEEP, placeFit } from '../place'
import { BUDDY_ORDER, buddiesOf, frameAt, moveArt, moveUrls, sheetArt } from '../../rig/sheet-buddy'
import { HERO_KITS, HERO_URL, openKit } from '../../rig/heroes'
import { choosePose } from '../../rig/pose-body'
import { newPoseUrl, HERO_POSES } from '../../cast/hero-pose'
import { islandSet, nextFiles } from '../warm'
import { HOW_S, howBeats, howOf } from '../../cast/how-scene'
import { HERO_SEAT, setNewHeroes } from '../../rig/layered-art'

// 64차: 새 주인공 벌은 PLAY_FRIENDS 아래 — 이 파일은 켠 상태의 약속을 본다
beforeAll(() => { setNewHeroes(true) })
afterAll(() => { setNewHeroes(false) })

const pub = (u: string) => join(process.cwd(), 'public', u)
describe('새 배경 세 겹', () => {
  it('겹마다 그림이 있고 판 밖으로 나가지 않는다', () => { for (const n of Object.keys(PLACES) as PlaceName[]) { for (const c of Object.values(PLACES[n])) { expect(c[0]).toBeGreaterThanOrEqual(0); expect(c[0] + c[1]).toBeLessThanOrEqual(PLACE_H) } for (const u of placeUrls(n)) expect(existsSync(pub(u)), u).toBe(true) } })
  it('카메라가 끝까지 가도 어느 겹도 가장자리가 비지 않는다', () => {
    for (const [w, h] of [[1194, 834], [1280, 800], [820, 1180], [960, 540], [1600, 740]]) for (const at of [undefined, { x: w / 2, y: h * 0.86, px: 1010, py: 1040 }]) { const f = placeFit(w, h, at); expect(f.room).toBeGreaterThan(4); for (const d of Object.values(DEEP)) for (const cam of [-1, 1]) { const x = f.x - cam * f.room * d; expect(x).toBeLessThanOrEqual(0.01); expect(x + PLACE_W * f.z).toBeGreaterThanOrEqual(w - 0.01) } expect(f.y).toBeLessThanOrEqual(0.01); expect(f.y + PLACE_H * f.z).toBeGreaterThanOrEqual(h - 0.01) }
  })
  it('단계와 섬이 제자리로 간다', () => { expect([1, 2, 3].map(t => homePlace(t as 1))).toEqual(['ship1', 'ship2', 'ship3']); expect(arrivalPlace('leave', 3)).toBe('lh3'); expect(arrivalPlace('arrive', 4)).toBe('isl4'); expect(arrivalPlace('sea', 6)).toBe('harbor'); expect([0, 1, 5, 6, 30].map(islandOfLevel)).toEqual([1, 1, 1, 2, 6]); for (let i = 1; i <= 6; i++) expect(existsSync(pub(tokenUrl(i)))).toBe(true) })
  it('닿음과 떠남은 6초를 넘지 않고, 걷고 → 보고 → 기뻐하고 → 손을 흔드는 차례다', () => { expect(ARRIVAL_S.full).toBeLessThanOrEqual(6); let was = 0; for (const n of ['walk', 'look', 'glad', 'wave'] as const) { let at = 0; while (beats(at)[n] <= 0) at += 0.01; expect(at).toBeGreaterThan(was); was = at } })
  it('홈의 주인공은 두 자리를 끊김 없이 오간다', () => { let u = stroll(0).u; for (let t = 0; t < 60; t += 1 / 30) { const s = stroll(t); expect(Math.abs(s.u - u)).toBeLessThan(0.03); u = s.u } })
})
describe('서른 친구의 낱장', () => {
  it('차례가 서른이고 겹치지 않으며, 섬마다 다섯이다', () => { expect(new Set(BUDDY_ORDER).size).toBe(30); for (let i = 1; i <= 6; i++) expect(buddiesOf(i)).toHaveLength(5) })
  it('있는 친구는 두 모습 · 다섯 자세와 감은 눈이 다 있다', () => { const have = BUDDY_ORDER.filter(n => sheetArt(n)); expect(have.length).toBeGreaterThanOrEqual(29); for (const n of have) for (const f of ['a', 'b'] as const) { const a = sheetArt(n, f)!; expect(a.frames).toHaveLength(6); expect(existsSync(pub(a.sheet)), a.sheet).toBe(true) } })
  it('섬 1의 두 모습은 기존 다섯 자세와 앉기·잠·돌아보기·감은 눈이 모두 발 기준을 지킨다', () => {
    for (const n of buddiesOf(1)) for (const f of ['a', 'b'] as const) {
      const g = moveArt(n, f)!
      expect(g.frames).toHaveLength(9)
      expect(g.sheet).toContain('/moves/' + n + '-' + f + '.webp')
      expect(existsSync(join(process.cwd(), 'src/components/kids/papercut/motion/rig/moves', n + '-' + f + '.webp'))).toBe(true)
      for (const c of g.frames) expect(Math.abs(c[5] + c[3] - 590), n + '-' + f).toBeLessThanOrEqual(3)
    }
    expect(moveUrls([sheetArt('pip'), null, sheetArt('gav')])).toHaveLength(2)
  })
  it('몸짓의 처음과 끝은 쉬는 그림이다', () => { for (const a of ['hello', 'joy', 'say', 'wow', 'grow'] as const) { expect(frameAt(a, 0.01)).toBe(0); expect(frameAt(a, 0.99)).toBe(0); expect(frameAt(a, 0.4)).toBeGreaterThan(0) } })
  it('아직 만나지 않았으면 홈에 아무도 없다', () => { expect(metFriends(0, 2)).toEqual([]); expect(metFriends(3, 2).map(a => a.friend)).toEqual(['mip', 'tug']) })
})
describe('새 주인공의 자세 묶음', () => {
  it('올라온 벌마다 자세 스물넷 · 표정 · 그림 · 멈춘 그림이 다 있다', () => { for (const [kit, first] of Object.entries(HERO_KITS)) for (const n of [1, 2, 3]) { const a = openKit(kit, n); if (!a) continue; expect(existsSync(pub(HERO_URL(kit, n)))).toBe(true); expect(Object.keys(a.poses)).toHaveLength(24); for (const p of Object.keys(a.poses)) for (const f of ['blink', 'round']) expect(a.patches[`${p}-${f}`], `${kit}-${n} ${p}-${f}`).toBeTruthy(); const who = HERO_SEAT[first][n - 1]; for (const p of HERO_POSES) expect(existsSync(pub(newPoseUrl(who, p)!)), `${who} ${p}`).toBe(true) } })
  it('책은 뜻할 때만 든다', () => { const q = { l: [-0.12, 0.45], r: [-0.12, 0.45], crouch: 0, sit: 0, stride: 0, nod: 0, turn: 0 } as const, all = () => true; expect(choosePose(q as never, all).name).not.toBe('read'); expect(choosePose(q as never, all, null, 'read').name).toBe('read') })
})
describe('글 없는 시범', () => {
  it('활동마다 손이 하는 일이 하나 있고, 모르는 활동은 듣고 누르기다', () => { expect(['listen', 'letter-tiles', 'repeat', 'trace', 'book', 'read-match', 'new-kind'].map(howOf)).toEqual(['tap', 'drag', 'say', 'trace', 'turn', 'pair', 'tap']); expect(HOW_S).toBeLessThanOrEqual(1.5) })
  it('듣고 → 내밀고 → 되고 → 웃는다', () => { let was = -1; for (const n of ['hear', 'reach', 'done', 'glad'] as const) { let k = 0; while (howBeats(k)[n] <= 0.01) k += 0.005; expect(k).toBeGreaterThan(was); was = k } })
})
describe('필요한 것만', () => { it('다음에 쓸 파일은 열셋을 넘지 않고 다 있다', () => { for (let l = 0; l < 30; l++) { const f = nextFiles({ islandsDone: Math.floor(l / 5), levelsDone: l }); expect(f.length).toBeLessThanOrEqual(13); for (const u of f) expect(existsSync(pub(u)), u).toBe(true) } expect(nextFiles({ islandsDone: 2, levelsDone: 14 }).some(u => u.includes('ship2'))).toBe(true) }) })
describe('한 진도에 올리는 그림', () => {
  // webp 머리에서 크기만 읽는다(VP8X · VP8 · VP8L)
  const px = (u: string): number => { const b = readFileSync(pub(u)), k = b.toString('latin1', 12, 16); if (k === 'VP8X') return (b.readUIntLE(24, 3) + 1) * (b.readUIntLE(27, 3) + 1); if (k === 'VP8L') { const v = b.readUInt32LE(21); return ((v & 0x3fff) + 1) * (((v >> 14) & 0x3fff) + 1) } return (b.readUInt16LE(26) & 0x3fff) * (b.readUInt16LE(28) & 0x3fff) }
  it('어느 진도에서도 지금 모습 하나 · 지금 섬의 친구 다섯뿐이고, 펼친 크기가 125MB 를 넘지 않는다', () => { for (let n = 0; n < 30; n++) { const island = Math.floor(n / 5) + 1, s = islandSet({ islandsDone: island - 1, levelsDone: n, picks: { 1: 'pip' } }); expect(s.hero).toHaveLength(1); expect(s.friends).toHaveLength(5); const mb = [...s.hero, ...s.friends, ...s.places].reduce((a, u) => a + px(u) * 4, 0) / 1e6; expect(mb, String(n)).toBeGreaterThan(60); expect(mb, String(n)).toBeLessThan(125) } })
})
