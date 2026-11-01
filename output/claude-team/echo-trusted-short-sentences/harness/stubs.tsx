// output/claude-team/echo-trusted-short-sentences/harness/stubs.tsx
// 하네스 대역 — 마이크 · 소리 · 음성 모델 · 인식 · 기록 · Supabase · 라우터 대신(호출만 센다, 실제 동작 0)
import type { ReactNode } from 'react'
declare global { interface Window { __calls: Record<string, number> } }
const hit = (k: string) => { window.__calls[k] = (window.__calls[k] ?? 0) + 1 }
export const DEFAULT_PIPER_VOICE = 'en_US-amy-medium'
export async function requestMicAccess() { hit('requestMicAccess'); return {} as MediaStream }
export function hasMicPermission() { return true }
export function releaseMic() { hit('releaseMic') }
export async function recordUntilStop() { hit('recordUntilStop'); throw new Error('harness: no recording') }
export function playAudioBuffer() { hit('playAudioBuffer'); return Promise.resolve() }
export function playBothOverlay() { hit('playBothOverlay'); return Promise.resolve() }
export async function ensurePiperSession() { hit('ensurePiperSession'); return { voiceId: DEFAULT_PIPER_VOICE, ready: true } }
export async function piperSynthesize() { hit('piperSynthesize'); throw new Error('harness: no synthesis') }
export function isPiperSupported() { return true }
export function isSpeechRecognitionSupported() { return false }
export function createRecognizer() { hit('createRecognizer'); return null }
export async function saveEchoAttempt() { hit('saveEchoAttempt'); return { ok: true } }
export async function finalizeEchoSession() { hit('finalizeEchoSession') }
export function clearSessionCache() {}
export async function loadSoundLemmas() { hit('loadSoundLemmas'); return [] }
export async function recordEchoSound() { hit('recordEchoSound'); return { ok: true, written: 0 } }
export function track() { hit('track') }
export function createClient() { throw new Error('harness: supabase client must not be used') }
export function useRouter() { return { push() {}, refresh() {}, replace() {} } }
export function usePathname() { return '/text/T/echo' }
export function useSearchParams() { return new URLSearchParams() }
export default function Link({ href, children, ...rest }: { href: string; children: ReactNode }) { return <a href={href} {...rest}>{children}</a> }
