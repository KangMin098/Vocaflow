// apps/web/src/components/dashboard/RecentActivity.tsx
//
// 최근 학습 활동 — **스스로 조회하지 않는다.**
//
// 디자인 (CLAUDE.md §13 / v06.21):
//   [Activity 아이콘 · 최근 N건]  [chip][chip][chip][chip][chip]  [전체 →]
//
//   chip = [모듈 dot] [짧은 라벨] [본문(점수/✓✗)] [· 시간]
//   - 좁은 viewport: 가로 스크롤
//   - 빈 상태: "아직 학습 활동이 없어요" 격려형 안내
//
// ⚠️ **여기 조회를 다시 붙이면 그 낭비가 되살아난다** (실측 2026-09-06).
//    이 줄이 `useHubData()` 를 부르던 동안 `/dashboard` 는 브라우저 데이터 요청 **10건**을
//    냈다 — 페이지 자체는 이미 서버 컴포넌트였으므로 **열 건 전부가 이 파일 한 줄의 몫**이었다.
//    게다가 그 훅은 /hub 한 화면분을 통째로 읽어, 이 줄이 쓰는 것은 그중 둘뿐이었다.
//    지금은 `lib/learner/recent-activity-query.ts` 가 서버에서 두 쿼리로 읽어 props 로 준다.
//    훅·`createClient()`·`fetch` 를 이 파일에 다시 들이지 말 것.
//
// 개인 기록의 주인 결속(T-0336): 서버가 준 viewerId 를 기존 useStoryAuthGuard 로 브라우저 신원과 맞춘다.
//   확인 전(checking) · 바뀜(changed — 다른 계정 · 로그아웃)에는 개인 칸 · 링크를 그리지 않는다.
//   「읽기 연습」 링크는 누르는 순간에도 **지금 살아 있는 경계**가 그 주인을 같다고 보는지 다시 확인한다 —
//   마지막 렌더의 불리언만 믿으면 붙잡힌 A 핸들러가 B · 로그아웃 뒤에도 A 의 링크를 연다.
//
// 클라이언트 컴포넌트로 남는 이유는 **조회가 아니라 [다시 시도]** 하나다 —
// 서버 데이터를 다시 받아야 하므로 `router.refresh()` 가 필요하고, 그동안 버튼이 죽은
// 것처럼 보이면 안 되므로 `useTransition` 을 쓴다. 값 자체는 서버 HTML 에 이미 찍혀 있다.

'use client'

import { useLayoutEffect, useRef, useTransition } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Activity, RotateCcw } from 'lucide-react'

import { useStoryAuthGuard, type StoryAuthGuard } from '@/components/library/story/use-story-auth-guard'

import { activityLabel } from '@/lib/framework/registry'
import type {
  ActivityModuleId,
  RecentActivityData,
  RecentActivityItem,
} from '@/lib/learner/recent-activity-query'

// ════════════════════════════════════════════════════════════
// 모듈별 시각 매핑 (FlowNav 단계 accent 정합)
// ════════════════════════════════════════════════════════════
// ⚠️ 키는 `ActivityModuleId` 가 아니라 **런타임 module 문자열**이다.
// `packages/types` 의 module_id 는 25종인데 DB enum 은 28종이라(2026-08-13 실측) 타입이
// 실제 값을 다 담지 못한다 — 실데이터가 쓰는 `'pirate-quest'`(하이픈)는 타입에 아예 없다.
// 타입 재생성(`pnpm db:types`)이 근본 해결이고, 그 전까지는 문자열 키로 정직하게 둔다.
// v07 「주묵 판면」 — 원색(보라 #8B5CF6 · 핑크 #EC4899 · 시안 #06B6D4)을 지면 팔레트로.
// 보라는 `/admin` 전용 액센트라 학습자 화면에 있으면 두 제품이 섞여 보이고,
// 형광 핑크·시안은 크림 지면 위에서 혼자 튄다. 단계 구분은 유지하되 같은 종이 위 색으로.
const MODULE_COLOR: Record<string, string> = {
  textviewer: 'var(--learn-fresh)', // dusty blue (스크립트)
  workspace: 'var(--learn-fresh)',
  wordvault: 'var(--p)', // deep ink (단어) — v07: 떠돌이 indigo 제거, 지면 팔레트로
  flashcard: 'var(--ju)', // 주묵 (익히기 — 표식을 남기는 단계)
  spellforge: 'var(--ju)',
  wordblitz: 'var(--ju)',
  pairflip: 'var(--ju)',
  scriptquiz: 'var(--memory-shaky)', // amber (정복)
  dictation: 'var(--learn-progress)', // muted teal (완성)
  // 실데이터가 쓰는 라벨은 하이픈 쪽이다 — 언더스코어는 enum 에만 있고 전 테이블 0행.
  'pirate-quest': 'var(--memory-stable)',
}

