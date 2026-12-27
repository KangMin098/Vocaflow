// apps/web/src/components/kids/papercut/motion/day/PlayGateOffer.tsx
// 「한 번 더」 — 코스를 마친 화면에 놓는 고를 수 있는 놀이 한 판(성문 다리).
// M7: 고르지 않아도, 지거나 닫아도 코스·책은 그대로다(마친 화면 위에 단추 하나만 얹는다). 놀이 화면은 언제든 닫힌다.
// N5: 첫 시도만 근거 — onDone 의 응답에서 첫 시도만 기기에 남긴다(놀이 응답을 받을 서버 기록 자리가 없어 DB 를 바꾸지 않는다).
// 소리: 개발 보기(app/dev/play-gate)와 같은 검증된 낱말 녹음 /kids/media/expansion/<낱말>.wav(voice-g1 색인으로 바꿔 끼움).
'use client'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Castle, X } from 'lucide-react'
import { deviceStorage, kstDay } from '@/lib/play-content/decode-check'
import { gateFirstTries, recordGateRound } from '@/lib/play-content/motion-places'
import { voiceSrc } from '@/lib/play-content/voice'
import { reducedMotion } from '../../PapercutRoot'
import { GateBridge } from '../castle/GateBridge'
import type { Answer, AskKind, Say } from '../castle/gate-logic'
import './day-motion.css'

const P = '/kids/papercut'
export const GATE_ASSETS = {
  atlas: `${P}/castle/castle-atlas.webp`, bg: `${P}/castle/castle-bg.webp`,
  waves: [`${P}/castle/wave-1.webp`, `${P}/castle/wave-2.webp`, `${P}/castle/wave-3.webp`] as const,
  pipSit: `${P}/castle/pip-sit.webp`, pipSheet: `${P}/pip-sheet-walk.webp`, pipCheer: `${P}/pip-pose-cheer.webp`,
  butterfly: `${P}/prop-butterfly.webp`, hornbird: `${P}/prop-hornbird.webp`,
}
/** 검증된 녹음만 — 없으면 던지고, 성문 다리는 그 판을 열지 않는다(합성하지 않는다) */
export async function loadGateClip(say: Say): Promise<ArrayBuffer> {
  const res = await fetch(voiceSrc(`/kids/media/expansion/${say}.wav`))
  if (!res.ok || res.redirected || !res.headers.get('content-type')?.startsWith('audio/')) throw new Error(`clip ${say}: ${res.status}`)
  return res.arrayBuffer()
}

export function PlayGateOffer({ childId, firstKind, now = () => new Date() }: { childId: string | null; firstKind?: AskKind; now?: () => Date }) {
  const [round, setRound] = useState<{ seed: number; reduced: boolean } | null>(null)
  const offer = useRef<HTMLButtonElement>(null), close = useRef<HTMLButtonElement>(null)
  const clock = useRef(now); clock.current = now
  const shut = useCallback(() => { setRound(null); requestAnimationFrame(() => offer.current?.focus()) }, [])
  useEffect(() => {
    if (!round) return
    close.current?.focus()
    const key = (event: KeyboardEvent) => { if (event.key === 'Escape') { event.preventDefault(); shut() } }
    const hide = () => { if (document.hidden) shut() }
    window.addEventListener('keydown', key)
    window.addEventListener('pagehide', shut)
    document.addEventListener('visibilitychange', hide)
    return () => {
      window.removeEventListener('keydown', key)
      window.removeEventListener('pagehide', shut)
      document.removeEventListener('visibilitychange', hide)
    }
  }, [round, shut])
  const onDone = useCallback((answers: Answer[]) => {
    if (childId) recordGateRound(deviceStorage(), childId, kstDay(clock.current()), gateFirstTries(answers))
  }, [childId])
  return <>
    <button ref={offer} type="button" className="pg-offer" data-gate-offer="" aria-label="Bridge" onClick={() => setRound({ seed: 1 + Math.floor(Math.random() * 1e6), reduced: reducedMotion() })}>
      <Castle size={32} aria-hidden="true" /><span lang="en" aria-hidden="true">Bridge</span>
    </button>
    {round && <div className="pg-sheet" role="dialog" aria-modal="true" aria-label="Bridge" data-gate-sheet="">
      <GateBridge firstKind={firstKind} onUnavailable={shut} key={round.seed} assets={GATE_ASSETS} loadClip={loadGateClip} seed={round.seed} reduced={round.reduced} onDone={onDone} />
      <button ref={close} type="button" className="pg-close" aria-label="Close game" onClick={shut}><X size={36} aria-hidden="true" /></button>
    </div>}
  </>
}
