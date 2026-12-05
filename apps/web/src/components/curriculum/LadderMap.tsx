// apps/web/src/components/curriculum/LadderMap.tsx
// @form: 사다리 — 아래에서 위로 12칸. 칸을 고르면 그 칸의 단계 카드가 옆(좁은 화면에서는 아래)에 열리고,
//        구간 띠 다섯 줄이 그 칸에서 겹치는 구간을 보여 준다.
//
// 공개 지도(/curriculum)·구간 페이지(/for/*, compact)·대문 정지 장면(still)·어드민이 같이 쓴다.
// 수치는 서버 로더(`lib/curriculum/load.ts`)가 준 DB 실측만 그린다. 공급을 못 읽었으면 「집계 준비 중」.
// 색만으로 말하지 않는다 — 흔히 서는 칸은 진한 면 + 「흔히」 글자, 겹치는 범위는 옅은 면 + 「범위」 글자(화면 낭독용).

'use client'

import { useState } from 'react'

import { track } from '@/lib/analytics/client'
import { BANDS, inBand, isTypical, type BandSlug } from '@/lib/curriculum/bands'
import type { RungView } from '@/lib/curriculum/load'
import { ASSET_LABEL, canDoIsEmpty, READINESS_LABEL, SUPPLY_ASSETS, type Readiness } from '@/lib/curriculum/readiness'

const READINESS_MARK: Record<Readiness, string> = { open: '●', partial: '◐', pending: '○' }

export interface LadderMapProps {
  rungs: RungView[]
  supplyAvailable: boolean
  /** full = 지도 · compact = 구간 페이지(범위 밖 칸은 흐리게) · still = 정지 장면(누를 수 없음) */
  mode?: 'full' | 'compact' | 'still'
  focusBand?: BandSlug | null
  my?: { level: number | null; passed: number[] } | null
  from?: 'map' | 'band' | 'admin'
}

function fmt(n: number): string {
  return n.toLocaleString('ko-KR')
}

