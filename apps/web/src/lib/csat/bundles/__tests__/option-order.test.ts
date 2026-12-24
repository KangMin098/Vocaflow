// apps/web/src/lib/csat/bundles/__tests__/option-order.test.ts
//
// 되묻기 · 묶음 첫 질문의 정답이 한 자리에 몰리지 않는다 — 자리만 보고 맞히면 배운 것이 없다.
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))

import { fragmentParts, type RawFragment } from '../load'
import { optionOrder, shownAccept } from '../option-order'

type Q = { prompt: string; options: string[]; accept: number }
const csat = path.resolve(__dirname, '../..')
const files = (d: string, re: RegExp) => fs.readdirSync(path.join(csat, d)).filter((f) => re.test(f)).map((f) => JSON.parse(fs.readFileSync(path.join(csat, d, f), 'utf8')))
const asks: Q[] = []
const walk = (o: unknown): void => {
  if (Array.isArray(o)) return o.forEach(walk)
  if (!o || typeof o !== 'object') return
  for (const p of ((o as { pauses?: (Q & { ask: string })[] }).pauses ?? [])) if (p.ask === 'pick-option') asks.push(p)
  Object.values(o).forEach(walk)
}
files('items', /\.json$/).forEach(walk)
files('bundles', /\.lecture\.json$/).forEach(walk)
const tasks: Q[] = files('bundles', /-\d+\.json$/).flatMap((b) => (b.task ? [b.task] : []))

const firstShare = (qs: Q[], at: number) => qs.filter((q) => shownAccept(optionOrder(q.prompt, q.options), q.accept) === at).length / qs.length

describe('보기 순서', () => {
  it('강의 되묻기 — 첫 보기가 정답인 비율이 절반 언저리다', () => {
    expect(asks.length).toBeGreaterThan(400)
    expect(firstShare(asks, 0)).toBeGreaterThan(0.42)
    expect(firstShare(asks, 0)).toBeLessThan(0.58)
  })
  it('묶음 첫 질문 — 어느 자리도 절반을 넘지 않는다', () => {
    expect(tasks.length).toBeGreaterThan(40)
    for (const at of [0, 1, 2]) expect(firstShare(tasks, at)).toBeLessThan(0.5)
  })
  it('같은 질문은 늘 같은 순서이고, 공개 전과 뒤가 같다', () => {
    const f: RawFragment = { cues: [{ r: 'intro', t: 'head', s: ['가'] }], pauses: [{ after: 'c1', ask: 'pick-option', prompt: '무엇?', options: ['정답', '아님', '또 아님'], accept: 0 }] }
    const [before, after] = [fragmentParts(f, false)[0]!.pause!, fragmentParts(f, true)[0]!.pause!]
    expect(before.options).toEqual(after.options)
    expect(before.accept).toBeUndefined()
    expect(after.options![after.accept as number]).toBe('정답')
  })
})
