// output/claude-team/accepted-product-integration/stubs.tsx
// 하네스 대역 — 실제 기록 · 라우터 · Supabase 를 대신한다(네트워크 · DB 0)
import type { ReactNode } from 'react'
declare global { interface Window { __saves: unknown[] } }
export function saveLearningRecords(r: unknown) { window.__saves.push(r); return Promise.resolve() }
export function useRouter() { return { push() {}, refresh() {}, replace() {} } }
export function usePathname() { return '/pairflip/results' }
export function useSearchParams() { return new URLSearchParams() }
export default function Link({ href, children, ...rest }: { href: string; children: ReactNode }) { return <a href={href} {...rest}>{children}</a> }
export function createClient() { throw new Error('harness: supabase client must not be used') }
export const gradeDcpItem = () => { throw new Error('harness: real grade') }
export const recordDcpErrorCause = () => { throw new Error('harness: real record') }
