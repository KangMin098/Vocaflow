// apps/web/src/components/kids/papercut/motion/WorldEvents.tsx
// 세계가 날마다 다르다(정본 §3.7) — 그날 처음 열 때 날씨 하나, 하루 한 번 깜짝 손님(배운 낱말 하나를 들려주고 간다).
// 금화·연속 출석과 묶지 않는다: 보상 없음, 놓쳐도 잃는 것 없음. 날짜는 밖에서 넘긴다(today = 'YYYY-MM-DD').
// 움직임 줄이기: 날씨 입자 없음(무지개처럼 가만한 것만), 손님은 미끄러져 오지 않고 나타난다.
'use client'
import './world-events.css'
import { useEffect, useState } from 'react'
import { seeded } from './core'
import { useLayer } from '../game-art/context'

export type Weather = 'clear' | 'breeze' | 'rainbow' | 'petals'
export const WEATHERS: readonly Weather[] = ['clear', 'breeze', 'rainbow', 'petals']
export type Guest = 'paper-boat' | 'balloon' | 'letter-bird'
export const GUESTS: readonly Guest[] = ['paper-boat', 'balloon', 'letter-bird']

const hash = (s: string) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7)
/** 그날의 날씨(같은 날은 같은 날씨) */
export function weatherOf(today: string): Weather { return WEATHERS[Math.floor(seeded(hash(`w:${today}`))() * WEATHERS.length)] }
export function guestOf(today: string): Guest { return GUESTS[Math.floor(seeded(hash(`g:${today}`))() * GUESTS.length)] }

const GUEST_KEY = 'everyen-play-guest-day'

/** 오늘 손님이 이미 왔는가(기기 기억 — 하루 한 번) */
export function guestSeen(storage: Pick<Storage, 'getItem'> | null, today: string): boolean {
  try { return storage?.getItem(GUEST_KEY) === today } catch { return false }
}

export function WorldEvents({ today, word, play, reduced, guestAfterMs = 8000 }: {
  today: string
  /** 손님이 들려줄 배운 낱말(없으면 손님 없음) */
  word: { word: string; audio?: string } | null
  play?: (src: string) => void
  reduced: boolean
  guestAfterMs?: number
}) {
  const weather = weatherOf(today)
  const guest = guestOf(today)
  const [phase, setPhase] = useState<'waiting' | 'here' | 'saying' | 'gone'>('waiting')
  useEffect(() => {
    if (!word) return
    let storage: Storage | null = null
    try { storage = window.localStorage } catch { storage = null }
    if (guestSeen(storage, today)) { setPhase('gone'); return }
    const t = window.setTimeout(() => {
      setPhase('here')
      try { storage?.setItem(GUEST_KEY, today) } catch { /* 이번만 */ }
    }, guestAfterMs)
    return () => window.clearTimeout(t)
  }, [today, word, guestAfterMs])
  useEffect(() => {
    if (phase !== 'here') return
    // 누르지 않으면 12초 뒤 조용히 떠난다(놓쳐도 잃는 것 없음)
    const t = window.setTimeout(() => setPhase(p => (p === 'here' ? 'gone' : p)), 12000)
    return () => window.clearTimeout(t)
  }, [phase])
  const greet = () => {
    if (!word) return
    setPhase('saying')
    if (word.audio) play?.(word.audio)
    window.setTimeout(() => setPhase('gone'), 2200)
  }
  return (
    <div className="pw-events" data-weather={weather} data-reduced={reduced || undefined}>
      {weather === 'rainbow' && <Rainbow />}
      {(weather === 'breeze' || weather === 'petals') && !reduced && (
        <span className="pw-drift" aria-hidden="true">
          {Array.from({ length: 9 }, (_, i) => <i key={i} style={{ ['--i' as string]: i }} />)}
        </span>
      )}
      {word && (phase === 'here' || phase === 'saying') && (
        <button type="button" className="pw-guest pc-touch" data-guest={guest} data-phase={phase} aria-label="깜짝 손님 — 누르면 낱말을 들려줘요" onClick={greet}>
          <GuestArt guest={guest} />
          {phase === 'saying' && <span className="pw-guest-word" lang="en">{word.word}</span>}
        </button>
      )}
    </div>
  )
}

/** 손님 그림 — 게임 그림 켬이면 종이 배·나팔새 원화(r3 그림 채점: CSS 로 오린 흰 배 조각이 해 아래 「흰 번개」처럼 보였다), 아니면 옛 오림 */
const GUEST_ART: Record<Guest, string> = { 'paper-boat': 'map-boat', 'letter-bird': 'prop-hornbird', balloon: '' }
function GuestArt({ guest }: { guest: Guest }) {
  const art = useLayer(GUEST_ART[guest])
  if (art) return <img className="pw-guest-art pw-guest-img" src={art.src} width={art.w} height={art.h} alt="" aria-hidden="true" data-game-layer={art.key} draggable={false} />
  return <span className="pw-guest-art" aria-hidden="true" />
}

/** 무지개 — 게임 그림 켬이고 종이 무지개 그림(판정 통과)이 있으면 그 그림, 아니면 옛 띠(3차 지시 §2: 반투명 평면 띠를 같은 재료로) */
function Rainbow() {
  const art = useLayer('prop-rainbow')
  if (art) return <img className="pw-rainbow pw-rainbow-art" src={art.src} width={art.w} height={art.h} alt="" aria-hidden="true" data-game-layer={art.key} draggable={false} />
  return <span className="pw-rainbow" aria-hidden="true" />
}
