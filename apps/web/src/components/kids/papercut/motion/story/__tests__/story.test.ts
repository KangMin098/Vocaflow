import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { BUDDY_ORDER, sheetArt } from '../../rig/sheet-buddy'
import { HERO_POSES } from '../../cast/hero-pose'
import { BOOK_S, doneBeats, leafAt, openBeats, PAGED } from '../book-scene'
import { afterFilm, BOARD, castOf, colourOf, cuesOf, poseAt, sceneOf, secondsOf } from '../cues'

describe('콘티', () => {
  it('마흔두 장면 · 백일흔세 컷 · 모두 1090초', () => { expect(BOARD).toHaveLength(42); expect(BOARD.reduce((n, s) => n + s.cuts.length, 0)).toBe(173); expect(BOARD.reduce((n, s) => n + secondsOf(s), 0)).toBe(1090) })
  it('자세 이름은 있는 자세이고 차례는 컷 안에 든다', () => { const ok = new Set<string>([...HERO_POSES, 'walk', 'prepare', 'air', 'land', 'sit', 'front', 'idle', 'curious', 'listen', 'read', 'talk', 'point', 'wave', 'joy', 'greet']); for (const s of BOARD) for (const c of s.cuts) { if (c.pose) expect(ok.has(c.pose), c.pose).toBe(true); let was = -1; for (const [n, t] of c.seq ?? []) { expect(ok.has(n), n).toBe(true); expect(t).toBeGreaterThan(was); expect(t).toBeLessThan(c.s); was = t } } })
  it('첫 장면의 자세 차례를 초 그대로 읽는다', () => { const c = sceneOf('i1-open')!.cuts[1]; expect([0, 0.9, 2, 2.5, 3.1, 3.6, 4.2, 5, 6].map(s => poseAt(c, s).name)).toEqual(['idle', 'curious', 'prepare', 'air', 'land', 'idle', 'front', 'curious', 'walk']) })
  it('컷마다 지시가 하나씩 있고, 때는 컷 안에 들며, 나오는 친구는 그림이 있다', () => { for (const s of BOARD) { const q = cuesOf(s); expect(q, s.id).toHaveLength(s.cuts.length); q.forEach((c, i) => { const n = s.cuts[i].s; for (const v of [c.friend?.t, c.lamp?.t, c.prints, c.drop, c.shell, c.beam, c.colour?.[1], c.grow]) if (v !== undefined) expect(v, `${s.id} ${i}`).toBeLessThan(n) }); for (const n of castOf(s)) expect(sheetArt(n), n).toBeTruthy() } })
  it('색은 섬 1 에서만 잿빛에서 돌아온다', () => { const v = ['i1-open', 'i1-l1', 'i1-l3', 'i1-l5', 'i1-close', 'i2-open'].map(colourOf); expect(v[0]).toBe(0); expect(v[5]).toBe(1); for (let i = 2; i < v.length; i++) expect(v[i]).toBeGreaterThanOrEqual(v[i - 1]) })
  it('표에 한국어가 없고, 섬 1 · 2 에는 글이 없다', () => { expect(/[가-힣]/.test(readFileSync(join(process.cwd(), 'src/components/kids/papercut/motion/story/board.json'), 'utf8'))).toBe(false); for (const s of BOARD) if (s.island < 3) for (const c of s.cuts) expect(c.lines).toBeUndefined() })
})
describe('영상과 콘티 잇기', () => {
  it('마침 영상 뒤에는 등불을 켠 컷 다음부터 돈다. 말이 있는 컷은 건너뛰지 않는다', () => { for (const s of BOARD) { const i = afterFilm(s); if (s.kind !== 'close') expect(i).toBe(0); expect(s.cuts.slice(0, i).some(c => c.lines?.length), s.id).toBe(false); expect(i).toBeLessThan(s.cuts.length) } expect(afterFilm(sceneOf('i1-close')!)).toBe(2); expect(afterFilm(sceneOf('i6-close')!)).toBe(0) })
})
describe('친구 책의 여닫기', () => {
  it('쪽 그림이 온 친구는 넷을 이은 그림이 있다', () => { for (const n of PAGED) expect(existsSync(join(process.cwd(), `public/kids/papercut/anime/book/pages-${n}.webp`)), n).toBe(true) })
  it('둘 다 5초를 넘지 않고, 책이 펼쳐진 뒤에 그림이 번지고 둘이 일어선다', () => { for (const v of Object.values(BOOK_S)) expect(v).toBeLessThanOrEqual(5); expect(openBeats(1.9).spread).toBe(0); expect(openBeats(1.9).cover).toBe(1); expect(openBeats(2.4).rise[0]).toBe(0); expect(openBeats(BOOK_S.open).rise).toEqual([1, 1]); expect(doneBeats(1.8).shut).toBe(0); expect(doneBeats(1.8).out).toBe(1) })
  it('넘어가는 쪽은 오른쪽에서 왼쪽으로 뒤집힌다', () => { expect(leafAt(0).sx).toBe(1); expect(leafAt(1).sx).toBe(-1); expect(leafAt(0.5).skew).toBeLessThan(0) })
})

it('다른 섬에서 따라온 친구도 자기 대사를 하는 컷에 보인다', () => {
  for (const scene of BOARD) {
    const cues = cuesOf(scene)
    scene.cuts.forEach((cut, i) => {
      for (const [speaker] of cut.lines ?? []) {
        if (!BUDDY_ORDER.some(name => speaker === name)) continue
        const cue = cues[i]
        const present = cue.pals?.some(p => p.n === speaker) || (cue.friend && scene.friend === speaker)
        expect(present, scene.id + ' ' + i + ' ' + speaker).toBeTruthy()
      }
    })
  }
})
