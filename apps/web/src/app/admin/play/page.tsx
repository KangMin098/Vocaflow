// apps/web/src/app/admin/play/page.tsx
import { SlateProgress } from './SlateProgress'
import { BandStock } from './BandStock'
import Link from 'next/link'
import { PlayPipelinePanel } from '@/components/admin/PlayPipelinePanel'
import { requireAdmin } from '@/lib/auth/require-admin'
import { PlayFactory } from './PlayFactory'
export const dynamic = 'force-dynamic'
export default async function PlayFactoryPage({ searchParams }: { searchParams?: { draft?: string; panel?: string } }) {
  await requireAdmin('/admin/play')
  return (
    <>
      <BandStock />
      {searchParams?.panel === 'worksheet' ? (
        <div id="worksheet" className="mb-6">
          <PlayPipelinePanel pipeline="worksheet" />
        </div>
      ) : (
        <Link href="/admin/play?panel=worksheet" className="inline-flex min-h-11 items-center text-sm underline">
          워크시트 연결 현황
        </Link>
      )}
      <SlateProgress />
      <PlayFactory initialDraftId={searchParams?.draft ?? null} />
    </>
  )
}
