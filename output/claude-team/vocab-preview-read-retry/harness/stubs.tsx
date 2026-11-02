// output/claude-team/vocab-preview-read-retry/harness/stubs.tsx
// 대역 — 브라우저 Supabase(shared_words 결과를 window.__script 순서대로) · next/link · next/navigation · CourseLauncher. 네트워크 · DB 0.
import type { ReactNode } from 'react'
type R = { data: unknown; error: unknown; delay?: number }
declare global { interface Window { __script: R[]; __reads: number } }
export function createClient() {
  return {
    from() {
      window.__reads++
      const r = window.__script.shift() ?? { data: [], error: null }
      const chain: Record<string, unknown> = {}
      for (const m of ['select', 'eq', 'not', 'order', 'limit', 'range', 'gt']) chain[m] = () => chain
      chain.then = (ok: (v: unknown) => void) => setTimeout(() => ok({ data: r.data, error: r.error }), r.delay ?? 50)
      return chain
    },
    auth: { getUser: async () => ({ data: { user: null } }) },
  }
}
export default function Link({ href, children, ...rest }: { href: string; children: ReactNode }) { return <a href={href} {...rest}>{children}</a> }
export function useRouter() { return { push() {}, replace() {}, back() {}, refresh() {} } }
export function usePathname() { return '/library/vocab' }
export function useSearchParams() { return new URLSearchParams() }
