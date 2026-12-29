// apps/web/src/components/kids/papercut/game-art/switch.ts
// 스위치 play_gameart — 종이 세계(papercut) 안에서 「게임처럼 렌더한 종이 공예 그림」(webp)을 쓸지, 2차 임시 SVG 원화를 쓸지.
// papercut 스위치(play_art) 안쪽의 두 번째 스위치다. play_art 가 classic 이면 이 값과 상관없이 옛 화면이다.
// 기본값: 개발 켬 · 운영 끔 · 테스트 끔(기존 SVG 원화 테스트가 그대로 돈다). NEXT_PUBLIC_PLAY_GAMEART=on|off 가 있으면 그것이 기본값.
// 기기에서 바꾸기: ?play_gameart=on|off → 이 기기에 기억. ?play_gameart=default 는 기억을 지운다.
'use client'
import { useEffect, useState } from 'react'
import { experimentalOverridesAllowed } from '@/lib/play-device/experimental-overrides'

export const PLAY_GAMEART_KEY = 'everyen-play-gameart'
const PARAM = 'play_gameart'

export function parseGameArt(value: string | null | undefined): boolean | null {
  return value === 'on' ? true : value === 'off' ? false : null
}

export function defaultGameArt(env: { NODE_ENV?: string; NEXT_PUBLIC_PLAY_GAMEART?: string } = { NODE_ENV: process.env.NODE_ENV, NEXT_PUBLIC_PLAY_GAMEART: process.env.NEXT_PUBLIC_PLAY_GAMEART }): boolean {
  return parseGameArt(env.NEXT_PUBLIC_PLAY_GAMEART) ?? env.NODE_ENV === 'development'
}

/** 주소 → 기억 → 기본값 순. 주소 값은 기억한다. 운영(allow=false)에서는 주소·기억을 무시한다(R64 검수 10). */
export function resolveGameArt(search: string, storage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> | null, fallback: boolean, allow: boolean = experimentalOverridesAllowed()): boolean {
  if (!allow) return fallback
  const asked = new URLSearchParams(search).get(PARAM)
  if (asked === 'default') { try { storage?.removeItem(PLAY_GAMEART_KEY) } catch { /* 저장 거부 */ } return fallback }
  const fromUrl = parseGameArt(asked)
  if (fromUrl !== null) { try { storage?.setItem(PLAY_GAMEART_KEY, fromUrl ? 'on' : 'off') } catch { /* 이번 화면만 */ } return fromUrl }
  try { return parseGameArt(storage?.getItem(PLAY_GAMEART_KEY)) ?? fallback } catch { return fallback }
}

/** 첫 그림은 기본값(서버와 같음), 붙은 뒤 주소·기억을 반영한다. */
export function useGameArt(): boolean {
  const [on, setOn] = useState<boolean>(() => defaultGameArt())
  useEffect(() => {
    let storage: Storage | null = null
    try { storage = window.localStorage } catch { storage = null }
    setOn(resolveGameArt(window.location.search, storage, defaultGameArt()))
  }, [])
  return on
}
