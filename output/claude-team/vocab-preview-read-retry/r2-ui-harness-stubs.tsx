// T-0490 R2 UI proof — stubs. Browser Supabase answers shared_words reads from window.__script in order (delay per step).
// No network, no Auth, no DB. next/link · next/navigation · CourseLauncher are inert.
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
      chain.then = (ok: (v: unknown) => void) => setTimeout(() => ok({ data: r.data, error: r.error }), r.delay ?? 40)
      return chain
    },
    auth: { getUser: async () => ({ data: { user: null } }) },
  }
}
export default function Stub({ href, children, ...rest }: { href: string; children: ReactNode }) { return <a href={href} {...rest}>{children}</a> }
export function useRouter() { return { push() {}, replace() {}, back() {}, refresh() {} } }
export function usePathname() { return '/library/vocab' }
export function useSearchParams() { return new URLSearchParams() }
