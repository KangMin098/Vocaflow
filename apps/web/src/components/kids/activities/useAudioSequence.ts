// apps/web/src/components/kids/activities/useAudioSequence.ts
'use client'
// 소리 여러 개를 차례로 이어 재생한다(앞 소리가 끝나면 다음). 재생 상태(playingAudio)로 끝남을 알고,
// 중간에 다른 소리가 끼어들면 멈춘다. 쓰임: 모루 소리 → 내 녹음 이어 듣기, 글자 소리 이어 붙이기(c·a·t → cat).
import { useEffect, useRef, useState } from 'react'

export function useAudioSequence(play: (src: string) => void, playingAudio: string | null | undefined) {
  const [index, setIndex] = useState<number | null>(null)
  const plan = useRef<{ list: string[]; started: boolean } | null>(null)
  useEffect(() => {
    const current = plan.current
    if (!current || index === null) return
    const expected = current.list[index]
    if (playingAudio === expected) { current.started = true; return }
    if (!current.started) return
    if (playingAudio && playingAudio !== expected) { plan.current = null; setIndex(null); return }
    const next = index + 1
    if (next < current.list.length) { current.started = false; setIndex(next); play(current.list[next]) }
    else { plan.current = null; setIndex(null) }
  }, [playingAudio, index, play])
  return {
    /** 지금 재생 중인 순번(없으면 null) */
    index,
    start: (list: readonly string[]) => { if (!list.length) return; plan.current = { list: [...list], started: false }; setIndex(0); play(list[0]) },
  }
}
