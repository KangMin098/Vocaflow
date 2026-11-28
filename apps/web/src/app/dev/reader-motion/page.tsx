// apps/web/src/app/dev/reader-motion/page.tsx
import { notFound } from 'next/navigation'
import { SceneMotionShowcase } from '@/components/library/reader/SceneMotionShowcase'

export const dynamic = 'force-dynamic'

export default function Page({ searchParams }: { searchParams: { scene?: string; sceneMotion?: string; tech?: string } }) {
  if (process.env.NODE_ENV === 'production') notFound()
  return <SceneMotionShowcase initialScene={searchParams.scene} initialOff={searchParams.sceneMotion === 'off'} initialTechnology={searchParams.tech} />
}
