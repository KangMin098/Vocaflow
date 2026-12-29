// apps/web/src/components/kids/papercut/game-art/use-course-material.ts
'use client'
import { useEffect, useState } from 'react'
import assets from './reviewed-letter-material-r41.generated.json'

export function useCourseMaterial(enabled: boolean) {
  const [ready, setReady] = useState(false)
  useEffect(() => {
    if (!enabled || typeof Image === 'undefined') return
    let active = true
    const images = [assets.tile, assets.rail].map(({ src }) => {
      const image = new Image()
      image.src = src
      return image
    })
    if (!images.every(image => typeof image.decode === 'function')) return
    void Promise.all(images.map(image => image.decode())).then(
      () => { if (active) setReady(true) },
      () => { if (active) setReady(false) },
    )
    return () => { active = false }
  }, [enabled])
  return enabled && ready
}
