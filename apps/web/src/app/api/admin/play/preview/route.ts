// apps/web/src/app/api/admin/play/preview/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { requireAdminApi } from '@/lib/auth/require-admin-api'
import { getFactoryDraft, recordFactoryPreview } from '@/lib/play-factory/server'
import { gradeKidsQuiz } from '@/app/kids/_data/curriculum'
export async function POST(request: NextRequest) {
  const admin = await requireAdminApi()
  if (admin instanceof NextResponse) return admin
  if (request.headers.get('origin') !== request.nextUrl.origin) return NextResponse.json({ error: '같은 사이트 요청만 허용합니다.' }, { status: 403 })
  try {
    const text = await request.text()
    if (text.length > 40_000) throw new Error('요청이 너무 큽니다.')
    const input = JSON.parse(text)
    if (typeof input.id !== 'string' || !Number.isInteger(input.revision) || !['landscape', 'portrait'].includes(input.orientation)) throw new Error('초안·개정·방향이 필요합니다.')
    const draft = await getFactoryDraft(input.id)
    if (!draft.manifest || draft.manifest_sha256 !== input.hash || draft.revision !== input.revision) throw new Error('현재 초안을 다시 여세요.')
    const expected = draft.manifest.courses.filter(c => c.unitId === draft.spec.id).flatMap(c => c.activities.map(a => a.id))
    if (!Array.isArray(input.completed) || input.completed.join('\n') !== expected.join('\n')) throw new Error('5일의 모든 활동을 순서대로 마쳐야 합니다.')
    const quiz = draft.manifest.quizzes.find(q => q.unitId === draft.spec.id)
    if (!quiz) throw new Error('퀴즈가 없습니다.')
    gradeKidsQuiz(quiz.questions, input.answers)
    const agent = request.headers.get('user-agent') ?? ''
    const ipadWebkit = /iPad/.test(agent) && /AppleWebKit/.test(agent) && !/CriOS|FxiOS|Chrome|Edg/.test(agent)
    if (ipadWebkit) await recordFactoryPreview(admin.id, draft.id, draft.revision, input.hash, input.orientation)
    return NextResponse.json({ recorded: ipadWebkit })
  } catch (error) { return NextResponse.json({ error: error instanceof Error ? error.message : '미리보기 저장 실패' }, { status: 400 }) }
}
