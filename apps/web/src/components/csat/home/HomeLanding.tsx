// apps/web/src/components/csat/home/HomeLanding.tsx
'use client'
//
// **내 학습 공간 — `/csat` 패턴 배너 · Workspace 목록 · 학습지도 홈.**
//
// 한 화면에 역할을 나눈다: ① 첫 제안 하나 ② Workspace/학습지도 탭 ③ 내 자료 ④ 기출 탐구 입구.
// 첫 제안은 `pickHomeSuggestion` 이 기존 상태에서 고른다(새 점수 · 순위 없음). 「확인 필요 · 기록 없음 · 기록만」 은
// 지도의 초점 카드가 그대로 첫 제안이다 — 홈이 같은 판정을 다시 쓰지 않는다.
// 기출 탐구는 언제나 열려 있다(진단이 탐구의 입장권이 아니다). 지도를 못 읽으면 오류로 말하고 기록 0 으로 추정하지 않는다.

import { AtlasHeader, CourseIndex } from '@/components/curriculum/Atlas'
import atlas from '@/components/curriculum/atlas.module.css'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { AlertTriangle, ArrowRight, ClipboardCheck, ListChecks, CornerUpLeft, Library, Compass } from 'lucide-react'

import { track } from '@/lib/analytics/client'
import { activeSet, dueBucket, dueNow, gapBucket, gapDays, visitState } from '@/lib/csat/continuity'
import { pickHomeSuggestion, type HomeFocusKind, type MapLoadState } from '@/lib/csat/home-suggestion'
import { examLabelOf } from '@/lib/csat/exam-id'
import { toItemSlug } from '@/lib/csat/item-slug'
import { reviewsDue, unfinishedSessions } from '@/lib/csat/learning-session'
import type { MapProgress } from '@/lib/csat/map/home-progress'
import { mapReturnQuery, type MapReturnCtx } from '@/lib/csat/map-return'

import { MapPreparing } from '../diagnosis/map/MapPreparing'
import styles from '../space/space.module.css'
import { ContinueCard } from './ContinueCard'
import { GoalEntryMapNote, GoalEntryToday, useGoalEntryOn, usePracticeName, type GoalTodayStep } from './GoalEntry'
import { CsatRail } from './CsatRail'
import home from './home.module.css'
import l from './home-landing.module.css'
import { useCsatRecord } from './useCsatRecord'
import { ExploreEntry } from './ExploreEntry'
import system from './system-workspace.module.css'
import { JourneyHeader } from './JourneyHeader'
import { TodayTopV3 } from './TodayTopV3'
import { ImprintGate } from '../imprint/ImprintGate'
import { ImprintBoard } from '../imprint/ImprintBoard'
import { useNavV3 } from '../nav/CsatNav'

/** 지도 화면의 기록 · 상세 주소는 진단 화면 그대로(UX §7 — root 에서 MapScreen 을 재사용할 때 base 유지) */

