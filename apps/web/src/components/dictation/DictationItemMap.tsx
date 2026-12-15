// apps/web/src/components/dictation/DictationItemMap.tsx
// PC(xl 이상) 받아쓰기 세션 왼쪽 문항 지도 — 지나온 문항 · 지금 문항 · 남은 문항을 한눈에.
// 상호작용 없는 표시(문항 건너뛰기는 세션 규칙상 「건너뛰기」 버튼만 맡는다).

export function DictationItemMap({ total, current, contexts }: { total: number; current: number; contexts: (string | null)[] }) {
  const here = contexts[current]
  return (
    <aside
      aria-label="문항 지도"
      data-slot="dictation-item-map"
      className="hidden xl:flex sticky top-20 mt-10 w-[240px] flex-col gap-3 justify-self-end rounded-[var(--r-lg)] border border-[var(--bd)] bg-[var(--bg)] p-5"
    >
      <p className="font-body text-[12px] font-[600] text-[var(--t2)]">문항</p>
      <p className="font-mono text-[28px] font-[700] leading-none text-[var(--t1)]">
        {current + 1}
        <span className="text-[16px] text-[var(--t2)]"> / {total}</span>
      </p>
      <ol className="flex flex-wrap gap-1.5" aria-label={`${total}문항 중 ${current + 1}번째`}>
        {Array.from({ length: total }, (_, i) => {
          const state = i < current ? 'done' : i === current ? 'current' : 'todo'
          return (
            <li
              key={i}
              data-state={state}
              aria-current={state === 'current' ? 'step' : undefined}
              className={`flex h-7 w-7 items-center justify-center rounded-full font-mono text-[11px] font-[700] ${
                state === 'done'
                  ? 'bg-[var(--p)] text-[var(--on-p)]'
                  : state === 'current'
                    ? 'border-2 border-[var(--p)] text-[var(--t1)]'
                    : 'border border-[var(--bd)] text-[var(--t2)]'
              }`}
            >
              {i + 1}
            </li>
          )
        })}
      </ol>
      {here && <p className="break-keep font-body text-[12px] text-[var(--t2)]">지금: {here}</p>}
      <p className="break-keep font-body text-[12px] text-[var(--t2)]">남은 문항 {Math.max(total - current - 1, 0)}개</p>
    </aside>
  )
}
