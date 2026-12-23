// apps/web/src/components/kids/papercut/game-art/lipsync.ts
// 핍 입 모양 바꾸기(모션 정본 — 말하는 동안 입이 움직인다). 입 그림 셋(아·오·이)은 기본 자세(idle)에 입만 붙인 것이라 몸은 한 화소도 안 움직인다.
// 음소 자료가 없다 — 소리 길이 동안 정해 둔 순서로 돌리는 「말하는 시늉」이다(정확한 입 맞춤이 아님을 진행 기록에 남긴다).
// 입 그림이 통과하지 않았거나 화면 그림이 꺼져 있으면 undefined → 부르는 쪽은 원래 자세를 쓴다.
'use client'
import { useEffect, useState } from 'react'
import { gameAsset, useGameArtOn } from './context'
import { PIP_POSE } from './registry'

/** 한 박자 순서 — 열린 입과 닫힌 입이 번갈아(닫힘 = idle), 같은 모양이 이어지지 않게 */
export const MOUTH_CYCLE = ['mouth-a', 'idle', 'mouth-e', 'mouth-o', 'idle', 'mouth-a', 'mouth-e', 'idle'] as const
export const MOUTH_STEP_MS = 120

/** 입 그림이 모두 있는가(자세 이름 → 그림 키) */
export function mouthFramesReady(have: (key: string) => boolean = key => !!gameAsset(key)): boolean {
  return ['mouth-a', 'mouth-o', 'mouth-e', 'idle'].every(p => have(PIP_POSE[p]))
}

/** 말하는 동안 PipFigure 의 pose 로 줄 이름. 아니면 undefined. */
export function useMouthPose(talking: boolean): string | undefined {
  const on = useGameArtOn()
  const ready = on && mouthFramesReady()
  const [step, setStep] = useState(0)
  // 입 그림을 미리 풀어 둔다 — 말이 시작되는 첫 프레임에 그림 해독으로 핍이 비지 않게
  useEffect(() => {
    if (!ready || typeof Image === 'undefined') return
    for (const p of ['idle', 'mouth-a', 'mouth-o', 'mouth-e']) {
      const a = gameAsset(PIP_POSE[p])
      if (!a) continue
      const img = new Image()
      img.src = a.src
      img.decode?.().catch(() => undefined)
    }
  }, [ready])
  useEffect(() => {
    if (!talking || !ready) { setStep(0); return }
    const id = setInterval(() => setStep(s => (s + 1) % MOUTH_CYCLE.length), MOUTH_STEP_MS)
    return () => clearInterval(id)
  }, [talking, ready])
  if (!talking || !ready) return undefined
  return MOUTH_CYCLE[step]
}
