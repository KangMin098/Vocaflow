// output/claude-team/my-books-read-failure/harness/stubs.tsx
// 대역 — 서버 Supabase(조회 결과는 window.__result) · 라우터(refresh 수) · next/image · next/link. 네트워크·DB 0.
import type { ReactNode } from 'react'
declare global { interface Window { __result: { data: unknown; error: unknown }; __refresh: number; __reads: number } }
const chain = { select: () => chain, not: () => chain, order: () => { window.__reads++; return Promise.resolve(window.__result) } }
export async function createClient() { return { from: () => chain } }
const router = { refresh() { window.__refresh++ }, push() {}, replace() {} }
export function useRouter() { return router }
export default function Stub(p: { href?: string; src?: string; alt?: string; className?: string; children?: ReactNode }) {
  if (p.src !== undefined) return <img src={(window as unknown as { __pub: string }).__pub + p.src} alt={p.alt} className={p.className} />
  const { href, children, ...rest } = p as { href: string; children: ReactNode }
  return <a href={href} {...rest}>{children}</a>
}
