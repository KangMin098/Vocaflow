// apps/web/src/lib/play-content/__tests__/book-read-outbox.test.ts
import { describe, expect, it } from 'vitest'
import { alreadyRecordedRead, BOOK_READ_OUTBOX_MAX_AGE_MS, bookReadOutbox, flushBookReads, pushBookRead, type BookReadOutboxItem } from '../book-read-outbox'

function memory() {
  const map = new Map<string, string>()
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => { map.set(k, v) },
    removeItem: (k: string) => { map.delete(k) },
  }
}
const CHILD = '5146a57f-f1a9-4806-8ddc-8296e66c376c'
const item = (bookId: string, readAt = '2026-12-22T01:00:00.000Z') => ({ bookId, mode: 'aloud' as const, responses: [{ index: 0, choice: 'a' }], reading: { source: 'today' as const, pageSeconds: [3, 4] }, readAt })

describe('읽기 기록 보낼 함', () => {
  it('담고 보내면 비고, 보낸 순서는 담은 순서다', async () => {
    const s = memory()
    pushBookRead(s, CHILD, item('b1'), 'r1')
    pushBookRead(s, CHILD, item('b2'), 'r2')
    const sent: string[] = []
    const result = await flushBookReads(s, CHILD, async x => { sent.push(x.bookId) }, () => Date.parse('2026-12-22T02:00:00.000Z'))
    expect(sent).toEqual(['b1', 'b2'])
    expect(result).toEqual({ sent: 2, left: 0 })
    expect(bookReadOutbox(s, CHILD)).toEqual([])
  })

  it('실패하면 거기서 멈추고 횟수만 올려 남긴다 — 횟수로는 버리지 않는다', async () => {
    const s = memory()
    pushBookRead(s, CHILD, item('b1'), 'r1')
    pushBookRead(s, CHILD, item('b2'), 'r2')
    const fail = async () => { throw new Error('끊김') }
    const now = () => Date.parse('2026-12-22T02:00:00.000Z')
    for (let n = 0; n < 6; n += 1) expect(await flushBookReads(s, CHILD, fail, now)).toEqual({ sent: 0, left: 2 })
    expect(bookReadOutbox(s, CHILD).map(x => [x.bookId, x.tries ?? 0])).toEqual([['b1', 6], ['b2', 0]])
  })

  it('읽은 지 7일이 지난 기록만 버린다', async () => {
    const s = memory()
    pushBookRead(s, CHILD, item('old', '2026-12-10T01:00:00.000Z'), 'r1')
    pushBookRead(s, CHILD, item('new', '2026-12-21T01:00:00.000Z'), 'r2')
    const sent: string[] = []
    const result = await flushBookReads(s, CHILD, async x => { sent.push(x.bookId) }, () => Date.parse('2026-12-22T02:00:00.000Z'))
    expect(sent).toEqual(['new'])
    expect(result).toEqual({ sent: 1, left: 0 })
    expect(BOOK_READ_OUTBOX_MAX_AGE_MS).toBe(7 * 86400000)
  })

  it('한 자녀의 함은 한 번에 하나만 비운다(같은 기록을 겹쳐 보내지 않는다)', async () => {
    const s = memory()
    pushBookRead(s, CHILD, item('b1'), 'r1')
    let calls = 0
    const send = async () => { calls += 1; await new Promise(r => setTimeout(r, 5)) }
    const now = () => Date.parse('2026-12-22T02:00:00.000Z')
    await Promise.all([flushBookReads(s, CHILD, send, now), flushBookReads(s, CHILD, send, now)])
    expect(calls).toBe(1)
  })

  it('기기 저장이 막히면 null(보내기만 한 번)', () => {
    const broken = { getItem: () => null, setItem: () => { throw new Error('quota') }, removeItem: () => {} }
    expect(pushBookRead(broken, CHILD, item('b1'), 'r1')).toBeNull()
  })

  it('요청이 끊긴 뒤 다음 실행에서 보내도 기록은 한 번만 남는다', async () => {
    // 서버 흉내: 앞선 보내기는 서버에 들어갔지만 응답이 오기 전에 화면이 닫혔다(함에 그대로 남음).
    const rows: { bookId: string; at: string; way?: string; source?: string }[] = []
    const server = async (x: BookReadOutboxItem, now: Date) => {
      if (alreadyRecordedRead(rows, { bookId: x.bookId, source: x.reading.source ?? 'today', readAt: x.readAt, now })) return
      rows.push({ bookId: x.bookId, at: now.toISOString(), way: 'aloud', source: x.reading.source })
    }
    const s = memory()
    pushBookRead(s, CHILD, item('b1', '2026-12-22T01:00:00.000Z'), 'r1')
    const first = new Date('2026-12-22T01:00:01.000Z')
    await flushBookReads(s, CHILD, async x => { await server(x, first); throw new Error('응답 전에 닫힘') }, () => first.getTime())
    expect(bookReadOutbox(s, CHILD)).toHaveLength(1)
    // 다음 실행(같은 날 저녁)
    await flushBookReads(s, CHILD, x => server(x, new Date('2026-12-22T10:00:00.000Z')), () => Date.parse('2026-12-22T10:00:00.000Z'))
    expect(rows).toHaveLength(1)
    expect(bookReadOutbox(s, CHILD)).toEqual([])
  })

  it('다음 날 다시 보내도 기기에서 읽은 날의 기록이 있으면 쓰지 않는다', () => {
    const rows = [{ bookId: 'b1', at: '2026-12-22T01:00:01.000Z', way: 'aloud', source: 'today' }]
    expect(alreadyRecordedRead(rows, { bookId: 'b1', source: 'today', readAt: '2026-12-22T01:00:00.000Z', now: new Date('2026-12-23T02:00:00.000Z') })).toBe(true)
  })

  it('듣기만 기록·다른 출처·다른 날은 같은 기록으로 보지 않는다', () => {
    const now = new Date('2026-12-22T05:00:00.000Z')
    expect(alreadyRecordedRead([{ bookId: 'b1', at: now.toISOString(), way: 'listen' }], { bookId: 'b1', source: 'today', now })).toBe(false)
    expect(alreadyRecordedRead([{ bookId: 'b1', at: now.toISOString(), way: 'aloud', source: 'more' }], { bookId: 'b1', source: 'today', now })).toBe(false)
    expect(alreadyRecordedRead([{ bookId: 'b1', at: '2026-12-20T05:00:00.000Z', way: 'aloud' }], { bookId: 'b1', source: 'today', now })).toBe(false)
  })
})
