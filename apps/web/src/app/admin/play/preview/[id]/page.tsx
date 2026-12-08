// apps/web/src/app/admin/play/preview/[id]/page.tsx
import { requireAdmin } from '@/lib/auth/require-admin'
import { getFactoryDraft } from '@/lib/play-factory/server'
import { PlayPreview } from './PlayPreview'
import '@/components/kids/kids.css'
import '@/components/kids/kids-tablet.css'
import '@/components/kids/kids-delight.css'
import '@/components/kids/kids-world.css'
export const dynamic = 'force-dynamic'
export default async function PlayPreviewPage({ params }: { params: { id: string } }) {
  await requireAdmin('/admin/play')
  const draft = await getFactoryDraft(params.id)
  if (!draft.manifest || !draft.manifest_sha256) return <p>먼저 5일 코스를 조립하세요.</p>
  const unitId = draft.spec.id
  const courses = draft.manifest.courses.filter(c => c.unitId === unitId)
  const quiz = draft.manifest.quizzes.find(q => q.unitId === unitId)!
  const publicQuiz = { id: quiz.id, unitId: quiz.unitId, revision: quiz.revision, questions: quiz.questions.map(({ id, promptAudio, choices }) => ({ id, promptAudio, choices })) }
  return <PlayPreview id={draft.id} revision={draft.revision} hash={draft.manifest_sha256} courses={courses} quiz={publicQuiz} />
}
