// apps/web/src/components/kids/papercut/motion/crane/expression.ts
import { EASE } from '../castle/tweens'

export type Focus = { x: number; y: number }
export type Face = {
  dx: number; dy: number; pitch: number; lid: number
  mouth: 'smile' | 'effort' | 'happy'
  opening: number
}

// 눈을 감고 뜰 때 각각 80ms. 살짝 감은 채 머무르는 시간만 다르다.
export function blink(ms: number, hold = 42) {
  return EASE.inOut(Math.min(1, Math.max(0, Math.min(ms, 160 + hold - ms) / 80)))
}

// 듣기와 선택 대기는 답이나 보기 좌표를 입력으로 받지 않는다.
export function listening(waitMs = 0): Face {
  return { dx: 0, dy: 0, pitch: 0, lid: blink(waitMs % 4270 - 3500), mouth: 'smile', opening: 1 }
}

export function follow(target: Focus, effort: number, joy: number, strength = 1, lid = 0): Face {
  // 무대 위 두 눈의 중점. 정면에서 본 점 눈이라 흰자 없이 종이 조각 자체를 옮긴다.
  const x = target.x - 356, y = target.y - 404
  const radius = Math.max(135, Math.hypot(x, y))
  const lift = Math.min(1, Math.max(0, (effort - .2) / .4))
  const smile = Math.min(1, Math.max(0, joy * 2))
  const mix = smile || lift
  return {
    dx: 3 * strength * x / radius,
    dy: 3 * strength * y / radius,
    pitch: Math.PI / 45 * strength * Math.max(-1, Math.min(1, y / 180)),
    lid,
    mouth: mix < .5 ? 'smile' : smile ? 'happy' : 'effort',
    opening: 1 - .52 * Math.sin(mix * Math.PI),
  }
}

