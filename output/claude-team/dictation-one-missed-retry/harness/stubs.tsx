// output/claude-team/dictation-one-missed-retry/harness/stubs.tsx
// 하네스 대역 — 기록 읽기 · 라우터 · Supabase 인증 · 추천(네트워크 · DB 0). 이동은 __nav, 기록 함수 호출은 __writes 에 남는다.
import type { ReactNode } from 'react'
import { decideNextAction } from '@/lib/recommend/decide'
import type { RecommendedAction } from '@/lib/recommend/types'
const INITIAL: RecommendedAction = { ...decideNextAction({ masteryLevel: 'cold', urgentWordCount: 0 }), reason: 'unconfirmed' }
declare global { interface Window { __writes: string[]; __nav: string[]; __detail: unknown; __authCb: ((e: string, s: unknown) => void) | null; __user: string } }
export async function readDictationSessionDetail() { window.__writes.push('read'); return { status: 'ok', detail: window.__detail } }
export function useNextAction() { return INITIAL }
const router = { push(h: string) { window.__nav.push(h) }, refresh() {}, replace(h: string) { window.__nav.push('replace:' + h) } }
export function useRouter() { return router }
export function usePathname() { return '/dictate/results' }
export function useSearchParams() { return new URLSearchParams(location.search) }
export default function Link({ href, children, prefetch: _p, ...rest }: { href: string; children: ReactNode; prefetch?: boolean }) { return <a href={href} {...rest}>{children}</a> }
export function createClient() {
  return { auth: {
    onAuthStateChange(cb: (e: string, s: unknown) => void) { window.__authCb = cb; return { data: { subscription: { unsubscribe() {} } } } },
    async getSession() { return { data: { session: { user: { id: window.__user } } } } },
  } }
}