export function HomeLanding({
  exams,
  map,
  mapSlot = null,
  todaySlot = null,
  todayCount = 0,
  focusKind,
  returned,
  restore = null,
  progress = null,
  goalToday = null,
  imprint = null,
}: {
  /** 각인 층(seq 12) — 대문 필름 · 손동작 · 각인판. 묶음이 열린 환경에서만 서버가 넘긴다(첫 문항 = 이어서 할 묶음) */
  imprint?: { firstHref: string } | null
  /** 학습지도(목표까지)의 다음 한 줄 — 스위치가 켜졌을 때만 서버가 넘긴다(06 D14) */
  goalToday?: GoalTodayStep | null
  exams: { exam_id: string; label: string; items: number }[]
  map: MapLoadState
  /** Compatibility for older render fixtures; raw map inputs are never serialized here. */
  mapData?: null
  mapSlot?: ReactNode
  /** 「오늘 할 일」(서버가 세운 순서) — 지도 위에 둔다 */
  todaySlot?: ReactNode
  /** 「오늘 할 일」에 지금 열 수 있는 줄 수(시작 묶음 포함) — 0 보다 크면 첫 제안이 「미측정」이라고 따로 말하지 않는다 */
  todayCount?: number
  focusKind: HomeFocusKind | null
  /** 문항에서 돌아왔으면 그 문항(slug · 라벨) */
  returned: { slug: string; label: string } | null
  /** 지도 활동 복귀 문맥(검증된 과제 · 학습 묶음 · 단계) — 지도가 그 묶음 · 단계 시트를 열고, 홈이 그 과제 칸을 표시한다 */
  restore?: MapReturnCtx | null
  /** 지도에서 하던 일(확인 중 과제 · 계획량에 못 미친 저장 계획) */
  progress?: MapProgress | null
}) {
  const router = useRouter()
  const mapName = usePracticeName('학습 지도')
  // 학습지도 한 줄이 「지금 이어갈 학습」 맨 위에 있으면 채운 단추는 그것 하나 — 옛 계획 카드 단추는 테두리로
  const goalTodayShown = useGoalEntryOn() && goalToday !== null
  const returnTask = restore?.task ?? null
  const rec = useCsatRecord()
  // T-0456 — 서버 사본을 못 읽었다(reason=server_unavailable). 기기 기록이 비어 있어도 「기록 없음 · 처음 시작」이 아니라 「못 읽음」이다.
  //   ContinueCard · RecordScreen 은 이미 가르는데 홈 레일 · 첫 제안은 같게 그렸다 — 레일 수는 확정하지 않고(null) 첫 제안에는 안내 한 줄을 둔다
  const recordUnavailable = rec?.reason === 'server_unavailable'
  const due = rec ? dueNow(rec.record, rec.now).length : null
  const navV3 = useNavV3()
  const set = rec ? activeSet(rec.record) !== null : null
  // 이어서 = 진행 중 세트 또는 오늘 할 복습(기기 기록의 실제 과제) — 둘 다 ContinueCard 가 행동을 맡는다
  // 해설 극장 세션(G0) — 다시 볼 때가 된 문항 · 하다 만 문항. 세트 · 복습이 없을 때 이것으로 이어 간다
  const itemAgain = rec ? reviewsDue(rec.record, rec.now)[0] ?? null : null
  const itemHalf = rec ? unfinishedSessions(rec.record)[0] ?? null : null
  const itemResume = itemAgain ?? itemHalf
  const ongoing = rec ? Boolean(set) || (due ?? 0) > 0 || itemResume !== null : null
  // 지도 과제 복귀 — 그 과제 칸을 찾아 화면에 들이고 표시한다(없으면 찾지 못했다고 말한다)
  const [taskFound, setTaskFound] = useState<boolean | null>(null)
  useEffect(() => {
    if (!returnTask) return
    const el = document.querySelector<HTMLElement>(`[data-task="${CSS.escape(returnTask)}"]`)
    if (!el) {
      setTaskFound(false)
      return
    }
    el.setAttribute('data-returned', 'true')
    el.scrollIntoView({ block: 'center' })
    setTaskFound(true)
  }, [returnTask, map])
  const suggest = pickHomeSuggestion({ map, focusKind, returned: returned !== null, activeSet: ongoing, mapProgress: progress ? { check: !!progress.check, plan: !!progress.plan } : null })
  // 「이어서」 카드(ContinueCard)가 그려지는 분기 — 그 카드가 같은 못 읽음 안내를 스스로 내므로 홈은 겹쳐 말하지 않는다
  const continueCardShown = suggest === 'resume' && !(!set && !(due ?? 0) && itemResume)
  // 기록을 못 읽은 채 「아직 미측정 · 첫 확인을 시작」 순서를 권하지 않는다 — 지도 안내(일반)로 대신한다
  const startFlow = suggest === 'no_records' && !recordUnavailable

  // 홈 상태는 기록을 읽은 **뒤** 한 번만 센다(지속 학습 지표 분모 · ia-design §5) — 이번엔 고른 첫 제안도 함께(닫힌 열거형)
  const sent = useRef(false)
  useEffect(() => {
    if (!rec || sent.current) return
    sent.current = true
    track({
      name: 'csat_home_viewed',
      props: {
        state: visitState(rec.record, rec.now),
        due: dueBucket(rec.dueBefore),
        gap: gapBucket(gapDays(rec.record, rec.now)),
        active: activeSet(rec.record) !== null,
        synced: rec.synced,
        suggest,
      },
    })
  }, [rec, suggest])

  return (
    <div className={`${styles.root} ${system.system}`} data-csat-space data-testid="csat-home" data-suggest={rec ? suggest : 'loading'} data-record={rec ? (recordUnavailable ? 'unavailable' : 'ok') : 'loading'}>
      {/* 서버 사본을 못 읽었으면 수를 확정하지 않는다(null) — 기기 기록만의 수를 「이어서 · 복습할 것」으로 팔지 않는다 */}
      <CsatRail place="home" exams={exams} dueCount={rec && !recordUnavailable ? (due ?? 0) + (set ? 1 : 0) : null} />

      <div className={`min-w-0 ${l.main}`}>
        <header className={`${styles.topbar} ${l.topbar}`}>
          <span className={styles.topPill}>내 학습 지도</span>
          <Link className={styles.topLink} href="/csat/browse" data-testid="home-browse-top">
            <Library size={14} aria-hidden="true" />
            기출 탐구
          </Link>
        </header>

        <div className={atlas.exam}>
          <CourseIndex current="high" />
          <AtlasHeader scene="high" compact>
            <JourneyHeader kind="explore" title="기출분석공간" description="문항에서 고른 근거를 풀이 기준으로 바꾸고, 새 문항에 적용해 봐요." />
          </AtlasHeader>
        </div>
        <div className={`${styles.canvas} ${l.canvas}`}>
          {/* 각인 층 — 대문 띠 → 각인판 → 「지금 이어갈 학습」(TASK_12 §A4 홈 배치) */}
          {imprint ? <ImprintGate firstHref={imprint.firstHref} /> : null}
          {imprint ? <ImprintBoard /> : null}
          {navV3 ? <TodayTopV3 due={recordUnavailable ? null : due} itemResume={itemResume ?? null} /> : null}
          {/* ① 첫 제안 — 지도 초점이 맡는 경우에는 짧은 안내만 두고 지도 카드로 보낸다 */}
          <section className={l.suggest} aria-label="먼저 할 일" data-testid="home-suggest" data-kind={suggest}>
            <div className={l.suggestCard}>
            <div className={l.suggestHeading}><Compass size={15} aria-hidden="true" /><span>지금 이어갈 학습</span><span className={l.suggestBadge}>내 학습 공간</span></div>
            {/* 오늘 — 학습지도의 다음 한 줄을 이 자리 맨 위에(스위치가 켜졌을 때만 · 검수 묶음7 ②) */}
            <GoalEntryToday step={goalToday} />
            {recordUnavailable && !continueCardShown && (
              <p className={`${home.cardLead} break-keep`} role="status" data-testid="home-record-unavailable">
                <AlertTriangle size={13} aria-hidden="true" /> 저장된 학습 기록을 지금 불러오지 못했어요. 기록이 없다는 뜻이 아니에요.{' '}
                {/* 문서 다시 불러오기(<a>) — 클라이언트 캐시의 기록 상태를 다시 쓰지 않는다(ContinueCard 와 같은 경로) */}
                <a href="/csat" className={l.inlineLink} data-testid="home-record-reload">다시 열기<ArrowRight size={14} aria-hidden="true" /></a>
              </p>
            )}
            {suggest === 'error' ? (
              <div className={home.card} role="alert" data-testid="home-map-error">
                <p className={home.cardBack}>
                  <AlertTriangle size={13} aria-hidden="true" /> 학습 지도를 불러오지 못했어요
                </p>
                <div className={home.cardFront}>
                  <p className={`${home.cardLead} break-keep`}>잠시 뒤 다시 열어 주세요. 기록이 없다는 뜻이 아니에요. 기출 탐구는 그대로 쓸 수 있어요.</p>
                  <div className={home.cardActions}>
                    {/* 같은 주소로의 Link 는 라우터 캐시의 오류 화면을 다시 쓸 수 있다 — 서버에서 다시 조회한다 */}
                    <button type="button" className={home.primary} onClick={() => router.refresh()} data-testid="home-map-retry">다시 열기</button>
                    <Link className={home.secondary} href="/csat/browse">기출 탐구</Link>
                  </div>
                </div>
              </div>
            ) : suggest === 'withheld' ? (
              <div className={home.card} role="status" data-testid="home-map-withheld">
                <p className={home.cardBack}>
                  <AlertTriangle size={13} aria-hidden="true" /> 지금은 지도의 관찰값을 보여 드릴 수 없어요
                </p>
                <div className={home.cardFront}>
                  <p className={`${home.cardLead} break-keep`}>풀이 기록을 모으는 기간인 회차가 기록에 있어 그동안 점수 · 정오에서 나온 관찰은 잠시 닫아 두었어요. 기록이 없다는 뜻이 아니에요. 기출 탐구는 그대로 쓸 수 있어요.</p>
                  <div className={home.cardActions}>
                    <Link className={home.secondary} href="/csat/browse">기출 탐구</Link>
                  </div>
                </div>
              </div>
            ) : suggest === 'return' && returned ? (
              <div className={home.card} data-testid="home-return">
                <p className={home.cardBack}>
                  <CornerUpLeft size={13} aria-hidden="true" /> 탐구에서 돌아왔어요
                </p>
                <div className={home.cardFront}>
                  <p className={`${home.cardLead} break-keep`}>
                    방금 본 <b>{returned.label}</b>로 다시 가거나, 아래 지도에서 다음에 할 일을 이어서 보세요. 탐구를 본 것만으로 지도의 판정이 바뀌지는 않아요.
                  </p>
                  {returnTask ? (
                    <p className={`${home.cardLead} break-keep`} data-testid="home-return-task" data-found={taskFound === null ? 'pending' : String(taskFound)}>
                      {taskFound === false ? '시작했던 과제를 지금 지도에서 찾지 못했어요. 지도의 다음 할 일에서 이어 가세요.' : '시작했던 과제를 지도에 표시해 두었어요.'}
                    </p>
                  ) : null}
                  <div className={home.cardActions}>
                    <Link className={home.secondary} href={`/csat/item/${returned.slug}?from=map`} data-testid="home-return-item">
                      {returned.label} 다시 보기
                    </Link>
                    <a className={home.primary} href="#ins-h">
                      지도의 다음 할 일 <ArrowRight size={14} aria-hidden="true" />
                    </a>
                  </div>
                </div>
              </div>
            ) : suggest === 'resume' && !set && !(due ?? 0) && itemResume ? (
              <div className={home.card} data-testid="home-resume-item">
                <p className={home.cardBack}>
                  <CornerUpLeft size={13} aria-hidden="true" /> {itemAgain ? '다시 볼 때가 된 문항' : '하다 만 문항'}
                </p>
                <div className={home.cardFront}>
                  <p className={`${home.cardLead} break-keep`}>
                    <b>{examLabelOf(itemResume.item) ?? itemResume.item.split('#')[0]} {itemResume.item.split('#')[1]}번</b>
                    {itemAgain ? ' — 다시 볼 때예요.' : ' — 이어서 볼 수 있어요.'}
                  </p>
                  <div className={home.cardActions}>
                    <Link
                      className={home.primary}
                      href={`/csat/item/${toItemSlug(itemResume.item)}`}
                      onClick={() => track({ name: 'csat_resume_clicked', props: { kind: itemAgain ? 'review' : 'set', from: 'home' } })}
                      data-testid="home-resume-item-go"
                    >
                      이어서 보기 <ArrowRight size={14} aria-hidden="true" />
                    </Link>
                    <Link className={home.secondary} href="/csat?view=continue">이어서 · 복습 전체</Link>
                  </div>
                </div>
              </div>
            ) : suggest === 'resume' ? (
              <ContinueCard state={rec} />
            ) : suggest === 'continue_check' && progress?.check ? (
              // T-0080 — 학습 TASK 는 map_task(지도 TASK 선택)로 보낸다. task 는 과거 활동 키 칸이라 지도가 TASK 로 쓰지 않아 옛 선택이 남았다
              <div className={home.card} data-testid="home-continue-check" data-target-task={progress.check.task}>
                <p className={home.cardBack}>
                  <ClipboardCheck size={13} aria-hidden="true" /> 확인하던 항목
                </p>
                <div className={home.cardFront}>
                  <p className={`${home.cardLead} break-keep`}>
                    <b>{progress.check.name}</b> 확인 문항을 풀기 시작했어요. 아직 확인 결과가 나오지 않았어요.
                  </p>
                  <div className={home.cardActions}>
                    <Link className={home.primary} href={`/csat?${mapReturnQuery({ mapTask: progress.check.task, ws: progress.check.ws }).slice(1)}`} onClick={() => track({ name: 'csat_resume_clicked', props: { kind: 'map_check', from: 'home' } })} data-testid="home-continue-check-go">
                      지도에서 이어서 확인 <ArrowRight size={14} aria-hidden="true" />
                    </Link>
                  </div>
                </div>
              </div>
            ) : suggest === 'continue_plan' && progress?.plan ? (
              <div className={home.card} data-testid="home-continue-plan" data-target-ws={progress.plan.ws}>
                <p className={home.cardBack}>
                  <ListChecks size={13} aria-hidden="true" /> 저장한 학습계획
                </p>
                <div className={home.cardFront}>
                  <p className={`${home.cardLead} break-keep`}>
                    {/* T-0081 — 묶음 집계(기존 · 배정 없으면 말하지 않음)와 이어갈 TASK 의 양을 따로 */}
                    <b>{progress.plan.name}</b> 계획{progress.plan.planned !== null && progress.plan.done !== null ? `에서 ${progress.plan.planned}개 중 ${progress.plan.done}개를 했어요` : '을 이어서 할 수 있어요'}.{' '}
                    <span data-testid="home-continue-plan-resume" data-task={progress.plan.task}>이어갈 항목: {progress.plan.resume.name} {progress.plan.resume.planned}{progress.plan.resume.unit} 중 {progress.plan.resume.done}{progress.plan.resume.unit}</span>
                  </p>
                  <div className={home.cardActions}>
                    <Link className={goalTodayShown ? home.secondary : home.primary} href={`/csat?${mapReturnQuery({ mapTask: progress.plan.task, ws: progress.plan.ws }).slice(1)}`} onClick={() => track({ name: 'csat_resume_clicked', props: { kind: 'map_plan', from: 'home' } })} data-testid="home-continue-plan-go">
                      계획 이어서 보기 <ArrowRight size={14} aria-hidden="true" />
                    </Link>
                  </div>
                </div>
              </div>
            ) : suggest === 'preparing' ? (
              <p className={`${l.lead} break-keep`} data-testid="home-preparing">학습 지도는 아직 준비 중이에요. 그동안 기출 탐구에서 문항을 살펴볼 수 있어요.</p>
            ) : (
              <p className={`${l.lead} break-keep`} data-testid="home-map-lead">
                {suggest === 'goal'
                  ? '먼저 목표 점수를 정하면 지도가 지금 근거로 먼저 확인할 것을 골라요.'
                  : suggest === 'check'
                  ? '지도가 지금 근거로 먼저 확인할 것 하나를 골라 두었어요.'
                  : startFlow
                    // T-0079 — 기록 0 = 미측정 · 시작 전(약점 아님). 시험 기록은 필수 조건이 아니다 — 지도에서 계획 → 자료 → 직접 확인으로 시작할 수 있다
                    ? todayCount > 0 ? `아래 「오늘 할 일」 ${todayCount}개부터 시작해요.` : '아직 미측정이에요. 지도에서 첫 확인을 시작해요.'
                    : '지도에서 지금 근거와 다음 단계(자료 · 대기 이유 포함)를 확인하세요.'}{' '}
                <Link href="/csat/diagnosis?tab=map" className={l.inlineLink}>학습지도 열기<ArrowRight size={14} aria-hidden="true" /></Link>
                {startFlow && <span className={l.startFlow} role="list" aria-label="첫 학습 순서"><span role="listitem"><ListChecks size={18} aria-hidden="true" />계획 선택</span><ArrowRight size={15} aria-hidden="true" /><span role="listitem"><Library size={18} aria-hidden="true" />자료 받기</span><ArrowRight size={15} aria-hidden="true" /><span role="listitem"><ClipboardCheck size={18} aria-hidden="true" />직접 확인</span></span>}
              </p>
            )}
            </div>
          </section>

          <div id={!todaySlot ? 'csat-today' : undefined}><ExploreEntry /></div>
          {todaySlot}

          {/* ② 핵심 학습 지도(새 학습지도 화면이 켜지면 「연습 기록」) */}
          <section className={l.map} aria-label={mapName} data-testid="home-map" data-map={map}>
            {/* 두 지도를 둘 다 둔다(SWITCH_PLAN §5 #2 ㉠) — 스위치가 켜졌을 때만 어느 지도가 무엇인지 한 줄 + 「목표까지」(S45) */}
            <GoalEntryMapNote />
            {(map === 'ok' || map === 'withheld') && mapSlot ? (
              mapSlot
            ) : map === 'preparing' ? (
              <MapPreparing />
            ) : null}
          </section>


        </div>
      </div>
    </div>
  )
}
