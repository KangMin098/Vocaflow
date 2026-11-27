// apps/web/src/hooks/useReaderFullscreen.ts
'use client'

import { useCallback, useEffect, useState, type RefObject } from 'react'
import { useFocusTrap } from '@/lib/ui/use-focus-trap'

export function useReaderFullscreen(readerRef: RefObject<HTMLDivElement>) {
  const [isFullscreen, setFullscreen] = useState(false)
  const isViewportFullscreen = isFullscreen && typeof document !== 'undefined' && document.fullscreenElement !== readerRef.current
  useFocusTrap(isViewportFullscreen, readerRef)

  useEffect(() => {
    const syncFullscreen = () => setFullscreen(Boolean(readerRef.current && document.fullscreenElement === readerRef.current))
    document.addEventListener('fullscreenchange', syncFullscreen)
    return () => document.removeEventListener('fullscreenchange', syncFullscreen)
  }, [readerRef])

  const exitFullscreen = useCallback(() => {
    if (document.fullscreenElement && document.fullscreenElement === readerRef.current) {
      void document.exitFullscreen().catch(() => {})
    } else {
      setFullscreen(false)
    }
  }, [readerRef])

  const toggleFullscreen = useCallback(async () => {
    const reader = readerRef.current
    if (!reader) return
    if (isFullscreen) {
      exitFullscreen()
      return
    }
    if (reader.requestFullscreen) {
      try {
        await reader.requestFullscreen()
        return
      } catch {
        // Embedded browsers can deny native fullscreen; keep a viewport-sized reader.
      }
    }
    if (reader.isConnected) setFullscreen(true)
  }, [exitFullscreen, isFullscreen, readerRef])

  return { isFullscreen, isViewportFullscreen, exitFullscreen, toggleFullscreen }
}
