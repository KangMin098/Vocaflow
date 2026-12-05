// apps/web/src/components/csat/goal/v2/walked.ts
// 「방금 걸은 자리」(05 S6-1) — 꼭지 완료 장면에서 길로 돌아갈 때 그 자리 id 를 한 번만 넘긴다.
// 길 장면이 열리며 한 번 읽고 바로 지운다(새로 고침이나 다음 방문에서 되풀이되지 않게). 새 걸음이 찼을 때만 남긴다.
export const WALKED_KEY = 'csat-goal-walked'

type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>
const session = (): Store | null => { try { return typeof window === 'undefined' ? null : window.sessionStorage } catch { return null } }

export function rememberWalked(cell: string, store: Store | null = session()): void {
  try { store?.setItem(WALKED_KEY, cell) } catch { /* 못 쓰면 전환 없이 길만 보인다 */ }
}

export function takeWalked(store: Store | null = session()): string | null {
  try {
    const v = store?.getItem(WALKED_KEY) ?? null
    if (v !== null) store?.removeItem(WALKED_KEY)
    return v && v.length < 64 ? v : null
  } catch { return null }
}
