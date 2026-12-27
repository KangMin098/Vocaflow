// apps/web/src/components/kids/papercut/motion/crane/departure.ts
import type { PartSpec, Sequence, Step } from '../castle/sequence'
import { blink } from './expression'
import { EASE } from '../castle/tweens'
import tracks from './departures.json'

export const DEPARTURE_PARTS = {
  'harbor.pip': { moves: ['wave'], uses: ['learn', 'story', 'transition'] },
  'harbor.face': { moves: ['farewell'], uses: ['learn', 'story', 'transition'] },
  'harbor.boat': { moves: ['sail'], uses: ['learn', 'story', 'transition'] },
} as const satisfies Record<string, PartSpec>

export type Departure = keyof typeof tracks
type Cue = Step & { cycles?: number; toX?: number; toY?: number; scale?: number }
export const departures = tracks satisfies Record<Departure, Sequence & { steps: Cue[] }>

// 매번 출발 좌표부터 계산한다. 영상의 임의 시각과 실시간 재생, 건너뛰기가 같은 결과를 낸다.
export function departureAt(use: Departure, elapsed: number, origin: { x: number; y: number }) {
  const { ms, steps } = departures[use]
  const frame = { ...origin, scale: 1, roll: 0, wave: 0, wake: 0, reveal: 0, lid: 0 }
  for (const cue of steps as Cue[]) {
    if (elapsed <= cue.at) continue
    const t = Math.min(1, (elapsed - cue.at) / (ms - cue.at))
    const k = EASE.inOut(t)
    if (cue.move === 'wave') {
      frame.wave = t === 1 ? 0 : Math.sin(t * Math.PI * 2 * cue.cycles!) * Math.sin(t * Math.PI)
    } else if (cue.move === 'farewell') {
      frame.lid = blink(elapsed - cue.at, 125)
    } else if (cue.move === 'sail') {
      const swell = t === 1 ? 0 : Math.sin(t * Math.PI)
      frame.x += (cue.toX! - origin.x) * k
      frame.y += (cue.toY! - origin.y) * k + 6 * swell * Math.sin(4 * Math.PI * t)
      frame.scale += (cue.scale! - 1) * k
      frame.roll = swell ? -.041 * swell * Math.sin(4 * Math.PI * t) : 0
      frame.wake = swell
    } else if (cue.move === 'reveal') frame.reveal = k
  }
  return frame
}

