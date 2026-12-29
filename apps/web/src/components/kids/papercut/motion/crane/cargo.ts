// apps/web/src/components/kids/papercut/motion/crane/cargo.ts
import type { Word } from './orders'

export const width = 1536
export const height = 1024
export const bench = 861
export const slots = [662, 1048] as const
export const boatX = 850
export const deck = 319
export const bay = (i: number) => boatX + (i - 1) * 106
export const boatScale = .296
export const stow = 12
export const approach = 32
export const release = 24
export const rest = { x: 550, y: 325 }

export function cargo(word: Word) {
  const paired = word === 'two'
  const counting = word === 'one' || paired
  const width = word === 'big' ? 306 : word === 'small' ? 161 : counting ? 153 : 265
  const size = width / 392
  const handle = 424 * size
  // 두 짐은 한 가닥씩 걸어 동시에 든다. 한 개와 두 개의 낱개 크기는 같다.
  return {
    art: word === 'red' || word === 'blue' ? word : 'gold',
    offsets: paired ? [-83, 83] : [0],
    width: paired ? width + 166 : width, size, handle,
    grip: paired ? handle + 82 : handle - size * 20,
  } as const
}

export const between = (a: number, b: number, k: number) => a + (b - a) * k

// 짐 원점은 손잡이. 그 점을 중심으로 흔들면 갈고리와 손잡이가 분리되지 않는다.
export function flight(slot: number, destination: number, word: Word, k: number) {
  const { grip } = cargo(word)
  const depth = k * k * (3 - 2 * k)
  const scale = between(1, boatScale, depth)
  const turn = Math.sin(2 * Math.PI * k)
  return {
    x: between(slots[slot], bay(destination), depth),
    y: between(257, deck - stow - grip * boatScale - approach, depth) - 9 * Math.sin(Math.PI * k),
    scale, angle: (slot === 0 ? 1 : -1) * turn * .085,
  }
}

// 관절 축을 기준으로 수평 회전한 붐의 투영. 갈고리 쪽으로 갈수록 줄의 길이가 달라진다.
export function rigging(x: number, y: number, scale: number) {
  const hookScale = .3 + .7 * scale
  const topX = x + 18 * hookScale
  const topY = 88 + .00031 * (x - boatX) ** 2
  const ropeEnd = y - 100 * hookScale
  return { topX, topY, ropeEnd, hookScale }
}
