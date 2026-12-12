// apps/web/src/lib/csat/method/entry-lines.ts
//
// 유형 들머리 한 줄 — 판단 전 화면(먼저 볼 단서)이 읽는다. 원장 원본(criteria.json)이 아니라 들머리만 뽑은 `ledger/entries.json`(#16).
//   원장과 같은지는 `__tests__/ledger-entries.test.ts` 가 대조한다.
import data from './ledger/entries.json'

const ENTRIES = (data as { entries: Record<string, string> }).entries

export const entryLineOf = (typeId: string | null | undefined): string | null => (typeId ? (ENTRIES[typeId] ?? null) : null)
