// apps/web/src/app/dev/play-moments/moments.tsx
'use client'
import { useCallback, useEffect, useRef, useState } from 'react'

import { completesLevel } from '@/components/kids/papercut/motion/castle/build'
import { PaperMoment, PaperTransition, type PaperTransitionHandle, type SpokenLine } from '@/components/kids/papercut/motion/castle/PaperMoment'
import { voiceSrc } from '@/lib/play-content/voice'

const P = '/kids/papercut'
const ASSETS = {
  atlas: `${P}/castle/castle-atlas.webp`, bg: `${P}/castle/castle-bg.webp`,
  waves: [`${P}/castle/wave-1.webp`, `${P}/castle/wave-2.webp`, `${P}/castle/wave-3.webp`] as const,
  pipSit: `${P}/castle/pip-sit.webp`, pipSheet: `${P}/pip-sheet-walk.webp`, pipCheer: `${P}/pip-pose-cheer.webp`, butterfly: `${P}/prop-butterfly.webp`,
}
/** 검증된 녹음만 튼다. 파일이 없으면 소리 없이 글자만 남는다(합성하지 않는다) */
const play = (src: string) => () => new Promise<void>((done, fail) => { const a = new Audio(src); a.onended = () => done(); a.onerror = () => fail(new Error(src)); a.play().catch(fail) })
const SENTENCE: SpokenLine = { text: 'I run and run!', play: play('/kids/media/narr/22883fe3-65d2-4bc6-96df-6c9d6515cb1c/p02s1-clear.wav') }
const CAT: SpokenLine = { text: 'cat', play: play(voiceSrc('/kids/media/expansion/cat.wav')) }
type View = { key: number; kind: 'grow' | 'guest'; units: number }

export function PlayMomentsDev() {
  const [view, setView] = useState<View | null>(null)
  const [hold, setHold] = useState(true)
  const [busy, setBusy] = useState(false)
  const [reduced, setReduced] = useState(false)
  const units = useRef(0), trans = useRef<PaperTransitionHandle>(null), ready = useRef<() => void>(() => undefined)
  useEffect(() => { setReduced(new URLSearchParams(window.location.search).has('reduced') || window.matchMedia('(prefers-reduced-motion: reduce)').matches) }, [])
  const show = useCallback(async (kind: View['kind'], how: 'blocks' | 'doors') => {
    setBusy(true)
    await trans.current?.run(how, async () => {
      const r = new Promise<void>(res => { ready.current = res })
      setHold(true); setView(v => ({ key: (v?.key ?? 0) + 1, kind, units: units.current }))
      await Promise.race([r, new Promise(res => setTimeout(res, 4000))])
    })
    setHold(false)
  }, [])
  const unit = (to?: number) => { units.current = to ?? (units.current >= 30 ? 1 : units.current + 1); void show('grow', completesLevel(units.current) ? 'doors' : 'blocks') }
  return (
    <main style={{ position: 'fixed', inset: 0, display: 'flex', flexDirection: 'column', background: '#2b2440' }}>
      <div style={{ position: 'relative', flex: 1, minHeight: 0 }}>
        {view && <PaperMoment key={view.key} name={view.kind === 'guest' ? 'guest' : completesLevel(view.units) ? 'level-up' : 'unit-done'} assets={ASSETS} unitsDone={view.units} line={view.kind === 'guest' ? CAT : SENTENCE} guestArt={`${P}/words/cat.webp`} reduced={reduced} hold={hold} onReady={() => ready.current()} onEnd={() => setBusy(false)} />}
        <PaperTransition ref={trans} atlas={ASSETS.atlas} reduced={reduced} />
      </div>
      <nav style={{ display: 'flex', gap: 8, padding: 8, justifyContent: 'center', color: '#fff', font: '15px system-ui' }}>
        <button type="button" disabled={busy} onClick={() => unit()}>유닛 마치기</button>
        <button type="button" disabled={busy} onClick={() => unit(Math.min(30, Math.floor(units.current / 6) * 6 + 6))}>레벨 승급</button>
        <button type="button" disabled={busy} onClick={() => { units.current ||= 30; void show('guest', 'blocks') }}>깜짝 손님</button>
        <span>{units.current}</span>
      </nav>
    </main>
  )
}
