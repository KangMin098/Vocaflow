// apps/web/src/components/kids/papercut/motion/place/StartFinderWalk.tsx
// 자리 찾기(PlayStartFinder)에 끼우는 껍데기. 몇 번째 물음인가만 받아, 답하면 끄덕이고, 섬의 물음을 다 마치면 다리를 건너고, 멈추면 그 섬의 무리가 맞이한다.
// 맞음 · 틀림 · 점수는 받지 않는다(받을 자리가 없다). 그림이 서지 못해도 물음은 그대로 이어진다.
'use client'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { ISLANDS } from './walk-scene'
import { PlaceWalk, type PlaceWalkRef } from './PlaceWalk'

export function StartFinderWalk({ at, per = 2, asking, done = false, onArrive, onSettled, reduced = false, children }: {
  /** 답한 물음의 수(= 지금 물음의 차례) */ at: number
  /** 섬 하나의 물음 수(듣기 하나 · 읽기 하나) */ per?: number
  /** 물음을 놓는 동안 참(시작 단추를 누른 뒤) */ asking: boolean
  /** 멈출 때 참으로 바꾸면 무리가 맞이하고 onSettled 를 한 번 부른다 */ done?: boolean
  /** 다음 물음이 설 자리에 닿았다. 여기서 그 물음의 소리를 튼다 */ onArrive?: (at: number) => void
  onSettled?: () => void; reduced?: boolean; children: ReactNode
}) {
  const walk = useRef<PlaceWalkRef>(null), last = useRef(at), over = useRef(false), [ready, setReady] = useState(false), cb = useRef({ onArrive, onSettled }); cb.current = { onArrive, onSettled }
  useEffect(() => {
    if (at === last.current) return
    const from = Math.floor(last.current / per), to = Math.min(ISLANDS - 1, Math.floor(at / per)); last.current = at
    walk.current?.answered()
    let live = true; void (async () => { for (let i = from; i < to; i++) await walk.current?.cross(); if (live) cb.current.onArrive?.(at) })()
    return () => { live = false }
  }, [at, per])
  useEffect(() => {
    if (!done || over.current || !ready) return
    over.current = true; walk.current?.answered(); void Promise.resolve(walk.current?.settle()).then(() => cb.current.onSettled?.())
  }, [done, ready])
  return <PlaceWalk ref={walk} asking={asking && !done} reduced={reduced} onReady={() => setReady(true)}>{children}</PlaceWalk>
}
