// apps/web/src/app/dev/play-stamp/page.tsx
import { notFound } from 'next/navigation'
import { StampShop } from '@/components/kids/papercut/motion/stamp/StampShop'

export default function Page() {
  if (process.env.NODE_ENV === 'production') notFound()
  return <StampShop />
}
