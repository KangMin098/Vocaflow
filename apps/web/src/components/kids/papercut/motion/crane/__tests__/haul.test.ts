// apps/web/src/components/kids/papercut/motion/crane/__tests__/haul.test.ts
import { describe, expect, it } from 'vitest'
import { bench, cargo, flight, height, rigging, slots, width } from '../cargo'
import { hauled, hookContact, tow } from '../haul'
import { orders } from '../orders'

const words = orders(() => .2).flatMap(q => [q.goal, q.contrast])

describe('배로 직접 끌기', () => {
  it('화면 크기나 시작한 쪽과 무관하게 배에 놓아야 선택한다', () => {
    for (const [w, h] of [[1180, 820], [1194, 834], [1024, 768]]) {
      const board = { left: 35, top: 20, width: w, height: h }
      const point = (x: number, y: number) => ({ clientX: 35 + x * w / width, clientY: 20 + y * h / height })
      for (const x of slots) {
        const from = point(x, 720)
        expect(tow(from, point(x + 4, 716), board).moved).toBe(false)
        expect(tow(from, point(x, 510), board)).toMatchObject({ moved: true, landed: false })
        expect(tow(from, point(32, 290), board).landed).toBe(false)
        expect(tow(from, point(850, -1), board).landed).toBe(false)
        expect(tow(from, point(850, 290), board)).toEqual({ moved: true, progress: 1, landed: true })
      }
    }
  })

  it('누르기·끌기 모두 갈고리가 닿은 뒤에 들고 이야기와 같은 자리에 내려놓는다', () => {
    for (const word of words) for (const slot of [0, 1]) for (const bay of [0, 1, 2]) {
      const start = hauled(slot, bay, word, 0)
      expect(start).toMatchObject({ x: slots[slot], y: bench - cargo(word).grip, scale: 1, catchUp: 0 })
      const contact = hauled(slot, bay, word, hookContact)
      expect(contact).toMatchObject({ x: start.x, y: start.y, scale: 1, catchUp: 1, k: 0 })
      const end = hauled(slot, bay, word, 1)
      const tapped = flight(slot, bay, word, 1)
      expect(end.x).toBeCloseTo(tapped.x)
      expect(end.y).toBeCloseTo(tapped.y)
      expect(end.scale).toBeCloseTo(tapped.scale)
      for (let i = 0; i <= 100; i++) {
        const f = hauled(slot, bay, word, i / 100)
        const line = rigging(f.x, f.y, f.scale)
        expect(line.ropeEnd).toBeGreaterThan(line.topY + 27)
      }
    }
  })
})

