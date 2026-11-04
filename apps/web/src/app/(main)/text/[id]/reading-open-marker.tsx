// apps/web/src/app/(main)/text/[id]/reading-open-marker.tsx
'use client'

import { useEffect, useRef } from 'react'
import { markTextOpened } from '@/lib/library/mark-progress'

/** Mount only inside ReaderViewerGate's same-owner children, once per displayed text/owner lifetime. */
export function ReadingOpenMarker({ textId, ownerId }: { textId: string; ownerId: string }) {
  const attempted = useRef<string | null>(null)
  useEffect(() => {
    const key = JSON.stringify([textId, ownerId])
    if (attempted.current === key) return
    attempted.current = key // Consume before dispatch, including StrictMode's repeated effect.
    void markTextOpened(textId, ownerId).catch(() => undefined)
  }, [textId, ownerId])
  return null
}
