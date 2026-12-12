// apps/web/src/components/kids/activities/Next.tsx
'use client'
import { useRef, useState } from 'react'
import { ArrowRight, Hourglass } from 'lucide-react'


export function Next({ onClick, label = '다음 활동', icon = <ArrowRight size={44} /> }: { onClick: () => void | Promise<void>; label?: string; icon?: React.ReactNode }) {
  const sending = useRef(false)
  const [pending, setPending] = useState(false)
  const [failed, setFailed] = useState(false)
  async function advance() {
    if (sending.current) return
    sending.current = true; setPending(true); setFailed(false)
    try { await onClick() }
    catch { setFailed(true) }
    finally { sending.current = false; setPending(false) }
  }
  return <><button className="kids-button kids-next" aria-label={label} disabled={pending} aria-busy={pending} onClick={() => void advance()}>{pending ? <Hourglass size={44} /> : icon}</button>{failed && <p className="kids-sr" role="alert">다음 활동을 열지 못했어요. 같은 단추를 다시 눌러요.</p>}</>
}

