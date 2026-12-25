// apps/web/src/components/kids/PipDemoLayer.tsx
'use client'
// 핍이 먼저 해 보이는 시범의 공용 겹침 층(2차 지시 §1.1). 활동 화면 위에 손 그림만 얹는다 —
// 실제 단추를 누르거나 click 을 보내지 않으며, 층은 pointer 입력을 받지 않는다(pip-demo.css pointer-events:none).
// 아이가 화면 어디든 누르거나 키를 누르면 바로 끝나고, 그 누름은 그대로 아래 활동에 닿는다(가로채지 않는다).
import { useEffect, useRef, useState } from 'react'
import { FastForward, Pointer } from 'lucide-react'
import type { KidsActivity } from './contracts'
import { PIP_DEMO_EXIT_MS, PIP_DEMO_FALLBACK, pipDemoFrames, pipDemoOf, shouldShowDemo, type PipDemoFrame, type PipDemoRect } from '@/lib/play-content/pip-demo'
import { markDemoSeen, readDemoSeen } from '@/lib/play-device/pip-demo-seen'
import './pip-demo.css'

function rectOf(scope: Element, selector: string): PipDemoRect {
  const element = scope.querySelector(selector) ?? scope.querySelector(PIP_DEMO_FALLBACK) ?? scope
  const { left, top, width, height } = element.getBoundingClientRect()
  return { left, top, width, height }
}

export function PipDemoLayer({ kind }: { kind: KidsActivity['kind'] }) {
  const layer = useRef<HTMLDivElement>(null)
  // 보일지는 한 번만 정한다(개발 모드의 효과 두 번 실행에도 횟수를 두 번 세지 않게).
  const decided = useRef<boolean | null>(null)
  const endRef = useRef<() => void>(() => {})
  const [running, setRunning] = useState(false)
  const [frame, setFrame] = useState<PipDemoFrame | null>(null)
  useEffect(() => {
    const demo = pipDemoOf(kind)
    if (decided.current === null) {
      decided.current = !!demo && shouldShowDemo(kind, readDemoSeen(kind))
      if (decided.current) markDemoSeen(kind)
    }
    if (!demo || !decided.current) return
    const timers: number[] = []
    let ended = false
    // stop = 타이머·듣기 정리(화면이 바뀔 때) · end = 시범을 끝낸다(다 보였거나 아이가 누름·건너뛰기).
    const stop = () => {
      ended = true
      timers.forEach(timer => window.clearTimeout(timer))
      window.removeEventListener('pointerdown', end, true)
      window.removeEventListener('keydown', end, true)
    }
    function end() {
      if (ended) return
      stop()
      decided.current = false
      setRunning(false); setFrame(null)
    }
    endRef.current = end
    window.addEventListener('pointerdown', end, true)
    window.addEventListener('keydown', end, true)
    setRunning(true)
    timers.push(window.setTimeout(() => {
      const scope = layer.current?.parentElement
      if (!scope || ended) return
      const steps = demo.steps.map(step => ({ rect: rectOf(scope, step.target), action: step.action }))
      const guide = scope.closest('main')?.querySelector('.kids-guide')?.getBoundingClientRect()
      const origin = guide ? { x: guide.left + guide.width / 2, y: guide.top + guide.height / 2 } : { x: window.innerWidth - 80, y: window.innerHeight - 80 }
      for (const next of pipDemoFrames(steps, demo.durationMs, origin)) timers.push(window.setTimeout(() => { if (!ended) setFrame(next) }, next.at))
      timers.push(window.setTimeout(end, demo.durationMs + PIP_DEMO_EXIT_MS))
    }, 0))
    return stop
  }, [kind])
  return <div ref={layer} className="pip-demo-layer" data-kind={kind} data-running={running} hidden={!running}>
    {running && <>
      {frame && <span className="pip-demo-hand" aria-hidden="true" data-shown={frame.shown} data-pressed={frame.pressed} style={{ transform: `translate(${Math.round(frame.x)}px, ${Math.round(frame.y)}px)` }}><i className="pip-demo-ring" /><Pointer size={60} strokeWidth={2.2} /></span>}
      <button type="button" className="kids-button pip-demo-skip" lang="en" aria-label="Skip Pip's demo" onClick={() => endRef.current()}><FastForward size={34} aria-hidden="true" /></button>
    </>}
  </div>
}
