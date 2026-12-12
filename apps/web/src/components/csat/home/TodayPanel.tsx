// apps/web/src/components/csat/home/TodayPanel.tsx
'use client'
//
// `/csat` 첫 화면 「오늘 할 일」 — 서버가 세운 순서(lib/csat/map/today) 그대로 한 줄씩. 맨 위 한 줄이 「지금 할 것」이다.
//   레일 · 첫 방문 카드의 「처음이라면」이 이 구역(#csat-today)으로 온다.
//   처음(시험 기록 · 기출 풀이 없음)이면 시작 묶음(평가원 6~8문항)을 낸다 — 혼자 풀어 본 뒤에야 지도에 내 기록이 생긴다.
// 양은 실제로 열 수 있는 문항 수만 말한다. 총 학습량 · 점수 예측은 없다. 읽지 못했으면 「없음」이 아니라 못 읽었다고 말한다.

import Link from 'next/link'
import { ArrowRight } from 'lucide-react'

import { track } from '@/lib/analytics/client'
import type { TodayKind } from '@/lib/csat/map/today'
import type { CsatToday, TodayRow } from '@/lib/csat/map/today-load'

import { useGoalEntryOn } from './GoalEntry'
import s from './today.module.css'

const KIND_LABEL: Record<TodayKind, string> = {
  review: '다시 확인하기',
  contrast: '틀린 문항 대조하기',
  apply: '다른 글에 적용하기',
  step: '학습 항목 이어 가기',
}
const KIND_EVENT = { review: 'review', contrast: 'contrast', apply: 'apply', step: 'map_check' } as const
const dayLabel = (iso: string) => new Date(iso).toLocaleDateString('ko-KR', { month: 'long', day: 'numeric', timeZone: 'Asia/Seoul' })

function Row({ row, first }: { row: TodayRow; first: boolean }) {
  return (
    <li className={s.row} data-kind={row.kind} data-first={first ? 'true' : undefined}>
      <Link className={s.link} href={row.href} onClick={() => track({ name: 'csat_resume_clicked', props: { kind: KIND_EVENT[row.kind], from: 'home' } })}>
        <span className={s.kind}>{KIND_LABEL[row.kind]}</span>
        <span className={`${s.title} break-keep`}>{row.title}{row.sub ? <span className={s.sub}> · {row.sub}</span> : null}{row.vocabFirst ? <span className={s.sub} data-testid="csat-today-vocab-first"> · 이 지문은 어휘부터</span> : null}</span>
        <ArrowRight size={16} aria-hidden="true" className={s.arrow} />
      </Link>
    </li>
  )
}

function GoalLine({ gap }: { gap: NonNullable<Extract<CsatToday, { status: 'ok' }>['goalGap']> }) {
  // 이 목표 점수는 옛 지도 모델의 값(today-load → goalGapOf(map.model.goal))이다 — 학습지도(목표까지)의 목표 등급과 출처가 다르다.
  // 새 화면이 켜져 있으면 두 목표가 나란히 보이지 않게 이 줄을 그리지 않는다(검수 묶음7 ③)
  const goalScreenOn = useGoalEntryOn()
  if (goalScreenOn) return null
  const goalHref = '/csat/diagnosis?tab=map'
  if (!gap.goalSet) return <p className={`${s.goal} break-keep`} data-testid="csat-goal-gap" data-state="no-goal">목표를 정하면 남은 점수를 보여 드려요. <Link className={s.inline} href={goalHref}>목표 정하기</Link></p>
  if (!gap.latest) return <p className={`${s.goal} break-keep`} data-testid="csat-goal-gap" data-state="no-record"><b>목표 {gap.goal}점</b> · 시험 기록이 없어 남은 점수는 아직 몰라요. <Link className={s.inline} href="/csat/diagnosis?tab=records&modal=new">시험 답안 넣기</Link></p>
  return (
    <p className={`${s.goal} break-keep`} data-testid="csat-goal-gap" data-state={gap.remaining === 0 ? 'reached' : 'gap'}>
      <b>목표 {gap.goal}점</b> · 최근 {gap.latest.label} {gap.latest.raw}점 · {gap.remaining === 0 ? '이 기록에서는 목표 점수에 닿았어요' : <>남은 점수 <b>{gap.remaining}점</b></>}
    </p>
  )
}

