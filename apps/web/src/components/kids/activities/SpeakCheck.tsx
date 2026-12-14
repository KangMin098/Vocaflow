// apps/web/src/components/kids/activities/SpeakCheck.tsx
'use client'
// 「모루에게 말하기」: 패드 앱에 기기 안 음성인식기가 있을 때만 보이는 단추.
// 낱말을 말하면 모루가 알아듣고 반짝 — 못 알아들으면 원래 소리를 다시 들려주고 「한 번 더」.
// 채점이 아니다(숙달·정답 기록에 넣지 않음). 인식기가 없거나 마이크를 거절하면 단추가 조용히 사라진다.
import { useEffect, useRef, useState } from 'react'
import { Ear, Sparkles } from 'lucide-react'
import { heardTarget, speechDriver } from '@/lib/play-device/speech'
import { sfx } from '@/lib/play-content/sfx'
import { haptic } from '@/lib/play-device/haptics'

type State = 'off' | 'idle' | 'listening' | 'heard' | 'again'

export function SpeakCheck({ word, replay, disabled, onHeard }: { word: string; replay: () => void; disabled?: boolean; onHeard?: (heard: boolean) => void }) {
  const [state, setState] = useState<State>('off')
  const alive = useRef(true)
  useEffect(() => {
    alive.current = true
    const driver = speechDriver()
    if (driver) void driver.available().then(ok => { if (alive.current && ok) setState('idle') }).catch(() => {})
    return () => { alive.current = false; void speechDriver()?.stop().catch(() => {}) }
  }, [])
  if (state === 'off') return null

  async function listen() {
    const driver = speechDriver()
    if (!driver || state === 'listening') return
    setState('listening')
    try {
      const heard = await driver.listen('en-US')
      if (!alive.current) return
      if (heardTarget(word, heard)) { setState('heard'); sfx('correct'); haptic('correct'); onHeard?.(true) }
      else { setState('again'); sfx('again'); onHeard?.(false); replay() }
    } catch (error) {
      if (!alive.current) return
      // 마이크 거절·인식기 오류: 녹음해서 다시 듣기만 남긴다.
      setState(error instanceof Error && error.message === 'denied' ? 'off' : 'idle')
    }
  }

  const label = state === 'listening' ? '모루가 듣고 있어요' : state === 'heard' ? '모루가 알아들었어요! 한 번 더 말하기' : '모루에게 말하기'
  return <>
    <button type="button" className="kids-button kids-speak-check" data-state={state} disabled={disabled || state === 'listening'} aria-busy={state === 'listening'} aria-label={label} onClick={() => void listen()}>
      {state === 'heard' ? <Sparkles size={40} aria-hidden /> : <Ear size={40} aria-hidden />}
    </button>
    <span className="kids-sr" role="status">{state === 'heard' ? `${word}, 모루가 알아들었어요!` : state === 'again' ? '한 번 더 들어 보고 말해 볼까요?' : state === 'listening' ? '말해 보세요. 모루가 듣고 있어요.' : ''}</span>
  </>
}
