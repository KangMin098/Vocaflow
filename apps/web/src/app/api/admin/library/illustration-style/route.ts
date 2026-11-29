// apps/web/src/app/api/admin/library/illustration-style/route.ts
import { NextResponse } from 'next/server'
import { requireAdminApi } from '@/lib/auth/require-admin-api'
import { createClient } from '@/lib/supabase/server'
import { isIllustrationStyle, withIllustrationStyle } from '@/lib/reader/illustration-preference'
import { reviewedIllustrationStyles } from '@/lib/reader/reviewed-book-illustrations'

export async function POST(request: Request) {
  const admin = await requireAdminApi()
  if (admin instanceof NextResponse) return admin

  let body: { bookId?: unknown; style?: unknown } | null
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ message: '요청을 읽을 수 없습니다.' }, { status: 400 })
  }
  if (typeof body?.bookId !== 'string' || !isIllustrationStyle(body.style) || !reviewedIllustrationStyles(body.bookId)) {
    return NextResponse.json({ message: '선택 가능한 삽화 판본을 확인해 주세요.' }, { status: 400 })
  }

  const client = await createClient()
  const books = client.from('library_books')
  const { data, error } = await books.select('curation_metadata').eq('id', body.bookId).maybeSingle()
  if (error) return NextResponse.json({ message: '도서 설정을 불러오지 못했습니다.' }, { status: 500 })
  if (!data) return NextResponse.json({ message: '도서를 찾을 수 없습니다.' }, { status: 404 })

  const previous = data.curation_metadata
  const metadata = withIllustrationStyle(previous, body.style)
  if (metadata === undefined) {
    return NextResponse.json({ message: '기존 큐레이션 설정을 확인해 주세요.' }, { status: 409 })
  }

  const update = client.from('library_books').update({ curation_metadata: metadata }).eq('id', body.bookId)
  // A concurrent admin edit to any curation key must not be overwritten.
  const current = previous === null ? update.is('curation_metadata', null) : update.eq('curation_metadata', JSON.stringify(previous))
  const saved = await current.select('id').maybeSingle()
  if (saved.error) return NextResponse.json({ message: '삽화 판본을 저장하지 못했습니다.' }, { status: 500 })
  if (!saved.data) {
    return NextResponse.json({ message: '다른 작업에서 도서 설정을 바꿨습니다. 새로고침 후 다시 선택해 주세요.' }, { status: 409 })
  }

  return NextResponse.json({ style: body.style })
}
