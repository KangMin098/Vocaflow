// apps/web/src/app/dev/play-post/page.tsx
import { notFound } from 'next/navigation'
import { ForestPost } from '@/components/kids/papercut/motion/post/ForestPost'

export default function Page() {
  if (process.env.NODE_ENV === 'production') notFound()
  return <ForestPost />
}
