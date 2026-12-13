// apps/web/src/app/admin/play/gallery/page.tsx
import { requireAdmin } from '@/lib/auth/require-admin'
import { AdminScreenHelp } from '@/components/admin/AdminScreenHelp'
import { PlayGallery } from './PlayGallery'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Play 화면 갤러리 — Admin' }

export default async function PlayGalleryPage() {
  await requireAdmin('/admin/play/gallery')
  return <main className="mx-auto max-w-[1240px] space-y-4 p-5">
    <h1 className="text-xl font-semibold">Play 화면 갤러리</h1>
    <AdminScreenHelp screen="play-gallery" />
    <PlayGallery />
    <a className="inline-flex min-h-11 items-center underline focus-visible:outline focus-visible:outline-2" href="/admin/play">Play 작업대로</a>
  </main>
}
