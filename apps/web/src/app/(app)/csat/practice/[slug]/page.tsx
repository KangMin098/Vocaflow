// apps/web/src/app/(app)/csat/practice/[slug]/page.tsx
//
// 「주장과 근거」 연습 — 정본(feat/methodology-vnext) 주석 · 적용 게이트 위에 이식한 학습자 화면(docs/csat-learner/PRACTICE_PORT.md).
// 학습자: 적용이 active 이고 채택 사슬이 살아 있는 주석 문항만. 하나도 없으면 자료 부족 안내.
//   그중 독립 확인으로 예약된(아직 안 본) 확인 문항은 뺀다 — 남는 게 없으면 404 가 아니라 「확인 과제부터」 대체 안내(#281).
// 관리자 ?preview=1: 주석 문항(적용 상태 무관) + 골격 115문항 후보. 기록은 synthetic · 효과 계산 제외.
// 지문 글자는 오지 않는다 — 학습자는 자기 문제지를 보고 문장 번호로 답한다.
import type { Metadata } from 'next'
import { notFound, redirect } from 'next/navigation'

import { FlaskConical } from 'lucide-react'

import { CsatShell } from '@/components/csat/home/CsatShell'
import { IdentityUnavailable } from '@/components/csat/diagnosis/IdentityUnavailable'
import { ClaimPractice } from '@/components/knowledge/ClaimPractice'
import { isFocus } from '@/lib/knowledge/practice-focus'
import { learnerSession } from '@/lib/csat/diagnosis/learner'
import { railExams } from '@/lib/csat/rail-data'
import { getAdminUser } from '@/lib/auth/require-admin'
import { loginUrlWithReturn } from '@/lib/auth/redirect'
import { PRACTICE_SLUG, capabilityHits, firstAttempts, pendingReviews, pickNext } from '@/lib/knowledge/practice'
import { loadMyAttempts, loadMyReviewSessions, loadPracticePool, loadReviewResolvers, practiceReservation } from '@/lib/knowledge/practice-server'
import { PracticeReservedNotice } from '@/components/knowledge/PracticeReservedNotice'
import { kstDateOf } from '@/lib/knowledge/review-date'
import { judgeCapability } from '@/lib/knowledge/protocol'

export const metadata: Metadata = { title: '주장과 근거 — 기출' }
export const dynamic = 'force-dynamic'

