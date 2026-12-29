// apps/web/src/app/dev/play-market-scale/page.tsx
import { notFound } from 'next/navigation'
import { MarketScale } from '@/components/kids/papercut/motion/market-scale/MarketScale'

export default function Page() {
  if (process.env.NODE_ENV === 'production') notFound()
  return <MarketScale />
}
