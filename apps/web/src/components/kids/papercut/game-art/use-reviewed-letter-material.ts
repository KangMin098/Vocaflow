// apps/web/src/components/kids/papercut/game-art/use-reviewed-letter-material.ts
'use client'
import { useCallback, useEffect, useRef, useState } from 'react'
import assets from './reviewed-letter-material-r41.generated.json'

/** Adopt the complete reviewed material family, never a partially loaded scene. */
export function useReviewedLetterMaterial(enabled: boolean) {
  const [ready, setReady] = useState(false)
  const stopped = useRef(false)
  const media = useRef<MediaQueryList | null>(null)
  const disable = useCallback(() => { stopped.current = true; setReady(false) }, [])
  useEffect(() => {
    let active = true
    setReady(false)
    if (!enabled || typeof window.matchMedia !== 'function') return
    const query = window.matchMedia('(orientation: landscape) and (min-width: 1024px) and (min-height: 768px)')
    media.current = query
    function load() {
      if (!query.matches || stopped.current) { setReady(false); return }
      const pending = Object.values(assets).map(asset => new Promise<void>((resolve, reject) => {
        const image = new Image()
        image.onload = () => resolve()
        image.onerror = () => reject(new Error('Reviewed letter material unavailable'))
        image.src = asset.src
        if (image.complete && image.naturalWidth > 0) resolve()
      }))
      void Promise.all(pending).then(() => {
        if (active && query.matches && !stopped.current) setReady(true)
      }).catch(() => { if (active) disable() })
    }
    if (query.addEventListener) query.addEventListener('change', load)
    else query.addListener(load)
    load()
    return () => {
      active = false
      if (query.removeEventListener) query.removeEventListener('change', load)
      else query.removeListener(load)
      if (media.current === query) media.current = null
    }
  }, [enabled, disable])
  // A late download must not move controls after a learner starts responding.
  const lockIfNotReady = useCallback(() => {
    if (!enabled || !ready || !media.current?.matches) disable()
  }, [enabled, ready, disable])
  return { ready: enabled && ready, assets, disable, lockIfNotReady }
}
