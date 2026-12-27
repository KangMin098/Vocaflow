// apps/web/src/lib/play-factory/book-bundle-hash.ts
// 서버 전용 해시(node:crypto) — 클라이언트 번들에 넣지 않도록 book-bundle.ts 와 나눈다.
import { createHash } from 'node:crypto'
import { BUNDLE_HASH_EXCLUDED_KEYS, type PlayBookBundleElements } from './book-bundle'

/**
 * 키 순서와 무관한 해시(DB 가 jsonb 키 순서를 바꾼다).
 * 판 8: 최상위 카탈로그 칸(word_count·word_count_basis·series)은 빼고 센다 — 그 칸이 없던 옛 꾸러미의 해시는 그대로다.
 */
export function bundleSha256(e: PlayBookBundleElements): string {
  const canon = (v: unknown): unknown => Array.isArray(v) ? v.map(canon) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v as object).sort().map((k) => [k, canon((v as Record<string, unknown>)[k])])) : v
  const top = { ...(e as unknown as Record<string, unknown>) }
  for (const k of BUNDLE_HASH_EXCLUDED_KEYS) delete top[k]
  return createHash('sha256').update(JSON.stringify(canon(top))).digest('hex')
}
