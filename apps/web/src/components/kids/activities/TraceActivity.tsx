// apps/web/src/components/kids/activities/TraceActivity.tsx
'use client'
import { useCallback, useEffect, useRef, useState } from 'react'
import { RotateCcw, Volume2 } from 'lucide-react'
import { TRACE_GUIDES } from '../trace-guides'
import { Next } from './Next'
import type { KidsActivityProps as Props, OfKind } from './types'

export function TraceActivity({ activity, play, onComplete }: Props & { activity: OfKind<'trace'> }) {
  const [paths, setPaths] = useState<string[]>([])
  const guide = TRACE_GUIDES[activity.letter]
  const start = guide ? { x: guide.x, y: guide.y } : { x: 200, y: 150 }
  const [cursor, setCursor] = useState(start)
  const pad = useRef<SVGSVGElement>(null)
  const pointer = useRef<number | null>(null)
  const lastPoint = useRef(start)
  const endStroke = useCallback(() => {
    const id = pointer.current
    pointer.current = null
    if (id !== null && pad.current?.hasPointerCapture?.(id)) pad.current.releasePointerCapture(id)
  }, [])
  useEffect(() => {
    const hidden = () => { if (document.visibilityState === 'hidden') endStroke() }
    document.addEventListener('visibilitychange', hidden); window.addEventListener('pagehide', endStroke)
    return () => { document.removeEventListener('visibilitychange', hidden); window.removeEventListener('pagehide', endStroke); endStroke() }
  }, [endStroke])
  const hasInput = paths.some(path => path.includes('L'))
  function drawWithKeyboard(event: React.KeyboardEvent<SVGSVGElement>) {
    const direction: Record<string, [number, number]> = { ArrowUp: [0, -10], ArrowDown: [0, 10], ArrowLeft: [-10, 0], ArrowRight: [10, 0] }
    const offset = direction[event.key]
    if (!offset) return
    event.preventDefault()
    if (pointer.current !== null) return
    const next = { x: Math.max(5, Math.min(395, cursor.x + offset[0])), y: Math.max(5, Math.min(295, cursor.y + offset[1])) }
    if (next.x === cursor.x && next.y === cursor.y) return
    setPaths(previous => [...previous, `M${cursor.x},${cursor.y} L${next.x},${next.y}`])
    setCursor(next)
  }
  function point(event: React.PointerEvent<SVGSVGElement>) {
    const bounds = event.currentTarget.getBoundingClientRect()
    if (!bounds.width || !bounds.height) return null
    return { x: Math.max(5, Math.min(395, Math.round((event.clientX - bounds.left) / bounds.width * 400))),
      y: Math.max(5, Math.min(295, Math.round((event.clientY - bounds.top) / bounds.height * 300))) }
  }
  return <div className="kids-trace-scene kids-activity-board">
    <svg ref={pad} className="kids-trace-pad" data-drawn={hasInput} viewBox="0 0 400 300" role="application" tabIndex={0} aria-label={`${activity.letter} 따라 그리기. 손이나 펜으로 그리거나 방향키로 붓을 움직여요.`} onKeyDown={drawWithKeyboard}
      onPointerDown={event => { if (pointer.current !== null || event.button !== 0 || (!event.isPrimary && event.pointerType !== 'mouse')) return; const position = point(event); if (!position) return; event.preventDefault(); event.currentTarget.setPointerCapture(event.pointerId); pointer.current = event.pointerId; lastPoint.current = position; setCursor(position); setPaths(previous => [...previous, `M${position.x},${position.y}`]) }}
      onPointerMove={event => { if (pointer.current !== event.pointerId) return; const next = point(event); if (!next || (next.x === lastPoint.current.x && next.y === lastPoint.current.y)) return; lastPoint.current = next; setCursor(next); setPaths(previous => previous.map((path, index) => index === previous.length - 1 ? `${path} L${next.x},${next.y}` : path)) }}
      onPointerUp={event => { if (pointer.current === event.pointerId) endStroke() }} onPointerCancel={event => { if (pointer.current === event.pointerId) endStroke() }} onLostPointerCapture={event => { if (pointer.current === event.pointerId) pointer.current = null }}>
      {guide ? <g className="kids-trace-guide" aria-hidden="true">
        <path className="kids-trace-guide-road" d={guide.path} fill="none" stroke="#e0e8df" strokeWidth={48} strokeLinecap="round" />
        <path className="kids-trace-guide-direction" d={guide.path} fill="none" stroke="#749789" strokeWidth={3} strokeDasharray="7 10" strokeLinecap="round" />
        <circle className="kids-trace-guide-start" cx={guide.x} cy={guide.y} r={13} fill="#ffd45f" stroke="#183e60" strokeWidth={3} />
        {activity.letter === 'S' && <path className="kids-trace-guide-arrow" d="M249 48 L237 56 L251 62" fill="none" stroke="#183e60" strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" />}
      </g> : <text x="200" y="240" textAnchor="middle" className="kids-trace-letter">{activity.letter}</text>}
      {paths.map((path, index) => <path className="kids-trace-ink" key={index} d={path} fill="none" stroke="#246fa8" strokeWidth="10" strokeLinecap="round" strokeLinejoin="round" />)}
      <circle className="kids-trace-cursor" cx={cursor.x} cy={cursor.y} r={9} fill="#ffd45f" stroke="#183e60" strokeWidth={3} aria-hidden="true" />
    </svg>
    <div className="kids-tools">
      <button className="kids-button" aria-label="글자 소리 듣기" onClick={() => play(activity.letterAudio)}><Volume2 size={36} /></button>
      <button className="kids-button" aria-label="지우고 다시 그리기" onClick={() => { endStroke(); setPaths([]); setCursor(start) }}><RotateCcw size={36} /></button>
    </div>
    <p className="kids-sr" role="status">{hasInput ? '그린 선이 남았어요. 더 그리거나 다음 활동으로 가요.' : guide ? '동그란 점에서 점선을 따라 그려요.' : activity.instruction}</p>
    <div className="kids-response-dock">{hasInput && <Next onClick={() => onComplete({ activityId: activity.id, kind: 'trace', firstCorrect: null, assisted: false })} />}</div>
  </div>
}

