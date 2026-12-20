// apps/web/src/components/kids/PlayAmbience.tsx
'use client'
import { useEffect } from 'react'
import { startAmbience, type AmbienceKind } from '@/lib/play-content/ambience'

/** 이 장면이 화면에 있는 동안 환경음을 아주 작게 깐다(첫 입력 전에는 들리지 않는다). 화면에는 아무것도 그리지 않는다. */
export function PlayAmbience({ kind }: { kind: AmbienceKind | null }) {
  useEffect(() => (kind ? startAmbience(kind) : undefined), [kind])
  return null
}
