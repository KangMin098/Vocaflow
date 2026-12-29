import { describe, expect, it } from 'vitest'
import type { KidsActivity } from '@/components/kids/contracts'
import { shadowLesson, toggleScene } from '../round'

const scene = (n: number) => ({ image: `/kids/media/s${n}.webp`, imageAlt: `s${n}`, audio: `/kids/media/s${n}.wav` })
const order = (n: number) => ({ id: 'a', instruction: '-', instructionAudio: '/kids/media/x.wav', kind: 'scene-order', scenes: Array.from({ length: n }, (_, i) => scene(i)), shown: [1, 0, 2].slice(0, n) }) as unknown as KidsActivity
describe('그림자 극장', () => {
  it('장면이 셋인 차례 놓기에서만 온다', () => { expect(shadowLesson({ activities: [order(2)] })).toBeNull(); expect(shadowLesson({ activities: [order(2), order(3)] })?.scenes).toHaveLength(3) })
  it('어떤 차례로도 걸 수 있고, 건 것을 누르면 내려온다 — 맞고 틀림을 답하지 않는다', () => { let h: number[] = []; for (const i of [2, 0, 1]) h = toggleScene(h, i); expect(h).toEqual([2, 0, 1]); expect(toggleScene(h, 0)).toEqual([2, 1]) })
})
