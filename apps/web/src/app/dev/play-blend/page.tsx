// apps/web/src/app/dev/play-blend/page.tsx
import { notFound } from 'next/navigation'
import { SoundMill } from '@/components/kids/papercut/motion/blend/SoundMill'

export default function Page() {
  if (process.env.NODE_ENV === 'production') notFound()
  return <SoundMill />
}
