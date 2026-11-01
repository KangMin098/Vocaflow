// output/claude-team/dictation-session-voice-recovery/stubs.tsx
// 하네스 대역 — 세션 저장 · 주인 확인 · 라우터 · 신경망 음성 · Supabase 를 대신한다(네트워크 · DB 0).
// 세션 조작(제출 · 힌트 · 재생 횟수 · 건너뛰기 · 다음)은 __writes 에 이름만 남긴다.
import { useState, type ReactNode } from 'react'
declare global { interface Window { __writes: string[] } }

export type SessionResourceType = 'library' | 'vocab' | 'script' | 'custom'
export function useSessionProgress() { return { setProgress() {} } }
export function SessionFrame({ children }: { children: ReactNode }) { return <>{children}</> }

export type StoryAuthStatus = 'checking' | 'same' | 'changed'
export function useStoryAuthGuard() { return { guard: { status: 'same' as const }, status: 'same' as const } }

export function isPiperSupported() { return new URLSearchParams(location.search).get('neural') !== '0' }
export function prewarm() {}
export class NeuralVoiceController { speak() { window.__writes.push('neural-speak'); return Promise.resolve() } repeat() { window.__writes.push('neural-repeat'); return Promise.resolve() } cancel() {} }

export type SubmitOutcome = unknown
const items = ['The cats sat down by the window.', 'She opened the second door slowly.'].map((t, i) => ({
  index: i, expectedText: t, translation: '', targetWords: [], previousAccuracy: null, reason: null, contextLabel: null,
}))
export function useDictationSession() {
  const [idx, setIdx] = useState(0)
  const log = (n: string) => () => { window.__writes.push(n); return null }
  const session = { id: 'h', owner: 'u', sourceKind: 'text', resourceTitle: 'Harness', currentIndex: idx, items,
    config: { speed: 1, autoRepeat: 2, hintsAllowed: true }, totalHintsUsed: 0 }
  return {
    session, status: 'ready' as const, currentItem: items[idx], progress: { current: idx + 1, total: items.length }, isComplete: false,
    submitAnswer: log('submitAnswer'), consumeHint: log('consumeHint'), noteReplay: log('noteReplay'),
    next: () => { window.__writes.push('next'); setIdx((v) => Math.min(v + 1, items.length - 1)) },
    skip: () => { window.__writes.push('skip'); setIdx((v) => Math.min(v + 1, items.length - 1)) },
  }
}

export function useRouter() { return { push() {}, refresh() {}, replace() {} } }
export function usePathname() { return '/dictate/session' }
export function useSearchParams() { return new URLSearchParams('sessionId=h') }
export default function Link({ href, children, ...rest }: { href: string; children: ReactNode }) { return <a href={href} {...rest}>{children}</a> }
export function createClient() { throw new Error('harness: supabase client must not be used') }
export function track() {}
