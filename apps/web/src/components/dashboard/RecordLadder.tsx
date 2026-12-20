// apps/web/src/components/dashboard/RecordLadder.tsx
// 기록(4막 M) — 열두 칸 사다리 그래프 한 장. 지나온 칸은 주묵, 지금 칸은 진한 표식, 위 칸은 옅은 윤곽.
// 날짜는 level_events 에 있는 칸만 적는다. 읽기 시작한 책·연습한 글 수는 실측(못 읽으면 그 줄을 뺀다).
// 모션: 막대가 차오르는 전이는 motion-safe 에서만(줄인 모션이면 정지 상태로 바로 보인다).

import type { CSSProperties } from 'react'
import type { RecordLadderData } from '@/lib/learner/record-ladder-query'
import type { RungState } from '@/lib/learner/record-ladder'

const FILL: Record<RungState, string> = {
  passed: 'bg-[var(--ju)]',
  current: 'bg-[var(--ju-ink)]',
  skipped: 'bg-[var(--ju-wash)]',
  ahead: 'bg-transparent border border-dashed border-[var(--t4)]',
}

const STATE_KO: Record<RungState, string> = {
  passed: '지나옴',
  current: '지금 칸',
  skipped: '건너뜀',
  ahead: '아직',
}

// 「12.5」 는 소수(점수·12.5칸)로 읽혔다(6막 round1 #7) — 날짜임이 보이게 「12/5」로 쓰고,
// 날짜가 하나라도 찍히면 막대 아래에 「막대 위 날짜 = 그 칸에 닿은 날」 범례를 둔다.
export function shortDate(d: string): string {
  const [, m, day] = d.split('-')
  return `${Number(m)}/${Number(day)}`
}

export function RecordLadder({ data }: { data: RecordLadderData }) {
  return (
    <section aria-label="지나온 칸" data-testid="record-ladder" className="flex flex-col gap-4 rounded-[var(--r-2xl)] bg-[var(--bg3)] px-5 py-5 md:px-6">
      <ol className="grid h-[180px] grid-cols-12 items-end gap-1 md:gap-2" aria-label="열두 칸 사다리">
        {data.rungs.map((r) => (
          <li
            key={r.level}
            className="flex h-full flex-col items-center justify-end gap-1"
            aria-label={`V${r.level} ${STATE_KO[r.state]}${r.reachedOn ? ` ${r.reachedOn}` : ''}`}
          >
            <span aria-hidden className="h-4 font-mono text-[9px] tabular-nums text-[var(--t3)] md:text-[10px]">
              {r.reachedOn ? shortDate(r.reachedOn) : ''}
            </span>
            <span
              aria-hidden
              className={`hl-grow-up w-full rounded-t-[4px] motion-safe:transition-[height] motion-safe:duration-[var(--dur-3,400ms)] ${FILL[r.state]}`}
              style={{ height: `${18 + r.level * 10}px`, '--i': r.level } as CSSProperties}
            />
            <span aria-hidden className={`font-mono text-[10px] tabular-nums ${r.state === 'current' ? 'font-[700] text-[var(--ju-ink)]' : 'text-[var(--t3)]'}`}>
              V{r.level}
            </span>
          </li>
        ))}
      </ol>
      {data.rungs.some((r) => r.reachedOn) && (
        <p data-testid="record-ladder-date-legend" className="break-keep font-body text-[12px] text-[var(--t3)]">
          막대 위 날짜는 그 칸에 닿은 날이에요.
        </p>
      )}
      {data.level === null && (
        <p className="break-keep font-body text-[13px] text-[var(--t2)]">진단하면 내 칸이 사다리에 찍혀요.</p>
      )}
      {/* 못 읽은 수(null)는 「—」로 남기지 않고 그 줄을 뺀다 — 값 없는 「문제까지 푼 글 —」가 고장으로 읽혔다(6막 2차 N5).
          실측 0 은 0 으로 보인다. */}
      {(data.books !== null || data.articles !== null) && (
        <dl className="flex flex-wrap gap-6 break-keep font-body text-[13px] text-[var(--t2)]">
          {data.books !== null && (
            <div className="flex items-baseline gap-2">
              <dt>읽기 시작한 책</dt>
              <dd className="font-display text-[22px] tabular-nums text-[var(--t1)]" data-testid="record-books">{data.books}</dd>
            </div>
          )}
          {data.articles !== null && (
            <div className="flex items-baseline gap-2">
              <dt>문제까지 푼 글</dt>
              <dd className="font-display text-[22px] tabular-nums text-[var(--t1)]" data-testid="record-articles">{data.articles}</dd>
            </div>
          )}
        </dl>
      )}
    </section>
  )
}
