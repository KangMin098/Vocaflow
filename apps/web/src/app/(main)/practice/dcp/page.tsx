// apps/web/src/app/(main)/practice/dcp/page.tsx
//
// CTP DCP(구문 연습) 플레이 화면 — 오늘 처방 practice 문항(order/insert/선택지)의 세션.
// 흐름: 문항 → grade_dcp_item 서버 채점 → 피드백 → 오답 시 error_cause → 요약.
//
// ⚠️ **진입점이 둘이다** — hub 「오늘」 처방 ④ 연습 블록과 `/practice`(연습 단일 진입면,
//    라우트 계층상 이 화면의 부모). 예전에는 복귀 링크 세 곳이 전부 `/hub` 하드코딩이라
//    `/practice` 에서 들어온 학습자는 **온 곳으로 돌아갈 수단이 화면에 하나도 없었다**.
//    이제 `?from=` 을 `resolveSessionReturnHref` 로 읽는다(오픈 리다이렉트는 그 안에서 차단).
//
// 2026-10-19(learner-tines-audit S4) — **푸는 동안만 세션**이다. 이 주소는 안내 화면(문항 없음 · 오늘 완료)이고,
// 풀 문항이 있으면 `?from=` 을 그대로 실어 `/practice/dcp/session`(전체화면 세션 틀)으로 넘긴다.
// 전체화면 판정이 주소 기준이라(`full-screen-routes`) 데이터 상태로 틀을 켜고 끌 수 없어서 주소를 나눴다.
// 채점(grade_dcp_item) · 오답 원인 기록 · 요약은 세션 화면의 같은 `DcpPlayer` 가 그대로 한다.

import Link from 'next/link'
import { redirect } from 'next/navigation'
import { ArrowLeft } from 'lucide-react'

import { Screen } from '@/components/ui/ios'
import { fetchDcpPracticeItems } from '@/lib/learner/dcp-actions'
import { resolveSessionReturnHref } from '@/lib/layout/session-return'

export const metadata = {
  title: '구문 연습',
  description: '문장의 순서와 위치로 글의 논리 구조를 훈련해요',
}

/** 복귀 링크에 붙는 이름 — 어디로 가는지 말하지 않는 화살표는 되돌아갈 곳을 숨긴다. */
const BACK_LABEL: Record<string, string> = {
  '/practice': '연습',
  '/hub': '오늘',
}

export default async function DcpPracticePage({
  searchParams,
}: {
  searchParams?: { from?: string }
}) {
  const { active, items, doneToday, unavailable } = await fetchDcpPracticeItems()
  const backHref = resolveSessionReturnHref(searchParams?.from, null, '/hub')
  const backLabel = BACK_LABEL[backHref.split('?')[0] ?? ''] ?? null
  const backCta = backLabel ? backLabel + '로 돌아가기' : '돌아가기'

  if (active && items.length > 0) {
    const from = searchParams?.from
    redirect(from ? `/practice/dcp/session?from=${encodeURIComponent(from)}` : '/practice/dcp/session')
  }

  return (
    <Screen width="compact" background="bg2" padX="md">
      <div className="flex flex-col gap-4 py-6 md:py-8">
        <header className="flex flex-col gap-1">
          <Link
            href={backHref}
            /* 41×18 이었다 — 44px 미만 탭 대상이었다(CLAUDE.md 절대 금지 · 실측 390px). 세션에서 나가는 유일한 링크다. */
            className="inline-flex min-h-[44px] w-fit min-w-[44px] items-center gap-1 font-display text-[12px] font-[700] text-[var(--t2)] no-underline transition-colors duration-[var(--dur-normal)] hover:text-[var(--p)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--p)]"
          >
            <ArrowLeft size={13} strokeWidth={2} aria-hidden />
            {backLabel ?? '돌아가기'}
          </Link>
          <h1 className="font-editorial text-[20px] font-[800] text-[var(--t1)]">구문 연습</h1>
          <p className="break-keep font-body text-[13px] text-[var(--t2)]">
            문장의 순서와 위치로 글의 논리 구조를 훈련해요.
          </p>
        </header>

        {unavailable ? (
          /* T-0475 — 처방을 읽지 못한 날을 「아직 안 열림」(잠김)으로 말하지 않는다. 자동 재시도 없이 학습자가 다시 불러온다. */
          <section
            role="alert"
            data-testid="dcp-practice-unavailable"
            className="flex flex-col items-center gap-3 rounded-[var(--r-lg)] border border-[var(--bd)] bg-[var(--bg)] p-8 text-center shadow-[var(--sh-sm)]"
          >
            <p className="break-keep font-display text-[15px] font-[700] text-[var(--t1)]">
              구문 연습을 지금 불러오지 못했어요. 잠긴 게 아니에요.
            </p>
            <p className="break-keep font-body text-[13px] leading-relaxed text-[var(--t2)]">
              잠시 뒤 다시 불러와 주세요.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2">
              <a
                href={searchParams?.from ? `/practice/dcp?from=${encodeURIComponent(searchParams.from)}` : '/practice/dcp'}
                data-testid="dcp-practice-reload"
                className="inline-flex min-h-[44px] items-center rounded-[var(--r-md)] bg-[var(--ju)] px-5 font-display text-[14px] font-[700] text-[var(--on-ju)] no-underline shadow-[var(--sh-xs)] transition-all duration-[var(--dur-normal)] hover:bg-[var(--ju-ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--p)] focus-visible:ring-offset-2"
              >
                다시 불러오기
              </a>
              <Link
                href={backHref}
                className="inline-flex min-h-[44px] items-center rounded-[var(--r-md)] border border-[var(--bd)] px-5 font-display text-[14px] font-[700] text-[var(--t2)] no-underline transition-colors duration-[var(--dur-normal)] hover:text-[var(--p)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--p)] focus-visible:ring-offset-2"
              >
                {backCta}
              </Link>
            </div>
          </section>
        ) : (
          /* ⚠️ **다 푼 날과 아직 안 열린 날을 갈라 말한다.** 하나로 뭉개던 동안 오늘 몫을
             방금 마친 학습자에게 "학습 단계가 무르익으면 열려요"(잠김 안내)라고 말했다. */
          <section
            aria-label={doneToday ? '오늘 구문 연습 완료' : '구문 연습 없음'}
            className="flex flex-col items-center gap-3 rounded-[var(--r-lg)] border border-[var(--bd)] bg-[var(--bg)] p-8 text-center shadow-[var(--sh-sm)]"
          >
            <p className="break-keep font-display text-[15px] font-[700] text-[var(--t1)]">
              {doneToday ? '오늘 구문 연습은 다 했어요' : '오늘 준비된 구문 연습이 없어요'}
            </p>
            <p className="break-keep font-body text-[13px] leading-relaxed text-[var(--t2)]">
              {doneToday
                ? '내일 새 문항으로 다시 만나요. 오늘은 읽기와 복습으로 흐름을 이어가 볼까요?'
                : '구문 연습은 학습 단계가 무르익으면 열려요. 오늘은 읽기와 복습으로 흐름을 이어가 볼까요?'}
            </p>
            <Link
              href={backHref}
              className="inline-flex min-h-[44px] items-center rounded-[var(--r-md)] bg-[var(--ju)] px-5 font-display text-[14px] font-[700] text-[var(--on-ju)] no-underline shadow-[var(--sh-xs)] transition-all duration-[var(--dur-normal)] hover:bg-[var(--ju-ink)] active:bg-[var(--p-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ju)]"
            >
              {backCta}
            </Link>
          </section>
        )}
      </div>
    </Screen>
  )
}
