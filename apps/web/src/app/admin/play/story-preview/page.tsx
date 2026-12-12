// apps/web/src/app/admin/play/story-preview/page.tsx
import { requireAdmin } from '@/lib/auth/require-admin'
import { AdminScreenHelp } from '@/components/admin/AdminScreenHelp'
import { PlayStoryPreview } from './PlayStoryPreview'
import { PlayStoryPublication } from './PlayStoryPublication'
import '@/components/kids/kids.css'
import '@/components/kids/kids-tablet.css'
import '@/components/kids/kids-delight.css'
import '@/components/kids/kids-world.css'

export const dynamic = 'force-dynamic'
export const metadata = { title: '이야기 패드 미리보기 — Admin' }
export default async function PlayStoryPreviewPage({ searchParams }: { searchParams: { id?: string; revision?: string; briefHash?: string } }) {
  await requireAdmin('/admin/play/story-preview')
  const locator = { id: searchParams.id ?? '', revision: Number(searchParams.revision), briefHash: searchParams.briefHash ?? '' }
  return <main className="mx-auto max-w-5xl space-y-5 p-5"><AdminScreenHelp screen="play-story-preview" /><PlayStoryPreview key={`${locator.id}:${locator.revision}:${locator.briefHash}`} locator={locator} /><PlayStoryPublication key={`publication:${locator.id}:${locator.revision}:${locator.briefHash}`} locator={locator} /><a className="inline-flex min-h-11 items-center underline focus-visible:outline focus-visible:outline-2" href="/admin/play">Play 작업대로</a></main>
}
