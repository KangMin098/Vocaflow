// apps/web/src/components/kids/papercut/game-art/prewarm.ts
// 다음 장면 그림 미리 받기(r9 — r8 모션 채점 「누른 뒤 앞 장면이 0.3~0.9초 굳음」): 붙잡기(hold.ts)는 새 장면 그림이 다 풀릴 때까지
// 앞 장면을 세워 두는데, 그 그림을 누른 뒤에야 받고 풀어 그 시간이 길었다. 지금 장면에 있는 동안 한가한 틈에 다음 장면 그림을 받아 풀어 둔다.
// 풀어 둔 Image 는 잡아 둔다(놓으면 풀린 그림이 캐시에서 먼저 밀려난다). 같은 주소는 한 번만.
'use client'
import { useEffect } from 'react'

const kept = new Map<string, HTMLImageElement>()
const KEEP_MAX = 48

/** 주소들을 받아 풀어 둔다(이미 한 것은 건너뜀) */
export function prewarmUrls(urls: readonly (string | null | undefined)[]): void {
  if (typeof Image === 'undefined') return
  for (const u of urls) {
    if (!u || kept.has(u)) continue
    const img = new Image()
    img.decoding = 'async'
    img.src = u
    void img.decode?.().catch(() => undefined)
    kept.set(u, img)
    // 가장 오래 잡은 것부터 놓는다
    if (kept.size > KEEP_MAX) { const first = kept.keys().next().value; if (first !== undefined) kept.delete(first) }
  }
}

/** 장면이 선 뒤 한가한 틈(최대 delay+1초)에 다음 장면 그림을 받아 풀어 둔다 */
export function usePrewarm(urls: readonly (string | null | undefined)[], delayMs = 400): void {
  const key = urls.filter(Boolean).join('|')
  useEffect(() => {
    if (!key || typeof window === 'undefined') return
    const w = window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number; cancelIdleCallback?: (id: number) => void }
    let idle = 0
    const lead = window.setTimeout(() => {
      const go = () => prewarmUrls(key.split('|'))
      idle = w.requestIdleCallback ? w.requestIdleCallback(go, { timeout: 1000 }) : window.setTimeout(go, 0)
    }, delayMs)
    return () => {
      window.clearTimeout(lead)
      if (idle) { if (w.cancelIdleCallback) w.cancelIdleCallback(idle); else window.clearTimeout(idle) }
    }
  }, [key, delayMs])
}
