// apps/web/src/lib/play-content/__tests__/guide-outbox.test.ts
import { describe, expect, it } from 'vitest'
import { flushOutbox, outboxItems, pushOutbox, GUIDE_OUTBOX_LIMIT, type OutboxStorage } from '../guide-outbox'

const mem = (): OutboxStorage => { const m = new Map<string, string>(); return { getItem: k => m.get(k) ?? null, setItem: (k, v) => { m.set(k, v) }, removeItem: k => { m.delete(k) } } }
const save = (n: number) => ({ kind: 'save' as const, bookId: 'b', readAt: 'r', patch: { n } })

describe('guide outbox (B5 offline)', () => {
  it('keeps order, stops at the first failure and resumes from there', async () => {
    const s = mem()
    for (const n of [1, 2, 3]) pushOutbox(s, 'c', save(n))
    const sent: number[] = []
    const r1 = await flushOutbox(s, 'c', async item => { const n = (item as ReturnType<typeof save>).patch.n; if (n === 2) throw new Error('offline'); sent.push(n) })
    expect(r1).toEqual({ sent: 1, left: 2 })
    const r2 = await flushOutbox(s, 'c', async item => { sent.push((item as ReturnType<typeof save>).patch.n) })
    expect(r2).toEqual({ sent: 2, left: 0 })
    expect(sent).toEqual([1, 2, 3])
    expect(outboxItems(s, 'c')).toEqual([])
  })
  it('drops an item rejected three times so it never blocks the rest', async () => {
    const s = mem()
    pushOutbox(s, 'c', save(1)); pushOutbox(s, 'c', save(2))
    const fail = async (item: unknown) => { if ((item as ReturnType<typeof save>).patch.n === 1) throw new Error('bad') }
    await flushOutbox(s, 'c', fail); await flushOutbox(s, 'c', fail)
    expect(await flushOutbox(s, 'c', fail)).toEqual({ sent: 2, left: 0 })
  })
  it('caps the box and keeps children apart', () => {
    const s = mem()
    for (let n = 0; n < GUIDE_OUTBOX_LIMIT + 5; n++) pushOutbox(s, 'c', save(n))
    expect(outboxItems(s, 'c')).toHaveLength(GUIDE_OUTBOX_LIMIT)
    expect((outboxItems(s, 'c')[0] as ReturnType<typeof save>).patch.n).toBe(5)
    expect(outboxItems(s, 'other')).toEqual([])
  })
})

describe('guide outbox concurrency', () => {
  it('runs one flush per child and keeps items added while sending', async () => {
    const { flushOutbox, pushOutbox, outboxItems } = await import('../guide-outbox')
    const store = new Map<string, string>()
    const storage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) }
    pushOutbox(storage, 'k', { kind: 'save', bookId: 'b', readAt: 'r', patch: { lead: 'pip' } })
    const sent: string[] = []
    const send = async (item: { bookId: string }) => { sent.push(item.bookId); pushOutbox(storage, 'k', { kind: 'save', bookId: 'late', readAt: 'r', patch: {} }) }
    const [a, b] = await Promise.all([flushOutbox(storage, 'k', send), flushOutbox(storage, 'k', send)])
    expect(a).toBe(b)
    expect(sent).toEqual(['b'])
    expect(outboxItems(storage, 'k').map(i => i.bookId)).toEqual(['late'])
  })
})

describe('guide outbox stays on the device', () => {
  it('is not part of the hub sync state', async () => {
    const { hubKey, storageKey } = await import('../hub-sync')
    const child = '967b8dc8-a487-4ea8-b9ce-d93972055403'
    expect(hubKey(`everyen-play-guide-outbox:${child}`, child)).toBeNull()
    expect(storageKey('everyen-play-guide-outbox:*', child)).toBeNull()
  })
})