export default async function PracticePage({ params, searchParams }: { params: { slug: string }; searchParams: { preview?: string; item?: string; focus?: string } }) {
  if (params.slug !== PRACTICE_SLUG) notFound()
  const wantPreview = searchParams.preview === '1'
  const { db, userId, identity } = await learnerSession()
  const selfHref = `/csat/practice/${params.slug}${wantPreview ? '?preview=1' : ''}`
  // 로그인 확인 실패는 비로그인이 아니다 — 로그인 화면으로 보내지 않고 같은 주소를 다시 열게 한다
  if (identity === 'unavailable') {
    return (
      <CsatShell place="practice" exams={await railExams()} pill={<><FlaskConical size={13} aria-hidden="true" />연습 · 주장과 근거</>} bare>
        <IdentityUnavailable href={selfHref} />
      </CsatShell>
    )
  }
  if (!userId) redirect(loginUrlWithReturn(selfHref))
  const preview = wantPreview && (await getAdminUser()) !== null

  const all = await loadPracticePool({ preview })
  // #281 — 아직 독립 확인으로 예약된 문항(이 학습자가 어떤 경로로도 안 본 확인 문항)은 연습에서 뺀다. 미리보기는 그대로
  const reservation = preview || all.length === 0 ? { status: 'ok' as const, reserved: new Set<string>() } : await practiceReservation(userId)
  const pool = all.filter((p) => !reservation.reserved.has(p.itemId))
  if (pool.length === 0) {
    return (
      <CsatShell place="practice" exams={await railExams()} pill={<><FlaskConical size={13} aria-hidden="true" />연습 · 주장과 근거</>} bare>
        <PracticeReservedNotice reservedCount={all.filter((p) => reservation.reserved.has(p.itemId)).length} ledgerError={reservation.status === 'error'} />
      </CsatShell>
    )
  }
  const attempts = await loadMyAttempts(db, userId, { preview })
  // 내 복습 — 지도에 걸리지 않는 Practice 예약도 여기서 다시 찾는다(E11). 못 읽으면 목록 대신 「못 불러왔다」 안내(T-0485)
  // T-0485 — 못 읽은 복습 목록을 「다시 볼 것 없음」처럼 숨기지 않는다. 연습은 그대로 · 화면이 못 읽었다고 말한다(자동 재시도 없음)
  let reviewsUnavailable = false
  const reviewSessions = await loadMyReviewSessions(db, userId).catch((e) => { console.error('[csat-practice reviews]', e); reviewsUnavailable = true; return [] })
  // 해소 근거는 같은 문항의 모든 판단(Practice + 문항 확인 과제 재평가)
  const resolvers = await loadReviewResolvers(db, userId, [...new Set(reviewSessions.map((s) => s.item_ref).filter((x): x is string => !!x))])
    .catch((e) => { console.error('[csat-practice review resolvers]', e); return attempts })
  const reviews = pendingReviews(reviewSessions, resolvers, Date.now()).map((r) => {
    const p = pool.find((x) => x.itemId === r.itemId)
    return { itemId: r.itemId, label: p ? `${p.examLabel} ${p.no}번` : r.itemId.replace('#', ' '), date: kstDateOf(r.reviewAt), due: r.due, inPool: !!p }
  })
  const firsts = firstAttempts(attempts)
  const done = new Set(firsts.map((a) => a.itemId))
  const judgement = judgeCapability(capabilityHits(attempts))
  const trainDone = pool.filter((p) => p.phase === 'practice' && done.has(p.itemId)).length
  const next = pickNext(
    { practice: pool.filter((p) => p.phase === 'practice').map((p) => p.itemId), transfer: pool.filter((p) => p.phase === 'transfer').map((p) => p.itemId) },
    done,
    trainDone,
  )
  const reloadQuery = new URLSearchParams(Object.entries({ preview: searchParams.preview, item: searchParams.item, focus: searchParams.focus }).filter((e): e is [string, string] => typeof e[1] === 'string')).toString()
  const reloadHref = `/csat/practice/${params.slug}${reloadQuery ? `?${reloadQuery}` : ''}`
  const chosen = searchParams.item && pool.some((p) => p.itemId === searchParams.item) ? searchParams.item : (next?.itemId ?? pool[0].itemId)

  return (
    <CsatShell place="practice" exams={await railExams()} pill={<><FlaskConical size={13} aria-hidden="true" />연습 · 주장과 근거</>} bare>
    {reviewsUnavailable && (
      <section role="status" data-testid="practice-reviews-unavailable" className="mx-auto my-3 flex max-w-[960px] flex-wrap items-center justify-between gap-2 rounded-[var(--r-md)] border border-[var(--bd)] bg-[var(--bg)] px-4 py-2">
        <p className="break-keep font-body text-[13px] leading-relaxed text-[var(--t2)]">내 복습 목록을 지금 불러오지 못했어요. 연습은 그대로 할 수 있어요.</p>
        <a href={reloadHref} data-testid="practice-reviews-reload" className="inline-flex min-h-[44px] items-center rounded-[var(--r-sm)] border border-[var(--bd)] px-4 font-display text-[13px] font-[700] text-[var(--t1)] no-underline hover:bg-[var(--bg2)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--p)] focus-visible:ring-offset-2">다시 불러오기</a>
      </section>
    )}
    <ClaimPractice
      preview={preview}
      judgement={judgement}
      pool={pool.map((p) => ({ ...p, done: done.has(p.itemId) }))}
      initialItemId={chosen}
      recommendedItemId={next?.itemId ?? null}
      history={firsts.slice(-10).map((a) => ({ phase: a.phase, claimHit: a.claimHit, helpLevel: a.helpLevel }))}
      reviews={reviews}
      focus={isFocus(searchParams.focus) ? searchParams.focus : null}
    />
    </CsatShell>
  )
}