// 여기에 없는 모듈은 **레지스트리에서 이름을 가져온다**(activityLabel).
// 표를 다시 늘리지 않는 이유: 이 표에 아케이드 19종이 없어서 학습자에게 raw 슬러그
// (`pirate-quest`·`cascade`)가 그대로 노출되고 있었다(2026-08-13 실측). 활동 이름의
// 출처는 레지스트리 하나여야 한다 — 아래 표는 **모듈에만** 붙는 짧은 별칭이다.
const MODULE_SHORT: Partial<Record<ActivityModuleId, string>> = {
  textviewer: '스크립트',
  workspace: '워크',
  wordvault: '단어장',
  flashcard: '플래시',
  spellforge: '스펠',
  wordblitz: '블리츠',
  pairflip: '페어',
  scriptquiz: '퀴즈',
  dictation: '딕테',
}

// ════════════════════════════════════════════════════════════
// RecentActivity — props 만 그린다
// ════════════════════════════════════════════════════════════
export function RecentActivity({ data }: { data: RecentActivityData }) {
  const router = useRouter()
  /** [다시 시도] 가 서버 렌더를 다시 받는 동안 — 버튼이 죽은 것처럼 보이면 안 된다. */
  const [retrying, startRetry] = useTransition()
  const { guard, status } = useStoryAuthGuard(data.viewerId)
  // 지금 마운트된 화면의 경계 — 붙잡힌 옛 핸들러는 자기 경계가 이것과 같고 same 일 때만 링크를 연다
  const live = useRef<StoryAuthGuard | null>(null)
  useLayoutEffect(() => {
    live.current = guard
    return () => {
      if (live.current === guard) live.current = null
    }
  }, [guard])
  const retry = () => startRetry(() => router.refresh())

  // 조회 실패를 빈 목록으로 뭉개지 않는다 — 0 은 "세어 보니 없다" 는 뜻의 숫자다.
  if (data.failed) {
    return (
      <section
        role="alert"
        aria-label="최근 학습 활동을 불러오지 못했어요"
        className="flex flex-col gap-3 rounded-ios-xl border border-[var(--bde)] bg-[var(--error-light)] px-4 py-3 shadow-ios-1 sm:flex-row sm:items-center"
      >
        <p className="flex-1 break-keep font-body text-[13px] leading-relaxed text-[var(--error-ink)]">
          지금은 최근 학습 활동을 불러오지 못했어요. 연결이 끊겼거나 잠시 응답이 없었어요.
        </p>
        <button
          type="button"
          // T-0484 — disabled 대신 aria-disabled: 진행 중에도 키보드 초점이 단추에 남는다(연타는 가드가 막는다)
          onClick={() => { if (!retrying) retry() }}
          aria-disabled={retrying || undefined}
          aria-busy={retrying || undefined}
          className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-[var(--r-sm)] border border-[color-mix(in_srgb,var(--error)_30%,transparent)] bg-[var(--bg)] px-4 font-display text-[12px] font-[700] text-[var(--error-ink)] transition-colors duration-[var(--dur-normal)] ease-[var(--ease)] hover:bg-[var(--error-light)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--p)] focus-visible:ring-offset-2 active:scale-[0.99] aria-disabled:cursor-not-allowed aria-disabled:opacity-60"
        >
          <RotateCcw size={13} className={retrying ? 'animate-spin' : undefined} aria-hidden />
          다시 시도
        </button>
      </section>
    )
  }

  // 개인 기록은 브라우저 신원이 서버의 주인과 같다고 확인된 뒤에만 그린다
  const owned = status === 'same'
  const activities = owned ? data.items : []
  const groups = groupRuns(activities)
  const allowOpen = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (live.current !== guard || guard.status !== 'same') e.preventDefault()
  }

  return (
    <section
      aria-label={`최근 학습 활동 ${activities.length}건`}
      className="flex items-center gap-3 rounded-ios-xl bg-[var(--bg)] px-4 py-3 shadow-ios-1"
    >
      {/* Header */}
      <header className="flex shrink-0 items-center gap-2 border-r border-[var(--bd)] pr-3">
        <span
          className="inline-flex h-6 w-6 items-center justify-center rounded-[var(--r-sm)] bg-[var(--p-light)] text-[var(--on-p-tint)]"
          aria-hidden="true"
        >
          <Activity size={12} strokeWidth={2.2} />
        </span>
        <div className="flex flex-col leading-none">
          <span className="font-display text-[12px] font-[700] text-[var(--t1)]">최근</span>
          <span className="mt-0.5 font-mono text-[10px] font-[600] text-[var(--t2)]">
            {activities.length}건
          </span>
        </div>
      </header>

      {/* Chip row */}
      <ul
        // 가로 스크롤 영역은 키보드로도 스크롤할 수 있어야 한다(axe scrollable-region-focusable).
        tabIndex={0}
        className="flex flex-1 items-center gap-2 overflow-x-auto px-1 py-1 rounded-[var(--r-sm)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color-mix(in_srgb,var(--p)_40%,transparent)] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        role="list"
      >
        {!owned ? (
          <li className="break-keep font-body text-[12px] text-[var(--t2)]" data-auth={status}>
            {status === 'checking' ? '내 기록인지 확인하고 있어요' : '계정이 바뀌어 이전 기록을 숨겼어요'}
          </li>
        ) : groups.length === 0 ? (
          <li className="break-keep font-body text-[12px] text-[var(--t2)]">
            아직 학습 활동이 없어요 · 첫 학습을 시작해보세요
          </li>
        ) : (
          groups.map((g) => <ActivityChip key={g.head.id} item={g.head} runLength={g.length} onOpen={allowOpen} />)
        )}
      </ul>
      {owned && data.partial && (
        <p role="status" className="flex shrink-0 items-center gap-2 break-keep font-body text-[12px] text-[var(--error-ink)]">
          읽기 연습 기록 일부를 못 불러왔어요
          <button
            type="button"
            onClick={() => { if (!retrying) retry() }}
            aria-disabled={retrying || undefined}
            aria-busy={retrying || undefined}
            className="inline-flex min-h-[44px] items-center gap-1 rounded-[var(--r-sm)] border border-[var(--bd)] bg-[var(--bg)] px-3 font-display text-[12px] font-[700] text-[var(--t1)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--p)] focus-visible:ring-offset-2 aria-disabled:opacity-60"
          >
            <RotateCcw size={12} className={retrying ? 'animate-spin' : undefined} aria-hidden />
            다시 시도
          </button>
        </p>
      )}
    </section>
  )
}

