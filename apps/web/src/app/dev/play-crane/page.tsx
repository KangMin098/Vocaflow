// apps/web/src/app/dev/play-crane/page.tsx
import { notFound } from 'next/navigation'

import { CraneOrder } from '@/components/kids/papercut/motion/crane/CraneOrder'

export const dynamic = 'force-dynamic'

export default function Page({ searchParams }: { searchParams: { preview?: string } }) {
  if (process.env.NODE_ENV === 'production') notFound()
  return <CraneOrder previews={searchParams.preview === 'harbor'} />
}

