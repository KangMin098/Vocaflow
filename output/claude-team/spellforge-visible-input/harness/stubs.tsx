// output/claude-team/spellforge-visible-input/harness/stubs.tsx
// 하네스 대역 — 실제 점수 기록 · 라우터 · Supabase 를 대신한다(네트워크 · DB 0)
import { useEffect, type ReactNode } from 'react'
declare global { interface Window { __scores: unknown[] } }
// 실제 훅처럼 마운트당 1회만 적재했다고 센다
export function useRecordGameScore(p: unknown) { useEffect(() => { window.__scores.push(p) }, []) } // eslint-disable-line react-hooks/exhaustive-deps
export function useRouter() { return { push() {}, refresh() {}, replace() {} } }
export function usePathname() { return '/spellforge/play' }
export function useSearchParams() { return new URLSearchParams() }
export default function Link({ href, children, prefetch: _p, ...rest }: { href: string; children: ReactNode; prefetch?: boolean }) { return <a href={href} {...rest}>{children}</a> }
// 로그인 없음 고정 대역 — 데이터 접근(from/rpc)은 실패로 막는다(네트워크 · DB 0)
const denied = () => { throw new Error('harness: data access denied') }
export function createClient() { return { auth: { getUser: async () => ({ data: { user: null }, error: null }), getSession: async () => ({ data: { session: null }, error: null }), onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }) }, from: denied, rpc: denied } }
