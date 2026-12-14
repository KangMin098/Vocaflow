// apps/web/src/app/admin/play/motto-pilot/page.tsx
import { requireAdmin } from '@/lib/auth/require-admin'
import { AdminScreenHelp } from '@/components/admin/AdminScreenHelp'
import { MOTTO_PILOT_COURSE } from '@/lib/play-content/motto-pilot'
import { MottoPilotPreview } from './MottoPilotPreview'
import '@/components/kids/kids.css'
import '@/components/kids/kids-tablet.css'
import '@/components/kids/kids-delight.css'
import '@/components/kids/kids-world.css'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Play 「스스로」 시범 하루 — Admin' }

/** 관리자 전용 — 발행 코스에 넣지 않은 시범 하루(MOTTO_PILOT_COURSE)를 실제 활동 화면으로 점검한다. 공개 경로 없음. */
export default async function MottoPilotPage() {
  await requireAdmin('/admin/play/motto-pilot')
  return <main className="mx-auto max-w-[1240px] space-y-4 p-5">
    <h1 className="text-xl font-semibold">「스스로」 시범 하루 미리보기</h1>
    <AdminScreenHelp screen="play-motto-pilot" />
    <MottoPilotPreview course={MOTTO_PILOT_COURSE} />
    <a className="inline-flex min-h-11 items-center underline focus-visible:outline focus-visible:outline-2" href="/admin/play">Play 작업대로</a>
  </main>
}
