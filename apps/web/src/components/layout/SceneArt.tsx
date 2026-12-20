// apps/web/src/components/layout/SceneArt.tsx
'use client'

import { animate } from 'motion/mini'
import Image from 'next/image'
import { useEffect, useRef } from 'react'

/** Only animate decorative artwork. Titles and actions remain in the server layout. */
export function SceneArt({
  src,
  className,
  sizes,
  priority = false,
  squareSize,
}: {
  src: string
  className: string
  sizes: string
  priority?: boolean
  squareSize?: number
}) {
  const ref = useRef<HTMLImageElement>(null)
  useEffect(() => {
    const image = ref.current
    if (!image?.animate || !image.offsetWidth) return
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
    const duration = getComputedStyle(image).getPropertyValue('--dur-slower').trim()
    const seconds = parseFloat(duration) / (duration.endsWith('ms') ? 1000 : 1)
    if (!(seconds > 0)) return
    const animation = animate(
      image,
      {
        opacity: [0.55, 1],
        ...(!reduced.matches && { transform: ['translateY(12px)', 'translateY(0)'] }),
      },
      { duration: seconds, ease: 'easeOut' }
    )
    const cancel = () => animation.cancel()
    reduced.addEventListener('change', cancel)
    return () => {
      reduced.removeEventListener('change', cancel)
      cancel()
    }
  }, [src])

  return (
    <Image
      ref={ref}
      src={src}
      alt=""
      width={squareSize ?? 1536}
      height={squareSize ?? 1024}
      unoptimized={Boolean(squareSize)}
      sizes={sizes}
      priority={priority}
      className={className}
    />
  )
}
