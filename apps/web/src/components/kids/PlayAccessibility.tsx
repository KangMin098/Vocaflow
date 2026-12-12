// apps/web/src/components/kids/PlayAccessibility.tsx
'use client'
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { PlaySfx } from './PlaySfx'
import './play-accessibility.css'

export type PlayHand = 'left' | 'right'
export const PLAY_HAND_KEY = 'everyen-play-handedness'
interface PlayAccessibilityState { hand: PlayHand; ready: boolean; setHand: (hand: PlayHand) => boolean }
const Accessibility = createContext<PlayAccessibilityState>({ hand: 'right', ready: false, setHand: () => false })
export const usePlayAccessibility = () => useContext(Accessibility)
export function readPlayHand(): PlayHand {
  try { return localStorage.getItem(PLAY_HAND_KEY) === 'left' ? 'left' : 'right' } catch { return 'right' }
}

/** A device preference shared by profiles, never a learning record or server setting. */
export function PlayAccessibilityProvider({ children }: { children: ReactNode }) {
  const [hand, setHandState] = useState<PlayHand>('right'), [ready, setReady] = useState(false)
  const scope = useRef<HTMLDivElement>(null)
  useEffect(() => {
    setHandState(readPlayHand()); setReady(true)
    const sync = (event: StorageEvent) => { if (event.key === PLAY_HAND_KEY || event.key === null) setHandState(readPlayHand()) }
    window.addEventListener('storage', sync)
    return () => window.removeEventListener('storage', sync)
  }, [])
  function setHand(next: PlayHand) {
    setHandState(next)
    try { localStorage.setItem(PLAY_HAND_KEY, next); return true } catch { return false }
  }
  return <Accessibility.Provider value={{ hand, ready, setHand }}><div ref={scope} className="play-accessibility-scope" data-play-hand={hand}><PlaySfx root={scope} />{children}</div></Accessibility.Provider>
}
