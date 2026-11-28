// apps/web/src/hooks/useReaderFullscreen.ts
'use client'

import { useCallback, useEffect, useState, type RefObject } from 'react'
import { useFocusTrap } from '@/lib/ui/use-focus-trap'

export function useReaderFullscreen(readerRef: RefObject<HTMLDivElement>, persistent?: { active: boolean; change: (active: boolean) => void }) {
  const [localFullscreen, setFullscreen] = useState(false)
  const isFullscreen = persistent?.active ?? localFullscreen
  const isViewportFullscreen = isFullscreen && (Boolean(persistent) || (typeof document !== 'undefined' && document.fullscreenElement !== readerRef.current))
  useFocusTrap(isViewportFullscreen, readerRef)

  useEffect(() => {
    const syncFullscreen = () => setFullscreen(Boolean(readerRef.current && document.fullscreenElement === readerRef.current))
    document.addEventListener('fullscreenchange', syncFullscreen)
    return () => document.removeEventListener('fullscreenchange', syncFullscreen)
  }, [readerRef])

  const exitFullscreen = useCallback(() => {
    if (persistent) {
      persistent.change(false)
      return
    }
    if (document.fullscreenElement && document.fullscreenElement === readerRef.current) {
      void document.exitFullscreen().catch(() => {})
    } else {
      setFullscreen(false)
    }
  }, [persistent, readerRef])

  const toggleFullscreen = useCallback(async () => {
    if (persistent) {
      persistent.change(!isFullscreen)
      return
    }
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
  }, [exitFullscreen, isFullscreen, persistent, readerRef])

  return { isFullscreen, isViewportFullscreen, exitFullscreen, toggleFullscreen }
}
