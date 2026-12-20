// apps/web/src/components/phonics/PhonicsScreen.tsx
//
// 파닉스 화면 골격 — 왼쪽(넓은 화면)·위(좁은 화면)에 단원 표, 그 옆에 고른 단원 하나의 동작판.
// 숫자는 사전 실측 낱말 수뿐이다. 낱말이 없는 단원은 「준비 중」으로 정직하게 둔다.

import { SceneArt } from '@/components/layout/SceneArt'
import Link from 'next/link'

import { STAGE_LABEL, STAGE_ORDER, UNITS, type PhonicsUnitId, type UnitTable } from '@/lib/phonics/units'

import { PhonicsBoard } from './PhonicsBoard'
import { PhonicsViewed } from './PhonicsViewed'

export const FOCUS =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--p)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg)]'

interface Props {
  table: UnitTable
  unit: PhonicsUnitId | null
  loadError: boolean
}

export function PhonicsScreen({ table, unit, loadError }: Props) {
  const filled = UNITS.filter((u) => table.words[u.id].length > 0).length
  const current = unit ? UNITS.find((u) => u.id === unit)! : null
  return (
    <section aria-labelledby="phonics-title" className="mx-auto w-full max-w-[1080px] px-4 py-8 lg:px-10">
      <PhonicsViewed units={filled} unit={unit} />
      <header className="flex items-center justify-between gap-4">
        <div>
          <p className="break-keep font-mono text-[13px] font-[700] uppercase tracking-[0.07em] text-[var(--t2)]">
            초등 과정 · V1~V2
          </p>
          <h1 id="phonics-title" className="mt-1 break-keep font-display text-[32px] font-[600] text-[var(--t1)]">
            파닉스
          </h1>
        </div>
        {!current && <SceneArt src="/illustrations/tines/scene-listen-v5.png" sizes="156px" className="w-1/4 max-w-[156px]" />}
      </header>

      {loadError && (
        <p role="alert" className="mt-4 break-keep font-body text-[14px] text-[var(--t1)]">
          낱말을 불러오지 못했어요. 잠시 뒤 다시 열어 주세요.
        </p>
      )}

      <div className="mt-6 grid gap-6 lg:grid-cols-[300px_1fr]">
        <nav aria-label="소리 규칙 단원">
          <ol className="space-y-4">
            {STAGE_ORDER.map((stage, si) => (
              <li key={stage}>
                <p className="break-keep font-display text-[13px] font-[700] text-[var(--t2)]">
                  {si + 1}. {STAGE_LABEL[stage]}
                </p>
                <ul className="mt-1.5 flex flex-wrap gap-1.5 lg:flex-col">
                  {UNITS.filter((u) => u.stage === stage).map((u) => {
                    const n = table.words[u.id].length
                    const on = u.id === unit
                    return (
                      <li key={u.id}>
                        <Link
                          href={`/phonics?unit=${u.id}`}
                          scroll={false}
                          aria-current={on ? 'page' : undefined}
                          className={`flex min-h-[44px] items-center justify-between gap-3 rounded-[var(--r-md)] border px-3 py-2 transition-colors duration-[var(--dur-quick)] ${
                            on
                              ? 'border-[var(--p)] bg-[var(--bg2)] text-[var(--ju)]'
                              : 'border-[var(--bd)] bg-[var(--bg)] text-[var(--t1)] hover:bg-[var(--bg2)]'
                          } ${FOCUS}`}
                        >
                          <span className="font-mono text-[15px] font-[700]">{u.label}</span>
                          <span className="break-keep font-body text-[12px] text-[var(--t2)]">
                            {loadError ? '—' : n > 0 ? `${n}낱말` : '준비 중'}
                          </span>
                        </Link>
                      </li>
                    )
                  })}
                </ul>
              </li>
            ))}
          </ol>
        </nav>

        <div>
          {loadError ? (
            <p className="break-keep rounded-[var(--r-md)] border border-dashed border-[var(--bd)] px-4 py-8 font-body text-[15px] text-[var(--t2)]">
              낱말을 불러오지 못했어요.
            </p>
          ) : current && table.words[current.id].length > 0 ? (
            <PhonicsBoard
              key={current.id}
              unitId={current.id}
              label={current.label}
              stageLabel={STAGE_LABEL[current.stage]}
              words={table.words[current.id]}
              sentence={table.sentence[current.id]}
            />
          ) : (
            <p className="break-keep rounded-[var(--r-md)] border border-dashed border-[var(--bd)] px-4 py-8 font-body text-[15px] text-[var(--t2)]">
              이 단원의 낱말은 준비 중입니다.
            </p>
          )}
        </div>
      </div>
    </section>
  )
}
