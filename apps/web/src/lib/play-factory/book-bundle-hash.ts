// apps/web/src/lib/play-factory/book-bundle-hash.ts
// 서버 전용 해시(node:crypto) — 클라이언트 번들에 넣지 않도록 book-bundle.ts 와 나눈다.
import { createHash } from 'node:crypto'
import type { PlayBookBundleElements } from './book-bundle'

/** 키 순서와 무관한 해시(DB 가 jsonb 키 순서를 바꾼다). */
export function bundleSha256(e: PlayBookBundleElements): string {
  const canon = (v: unknown): unknown => Array.isArray(v) ? v.map(canon) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v as object).sort().map((k) => [k, canon((v as Record<string, unknown>)[k])])) : v
  return createHash('sha256').update(JSON.stringify(canon(e))).digest('hex')
}
