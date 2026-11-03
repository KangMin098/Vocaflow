// output/claude-team/browse-dictate-auth-read/harness/stubs.tsx
// 대역 — 서버 Supabase 신원 조회(거부 · 일시 오류) · redirect · next/link. 네트워크 · DB · Auth 0.
import type { ReactNode } from 'react'
declare global { interface Window { __redirects: string[]; __reads: number } }
const transient = Object.assign(new Error('fetch failed'), { name: 'AuthRetryableFetchError' })
export async function createClient() {
  const mode = new URLSearchParams(location.search).get('auth')
  return {
    auth: { getUser: async () => { if (mode === 'reject') throw new Error('network down'); return { data: { user: null }, error: transient } } },
    from: () => { window.__reads++; throw new Error('harness: private read must not happen') },
  }
}
export function redirect(to: string): never { window.__redirects.push(to); throw new Error('REDIRECT:' + to) }
export function useRouter() { return { push() {}, replace() {}, refresh() {} } }
export function useSearchParams() { return new URLSearchParams() }
export function usePathname() { return '/' }
export default function Link({ href, children, ...rest }: { href: string; children: ReactNode }) { return <a href={href} {...rest}>{children}</a> }
