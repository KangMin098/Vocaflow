// apps/web/src/components/kids/AudioRecovery.tsx
'use client'
import { useEffect, useRef, useState } from 'react'
import { Ear, RotateCcw } from 'lucide-react'
import { track } from '@/lib/analytics/client'

export function AudioRecovery({ onRetry }: { onRetry: () => Promise<void> }) {
  const [pending, setPending] = useState(false)
  const busy = useRef(false)
  const mounted = useRef(true)
  useEffect(() => { mounted.current = true; return () => { mounted.current = false } }, [])
  async function retry() {
    if (busy.current) return
    busy.current = true; setPending(true)
    track({ name: 'kids_action', props: { action: 'listen', activity: 'none' } })
    try { await onRetry() }
    catch { /* The audio owner retains its failed state and permits another retry. */ }
    finally { busy.current = false; if (mounted.current) setPending(false) }
  }
  return <div className="kids-audio-error kids-audio-recovery" role="alert">
    <span className="kids-sr">소리를 다시 들어요. 귀와 동그란 화살표 단추를 눌러요.</span>
    <button type="button" className="kids-button kids-audio-recovery-button" aria-label="소리 다시 재생" disabled={pending} aria-busy={pending} onClick={() => void retry()}>
      <Ear size={40} aria-hidden="true" />
      <span className="kids-audio-recovery-badge" aria-hidden="true"><RotateCcw size={24} /></span>
    </button>
  </div>
}
