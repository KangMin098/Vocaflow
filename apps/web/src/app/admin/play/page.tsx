// apps/web/src/app/admin/play/page.tsx
import { requireAdmin } from '@/lib/auth/require-admin'
import { PlayFactory } from './PlayFactory'
export const dynamic = 'force-dynamic'
export default async function PlayFactoryPage({ searchParams }: { searchParams?: { draft?: string } }) {
  await requireAdmin('/admin/play')
  return <PlayFactory initialDraftId={searchParams?.draft ?? null} />
}
