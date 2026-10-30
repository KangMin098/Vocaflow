// output/codex-execution/plan/mocks.tsx
// Reused T-0241 boundary mocks; Auth/DB/network are mocked, not live validation.
import { createElement, forwardRef } from 'react'
type W = { __scene: string; __uid: string | null; __detail: unknown; __pushes: string[]; __writes: string[]; __reads: string[]; __authEmit?: (e: string, uid: string | null) => void; __userDelay?: number }
const w = window as unknown as W
// next/link
const Link = forwardRef<HTMLAnchorElement, any>(function Link({ href, prefetch, replace, scroll, shallow, ...rest }, ref) {
  return createElement('a', { ref, href: typeof href === 'string' ? href : String(href?.pathname ?? '#'), onClick: (e: any) => e.preventDefault(), ...rest })
})
export default Link
// next/navigation
// 실제 Next 라우터처럼 렌더마다 같은 객체(effect 의존성이 흔들리지 않게)
const ROUTER = { push: (h: string) => { w.__pushes.push(h) }, replace: (h: string) => { w.__pushes.push('replace:' + h) }, refresh: () => {}, back: () => {}, prefetch: () => {} }
export function useRouter() { return ROUTER }
export function usePathname() { return '/plan' }
export function useSearchParams() { return new URLSearchParams(w.__scene === 'setup' ? 'retry=missed' : 'sessionId=s-1') }
// @/lib/supabase/client — 인증은 window.__uid · 읽기 체인은 빈 행 · 쓰기는 기록만
export function createClient() {
  const make = (t: string): any => new Proxy(function () {}, {
    get(_x, k) {
      if (k === 'then') return (res: any) => res({ data: [], error: null, count: 0 })
      if (typeof k === 'string' && ['insert', 'update', 'upsert', 'delete'].includes(k)) return () => { w.__writes.push(`${t}.${k}`); return make(t) }
      return () => make(t)
    },
  })
  return {
    from: (t: string) => { w.__reads.push(t); return make(t) },
    rpc: (n: string) => { w.__writes.push('rpc.' + n); return Promise.resolve({ data: null, error: null }) },
    auth: {
      // 호출 시점의 계정으로 답하되 __userDelay 만큼 늦게 — 그 사이 계정이 바뀌는 「늦은 응답」을 만든다
      getUser: () => { const uid = w.__uid; return new Promise((res) => setTimeout(() => res({ data: { user: uid ? { id: uid } : null }, error: null }), w.__userDelay ?? 0)) },
      getSession: async () => { const uid = w.__uid; await new Promise((r) => setTimeout(r, (w as unknown as { __sessionDelay?: number }).__sessionDelay ?? 0)); return { data: { session: uid ? { user: { id: uid } } : null }, error: null } },
      onAuthStateChange: (fn: (e: string, s: unknown) => void) => {
        w.__authEmit = (e, uid) => { w.__uid = uid; fn(e, uid ? { user: { id: uid } } : null) }
        return { data: { subscription: { unsubscribe() {} } } }
      },
    },
  }
}
// @/lib/dictation/persist
export async function fetchDictationSessionDetail() { return w.__detail }
export async function fetchDictationOverview() { return { span: 0 } }
// @/lib/recommend/use-next-action · NextActionCard
export function useNextAction() { return null }
export function NextActionCard() { return null }
// 세션 쓰기 경로 — 이 하네스는 시작을 누르지 않는다. 불리면 기록만(쓰기 0 확인용)
export async function startDictationSession() { w.__writes.push('startDictationSession'); return { id: 'x', persisted: false, identityChanged: false } }
export async function saveDictationAttempt() { w.__writes.push('saveDictationAttempt'); return null }
export async function completeDictationSession() { w.__writes.push('completeDictationSession'); return null }
export async function restoreDictationSession() { return null }
// @/lib/learner/plan-actions — 읽기 대역(큐) · 쓰기는 호출 수만(이 하네스에서 0 이어야 한다)
type Snap = { items: unknown[]; failed: boolean; viewerId: string | null }
const P = window as unknown as { __snapQueue: Array<{ delay: number; result: Snap | 'throw' }>; __reads: string[]; __writes: string[] }
export async function fetchStudyPlanSnapshot(): Promise<Snap> {
  P.__reads.push('snapshot')
  const next = P.__snapQueue.shift() ?? { delay: 0, result: { items: [], failed: true, viewerId: null } }
  await new Promise((r) => setTimeout(r, next.delay))
  if (next.result === 'throw') throw new Error('network')
  return next.result
}
export async function fetchStudyPlanItems() { P.__reads.push('items'); return [] }
export async function fetchBookChapters() { P.__reads.push('chapters'); return [] }
export async function savePlanItem(input: { materialId: string; expectedOwner?: string }) { const W2 = window as unknown as { __saveMap?: Record<string, string>; __uid: string | null; __saveDelay?: number; __saveCalls?: string[] }; (W2.__saveCalls ||= []).push(input.materialId); const server = W2.__uid; if (input.expectedOwner !== undefined && server !== input.expectedOwner) { P.__writes.push("reject:" + input.materialId); return { ok: false, error: "owner" } } await new Promise((r) => setTimeout(r, W2.__saveDelay ?? 0)); const mode = W2.__saveMap?.[input.materialId] ?? "ok"; if (mode === "throw") { P.__writes.push("throw:" + input.materialId); throw new Error("network") } if (mode === "false") { P.__writes.push("false:" + input.materialId); return { ok: false, error: "x" } } if (mode === "noid") { P.__writes.push("noid:" + input.materialId); return { ok: true } } P.__writes.push("save:" + input.materialId); return { ok: true, id: "new-" + input.materialId } }
export async function removePlanItem() { P.__writes.push('remove'); return { ok: true } }

export async function fetchAvailableMaterials() { P.__reads.push('materials'); const q = (window as unknown as { __matsQueue?: unknown[] }).__matsQueue; const n = q && q.length ? q.shift() : (window as unknown as { __matsNext?: unknown }).__matsNext; if (n === 'throw') { await new Promise((r) => setTimeout(r, 100)); throw new Error('network') } await new Promise((r) => setTimeout(r, 100)); return n ?? { viewerId: null, books: [], articles: [], wordSets: [], scripts: [] } }
