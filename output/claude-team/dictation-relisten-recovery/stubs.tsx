// output/claude-team/dictation-relisten-recovery/stubs.tsx
// 하네스 대역 — 실제 기록 · 라우터 · Supabase · 추천을 대신한다(네트워크 · DB 0). 기록 함수가 불리면 __writes 에 남긴다.
import type { ReactNode } from 'react'
declare global { interface Window { __writes: string[] } }
const w = (n: string) => () => { window.__writes.push(n); return Promise.resolve(null) }
export const readDictationSessionDetail = w('readDictationSessionDetail')
export const fetchDictationSessionDetail = w('fetchDictationSessionDetail')
export const saveDictationAttempt = w('saveDictationAttempt')
export const completeDictationSession = w('completeDictationSession')
export const flushPendingSrsResults = w('flushPendingSrsResults')
export function useNextAction() { return null }
export function useRouter() { return { push() {}, refresh() {}, replace() {} } }
export function usePathname() { return '/dictate/results' }
export function useSearchParams() { return new URLSearchParams() }
export default function Link({ href, children, ...rest }: { href: string; children: ReactNode }) { return <a href={href} {...rest}>{children}</a> }
export function createClient() { throw new Error('harness: supabase client must not be used') }
