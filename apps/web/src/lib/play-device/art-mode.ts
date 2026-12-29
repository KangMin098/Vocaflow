// apps/web/src/lib/play-device/art-mode.ts
// 스위치 play_art — 「펼치는 책 세상」(papercut) 새 모습을 켜고 끈다. 끄면(classic) 지금 화면이 그대로 나온다.
// 기본값: 개발 켬 · 운영 끔. NEXT_PUBLIC_PLAY_ART 가 있으면 그것이 기본값이다(서버·클라이언트가 같은 값 → 하이드레이션 어긋남 없음).
// 기기에서 바꾸기: 주소에 ?play_art=papercut|classic → 이 기기에 기억(localStorage). ?play_art=default 는 기억을 지운다.
'use client'
import { useEffect, useState } from 'react'
import { experimentalOverridesAllowed } from './experimental-overrides'

export type PlayArt = 'papercut' | 'classic'
export const PLAY_ART_KEY = 'everyen-play-art'
const PARAM = 'play_art'

export function parseArt(value: string | null | undefined): PlayArt | null {
  return value === 'papercut' || value === 'classic' ? value : null
}

/** 환경 기본값(순수 — 테스트는 인자로 넘긴다). */
export function defaultArt(env: { NODE_ENV?: string; NEXT_PUBLIC_PLAY_ART?: string } = { NODE_ENV: process.env.NODE_ENV, NEXT_PUBLIC_PLAY_ART: process.env.NEXT_PUBLIC_PLAY_ART }): PlayArt {
  // 개발 서버만 켬 — 운영·테스트(NODE_ENV=test)는 옛 화면이 기본이다(기존 테스트가 그대로 돈다).
  return parseArt(env.NEXT_PUBLIC_PLAY_ART) ?? (env.NODE_ENV === 'development' ? 'papercut' : 'classic')
}

/** 주소 → 기억 → 기본값 순. 주소 값은 기억한다. 운영(allow=false)에서는 주소·기억을 무시한다(R64 검수 10). */
export function resolveArt(search: string, storage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> | null, fallback: PlayArt, allow: boolean = experimentalOverridesAllowed()): PlayArt {
  if (!allow) return fallback
  const asked = new URLSearchParams(search).get(PARAM)
  if (asked === 'default') { try { storage?.removeItem(PLAY_ART_KEY) } catch { /* 저장 거부 — 기본값으로 */ } return fallback }
  const fromUrl = parseArt(asked)
  if (fromUrl) { try { storage?.setItem(PLAY_ART_KEY, fromUrl) } catch { /* 저장 거부 — 이번 화면만 */ } return fromUrl }
  try { return parseArt(storage?.getItem(PLAY_ART_KEY)) ?? fallback } catch { return fallback }
}

/** 지금 이 기기의 아트 모드. 첫 그림은 기본값(서버와 같음), 붙은 뒤 주소·기억을 반영한다. */
export function usePlayArt(): PlayArt {
  const [art, setArt] = useState<PlayArt>(() => defaultArt())
  useEffect(() => {
    let storage: Storage | null = null
    try { storage = window.localStorage } catch { storage = null }
    const next = resolveArt(window.location.search, storage, defaultArt())
    setArt(next)
  }, [])
  useEffect(() => {
    const root = document.documentElement
    // 같은 기기 값이라 모든 사용처가 같은 값을 쓴다 — 한 사용처가 사라질 때 지우지 않는다.
    if (art === 'papercut') root.dataset.playArt = 'papercut'
    else delete root.dataset.playArt
  }, [art])
  return art
}
