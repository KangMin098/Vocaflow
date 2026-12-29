// apps/web/src/app/dev/play-rail/page.tsx
import { notFound } from 'next/navigation'
import { WindRail } from '@/components/kids/papercut/motion/rail/WindRail'

export default function Page() {
  if (process.env.NODE_ENV === 'production') notFound()
  return <WindRail />
}