// ════════════════════════════════════════════════════════════
// ActivityChip
// ════════════════════════════════════════════════════════════
type ActivityItem = RecentActivityItem

/**
 * 연속으로 같은 활동을 접는다.
 *
 * ⚠️ 접기 전에는 이 줄이 **정보량 0**이었다: 한 세션에서 같은 모듈을 여러 번 하면
 * `딕테 X · 11분 전` 이 다섯 칸에 똑같이 찍혔다(2026-08-15 실측 — 다섯 칸 전부 동일).
 * "최근 5건" 이라는 라벨만 맞고 학습자가 얻는 것은 아무것도 없었다.
 *
 * 연속(run)만 접고 재정렬하지 않는 이유: 모듈별로 묶어 버리면 시간 순서가 사라져
 * "최근" 이라는 이름이 거짓이 된다. 붙어 있는 것만 접는다.
 */
function groupRuns(items: readonly ActivityItem[]): { head: ActivityItem; length: number }[] {
  const runs: { head: ActivityItem; length: number }[] = []
  for (const item of items) {
    const last = runs[runs.length - 1]
    // 학습 기록 · 점수만 접는다 — 연습 시도는 시도 · 기사 · 문항마다 따로다(서로 다른 시도를 한 칸으로 접지 않는다)
    const foldable = (x: ActivityItem) => x.source === 'record' || x.source === 'score'
    if (last && foldable(last.head) && foldable(item) && last.head.module === item.module && last.head.score === item.score) {
      last.length += 1
      continue
    }
    runs.push({ head: item, length: 1 })
  }
  return runs
}

