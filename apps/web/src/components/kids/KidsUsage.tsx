// apps/web/src/components/kids/KidsUsage.tsx
'use client'
import { playFetch } from '@/lib/play-port/endpoint'
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import type { KidsTimeBudget } from '@/app/kids/_data/rewards'

interface UsageContext {
  enabled: boolean
  budget: KidsTimeBudget | null
  failed: boolean
  pause: (paused: boolean) => void
  update: (budget: KidsTimeBudget) => void
}
const Usage = createContext<UsageContext>({ enabled: false, budget: null, failed: false, pause: () => {}, update: () => {} })
export const KIDS_USAGE_HEARTBEAT_MS = 5_000
export const useKidsUsage = () => useContext(Usage)

/** Heartbeats use an ordinary endpoint so their responses never reconcile the active RSC tree. */
export function KidsUsageSession({ childId, initialBudget, children }: { childId: string; initialBudget: KidsTimeBudget | null; children: ReactNode }) {
  const closing = useRef(false)
  useEffect(() => {
    // Finish the already-issued bounded receipt across navigation. Aborting it on
    // pagehide produces WebKit unload errors even when the server saved it.
    const hide = () => { closing.current = true }
    const show = () => { closing.current = false }
    window.addEventListener('pagehide', hide); window.addEventListener('pageshow', show)
    // React's development effect replay is not a page unload. In-flight owner-bound
    // receipts may finish after component disposal; Provider ignores their UI result.
    return () => { window.removeEventListener('pagehide', hide); window.removeEventListener('pageshow', show) }
  }, [])
  async function send<T>(payload: Record<string, unknown>): Promise<T> {
    if (closing.current) throw new DOMException('Page is closing', 'AbortError')
    const response = await playFetch('/api/kids/usage', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ childId, ...payload }), cache: 'no-store', keepalive: true })
    if (!response.ok) throw new Error('Usage receipt unavailable')
    return response.json() as Promise<T>
  }
  return <KidsUsageProvider initialBudget={initialBudget} begin={sessionId => send({ operation: 'begin', sessionId })} record={(sessionId, sequence, active) => send({ operation: 'tick', sessionId, sequence, active })}>{children}</KidsUsageProvider>
}

/** Visibility plus recent interaction is a use estimate, never a learning signal. */
export function kidsUsageActive(visible: boolean, paused: boolean, lastInteraction: number, now: number) {
  return visible && !paused && now >= lastInteraction && now - lastInteraction <= 60_000
}

export function KidsUsageProvider({ children, initialBudget, begin, record }: {
  children: ReactNode
  initialBudget: KidsTimeBudget | null
  begin: (sessionId: string) => Promise<{ sessionId: string; nextSequence: number }>
  record: (sessionId: string, sequence: number, active: boolean) => Promise<KidsTimeBudget>
}) {
  const [budget, setBudget] = useState(initialBudget)
  const [failed, setFailed] = useState(initialBudget === null)
  const paused = useRef(false)
  const resetInterval = useRef(true)
  const pause = useCallback((value: boolean) => { if (paused.current !== value) resetInterval.current = true; paused.current = value }, [])
  const callbacks = useRef({ begin, record })
  callbacks.current = { begin, record }
  useEffect(() => {
    let disposed = false, busy = false, suspended = false
    let session: { sessionId: string; nextSequence: number } | null = null
    let pending: { sequence: number; active: boolean } | null = null
    const sessionId = crypto.randomUUID()
    let lastInteraction = performance.now()
    const interact = () => { lastInteraction = performance.now() }
    const hidden = () => document.visibilityState === 'hidden'
    async function tick() {
      if (disposed || busy || suspended || hidden()) return
      busy = true
      try {
        if (!session) session = await callbacks.current.begin(sessionId)
        if (disposed || suspended || hidden()) return
        // Preserve the exact sequence/payload when a response is lost.
        if (!pending) {
          pending = { sequence: session.nextSequence, active: !resetInterval.current && kidsUsageActive(document.visibilityState === 'visible', paused.current, lastInteraction, performance.now()) }
          resetInterval.current = false
        }
        const result = await callbacks.current.record(session.sessionId, pending.sequence, pending.active)
        session.nextSequence = pending.sequence + 1; pending = null
        if (!disposed) { setBudget(result); setFailed(false) }
      } catch { if (!disposed) setFailed(true) }
      finally { busy = false }
    }
    const visibility = () => { resetInterval.current = true; void tick() }
    const hide = () => { suspended = true; resetInterval.current = true }
    const show = () => { suspended = false; resetInterval.current = true }
    window.addEventListener('pointerdown', interact, true)
    window.addEventListener('keydown', interact, true)
    document.addEventListener('visibilitychange', visibility)
    window.addEventListener('pagehide', hide); window.addEventListener('pageshow', show)
    const timer = window.setInterval(() => { void tick() }, KIDS_USAGE_HEARTBEAT_MS)
    void tick()
    return () => {
      disposed = true; window.clearInterval(timer)
      window.removeEventListener('pointerdown', interact, true)
      window.removeEventListener('keydown', interact, true)
      document.removeEventListener('visibilitychange', visibility)
      window.removeEventListener('pagehide', hide); window.removeEventListener('pageshow', show)
    }
  }, [])
  return <Usage.Provider value={{ enabled: true, budget, failed, pause, update: setBudget }}>{children}</Usage.Provider>
}
