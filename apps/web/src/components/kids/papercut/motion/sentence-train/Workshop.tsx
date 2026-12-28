// apps/web/src/components/kids/papercut/motion/sentence-train/Workshop.tsx
'use client'
import { useRef, useState } from 'react'
import { PixiStage } from '../PixiStage'
import type { Builder } from './scene'
import type { Attempt, PracticeRound } from './round'
import './workshop.css'

type Props = {
  round: PracticeRound
  build: Builder
  reduced: boolean
  onLeave: () => void
  onNext: (answers: readonly Attempt[]) => void
  machine?: boolean
}

export function Workshop({ round, build, reduced, onLeave, onNext, machine = false }: Props) {
  const [view, update] = useState(() => round.view())
  const [busy, setBusy] = useState(true)
  const [failed, setFailed] = useState(false)
  const rack = useRef<HTMLDivElement>(null)
  const labels = useRef<(HTMLSpanElement | null)[]>([])
  const drag = useRef<{ x: number; y: number; id: number; moved: boolean }>()
  const action = useRef<HTMLButtonElement>(null)
  const options = useRef<HTMLDivElement>(null)
  const { picked, result } = view
  const cargo = view.skill === 'position'
  const title = view.skill === 'order' ? 'Sentence train' : view.prompt
  function select(piece: string) {
    if (busy || !round.pick(piece)) return
    setBusy(true)
    update(round.view())
  }
  function settled() {
    setBusy(false)
    requestAnimationFrame(() => {
      const active = options.current?.querySelector<HTMLButtonElement>('button:not([aria-disabled="true"])')
      if (round.view().result) action.current?.focus()
      else active?.focus()
    })
  }
  return <section className="wb-stage" lang="en" aria-label={machine ? 'Marble run' : 'Sentence train'}>
    <PixiStage name={machine ? 'marble-run' : 'station'} reduced={reduced}
      style={{ position: 'absolute', inset: 0 }}
      build={ctx => build(ctx, {
        current: () => round.view(), settled,
        label(i, x, y) {
          const el = labels.current[i]
          if (el) { el.style.left = x / 12.8 + '%'; el.style.top = y / 8 + '%' }
        },
      })}
      onReady={() => setBusy(false)} onFallback={() => setFailed(true)} />
    <button className="wb-exit" onClick={onLeave}>Back</button>
    <p className="wb-clue">
      {failed ? 'Scene unavailable' : view.skill === 'sequence' ?
        title.split(' / ').map(t => <span key={t}>{t}</span>) : title}
    </p>
    {view.skill === 'order' && <span className="wb-sr">{view.prompt.replaceAll('-', ' ')}</span>}
    <div className="wb-track" role="region" ref={rack} aria-label="Drop here" />
    <div aria-live="polite" className="wb-order">
      {!cargo && picked.map((word, i) => <span key={word} ref={node => { labels.current[i] = node }}
        className={machine ? 'wb-bead wb-' + word : 'wb-text'} style={!machine && word.length > 8 ? {fontSize:'1.85cqw'} : undefined}>{word}</span>)}
    </div>
    {view.canHelp && !view.hint && <button className="wb-help" onClick={() => { round.help(); update(round.view()) }}>Hint</button>}
    <div ref={options} className="wb-rack">
      {!result && view.choices.map(word => {
        const used = picked.includes(word)
        const disabled = busy || used || (view.hint !== undefined && word !== view.hint)
        return <button key={word} aria-label={cargo ? 'ball ' + word + ' the box' : word} aria-disabled={disabled}
          className={'wb-piece' + (machine || cargo ? ' wb-' + word : '') + (used ? ' wb-used' : '') + (view.hint === word ? ' wb-hint' : '')}
          onPointerDown={e => {
            if (!e.isPrimary || disabled || e.button !== 0) return
            drag.current = { x: e.clientX, y: e.clientY, id: e.pointerId, moved: false }
            e.currentTarget.setPointerCapture(e.pointerId)
          }}
          onPointerMove={e => {
            const d = drag.current
            if (!d || d.id !== e.pointerId) return
            const dx = e.clientX - d.x, dy = e.clientY - d.y
            if (Math.hypot(dx, dy) > 9) d.moved = true
            if (d.moved) e.currentTarget.style.transform = 'translate(' + dx + 'px,' + dy + 'px)'
          }}
          onPointerCancel={e => { drag.current = undefined; e.currentTarget.style.transform = '' }}
          onPointerUp={e => {
            const d = drag.current
            if (!d || d.id !== e.pointerId) return
            e.currentTarget.style.transform = ''
            drag.current = undefined
            const rect = rack.current?.getBoundingClientRect()
            if (!d.moved || (rect && e.clientX >= rect.left && e.clientX <= rect.right &&
              e.clientY >= rect.top && e.clientY <= rect.bottom)) select(word)
          }}
          onClick={e => { if (!e.detail && !disabled) select(word) }}>{machine ? <span aria-hidden /> : cargo ?
            <span aria-hidden className="wb-box"><i /></span> : word}</button>
      })}
      {result && <button ref={action} disabled={busy} onClick={() => {
        if (result.right) onNext(round.answers)
        else { round.retry(); update(round.view()); requestAnimationFrame(() => options.current?.querySelector('button')?.focus()) }
      }}>{result.right ? 'Next' : 'Try again'}</button>}
    </div>
  </section>
}
