// apps/web/src/lib/play-api/idempotency.ts
// 멱등 키: 패드가 흔들리는 와이파이에서 같은 동작을 다시 보내도 한 번만 처리한다(별·기록이 두 번 쌓이지 않는다).
// 지금은 서버 인스턴스 메모리(24시간). 보호자마다 칸을 따로 두어(보호자당 500건) 한 계정이 키를 쏟아도 남의 보호가 밀려나지 않는다.
// 여러 인스턴스로 늘릴 때는 같은 계약(보호자 범위 · 동작 · 키 · 본문 지문)으로 DB 표에 옮긴다.
// 실패한 처리는 기억하지 않는다 — 같은 키로 다시 시도할 수 있어야 한다.

export const IDEMPOTENCY_KEY = /^[A-Za-z0-9-]{8,80}$/
const TTL_MS = 24 * 60 * 60 * 1000
const PER_GUARDIAN = 500
const MAX_GUARDIANS = 20_000

type Entry = { fingerprint: string; at: number; result: Promise<unknown> }

export class IdempotencyConflict extends Error {
  constructor() { super('idempotency_conflict') }
}

export function createIdempotencyStore(now: () => number, limits = { perGuardian: PER_GUARDIAN, guardians: MAX_GUARDIANS }) {
  const byGuardian = new Map<string, Map<string, Entry>>()
  function bucket(guardian: string, at: number): Map<string, Entry> {
    let entries = byGuardian.get(guardian)
    if (!entries) {
      while (byGuardian.size >= limits.guardians) byGuardian.delete(byGuardian.keys().next().value!)
      entries = new Map()
      byGuardian.set(guardian, entries)
    }
    for (const [id, entry] of entries) if (at - entry.at > TTL_MS) entries.delete(id)
    return entries
  }
  /** 같은 보호자·동작·키면 처음 결과를 돌려준다. 같은 키에 다른 내용이면 충돌. */
  function run<T>(guardian: string, command: string, key: string, fingerprint: string, work: () => Promise<T>): Promise<T> {
    const at = now()
    const entries = bucket(guardian, at)
    const id = `${command}\u0000${key}`
    const found = entries.get(id)
    if (found) {
      if (found.fingerprint !== fingerprint) return Promise.reject(new IdempotencyConflict())
      return found.result as Promise<T>
    }
    while (entries.size >= limits.perGuardian) entries.delete(entries.keys().next().value!)
    const result = work()
    entries.set(id, { fingerprint, at, result })
    result.catch(() => { if (entries.get(id)?.result === result) entries.delete(id) })
    return result
  }
  return { run, size: (guardian: string) => byGuardian.get(guardian)?.size ?? 0 }
}

export const playIdempotency = createIdempotencyStore(() => Date.now())
