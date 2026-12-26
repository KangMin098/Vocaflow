// apps/web/src/lib/play-device/retell-done.ts
// 보완 10.3 다시 말하기(차례 놓기 → 다시 말하기 → 다시 쓰기)를 거친 책 — 이 기기에만 둔다(서버·DB 로 보내지 않는다).
// 같은 책은 기기에서 한 번만 다시 말하기를 연다. 남기는 것은 책 id · 해낸 걸음 수(0~3) · 건너뜀 여부 · 시각뿐이다.
// 말한 글 · 녹음 · 조각 문장 · 점수는 남기지 않는다. 저장소를 쓸 수 없으면(비공개 창 등) 이번 실행에서만 기억한다.

export interface RetellDone { bookId: string; steps: number; skipped: boolean; at: string }

const key = (childId: string) => `everyen-play-retell-done:v1:${childId}`
/** 기기에 두는 책 수 상한 — 오래된 것부터 버린다. */
export const RETELL_DONE_LIMIT = 200
const BOOK_ID = /^[a-zA-Z0-9:_-]{1,120}$/

/** 이번 실행에서만 기억(저장소가 막혔을 때) — 아이 id 별. */
const memory = new Map<string, RetellDone[]>()

function validItem(value: unknown): value is RetellDone {
  if (!value || typeof value !== 'object') return false
  const item = value as Partial<RetellDone>
  return typeof item.bookId === 'string' && BOOK_ID.test(item.bookId)
    && Number.isInteger(item.steps) && (item.steps as number) >= 0 && (item.steps as number) <= 3
    && typeof item.skipped === 'boolean' && typeof item.at === 'string' && Number.isFinite(Date.parse(item.at))
}

/** 저장 값 읽기(순수) — 꼴이 맞지 않는 항목은 버리고, 같은 책은 처음 것만. */
export function parseRetellDone(raw: string | null): RetellDone[] {
  if (!raw) return []
  try {
    const value = JSON.parse(raw) as unknown
    if (!Array.isArray(value)) return []
    const seen = new Set<string>()
    return value.filter(validItem).filter(item => !seen.has(item.bookId) && !!seen.add(item.bookId)).map(({ bookId, steps, skipped, at }) => ({ bookId, steps, skipped, at }))
  } catch { return [] }
}

export function readRetellDone(childId: string): RetellDone[] {
  try {
    const stored = parseRetellDone(localStorage.getItem(key(childId)))
    const extra = (memory.get(childId) ?? []).filter(item => !stored.some(other => other.bookId === item.bookId))
    return [...stored, ...extra]
  } catch { return memory.get(childId) ?? [] }
}

/** 이 책으로 다시 말하기를 이미 열었나(했든 건너뛰었든). */
export function retellDoneFor(childId: string, bookId: string): boolean {
  return readRetellDone(childId).some(item => item.bookId === bookId)
}

/** 한 번 남긴다 — 같은 책이 이미 있으면 그대로 둔다(같은 책은 한 번). 돌려주는 값: 새로 남겼나. */
export function saveRetellDone(childId: string, item: RetellDone): boolean {
  if (!validItem(item)) return false
  const list = readRetellDone(childId)
  if (list.some(other => other.bookId === item.bookId)) return false
  const next = [...list, { bookId: item.bookId, steps: item.steps, skipped: item.skipped, at: item.at }].slice(-RETELL_DONE_LIMIT)
  memory.set(childId, next)
  try { localStorage.setItem(key(childId), JSON.stringify(next)) } catch { /* 이번 실행에서만 */ }
  return true
}

/** 시험용 — 이번 실행 기억을 지운다. */
export function resetRetellMemory(): void { memory.clear() }