export function TodayPanel({ today }: { today: CsatToday }) {
  if (today.status === 'held') return null
  if (today.status === 'error') {
    return (
      <section id="csat-today" className={s.panel} aria-labelledby="csat-today-title" data-testid="csat-today" data-state="error">
        <h2 id="csat-today-title" className={s.heading}>오늘 할 일</h2>
        <p className={`${s.note} break-keep`} role="status">오늘 할 일을 지금 불러오지 못했어요. 풀이 기록이 없다는 뜻이 아니에요. <a className={s.inline} href="/csat">다시 불러오기</a></p>
      </section>
    )
  }
  if (today.starter) {
    const { items, short } = today.starter
    return (
      <section id="csat-today" className={s.panel} aria-labelledby="csat-today-title" data-testid="csat-today" data-state="starter">
        {today.goalGap && <GoalLine gap={today.goalGap} />}
        <h2 id="csat-today-title" className={s.heading}>혼자 풀어 볼 {items.length}문항</h2>
        <p className={`${s.note} break-keep`}>
          {short
            ? '시작 묶음을 아직 다 채우지 못했어요. 준비된 문항부터 풀어 볼 수 있어요.'
            : '쉬운 문항부터 어려운 문항까지 섞었어요. 해설을 보기 전에 답과 근거 문장을 먼저 골라 보세요 — 그 기록으로 지도에 내 상태가 생겨요.'}
        </p>
        {items.length > 0 && (
          <ol className={s.list}>
            {items.map((it, i) => (
              <li key={it.href} className={s.row} data-first={i === 0 ? 'true' : undefined}>
                <Link className={s.link} href={it.href} onClick={() => track({ name: 'csat_resume_clicked', props: { kind: 'starter', from: 'home' } })}>
                  <span className={s.kind}>{i + 1}번째</span>
                  <span className={`${s.title} break-keep`}>{it.title}{it.sub ? <span className={s.sub}> · {it.sub}</span> : null}</span>
                  <ArrowRight size={16} aria-hidden="true" className={s.arrow} />
                </Link>
              </li>
            ))}
          </ol>
        )}
        <p className={`${s.note} break-keep`}>시험을 본 적이 있다면 <Link className={s.inline} href="/csat/diagnosis?tab=records&modal=new">시험 답안 넣기</Link>가 더 빨라요.</p>
      </section>
    )
  }
  const waiting = today.waiting.review + today.waiting.apply
  return (
    <section id="csat-today" className={s.panel} aria-labelledby="csat-today-title" data-testid="csat-today" data-state={today.rows.length ? 'list' : 'empty'}>
      {today.goalGap && <GoalLine gap={today.goalGap} />}
      <h2 id="csat-today-title" className={s.heading}>오늘 할 일{today.rows.length ? ` ${today.rows.length}` : ''}</h2>
      {today.rows.length > 0 ? (
        <ol className={s.list}>{today.rows.map((row, i) => <Row key={`${row.kind}:${row.href}`} row={row} first={i === 0} />)}</ol>
      ) : (
        <p className={`${s.note} break-keep`}>
          지금 할 차례인 문항이 없어요.{today.nextReviewAt ? ` 다음 다시 확인은 ${dayLabel(today.nextReviewAt)}이에요.` : ''} <Link className={s.inline} href="/csat/browse">기출에서 골라 풀기</Link>
        </p>
      )}
      {waiting > 0 && <p className={`${s.note} break-keep`}>할 차례인 문항 {waiting}개는 같은 유형의 안 본 문항이 없어 자료 준비 중이에요.</p>}
    </section>
  )
}
