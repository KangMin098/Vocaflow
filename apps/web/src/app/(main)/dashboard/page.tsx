// apps/web/src/app/(main)/dashboard/page.tsx
// @form: 환경 변형 — 단어가 버티는 기간의 사다리 층 (DurabilityLadder)
//
// Growth (Reflect, L7) — "나 어떻게 하고 있나" 단일 표면.
//
// v06.201 재설계 — 회고면이 답하는 질문을 바꿨다.
//   이전: "얼마나 많이 했나" (known-word 개수 + 기억 4상태 + 28일 분(分) + 관리 3카드)
//   지금: "내 기억은 얼마나 **오래 버티나**, 이번 주에 무엇을 **되찾았나**"
//
// 왜 바꿨나 — 실측으로 확인한 결함(근거는 lib/learner/memory-horizon.ts 머리주석):
//   ① 히어로가 `user_stats.known_word_count` 를 읽어 **0개**를 띄웠다(단어 252개를 든 계정에서).
//      갱신은 정상이었고 0도 정직한 값이다 — 정의가 `stability>=21` 이라 몇 달은 0인
//      지표를 주인공으로 세운 것이 결함이다. (경위: memory-horizon.ts 머리주석 ①)
//   ② 28일 위젯이 `daily_activity.total_minutes>0` 을 학습일로 봤다. 그 컬럼은 60초 미만
//      세션을 0분으로 반올림해 버려서 "28일 중 1일" — 실제로는 8일 연속 학습 중이었다.
//   ③ 그 결과 **한 화면에 연속일이 세 종류**(띠 3일 · 히어로 3일 · 히트맵 0일)로 떠 있었고,
//      통계줄은 "시간 1분 · 단어 301개"(1분에 301단어)라는 자기모순을 인쇄했다.
//   ④ 어휘 학습 플랫폼의 회고 화면인데 **단어가 한 개도 없었다** — 개수와 막대뿐이었다.
//   ⑤ 최근 활동 칩 5개가 전부 같은 값("딕테 X · 11분 전")이라 정보량이 0이었다.
//
// 구성 (backward / 메타인지 — forward CTA 는 여전히 /hub 소관):
//   1. 헤더            — 날짜 + 이름 (인사·오늘 진행 없음)
//   2. DurabilityLadder — 기억이 버티는 시간 (히어로)
//   3. RescuedWords    — 이번 주에 다시 만난 단어 (실물 단어)
//   4. ActivityTrace   — 28일 실제 흐름 (리뷰 기준 · 분 없음 · streak 단일 정의)
//   5. LexicalReach    — 어휘의 무게중심 (빈도 밴드)
//   6. ManageSection   — 진단·계획·리포트 (이동만)
//   7. RecentActivity  — 최근 흐름
//
// **MemoryStatus(기억 4상태)를 제거했다.** ADR 0006 D2 가 "기억 4색이 FlowNav·Growth 두 곳"
// 이라고 적고 상태 띠가 그것을 흡수한다고 선언했지만, Growth 쪽 제거가 실제로는 되지 않아
// 조치 표면이 둘로 남아 있었다. 4상태는 "지금 뭘 할까"(forward)라 띠의 소관이고,
// 이 화면은 "얼마나 오래 가나"(backward)를 맡는다.

import { SceneArt } from '@/components/layout/SceneArt'
import Image from 'next/image'
import { editorialScene } from '@/lib/design/editorial-art'
import { ChartNoAxesCombined, History, Hourglass, PanelsTopLeft, Signpost, type LucideIcon } from 'lucide-react'

