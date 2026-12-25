// apps/web/src/app/dev/play-gate/gate.tsx
'use client'
import { useCallback, useEffect, useState } from 'react'

import { GateBridge } from '@/components/kids/papercut/motion/castle/GateBridge'
import type { Answer, Say } from '@/components/kids/papercut/motion/castle/gate-logic'
import { voiceSrc } from '@/lib/play-content/voice'

const P = '/kids/papercut'
const ASSETS = {
  atlas: `${P}/castle/castle-atlas.webp`, bg: `${P}/castle/castle-bg.webp`,
  waves: [`${P}/castle/wave-1.webp`, `${P}/castle/wave-2.webp`, `${P}/castle/wave-3.webp`] as const,
  pipSit: `${P}/castle/pip-sit.webp`, pipSheet: `${P}/pip-sheet-walk.webp`, pipCheer: `${P}/pip-pose-cheer.webp`,
  butterfly: `${P}/prop-butterfly.webp`, hornbird: `${P}/prop-hornbird.webp`,
}
async function loadClip(say: Say): Promise<ArrayBuffer> {
  const res = await fetch(voiceSrc(`/kids/media/expansion/${say}.wav`))
  if (!res.ok) throw new Error(`clip ${say}: ${res.status}`)
  return res.arrayBuffer()
}

/** 주소 끝에 ?seed=5 (같은 문제) · ?reduced (움직임 줄이기) */
export function PlayGateDev() {
  const [start, setStart] = useState<{ seed: number; reduced: boolean } | null>(null)
  const [note, setNote] = useState('')
  useEffect(() => {
    const q = new URLSearchParams(window.location.search)
    setStart({ seed: Number(q.get('seed')) || 1 + Math.floor(Math.random() * 1e6), reduced: q.has('reduced') || window.matchMedia('(prefers-reduced-motion: reduce)').matches })
  }, [])
  const onDone = useCallback((answers: Answer[]) => {
    const st = window.__pcMotion?.['gate-bridge']
    const d = st?.dts ?? []
    const avg = d.length ? (d.length * 1000) / d.reduce((a, b) => a + b, 0) : 0
    setNote(`${st?.renderer} · last ${d.length} frames avg ${avg.toFixed(1)}fps · >50ms ${d.filter(x => x > 50).length} · first try ${answers.filter(a => a.firstTry && a.right).length}/4`)
  }, [])
  if (!start) return null
  return (
    <main style={{ position: 'fixed', inset: 0 }}>
      <GateBridge key={start.seed} assets={ASSETS} loadClip={loadClip} seed={start.seed} reduced={start.reduced} onDone={onDone} />
      {note && <button type="button" onClick={() => { setNote(''); setStart(s => (s ? { ...s, seed: s.seed + 1 } : s)) }} style={{ position: 'absolute', left: 12, bottom: 12, padding: '10px 14px', borderRadius: 10, border: 0, background: 'rgb(0 0 0 / .6)', color: '#fff', font: '13px system-ui' }}>{note} · again</button>}
    </main>
  )
}
