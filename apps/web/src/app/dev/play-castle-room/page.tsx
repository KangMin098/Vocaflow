// apps/web/src/app/dev/play-castle-room/page.tsx
import { notFound } from 'next/navigation'
import { CastleRoom } from '@/components/kids/papercut/motion/castle-room/CastleRoom'

export default function Page() {
  if (process.env.NODE_ENV === 'production') notFound()
  return <CastleRoom />
}
