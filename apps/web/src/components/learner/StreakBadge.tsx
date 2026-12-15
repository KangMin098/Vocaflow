// apps/web/src/components/learner/StreakBadge.tsx
// 완료 화면의 「N일째 이어 가는 중」 — 서버가 계산한 연속일만 말한다(모르면·0이면 아무것도 그리지 않는다).

export function StreakBadge({ days, className = '' }: { days: number | null | undefined; className?: string }) {
  if (days == null || days <= 0) return null
  return (
    <p
      data-completion-streak
      className={`inline-flex items-center gap-2 rounded-[var(--r-full)] bg-[var(--tint-lavender)] px-4 py-2 font-display text-[14px] font-[700] text-[var(--t1)] motion-safe:animate-[celebrate_1s_var(--ease-spring)_0.25s_both] ${className}`}
    >
      <span className="font-editorial text-[22px] leading-none text-[var(--p)]">{days}</span>
      일째 이어 가는 중
    </p>
  )
}
