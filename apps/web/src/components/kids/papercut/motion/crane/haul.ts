// apps/web/src/components/kids/papercut/motion/crane/haul.ts
import { approach, bay, bench, between, boatScale, boatX, cargo, deck, height, slots, stow, width } from './cargo'
import type { Word } from './orders'

type Point = { clientX: number; clientY: number }
type Board = Pick<DOMRect, 'left' | 'top' | 'width' | 'height'>

// 두 손잡이는 같은 배를 향한다. 놓기 전에는 주문이나 정답을 참조하지 않는다.
export function tow(from: Point, to: Point, board: Board) {
  const x = (to.clientX - board.left) * width / board.width
  const y = (to.clientY - board.top) * height / board.height
  const start = (from.clientY - board.top) * height / board.height
  const moved = Math.hypot(to.clientX - from.clientX, to.clientY - from.clientY) >= 12
  const progress = Math.max(0, Math.min(1, (start - y) / Math.max(1, start - deck - 80)))
  return { moved, progress, landed: moved && progress === 1 && Math.abs(x - boatX) <= 360 && y >= 0 }
}

export const hookContact = .12

// 갈고리를 건 뒤 수직으로 들어 올리고 배 쪽으로 이동한다. 같은 경로로 되돌릴 수 있다.
export function hauled(slot: number, destination: number, word: Word, progress: number) {
  const { grip } = cargo(word)
  const catchUp = Math.min(1, progress / hookContact)
  const k = Math.max(0, (progress - hookContact) / (1 - hookContact))
  const depth = k * k * (3 - 2 * k)
  return {
    catchUp, k,
    x: between(slots[slot], bay(destination), depth),
    y: between(bench - grip, deck - stow - grip * boatScale - approach, k) - 42 * Math.sin(Math.PI * k),
    scale: between(1, boatScale, depth),
    angle: (slot ? -1 : 1) * .052 * Math.sin(2 * Math.PI * k),
  }
}

