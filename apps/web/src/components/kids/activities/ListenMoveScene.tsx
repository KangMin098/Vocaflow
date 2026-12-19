// apps/web/src/components/kids/activities/ListenMoveScene.tsx
'use client'
import { useCallback, useEffect, useRef, useState, type PointerEvent } from 'react'
import { ArrowDown, Check, Hand, Ship } from 'lucide-react'
import type { KidsWord } from '../contracts'
import { KidsFigure } from '../KidsFigure'
import { sfx } from '@/lib/play-content/sfx'

type Drag = { pointer: number; word: KidsWord; x: number; y: number; moved: boolean }

/** A drop and a keyboard/tap choice call the same first-response handler exactly once. */
export function ListenMoveScene({ choices, solved, hint, onChoose }: { choices: KidsWord[]; solved: boolean; hint: string | null; onChoose: (word: string) => void }) {
  const destination = useRef<HTMLDivElement>(null)
  const drag = useRef<Drag | null>(null)
  const suppressClick = useRef(false)
  const [floating, setFloating] = useState<{ word: KidsWord; x: number; y: number } | null>(null)
  const [over, setOver] = useState(false)
  const [delivered, setDelivered] = useState<KidsWord | null>(null)
  const clear = useCallback(() => { drag.current = null; setFloating(null); setOver(false) }, [])
  const cancel = useCallback(() => { if (drag.current) suppressClick.current = true; clear() }, [clear])
  useEffect(() => {
    const hide = () => { if (document.visibilityState === 'hidden') cancel() }
    window.addEventListener('blur', cancel); window.addEventListener('pagehide', cancel); document.addEventListener('visibilitychange', hide)
    return () => { window.removeEventListener('blur', cancel); window.removeEventListener('pagehide', cancel); document.removeEventListener('visibilitychange', hide) }
  }, [cancel])
  function inside(x: number, y: number) {
    const bounds = destination.current?.getBoundingClientRect()
    return !!bounds && x >= bounds.left && x <= bounds.right && y >= bounds.top && y <= bounds.bottom
  }
  function choose(word: KidsWord) { if (!solved) { setDelivered(word); onChoose(word.word) } }
  function start(event: PointerEvent<HTMLButtonElement>, word: KidsWord) {
    if (solved || drag.current || !event.isPrimary || event.button !== 0) return
    suppressClick.current = false
    drag.current = { pointer: event.pointerId, word, x: event.clientX, y: event.clientY, moved: false }
    event.currentTarget.setPointerCapture?.(event.pointerId)
  }
  function move(event: PointerEvent<HTMLButtonElement>) {
    const current = drag.current
    if (!current || current.pointer !== event.pointerId) return
    if (!current.moved && Math.hypot(event.clientX - current.x, event.clientY - current.y) >= 10) { current.moved = true; sfx('lift') }
    if (!current.moved) return
    setFloating({ word: current.word, x: event.clientX, y: event.clientY }); setOver(inside(event.clientX, event.clientY))
  }
  function drop(event: PointerEvent<HTMLButtonElement>) {
    const current = drag.current
    if (!current || current.pointer !== event.pointerId) return
    suppressClick.current = current.moved
    const accepted = current.moved && inside(event.clientX, event.clientY)
    clear()
    // 손맛: 배에 닿으면 폭 내려앉고, 빗나가면 사르르 부두로 돌아간다(맞고 틀림은 뒤따르는 판정음이 알린다)
    if (current.moved) sfx(accepted ? 'drop' : 'back')
    if (accepted) choose(current.word)
  }
  return <div className="play-delivery-scene">
    <div className="play-delivery-pier" role="group" aria-label="배에 옮길 그림">
      {choices.map(word => <button key={word.word} className={`kids-answer play-delivery-parcel ${hint === word.word ? 'kids-hint' : ''}`} aria-label={word.ko} disabled={solved} onPointerDown={event => start(event, word)} onPointerMove={move} onPointerUp={drop} onPointerCancel={event => { if (drag.current?.pointer === event.pointerId) { suppressClick.current = true; cancel() } }} onLostPointerCapture={event => { if (drag.current?.pointer === event.pointerId) cancel() }} onClick={event => { if (suppressClick.current && event.detail !== 0) { suppressClick.current = false; return }; suppressClick.current = false; choose(word) }}>
        <span className="kids-card-art" aria-hidden="true"><KidsFigure word={word} size={120} /></span>
        <Hand size={24} aria-hidden="true" />
      </button>)}
    </div>
    <ArrowDown className="play-delivery-arrow" size={38} aria-hidden="true" />
    <div ref={destination} className="play-delivery-boat" role="group" aria-label="그림을 내려놓는 배" data-over={over} data-delivered={solved}>
      <div className="play-delivery-cargo" aria-hidden="true">{solved && delivered ? <><KidsFigure word={delivered} size={100} /><Check size={30} /></> : <Hand size={48} />}</div>
      <Ship size={72} aria-hidden="true" />
    </div>
    {floating && <div className="play-delivery-floating" aria-hidden="true" style={{ left: floating.x, top: floating.y }}><KidsFigure word={floating.word} size={100} /></div>}
  </div>
}