function ActivityChip({
  item,
  runLength,
  onOpen,
}: {
  item: ActivityItem
  runLength: number
  onOpen: (e: React.MouseEvent<HTMLAnchorElement>) => void
}) {
  if (item.module === null) return <PracticeChip item={item} onOpen={onOpen} />
  const color = MODULE_COLOR[item.module] ?? 'var(--t3)'
  // 모듈 별칭 → 레지스트리 이름 → (그래도 없으면) id. 예전에는 마지막 단계가 곧바로
  // 학습자 화면에 슬러그를 뱉었다.
  const short = MODULE_SHORT[item.module] ?? activityLabel(item.module)

  // 본문 라벨 — 게임 점수 우선, 학습 기록은 ✓/✗
  let body: string
  if (item.score !== null) {
    body = `${item.score}점`
  } else if (item.isCorrect === true) {
    body = '✓'
  } else if (item.isCorrect === false) {
    body = '✗'
  } else {
    body = ''
  }

  const runLabel = runLength > 1 ? `×${runLength}` : ''

  return (
    <li>
      <span
        title={`${short}${runLabel && ` ${runLabel}`} · ${item.textTitle} · ${item.relativeTime}`}
        // `whitespace-nowrap` — 칩은 한 줄짜리다. 없으면 좁은 폭에서 '블리츠'·'3주 전' 이
        // 세로로 선다(실측 2026-09-16 `/dashboard`: 10×50px · 9×60px 4곳).
        className="group inline-flex h-7 shrink-0 items-center gap-2 whitespace-nowrap rounded-[var(--r-full)] border border-[var(--bd)] bg-[var(--bg2)] px-3"
        aria-label={`${short} ${runLength > 1 ? `${runLength}회 ` : ''}${body}, ${item.relativeTime} — ${item.textTitle}`}
      >
        <span
          aria-hidden="true"
          className="h-1.5 w-1.5 shrink-0 rounded-full"
          style={{ backgroundColor: color }}
        />
        {/* 모듈 구분은 왼쪽 점이 맡는다 — 라벨까지 원색으로 칠하면 11px 글자가 AA(4.5)를 못 넘는다.
            (2026-08-13 axe 실측: dictation #06B6D4 on --bg2 = 2.13:1. 받아쓰기가 기록을 남기기
            시작하면서 처음 렌더돼 드러났다. 다른 모듈 원색도 같은 구조라 잠재 위반이었다.)
            §"색상만으로 정보 전달 금지" 관점에서도 텍스트 라벨이 비색 채널이므로 이쪽이 옳다. */}
        <span className="font-display text-[11px] font-[700] text-[var(--t1)]">{short}</span>
        {runLabel && (
          <span className="font-mono text-[10px] font-[700] tabular-nums text-[var(--t2)]">
            {runLabel}
          </span>
        )}
        {body && (
          <span className="font-display text-[11px] font-[600] text-[var(--t1)]">{body}</span>
        )}
        <span className="font-mono text-[10px] tabular-nums text-[var(--t2)]">
          · {item.relativeTime}
        </span>
      </span>
    </li>
  )
}

/**
 * 연습 시도 칸 — 검증된 본인 기사 연습이면 그 기사 제목과 「다시 연습」 링크(새 연습 · 지난 결과 복원 아님).
 * 검증 못 한 시도는 「연습 기록」 일반 라벨 · 이동 없음. 정오는 기호 + 글자로(색만으로 전하지 않는다). 점수 · 능력 합산 없음.
 */
function PracticeChip({ item, onOpen }: { item: ActivityItem; onOpen: (e: React.MouseEvent<HTMLAnchorElement>) => void }) {
  const result = item.isCorrect ? '✓ 맞힘' : '✗ 다시 볼 것'
  const name = item.source === 'reading_practice' ? '읽기 연습' : '연습 기록'
  const inner = (
    <>
      <span className="font-display text-[11px] font-[700] text-[var(--t1)]">{name}</span>
      {item.source === 'reading_practice' && (
        <span className="max-w-[16rem] truncate font-english text-[11px] text-[var(--t1)]">{item.textTitle}</span>
      )}
      <span className="font-display text-[11px] font-[600] text-[var(--t1)]">{result}</span>
      <span className="font-mono text-[10px] tabular-nums text-[var(--t2)]">· {item.relativeTime}</span>
    </>
  )
  if (item.source === 'reading_practice' && item.href) {
    return (
      <li data-source="reading_practice">
        <Link
          href={item.href}
          onClick={onOpen}
          aria-label={`${name} ${result}, ${item.relativeTime} — ${item.textTitle} · 이 기사 연습을 새로 다시 열기`}
          className="inline-flex min-h-[44px] shrink-0 items-center gap-2 whitespace-nowrap rounded-[var(--r-full)] border border-[var(--bd)] bg-[var(--bg2)] px-3 hover:border-[var(--p)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--p)] focus-visible:ring-offset-2"
        >
          {inner}
          <span className="font-display text-[11px] font-[700] text-[var(--p)]">다시 연습 →</span>
        </Link>
      </li>
    )
  }
  return (
    <li data-source="practice_record">
      <span
        aria-label={`${name} ${result}, ${item.relativeTime}`}
        className="inline-flex h-7 shrink-0 items-center gap-2 whitespace-nowrap rounded-[var(--r-full)] border border-dashed border-[var(--bd)] bg-[var(--bg2)] px-3"
      >
        {inner}
      </span>
    </li>
  )
}