import { Screen } from '@/components/ui/ios'
import { ActivityTrace } from '@/components/dashboard/ActivityTrace'
import { DurabilityLadder } from '@/components/dashboard/DurabilityLadder'
import { LexicalReach, hasLexicalReach } from '@/components/dashboard/LexicalReach'
import { ManageSection } from '@/components/dashboard/ManageSection'
import { RecentActivity } from '@/components/dashboard/RecentActivity'
import { RescuedWords } from '@/components/dashboard/RescuedWords'
import { TodayFocus } from '@/components/dashboard/TodayFocus'
import { GrowthMore } from '@/components/dashboard/GrowthMore'
import { fetchGrowthStats } from '@/lib/learner/growth-stats'
import { RecordLadder } from '@/components/dashboard/RecordLadder'
import { ManageReadRetry } from '@/components/dashboard/ManageReadRetry'
import { fetchManageOverviewResult } from '@/lib/learner/manage-overview'
import { fetchMemoryHorizon } from '@/lib/learner/memory-horizon'
import { fetchRecentActivity } from '@/lib/learner/recent-activity-query'
import { fetchRecordLadder } from '@/lib/learner/record-ladder-query'
import { getCourseProgressSnapshot } from '@/lib/course/progress-server'
import { CourseProgressSurface } from '@/components/course/CourseProgressSurface'

export const metadata = {
  title: 'Growth',
  description: '기억이 얼마나 오래 버티는지 돌아보세요',
}

function kstDateLabel(now: Date): string {
  return now.toLocaleDateString('ko-KR', {
    timeZone: 'Asia/Seoul',
    month: 'long',
    day: 'numeric',
    weekday: 'long',
  })
}

/** 참조 도서관 「Featured stories」 구간 제목 — 번호 괘선(01 · 02 …) 대신 큰 제목과 여백으로 가른다(2026-10-19). */
/** 위계 — primary(기억이 버티는 시간)만 큰 제목, 나머지는 한 단계 작게: 일곱 구획이 같은 무게로 서지 않게 한다. */
function SectionTitle({ children, icon: Icon, tier = 'secondary' }: { children: React.ReactNode; icon: LucideIcon; tier?: 'primary' | 'secondary' }) {
  return (
    <h2
      data-tier={tier}
      className={
        tier === 'primary'
          ? 'mt-12 break-keep font-display text-[28px] font-[500] leading-[1.15] tracking-[-0.02em] text-[var(--ju-ink)] md:text-[32px]'
          : 'mt-10 break-keep font-display text-[20px] font-[600] leading-[1.25] tracking-[-0.01em] text-[var(--t1)] md:text-[22px]'
      }
    >
      <Icon aria-hidden className={`mr-3 hidden shrink-0 align-middle lg:inline-block ${tier === 'primary' ? 'h-7 w-7' : 'h-5 w-5'}`} strokeWidth={1.4} />{children}
    </h2>
  )
}