export function LadderMap({ rungs, supplyAvailable, mode = 'full', focusBand = null, my = null, from = 'map' }: LadderMapProps) {
  const [open, setOpen] = useState<number | null>(null)
  const focus = focusBand ? BANDS.find((b) => b.slug === focusBand) ?? null : null
  const ordered = [...rungs].sort((a, b) => b.level - a.level)
  const selected = open === null ? null : rungs.find((r) => r.level === open) ?? null
  const interactive = mode !== 'still'
  const bands = focus && mode === 'compact' ? [focus] : BANDS

  return (
    <div className={`grid grid-cols-[minmax(0,1fr)] gap-6 ${interactive && mode === 'full' ? 'lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]' : ''}`}>
      <div>
        <div className="mb-2 flex items-end gap-2 pl-[3.25rem]">
          <span className="min-w-0 flex-1" />
          <div className="flex gap-1" aria-hidden="true">
            {bands.map((b) => (
              <span key={b.slug} className="w-7 shrink-0 break-keep text-center sm:w-9 font-display text-[11px] font-[600] text-[var(--t2)]">
                {b.label}
              </span>
            ))}
          </div>
        </div>
        <ol aria-label="12칸 사다리 — 위가 높은 칸" className="flex flex-col gap-1">
          {ordered.map((r) => {
            const dim = mode === 'compact' && focus !== null && !inBand(focus, r.level)
            const mine = my?.level === r.level
            const passed = my?.passed.includes(r.level) ?? false
            const label = r.capability ?? '이름 준비 중'
            const inner = (
              <>
                <span
                  className={`inline-flex h-9 w-12 shrink-0 items-center justify-center rounded-[var(--r-md)] font-mono text-[13px] font-[700] ${
                    passed ? 'bg-[var(--p-light)] text-[var(--t1)]' : 'bg-[var(--bg2)] text-[var(--t1)]'
                  }`}
                >
                  V{r.level}
                </span>
                <span className="min-w-0 flex-1 text-left">
                  <span className="block break-keep font-display text-[14px] font-[600] text-[var(--t1)]">
                    {label}
                    {r.isDraft && (
                      <span className="ml-2 rounded-full border border-[var(--bd)] px-1.5 py-0.5 align-middle font-display text-[10px] font-[600] text-[var(--t2)]">
                        초안
                      </span>
                    )}
                  </span>
                  <span className="block font-body text-[12px] text-[var(--t2)]">
                    {supplyAvailable ? (
                      <>
                        <span aria-hidden="true">{READINESS_MARK[r.readiness]} </span>
                        {READINESS_LABEL[r.readiness]}
                      </>
                    ) : (
                      '준비 중 · 집계 준비 중'
                    )}
                    {passed && !mine ? ' · 지나온 칸' : ''}
                  </span>
                </span>
                {mine && (
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[var(--p)] px-2 py-0.5 font-display text-[11px] font-[700] text-[var(--on-p)]">
                    <span aria-hidden="true">●</span> 내 칸
                  </span>
                )}
                <span className="flex shrink-0 gap-1">
                  {bands.map((b) => {
                    const typical = isTypical(b, r.level)
                    const range = inBand(b, r.level)
                    return (
                      <span
                        key={b.slug}
                        className={`h-9 w-7 shrink-0 rounded-[6px] sm:w-9 ${
                          typical
                            ? 'bg-[var(--ju)]'
                            : range
                              ? 'border border-[var(--ju)] bg-[color-mix(in_srgb,var(--ju)_14%,transparent)]'
                              : 'border border-dashed border-[var(--bd)]'
                        }`}
                      >
                        <span className="sr-only">
                          {b.label} {typical ? '흔히 서는 칸' : range ? '범위 안' : '범위 밖'}
                        </span>
                      </span>
                    )
                  })}
                </span>
              </>
            )
            return (
              <li key={r.level} className={dim ? 'opacity-45' : ''}>
                {interactive ? (
                  <button
                    type="button"
                    aria-expanded={open === r.level}
                    onClick={() => {
                      const next = open === r.level ? null : r.level
                      setOpen(next)
                      if (next !== null) track({ name: 'curriculum_rung_opened', props: { level: r.level, from } })
                    }}
                    className={`flex min-h-[44px] w-full items-center gap-2 rounded-[var(--r-md)] border px-1 py-1 transition-colors duration-[var(--dur-normal)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--p)] ${
                      open === r.level ? 'border-[var(--p)] bg-[var(--bg2)]' : 'border-transparent hover:bg-[var(--bg2)]'
                    }`}
                  >
                    {inner}
                  </button>
                ) : (
                  <div className="flex min-h-[44px] w-full items-center gap-2 px-1 py-1">{inner}</div>
                )}
              </li>
            )
          })}
        </ol>
        <p className="mt-3 break-keep font-body text-[12px] text-[var(--t2)]">
          진한 칸은 그 구간 학습자가 흔히 서는 칸, 옅은 칸은 겹치는 범위입니다. 구간은 상한이 아니에요 — 내 칸은 띠 밖에도 찍힙니다.
        </p>
      </div>

      {interactive && selected && (
        <StepCard rung={selected} supplyAvailable={supplyAvailable} onClose={() => setOpen(null)} />
      )}
      {interactive && !selected && mode === 'full' && (
        <p className="self-start break-keep rounded-[var(--r-md)] border border-dashed border-[var(--bd)] p-5 font-body text-[14px] text-[var(--t2)]">
          칸을 고르면 그 칸에서 할 수 있는 것, 졸업 기준, 한국 학습자의 경로, 지금 준비된 자료가 열립니다.
        </p>
      )}
    </div>
  )
}

