// apps/web/src/lib/play-content/guide-outbox.ts
// 이끎 순간 기록의 기기 보낼 함(B5 오프라인) — 서버에 못 보낸 기록을 차례대로 담았다가 연결되면 같은 차례로 다시 보낸다.
// 아이 녹음·사진은 담지 않는다(순간 패치와 짚기 첫 응답만). 기기 하나·자녀 하나에 최대 60개, 넘치면 오래된 것부터 버린다.
export type GuideOutboxItem = (
  | { kind: 'save'; bookId: string; readAt: string; patch: Record<string, unknown> }
  | { kind: 'check'; bookId: string; readAt: string; response: string[]; assisted: boolean }
  | { kind: 'dictation'; bookId: string; readAt: string; dictation: 'write-word' | 'build-sentence' | 'fill-blank'; response: string[]; replays: number }
) & { tries?: number; id?: string }
/** 같은 기록이 이만큼 실패하면 버린다(서버가 계속 거절하는 기록이 뒤를 영영 막지 않게) */
export const GUIDE_OUTBOX_MAX_TRIES = 3

export interface OutboxStorage { getItem(key: string): string | null; setItem(key: string, value: string): void; removeItem(key: string): void }
export const GUIDE_OUTBOX_LIMIT = 60
const key = (childId: string) => `everyen-play-guide-outbox:${childId}`

function read(storage: OutboxStorage, childId: string): GuideOutboxItem[] {
  try {
    const raw = JSON.parse(storage.getItem(key(childId)) ?? '[]') as unknown
    return Array.isArray(raw) ? raw.filter((item): item is GuideOutboxItem => !!item && typeof item === 'object' && (item.kind === 'save' || item.kind === 'check' || item.kind === 'dictation') && typeof item.bookId === 'string' && typeof item.readAt === 'string') : []
  } catch { return [] }
}

export function outboxItems(storage: OutboxStorage, childId: string): GuideOutboxItem[] { return read(storage, childId) }

export function pushOutbox(storage: OutboxStorage, childId: string, item: GuideOutboxItem): void {
  try { storage.setItem(key(childId), JSON.stringify([...read(storage, childId), { ...item, id: item.id ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}` }].slice(-GUIDE_OUTBOX_LIMIT))) } catch { /* 기기 저장 불가 — 잃는다(화면은 계속) */ }
}

/**
 * 차례대로 보낸다. 하나가 실패하면 거기서 멈추고 남은 것(실패한 것 포함)을 그대로 둔다 — 차례가 바뀌면 짚기 전에 「끝」이 가서 한 줄이 안 생긴다.
 * 같은 기록이 GUIDE_OUTBOX_MAX_TRIES 번 실패하면 버리고 다음으로 간다(sent 에 셈).
 */
const flushing = new Map<string, Promise<{ sent: number; left: number }>>()

export function flushOutbox(storage: OutboxStorage, childId: string, send: (item: GuideOutboxItem) => Promise<unknown>): Promise<{ sent: number; left: number }> {
  // 한 자녀의 보낼 함은 한 번에 하나만 비운다(두 번 붙은 화면이 같은 기록을 두 번 보내거나, 늦게 끝난 쪽이 비운 함을 되살리지 않게).
  const running = flushing.get(childId)
  if (running) return running
  const work = drain(storage, childId, send).finally(() => flushing.delete(childId))
  flushing.set(childId, work)
  return work
}

async function drain(storage: OutboxStorage, childId: string, send: (item: GuideOutboxItem) => Promise<unknown>): Promise<{ sent: number; left: number }> {
  const items = read(storage, childId)
  let sent = 0
  for (const item of items) {
    try { await send(item) } catch {
      item.tries = (item.tries ?? 0) + 1
      if (item.tries >= GUIDE_OUTBOX_MAX_TRIES) { sent++; continue }
      break
    }
    sent++
  }
  // 다른 탭·화면이 같은 함을 동시에 만질 수 있다 — 통째로 덮지 않고, 지금 함에서 이번에 보낸(또는 버린) 것만 빼고 실패한 것의 횟수만 고친다.
  const done = new Set(items.slice(0, sent).map(item => item.id ?? JSON.stringify(item)))
  const failed = items[sent]
  const left = read(storage, childId).filter(item => !done.has(item.id ?? JSON.stringify(item))).map(item => failed && (item.id ?? '') === (failed.id ?? '') && item.id ? { ...item, tries: failed.tries } : item)
  try { if (left.length) storage.setItem(key(childId), JSON.stringify(left)); else storage.removeItem(key(childId)) } catch { /* 다음에 다시 */ }
  return { sent, left: left.length }
}