export default async function DashboardPage() {
  // ⚠️ 이 화면의 조회는 **여기서 끝난다** — 하위 컴포넌트는 스스로 조회하지 않는다.
  //    (실측 2026-09-06: 마지막 줄 `RecentActivity` 가 `useHubData()` 를 부르는 바람에
  //     이미 서버 컴포넌트인 이 페이지가 브라우저 데이터 요청 10건을 냈다.
  //     자세한 경위는 `lib/learner/recent-activity-query.ts` 머리주석.)
  const [overviewResult, horizonResult, recent] = await Promise.all([
    fetchManageOverviewResult(),
    // 회고 조회 실패(pagedSelect 가 던진다)가 화면 전체를 오류 경계로 넘기면 이미 읽은 학습 관리까지 잃는다 — 이 구획만 실패로 표시한다
    fetchMemoryHorizon().catch(() => 'failed' as const),
    fetchRecentActivity(),
  ])

  // T-0413 — 로그인 조회 실패는 비로그인이 아니다. 「로그인하면…」 대신 읽지 못했다고 말하고 직접 다시 열게 한다(자동 재시도 없음)
  if (overviewResult.kind === 'identity_unavailable') {
    return (
      <Screen width="wide" background="bg2" padX="md">
        <div
          role="status"
          data-testid="dashboard-identity-unavailable"
          className="mx-auto flex max-w-md flex-col items-center gap-4 px-4 py-24 text-center font-body text-[14px] text-[var(--t2)]"
        >
          <p className="break-keep">로그인 정보를 지금 확인하지 못해 성장 기록을 불러오지 못했어요.</p>
          <div><ManageReadRetry /></div>
        </div>
      </Screen>
    )
  }

  if (overviewResult.kind === 'signed_out') {
    return (
      <Screen width="wide" background="bg2" padX="md">
        <div className="mx-auto max-w-md px-4 py-24 text-center font-body text-[14px] text-[var(--t2)]">
          로그인하면 성장 기록을 볼 수 있어요.
        </div>
      </Screen>
    )
  }

  const overview = overviewResult.overview
  // 요청 시각 하나를 주입한다 — 날짜 표시와 리포트 나이가 같은 「지금」을 쓴다
  const now = new Date()
  // 기억 4상태 — 셸이 이미 부른 cache() 결과(추가 조회 0). 읽지 못하면 「오늘 할 일」만 사라진다
  const growth = await fetchGrowthStats().catch(() => null)
  // 4막 M — 사다리 기록. 신원이 확인된 뒤에만 조회한다(T-0413: 신원 실패 시 다른 조회 0회). 실패하면 이 구획만 사라진다(null)
  const record = await fetchRecordLadder()
  const courseProgress = await getCourseProgressSnapshot()
  // 로그인이 확인됐는데 회고가 비었다(null)면 그 조회의 신원 확인이 실패한 것이다 — 「기록 없음」이 아니다
  const horizonFailed = horizonResult === 'failed' || horizonResult === null
  const horizon = horizonFailed ? null : horizonResult

  return (
    <Screen width="shelf" background="bg2" padX="md">
      <div className="dashboard-reference hl-stagger flex flex-col gap-4 py-6 md:py-8">
        {/* 1. 헤더 — 날짜와 이름만. 오늘 진행·연속일은 셸 상태 띠가 이미 판다.
            v07 — 이름을 `--p`(딥 잉크)로 칠하던 것을 주묵 표식으로 바꿨다. 한 화면에서
            "여기가 당신" 이라고 말하는 자리는 하나이고, 그 표식은 브랜드 색이 맡는다. */}
        {/* DD-68 — 참조 구간 머리: 눈썹(날짜) · 큰 제목 · 오른쪽 소품. 무거운 밑줄 대신 여백으로 가른다. */}
        <header className="flex items-end justify-between gap-6">
          <div className="min-w-0">
            <span className="font-display text-[14px] font-[700] tracking-[0.04em] text-[var(--ju)]">
              {kstDateLabel(now)}
            </span>
            <h1 className="mt-3 break-keep font-display text-[36px] font-[400] leading-[1.2] tracking-[-0.03em] text-[var(--t1)] md:text-[52px]">
              학습 기록
            </h1>
            <div className="mt-1 flex flex-wrap items-center gap-x-5 text-[15px] text-[var(--t2)]">
              <span className="min-w-0 [overflow-wrap:anywhere]">{overview.userName}님</span>
              {horizon && (
                <a href="#activity-history" className="inline-flex min-h-[44px] items-center font-semibold underline underline-offset-4 focus-visible:outline-2">
                  {horizon.activeDays > 0 ? `최근 28일 중 ${horizon.activeDays}일 학습 · 활동 보기` : '최근 28일 활동 보기'}
                </a>
              )}
            </div>
          </div>
          <Image
            src="/illustrations/tines/spot-dashboard.webp"
            alt=""
            width={1328}
            height={1328}
            priority
            className="hidden w-[120px] shrink-0 select-none md:block lg:hidden"
          />
          <SceneArt src={editorialScene('scene-growth-v4')} priority sizes="280px" className="reference-scene hidden h-auto w-[280px] [mask-image:radial-gradient(ellipse_at_center,black_55%,transparent_78%)] shrink-0 select-none lg:block" />
        </header>

        {/* ── v07 「주묵 판면」 ────────────────────────────────────────────────
            이 화면의 결함은 블록이 나쁜 게 아니라 **일곱 블록이 전부 같은 무게**라는 것이었다
            (실측 2026-09-16: 카드 10장 · 글자색 94%가 같은 잉크 한 색의 알파 3단계).
            위계가 글자 크기로만 생기니 어디부터 읽어야 할지가 매번 새로 판단된다.
            그래서 상자를 더 꾸미는 대신 **판면의 구획**을 얹는다 — 번호 붙은 괘선이
            "여기서부터 다른 이야기" 를 말하고, 블록 자체는 그대로 둔다. ─────────────── */}

        {/* 오늘 할 일 — 화면의 유일한 주 행동. 회고 블록보다 먼저 선다 */}
        {growth && (
          <TodayFocus
            memory={growth.memory}
            words={horizon ? [...(horizon.ladder.champion ? [{ word: horizon.ladder.champion.word, meaning: horizon.ladder.champion.meaning }] : []), ...horizon.rescued.sample, ...(horizon.recent ?? [])].filter((w, i, a) => a.findIndex((x) => x.word === w.word) === i).slice(0, 5) : []}
          />
        )}

        {horizonFailed && (
          <div role="status" data-testid="dashboard-horizon-failed" className="mt-12 flex flex-col items-start gap-3 font-body text-[14px] text-[var(--t2)]">
            <p className="break-keep">기억 기록을 지금 불러오지 못했어요. 기록이 없어진 게 아니에요.</p>
            <ManageReadRetry />
          </div>
        )}

        {/* 4막 M — 열두 칸 사다리 위 지나온 칸 · 읽은 책·글 수 */}
        {record && (
          <div className="dashboard-reference__ladder">
            <SectionTitle icon={Signpost}>어휘 수준 사다리 · V0–V11</SectionTitle>
            <RecordLadder data={record} />
          </div>
        )}

        {/* 2. 히어로 — 기억이 버티는 시간 */}
        {horizon && (
          <div className="dashboard-reference__memory">
            <SectionTitle icon={Hourglass} tier="primary">기억이 버티는 시간</SectionTitle>
            <DurabilityLadder ladder={horizon.ladder} />
          </div>
        )}

        <CourseProgressSurface snapshot={courseProgress} variant="growth" />

        {/* 3·4. 되찾은 단어 + 28일 흐름 — 한 줄에 나란히 (좌: 결과 · 우: 노정) */}
        {horizon && (
          <div id="activity-history" tabIndex={-1} className="dashboard-reference__history scroll-mt-32">
            <SectionTitle icon={History}>되찾은 것과 지나온 날</SectionTitle>
            <div className="grid gap-4 lg:grid-cols-2">
              <RescuedWords rescued={horizon.rescued} />
              <ActivityTrace
                days={horizon.days28}
                streak={horizon.streak}
                activeDays={horizon.activeDays}
                uniqueWords={horizon.uniqueWords28}
              />
            </div>
          </div>
        )}

        {/* 6·7. 학습 관리 + 최근 학습 — 회고가 아니라 **조작**이라 한 구획으로 묶는다 */}
        <div className="dashboard-reference__manage">
          <SectionTitle icon={PanelsTopLeft}>학습 관리</SectionTitle>
          <ManageSection overview={overview} now={now} />
        </div>

        {/* 5·7. 덜 자주 보는 블록 — 기본으로 접어 「오늘 할 일」과 경쟁하지 않게 한다.
            어휘 무게중심은 순위를 아는 단어가 없으면 제목까지 같이 사라진다 */}
        <GrowthMore summary={horizon && hasLexicalReach(horizon.reach) ? '최근 학습 · 어휘의 무게중심' : '최근 학습'}>
          <RecentActivity data={recent} />
          {horizon && hasLexicalReach(horizon.reach) && (
            <div className="dashboard-reference__reach">
              <h3 className="mt-2 flex items-center gap-2 break-keep font-display text-[17px] font-[700] text-[var(--t1)]">
                <ChartNoAxesCombined aria-hidden className="h-4 w-4" strokeWidth={1.6} />어휘의 무게중심
              </h3>
              <LexicalReach reach={horizon.reach} />
            </div>
          )}
        </GrowthMore>

        <div className="pb-20 md:pb-8" />
      </div>
    </Screen>
  )
}
