// apps/web/src/components/library/reader/MotionIllustrationFrame.tsx
'use client'
import { useRef, type ReactNode } from 'react'
import { IllustrationMotion } from './IllustrationMotion'
import type { IllustrationMotionSpec } from '@/lib/reader/scene-motion'

/** Keep the existing image/zoom component; attach motion as a sibling overlay. */
export function MotionIllustrationFrame({ children, spec, motionOff = false }: { children: ReactNode; spec: IllustrationMotionSpec; motionOff?: boolean }) {
  const imageRef = useRef<HTMLImageElement | null>(null)
  return <div className="relative mx-auto max-w-[560px]" ref={node => { imageRef.current = node?.querySelector('img') ?? null }}>
    {children}
    <IllustrationMotion imageRef={imageRef} spec={spec} fit="contain" motionOff={motionOff} />
  </div>
}