function StepCard({ rung, supplyAvailable, onClose }: { rung: RungView; supplyAvailable: boolean; onClose: () => void }) {
  const provisional = rung.level <= 5
  return (
    <section aria-label={`V${rung.level} 단계 카드`} className="self-start rounded-[var(--r-lg,12px)] border border-[var(--bd)] bg-[var(--bg)] p-5">
      <header className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <p className="font-mono text-[12px] font-[700] text-[var(--ju)]">V{rung.level}</p>
          <h3 className="break-keep font-display text-[20px] font-[700] text-[var(--t1)]">
            {rung.capability ?? '이름 준비 중'}
            {rung.isDraft && <span className="ml-2 align-middle font-display text-[11px] font-[600] text-[var(--t2)]">초안</span>}
          </h3>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[var(--r-md)] border border-[var(--bd)] font-display text-[12px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--p)]"
        >
          닫기
        </button>
      </header>

      {!rung.hasCard ? (
        <p className="mt-4 break-keep font-body text-[14px] text-[var(--t2)]">이 칸의 단계 정의는 아직 없습니다.</p>
      ) : (
        <>
          <h4 className="mt-4 font-display text-[13px] font-[700] text-[var(--t1)]">할 수 있는 것</h4>
          {canDoIsEmpty(rung.canDo) ? (
            <p className="mt-1 font-body text-[13px] text-[var(--t2)]">준비 중</p>
          ) : rung.canDo.kind === 'list' ? (
            <ul className="mt-1 list-disc space-y-1 pl-5 font-body text-[14px] text-[var(--t1)]">
              {rung.canDo.items.map((t) => (
                <li key={t} className="break-keep">{t}</li>
              ))}
            </ul>
          ) : (
            <dl className="mt-1 space-y-2">
              {rung.canDo.areas.map((a) => (
                <div key={a.area}>
                  <dt className="font-display text-[12px] font-[600] text-[var(--t2)]">{a.label}</dt>
                  <dd>
                    <ul className="list-disc pl-5 font-body text-[14px] text-[var(--t1)]">
                      {a.items.map((t) => (
                        <li key={t} className="break-keep">{t}</li>
                      ))}
                    </ul>
                  </dd>
                </div>
              ))}
            </dl>
          )}

          <h4 className="mt-4 font-display text-[13px] font-[700] text-[var(--t1)]">졸업 기준</h4>
          {rung.graduation.criteria.length === 0 && rung.graduation.wordTarget === null ? (
            <p className="mt-1 font-body text-[13px] text-[var(--t2)]">준비 중</p>
          ) : (
            <ul className="mt-1 list-disc space-y-1 pl-5 font-body text-[14px] text-[var(--t1)]">
              {rung.graduation.criteria.map((t) => (
                <li key={t} className="break-keep">{t}</li>
              ))}
              {rung.graduation.wordTarget !== null && <li>아는 낱말 {fmt(rung.graduation.wordTarget)}개</li>}
            </ul>
          )}
        </>
      )}

      <h4 className="mt-4 font-display text-[13px] font-[700] text-[var(--t1)]">한국 학습자의 경로</h4>
      <dl className="mt-1 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 font-body text-[14px]">
        <dt className="text-[var(--t2)]">기본 경로</dt>
        <dd className="break-keep text-[var(--t1)]">
          {rung.lines.reality ?? '—'}
          {provisional && rung.lines.reality ? <span className="ml-1 text-[12px] text-[var(--t2)]">(잠정)</span> : null}
        </dd>
        <dt className="text-[var(--t2)]">영어유치원 경로</dt>
        <dd className="break-keep text-[var(--t1)]">
          {rung.lines.advanced ?? '—'}
          {provisional && rung.lines.advanced ? <span className="ml-1 text-[12px] text-[var(--t2)]">(잠정)</span> : null}
        </dd>
        <dt className="text-[var(--t2)]">시험 요구선</dt>
        <dd className="break-keep text-[var(--t1)]">{rung.lines.exam ?? '—'}</dd>
      </dl>

      <h4 className="mt-4 font-display text-[13px] font-[700] text-[var(--t1)]">
        지금 준비된 자료 <span className="font-[500] text-[var(--t2)]">· {supplyAvailable ? READINESS_LABEL[rung.readiness] : '준비 중'}</span>
      </h4>
      {supplyAvailable && rung.supply ? (
        <ul className="mt-1 grid grid-cols-2 gap-x-4 gap-y-1 font-body text-[14px] sm:grid-cols-3">
          {SUPPLY_ASSETS.map((a) => (
            <li key={a} className="flex justify-between gap-2">
              <span className="text-[var(--t2)]">{ASSET_LABEL[a]}</span>
              <span className="font-mono text-[var(--t1)]">{fmt(rung.supply![a].published)}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-1 font-body text-[13px] text-[var(--t2)]">집계 준비 중</p>
      )}
      {rung.sample && (
        <p className="mt-3 break-keep font-body text-[13px] text-[var(--t2)]">
          이 칸에서 읽히는 책 하나 · <span className="font-serif text-[var(--t1)]">{rung.sample}</span>
        </p>
      )}
    </section>
  )
}
