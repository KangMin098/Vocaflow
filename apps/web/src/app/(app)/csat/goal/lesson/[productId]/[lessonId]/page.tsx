// apps/web/src/app/(app)/csat/goal/lesson/[productId]/[lessonId]/page.tsx
//
// 교재 은행의 꼭지 하나를 푸는 자리(S25 §1-4 · F1 §3 K4). 학습지도 「이번 주에 할 것」 의 [풀기] 가 여기로 온다.
//   · 공장의 연습 화면 부품(DcpPlayer)을 그대로 쓰고, 문항 · 채점은 은행 함수(bank_lesson_items · bank_grade_item)로만 닿는다.
//   · 엔진 스위치(CSAT_MAP_ENGINE=v5) 뒤 — 꺼져 있으면 기존 학습지도(/csat)로 보낸다. 다른 화면에서 이 주소로 가는 링크는 없다.
//   · 여기서 푼 결과는 칸 상태 · 판정에 들어가지 않는다(계획의 실행 면 — 꼭지 완료 수에만).
import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'

import { BankLessonRunner } from '@/components/csat/goal/BankLessonRunner'
import { learnerSession } from '@/lib/csat/diagnosis/learner'
import { bankClient, loadLesson, loadBankViewSafe } from '@/lib/csat/map/v5/bank-server'
import { loadGoalReachView, goalNow } from '@/lib/csat/map/v5/server'
import { loadInsertTraining } from '@/lib/csat/map/v5/reading-training-server'
import { createAdminClient } from '@/lib/supabase/admin'
import type { SupabaseClient } from '@supabase/supabase-js'
import { isV5 } from '@/lib/csat/map/v5/engine'
import { evidenceSheetsOf } from '@/lib/csat/map/v5/goal-evidence'
import { walkCellOf } from '@/components/csat/goal/scene/scene-data'
import { CsatNavFrame } from '@/components/csat/nav/CsatNavFrame'
import { railExams } from '@/lib/csat/rail-data'

export const metadata: Metadata = { title: '교재 꼭지 — 학습지도' }
export const dynamic = 'force-dynamic'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/

function Notice({ title, body }: { title: string; body: string }) {
  return (
    <main className="mx-auto max-w-3xl break-keep p-6 text-[var(--t1)]" role="alert" data-testid="bank-lesson-unavailable">
      <h1 className="text-xl font-semibold">{title}</h1>
      <p className="mt-3">{body}</p>
      <Link href="/csat/goal" className="mt-4 inline-flex min-h-[44px] items-center rounded-md border border-[var(--bd)] px-3 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--p)]">학습지도로 돌아가기</Link>
    </main>
  )
}

export default async function BankLessonPage({ params }: { params: Promise<{ productId: string; lessonId: string }> }) {
  if (!isV5()) redirect('/csat')
  const { productId, lessonId } = await params
  const { userId, identity } = await learnerSession()
  if (identity === 'unavailable') return <Notice title="로그인 정보를 지금 확인하지 못했어요" body="잠시 뒤 이 주소를 다시 열어 주세요." />
  if (!userId) redirect(`/login?next=${encodeURIComponent(`/csat/goal/lesson/${productId}/${lessonId}`)}`)
  if (!UUID.test(productId) || !UUID.test(lessonId)) return <Notice title="이 꼭지를 찾지 못했어요" body="학습지도의 「이번 주에 할 것」 에서 다시 열어 주세요." />
  const db = await bankClient()
  if (!db) return <Notice title="로그인 정보를 지금 확인하지 못했어요" body="잠시 뒤 이 주소를 다시 열어 주세요." />
  let got: Awaited<ReturnType<typeof loadLesson>>
  try {
    got = await loadLesson(db, productId, lessonId)
  } catch (e) {
    console.error('[csat-goal-lesson]', e)
    return <Notice title="꼭지를 불러오지 못했어요" body="저장된 기록은 그대로예요. 잠시 뒤 다시 열어 주세요." />
  }
  if (!got) return <Notice title="이 꼭지를 찾지 못했어요" body="교재가 닫혔거나 이 교재의 꼭지가 아니에요. 학습지도의 「이번 주에 할 것」 에서 다시 열어 주세요." />
  if (got.items.length === 0) return <Notice title="이 꼭지의 문항을 지금 풀 수 없어요" body="문항이 은행에서 빠졌거나 화면이 그릴 수 없는 꼴이에요. 학습지도로 돌아가 다른 꼭지를 풀어 주세요." />
  const screenV2 = process.env.CSAT_MAP_SCREEN_V2 === '1'
  // 새 화면: 지도 한 벌을 읽어 (가) 이 교재가 놓인 자리(꼭지 완료 장면의 확인 줄) (나) 삽입 훈련을 찾는다. 읽기 실패는 장면 · 훈련 없이 그대로
  const ctx = screenV2 ? await (async()=>{
    const admin=createAdminClient() as unknown as SupabaseClient
    const now=goalNow()
    const {view,data}=await loadGoalReachView(admin,userId,now,undefined,undefined,db)
    const bank=await loadBankViewSafe(db,data.basis.current??'kice3',view)
    return {admin,now,view,data,bank}
  })().catch(()=>null) : null
  const walkCell = ctx ? (() => { try { return walkCellOf(ctx.view, ctx.data.goal, ctx.bank, evidenceSheetsOf(ctx.data.records, ctx.view), productId) } catch { return null } })() : null
  const training = ctx && got.lesson.itemType==='insert' ? await (async()=>{
    const next=await loadInsertTraining(ctx.admin,db,userId,ctx.view,ctx.data,ctx.bank,ctx.now)
    return next?.book?.id===productId||next?.repair?.bookId===productId?next:null
  })().catch(()=>null) : null
  return <CsatNavFrame exams={await railExams()}><BankLessonRunner training={training} lesson={got.lesson} items={got.items} dropped={got.dropped} productId={productId} all={got.all} screenV2={screenV2} walkCell={walkCell} /></CsatNavFrame>
}
