// apps/web/src/components/kids/activities/Next.tsx
'use client'
import { useRef, useState } from 'react'
import { ArrowRight, Hourglass } from 'lucide-react'
import { usePaperScreen } from '../papercut/screen-context'
import { Footprint } from '../papercut/art'
import { wobble } from '../papercut/PapercutRoot'


export function Next({ onClick, label = 'Next activity', icon = <ArrowRight size={44} /> }: { onClick: () => void | Promise<void>; label?: string; icon?: React.ReactNode }) {
  const sending = useRef(false)
  const [pending, setPending] = useState(false)
  const [failed, setFailed] = useState(false)
  const paper = usePaperScreen() !== null
  async function advance() {
    if (sending.current) return
    sending.current = true; setPending(true); setFailed(false)
    try { await onClick() }
    catch { setFailed(true) }
    finally { sending.current = false; setPending(false) }
  }
  // 종이 장면: 네모 판·선 아이콘 대신 발자국 하나(보내는 중에는 같은 발자국이 흐려진다). 넘겨받은 icon 은 옛 화면 몫이다.
  if (paper) {
    return <><button type="button" className="pc-touch pc-frame-next kids-next" aria-label={label} disabled={pending} aria-busy={pending} onClick={e => { wobble(e.currentTarget, 'paper-tick'); void advance() }}><Footprint size={60} /></button>{failed && <p className="pc-sr" role="alert" lang="en">That did not open. Tap it again.</p>}</>
  }
  return <><button className="kids-button kids-next" aria-label={label} disabled={pending} aria-busy={pending} onClick={() => void advance()}>{pending ? <Hourglass size={44} /> : icon}</button>{failed && <p className="kids-sr" role="alert" lang="en">That did not open. Tap it again.</p>}</>
}
