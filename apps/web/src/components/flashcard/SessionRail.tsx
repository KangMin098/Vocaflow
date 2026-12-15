// apps/web/src/components/flashcard/SessionRail.tsx
// PC(xl 이상) 플래시카드 세션 양옆 보조 영역 — 왼쪽 진행, 오른쪽 이번 세션 판정 분포.
// 카드는 가운데 그대로 두고, 넓은 화면의 빈 여백을 「지금 어디쯤 · 어떻게 판정했나」 로 채운다.
import type { SessionStats } from '@/types/flashcard'

const RATINGS = [
  { key: 'again', label: '다시', color: 'var(--error)' },
  { key: 'hard', label: '어려움', color: 'var(--warning)' },
  { key: 'good', label: '좋음', color: 'var(--p)' },
  { key: 'easy', label: '쉬움', color: 'var(--learn-fresh)' },
] as const

export function SessionProgressRail({ current, total }: { current: number; total: number }) {
  const pct = total > 0 ? Math.round((current / total) * 100) : 0
  return (
    <aside
      aria-label="세션 진행"
      data-slot="session-progress"
      className="hidden xl:flex w-[240px] flex-col gap-3 justify-self-end rounded-[var(--r-lg)] border border-[var(--bd)] bg-[var(--bg)] p-5"
    >
      <p className="font-body text-[12px] font-[600] text-[var(--t2)]">진행</p>
      <p className="font-mono text-[28px] font-[700] leading-none text-[var(--t1)]">
        {current}
        <span className="text-[16px] text-[var(--t2)]"> / {total}</span>
      </p>
      <div
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={current}
        aria-label="세션 진행률"
        className="h-2 overflow-hidden rounded-full bg-[var(--bg3)]"
      >
        <div className="h-full rounded-full bg-[var(--p)]" style={{ width: `${pct}%` }} />
      </div>
      <p className="break-keep font-body text-[12px] text-[var(--t2)]">남은 카드 {Math.max(total - current, 0)}장</p>
    </aside>
  )
}

export function SessionRatingsRail({ counts }: { counts: SessionStats['ratingCounts'] }) {
  const sum = RATINGS.reduce((s, r) => s + counts[r.key], 0)
  return (
    <aside
      aria-label="이번 세션 판정"
      data-slot="session-ratings"
      className="hidden xl:flex w-[240px] flex-col gap-3 justify-self-start rounded-[var(--r-lg)] border border-[var(--bd)] bg-[var(--bg)] p-5"
    >
      <p className="font-body text-[12px] font-[600] text-[var(--t2)]">이번 세션 판정</p>
      {sum === 0 ? (
        <p className="break-keep font-body text-[12px] text-[var(--t2)]">첫 카드를 판정하면 여기 쌓입니다.</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {RATINGS.map((r) => (
            <li key={r.key} className="flex items-center gap-2 font-body text-[13px] text-[var(--t1)]">
              <span aria-hidden className="h-2.5 w-2.5 flex-shrink-0 rounded-full" style={{ background: r.color }} />
              <span className="flex-1">{r.label}</span>
              <span className="font-mono font-[700]">{counts[r.key]}</span>
            </li>
          ))}
        </ul>
      )}
    </aside>
  )
}
