// apps/web/src/hooks/useReaderFullscreen.ts
'use client'

import { useCallback, useEffect, useRef, useState, type RefObject } from 'react'
import { useFocusTrap } from '@/lib/ui/use-focus-trap'

export function useReaderFullscreen(readerRef: RefObject<HTMLDivElement>, persistent?: { active: boolean; change: (active: boolean) => void }) {
  const [localFullscreen, setFullscreen] = useState(false)
  const enteringNative = useRef(false)
  const isPersistent = Boolean(persistent)
  const persistentActive = persistent?.active ?? false
  const isFullscreen = persistent?.active ?? localFullscreen
  const isViewportFullscreen = isFullscreen && (isPersistent || (typeof document !== 'undefined' && document.fullscreenElement !== readerRef.current))
  useFocusTrap(isViewportFullscreen, readerRef)

  useEffect(() => {
    if (isPersistent) return
    const syncFullscreen = () => setFullscreen(Boolean(readerRef.current && document.fullscreenElement === readerRef.current))
    document.addEventListener('fullscreenchange', syncFullscreen)
    return () => document.removeEventListener('fullscreenchange', syncFullscreen)
  }, [isPersistent, readerRef])

  // Browser history can remove the immersive layout without using the exit button.
  useEffect(() => {
    const root = readerRef.current?.closest('[data-reader-native-root]')
    if (!persistentActive && !enteringNative.current && root && document.fullscreenElement === root) {
      void document.exitFullscreen().catch(() => {})
    }
  }, [persistentActive, readerRef])

  const exitFullscreen = useCallback(() => {
    const reader = readerRef.current
    const target = persistent ? reader?.closest('[data-reader-native-root]') : reader
    if (target && document.fullscreenElement === target) {
      void document.exitFullscreen().catch(() => {})
      return
    }
    if (persistent) {
      persistent.change(false)
    } else {
      setFullscreen(false)
    }
  }, [persistent, readerRef])

  const toggleFullscreen = useCallback(async () => {
    const reader = readerRef.current
    if (!reader || enteringNative.current) return
    if (isFullscreen) {
      exitFullscreen()
      return
    }

    const target = persistent ? reader.closest('[data-reader-native-root]') : reader
    if (target?.requestFullscreen) {
      enteringNative.current = true
      try {
        await target.requestFullscreen({ navigationUI: 'hide' })
        if (!reader.isConnected && document.fullscreenElement === target) {
          void document.exitFullscreen().catch(() => {})
        }
      } catch {
        // The viewport layout remains available when browser fullscreen is restricted.
      } finally {
        enteringNative.current = false
      }
    }
    if (!reader.isConnected) return
    if (persistent) persistent.change(true)
    else setFullscreen(true)
  }, [exitFullscreen, isFullscreen, persistent, readerRef])

  return { isFullscreen, isViewportFullscreen, exitFullscreen, toggleFullscreen }
}
