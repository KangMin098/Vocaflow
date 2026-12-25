// apps/web/src/app/dev/play-machine/machine.tsx
'use client'
import { useEffect, useRef, useState } from 'react'

import type { SpokenLine } from '@/components/kids/papercut/motion/castle/PaperMoment'
import { CraneWord, GearTransition, ItemMachine, type GearTransitionRef } from '@/components/kids/papercut/motion/machine/MachineMoment'
import { IslandOpening } from '@/components/kids/papercut/motion/world/IslandOpening'
import { voiceSrc } from '@/lib/play-content/voice'

const P = '/kids/papercut'
const PIP = { pipSheet: `${P}/pip-sheet-walk.webp`, pipSit: `${P}/castle/pip-sit.webp`, pipCheer: `${P}/pip-pose-cheer.webp` }
const MACHINE = { atlas: `${P}/machine/machine-atlas.webp`, bg: `${P}/machine/machine-bg.webp`, ...PIP }
const SEA = { bg: `${P}/world/sea-bg.webp`, waves: [`${P}/world/sea-wave-1.webp`, `${P}/world/sea-wave-2.webp`] as const, clouds: [`${P}/map-cloud-a.webp`, `${P}/map-cloud-b.webp`, `${P}/map-cloud-c.webp`] as const, boat: `${P}/map-boat.webp`, ...PIP }
/** 검증된 녹음만 튼다. 파일이 없으면 소리 없이 글자만 남는다(합성하지 않는다) */
const word = (w: string): SpokenLine => ({ text: w, play: () => new Promise<void>((done, fail) => { const a = new Audio(voiceSrc(`/kids/media/expansion/${w}.wav`)); a.onended = () => done(); a.onerror = () => fail(new Error(w)); a.play().catch(fail) }) })
type Kind = { id: 'item'; word: string } | { id: 'crane'; word: 'up' | 'down' } | { id: 'island'; n: number }

export function PlayMachineDev() {
  const [view, setView] = useState<{ key: number; kind: Kind }>({ key: 0, kind: { id: 'item', word: 'hat' } })
  const [hold, setHold] = useState(false), [busy, setBusy] = useState(false), [reduced, setReduced] = useState(false)
  const gears = useRef<GearTransitionRef>(null), ready = useRef<() => void>(() => undefined)
  useEffect(() => { setReduced(new URLSearchParams(window.location.search).has('reduced') || window.matchMedia('(prefers-reduced-motion: reduce)').matches) }, [])
  const show = async (kind: Kind) => {
    setBusy(true)
    await gears.current?.run(async () => {
      const r = new Promise<void>(res => { ready.current = res })
      setHold(true); setView(v => ({ key: v.key + 1, kind }))
      await Promise.race([r, new Promise(res => setTimeout(res, 4000))])
    })
    setHold(false); setBusy(false)
  }
  const k = view.kind, common = { reduced, hold, onReady: () => ready.current(), onEnd: () => undefined }
  const button = (label: string, kind: Kind) => <button key={label} type="button" disabled={busy} onClick={() => void show(kind)}>{label}</button>
  return (
    <main style={{ position: 'fixed', inset: 0, display: 'flex', flexDirection: 'column', background: '#21364a' }}>
      <div style={{ position: 'relative', flex: 1, minHeight: 0 }}>
        {k.id === 'item' && <ItemMachine key={view.key} assets={MACHINE} item={`${P}/words/${k.word}.webp`} line={word(k.word)} {...common} />}
        {k.id === 'crane' && <CraneWord key={view.key} assets={MACHINE} word={k.word} line={word(k.word)} {...common} />}
        {k.id === 'island' && <IslandOpening key={view.key} assets={SEA} island={`${P}/map-island-${k.n}.webp`} {...common} />}
        <GearTransition ref={gears} atlas={MACHINE.atlas} reduced={reduced} />
      </div>
      <nav style={{ display: 'flex', gap: 8, padding: 8, justifyContent: 'center', flexWrap: 'wrap', font: '15px system-ui' }}>
        {['hat', 'cup', 'bag', 'cake'].map(w => button(w, { id: 'item', word: w }))}
        {button('up', { id: 'crane', word: 'up' })}{button('down', { id: 'crane', word: 'down' })}
        {[2, 3, 4, 5, 6].map(n => button(`섬 ${n}`, { id: 'island', n }))}
      </nav>
    </main>
  )
}
