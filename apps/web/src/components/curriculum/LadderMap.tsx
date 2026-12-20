// apps/web/src/components/curriculum/LadderMap.tsx
// @form: 사다리 — 아래에서 위로 12칸. 칸을 고르면 그 칸의 단계 카드가 옆(좁은 화면에서는 아래)에 열리고,
//        구간 띠가 그 칸이 어느 구간 학습자가 흔히 서는 칸인지 보여 준다.
//
// 공개 지도(/curriculum)·구간 페이지(/for/*, compact)·대문 정지 장면(still)·어드민이 같이 쓴다.
// 수치는 서버 로더(`lib/curriculum/load.ts`)가 준 DB 실측만 그린다. 공급을 못 읽었으면 「자료 수를 못 읽었어요」(6막 3차 #16).
// 4차 판정(§0-4): 구간은 상한이 아니다 — 띠는 흔히 서는 칸만 칠하고 띠 밖 칸에는 아무 말도 붙이지 않는다.
// 「초안」은 공개 화면에서 칸마다 붙이지 않고 지도 아래 한 줄로 모은다(어드민은 칸별 유지).
// 단계 카드 첫 화면 = 그 칸 글 한 토막(아는 낱말 표시) · 준비된 자료 막대 · 경로 두 줄. 영역별 할 수 있는 것은 단추 뒤.

'use client'

import Link from 'next/link'
import { useState, type CSSProperties } from 'react'

import { track } from '@/lib/analytics/client'
import { BANDS, isTypical, type BandSlug } from '@/lib/curriculum/bands'
import type { RungExcerpt } from '@/lib/curriculum/excerpt'
import type { RungView } from '@/lib/curriculum/load'
import { canDoIsEmpty, PUBLIC_READINESS_LABEL, PUBLIC_SUPPLY_UNKNOWN, type Readiness } from '@/lib/curriculum/readiness'

const READINESS_MARK: Record<Readiness, string> = { open: '●', partial: '◐', pending: '○' }

export interface LadderMapProps {
  rungs: RungView[]
  supplyAvailable: boolean
  /** full = 지도 · compact = 구간 페이지 · still = 정지 장면(누를 수 없음) */
  mode?: 'full' | 'compact' | 'still'
  focusBand?: BandSlug | null
  /** 보일 칸 범위(포함) — 구간 페이지는 그 구간 근처 칸만 */
  visible?: { min: number; max: number } | null
  excerpts?: RungExcerpt[]
  my?: { level: number | null; passed: number[] } | null
  from?: 'map' | 'band' | 'admin'
}

function fmt(n: number): string {
  return n.toLocaleString('ko-KR')
}

export function LadderMap({
  rungs,
  supplyAvailable,
  mode = 'full',
  focusBand = null,
  visible = null,
  excerpts = [],
  my = null,
  from = 'map',
}: LadderMapProps) {
  const [open, setOpen] = useState<number | null>(() =>
    from === 'map' && mode === 'full' && !visible ? my?.level ?? null : null,
  )
  const focus = focusBand ? BANDS.find((b) => b.slug === focusBand) ?? null : null
  const ordered = [...rungs]
    .filter((r) => !visible || (r.level >= visible.min && r.level <= visible.max))
    .sort((a, b) => b.level - a.level)
  const selected = open === null ? null : rungs.find((r) => r.level === open) ?? null
  const interactive = mode !== 'still'
  const bands = focus && mode === 'compact' ? [focus] : BANDS
  const perRungDraft = from === 'admin'
  const anyDraft = rungs.some((r) => r.isDraft)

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
        <ol aria-label="칸 사다리 — 위가 높은 칸" className="flex flex-col gap-1">
          {ordered.map((r) => {
            const mine = my?.level === r.level
            const passed = my?.passed.includes(r.level) ?? false
            const label = r.capability ?? `V${r.level} 칸`
            const typicalFor = bands.filter((b) => isTypical(b, r.level))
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
                    {perRungDraft && r.isDraft && (
                      <span className="ml-2 rounded-full border border-[var(--bd)] px-1.5 py-0.5 align-middle font-display text-[10px] font-[600] text-[var(--t2)]">
                        초안
                      </span>
                    )}
                  </span>
                  <span className="block font-body text-[12px] text-[var(--t2)]">
                    {supplyAvailable ? (
                      <>
                        <span aria-hidden="true">{READINESS_MARK[r.readiness]} </span>
                        {r.level === 0 && r.readiness === 'pending' ? '아직 자료 없음' : PUBLIC_READINESS_LABEL[r.readiness]}
                      </>
                    ) : (
                      PUBLIC_SUPPLY_UNKNOWN
                    )}
                    {passed && !mine ? ' · 지나온 칸' : ''}
                  </span>
                </span>
                {mine && (
                  <span
                    className="vf-pop inline-flex shrink-0 items-center gap-1 rounded-full bg-[var(--p)] px-2 py-0.5 font-display text-[11px] font-[700] text-[var(--on-p)]"
                    // 사다리가 다 오른 뒤(가장 높은 칸 + 한 박자) 찍힌다 — 결론은 마지막에.
                    style={{ '--pop-delay': `${ordered.length * 40 + 280}ms` } as CSSProperties}
                  >
                    <span aria-hidden="true">●</span> 내 칸
                  </span>
                )}
                <span className="flex shrink-0 gap-1" aria-hidden="true">
                  {bands.map((b) => (
                    <span key={b.slug} className={`h-9 w-7 shrink-0 rounded-[6px] sm:w-9 ${isTypical(b, r.level) ? 'bg-[var(--ju)]' : 'bg-[var(--bg2)]'}`} />
                  ))}
                </span>
                {typicalFor.length > 0 && (
                  <span className="sr-only">{typicalFor.map((b) => b.label).join('·')} 학습자가 흔히 서는 칸</span>
                )}
              </>
            )
            return (
              // 내용 모션 — 사다리는 아래에서 오른다: 낮은 칸이 먼저 올라온다(`--rise-delay` = 칸 번호 × 40ms).
              <li
                key={r.level}
                className="vf-rise"
                style={{ '--rise-delay': `${(r.level - (ordered[ordered.length - 1]?.level ?? 0)) * 40}ms`, '--rise-y': '10px' } as CSSProperties}
              >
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
          진한 칸은 그 구간 학습자가 흔히 서는 칸입니다. 구간은 상한이 아니에요 — 내 칸은 띠 밖에도 찍힙니다.
        </p>
        {!perRungDraft && anyDraft && (
          <p className="mt-1 break-keep font-body text-[12px] text-[var(--t2)]">
            V0~V5 기준선은 거꾸로 셈한 잠정값입니다 —{' '}
            <Link href="/standards" className="inline-flex min-h-[44px] items-center underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--p)]">
              기준과 실측
            </Link>
          </p>
        )}
      </div>

      {interactive && selected && (
        <StepCard
          // 칸을 바꾸면 새로 그린다 — 밑줄(새 낱말)이 그 칸 기준으로 다시 그어진다.
          key={selected.level}
          rung={selected}
          supplyAvailable={supplyAvailable}
          excerpt={excerpts.find((e) => e.level === selected.level) ?? null}
          showDraft={perRungDraft}
          onClose={() => setOpen(null)}
        />
      )}
      {interactive && !selected && mode === 'full' && (
        <p className="self-start break-keep rounded-[var(--r-md)] border border-dashed border-[var(--bd)] p-5 font-body text-[14px] text-[var(--t2)]">
          칸을 고르면 그 칸에서 읽히는 글 한 토막과 지금 준비된 자료가 열립니다.
        </p>
      )}
    </div>
  )
}

const BAR_ASSETS = [
  { key: 'book', label: '도서' },
  { key: 'article', label: '글' },
  { key: 'word_set', label: '단어장' },
] as const

function StepCard({
  rung,
  supplyAvailable,
  excerpt,
  showDraft,
  onClose,
}: {
  rung: RungView
  supplyAvailable: boolean
  excerpt: RungExcerpt | null
  showDraft: boolean
  onClose: () => void
}) {
  // 밑줄이 그어지는 차례 — 새 낱말끼리만 센다(토큰 번호를 쓰면 사이 낱말 수만큼 늦어진다).
  const newOrder = new Map<number, number>()
  excerpt?.tokens.forEach((t, i) => {
    if (t.state === 'new') newOrder.set(i, newOrder.size)
  })
  const provisional = rung.level <= 5
  const areas = rung.canDo.kind === 'areas' ? rung.canDo.areas : []
  const [area, setArea] = useState<string | null>(null)
  const activeArea = areas.find((a) => a.area === area) ?? null
  const bars = supplyAvailable && rung.supply ? BAR_ASSETS.map((a) => ({ ...a, n: rung.supply![a.key].published })) : null
  const barMax = bars ? Math.max(1, ...bars.map((b) => b.n)) : 1

  return (
    <section aria-label={`V${rung.level} 단계 카드`} className="self-start rounded-[var(--r-lg,12px)] border border-[var(--bd)] bg-[var(--bg)] p-5">
      <header className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <p className="font-mono text-[12px] font-[700] text-[var(--ju)]">V{rung.level}</p>
          <h3 className="break-keep font-display text-[20px] font-[700] text-[var(--t1)]">
            {rung.capability ?? `V${rung.level} 칸`}
            {showDraft && rung.isDraft && <span className="ml-2 align-middle font-display text-[11px] font-[600] text-[var(--t2)]">초안</span>}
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

      {/* ① 이 칸에서 읽히는 글 한 토막 */}
      <figure className="mt-4 rounded-[var(--r-md)] bg-[var(--bg2)] p-4">
        {excerpt ? (
          <>
            <blockquote lang="en" className="font-serif text-[16px] leading-[1.7] text-[var(--t1)]">
              {/* 내용 모션 — 이 칸에서 아직 모르는 낱말에 밑줄이 차례로 그어진다(`vf-newword`).
                  끝 상태는 지금과 같은 2px 밑줄이라 줄이기에서도 무엇이 새 낱말인지 그대로 보인다. */}
              {excerpt.tokens.map((t, i) =>
                t.state === 'new' ? (
                  <mark
                    key={i}
                    className="vf-newword rounded-[3px] bg-transparent px-0.5 text-[var(--t1)]"
                    style={{ '--i': newOrder.get(i) ?? 0 } as CSSProperties}
                  >
                    {t.text}
                  </mark>
                ) : t.state === 'known' ? (
                  <span key={i} className="text-[var(--t1)]">{t.text}</span>
                ) : (
                  <span key={i} className="text-[var(--t2)]">{t.text}</span>
                ),
              )}
            </blockquote>
            <figcaption className="mt-3 break-keep font-body text-[12px] text-[var(--t2)]">
              {excerpt.knownPct !== null ? (
                <>
                  V{rung.level}에 서면 이 토막 낱말의 <b className="font-mono text-[var(--t1)]">{excerpt.knownPct}%</b>를 압니다 · 밑줄은 아직 새 낱말
                </>
              ) : (
                '낱말 칸을 셀 수 없는 토막입니다'
              )}{' '}
              · <span lang="en">{excerpt.title}</span>
            </figcaption>
          </>
        ) : (
          <p className="break-keep font-body text-[13px] text-[var(--t2)]">이 칸의 예문은 아직 없어요.
            {rung.level === 0 && (
              <Link href="/library/books" className="ml-3 inline-flex min-h-[44px] items-center font-semibold underline underline-offset-4 focus-visible:outline focus-visible:outline-2">
                서재에서 그림책 찾기
              </Link>
            )}
          </p>
        )}
      </figure>

      {/* ② 지금 준비된 자료 */}
      <h4 className="mt-5 font-display text-[13px] font-[700] text-[var(--t1)]">
        지금 준비된 자료 <span className="font-[500] text-[var(--t2)]">· {supplyAvailable ? (rung.level === 0 && rung.readiness === 'pending' ? '아직 자료 없음' : PUBLIC_READINESS_LABEL[rung.readiness]) : PUBLIC_SUPPLY_UNKNOWN}</span>
      </h4>
      {bars ? (
        <ul className="mt-2 space-y-1.5">
          {bars.map((b) => (
            <li key={b.key} className="grid grid-cols-[3rem_minmax(0,1fr)_3.5rem] items-center gap-2 font-body text-[13px]">
              <span className="text-[var(--t2)]">{b.label}</span>
              <span className="h-2.5 rounded-full bg-[var(--bg2)]">
                <span className="block h-full rounded-full bg-[var(--ju)]" style={{ width: `${b.n === 0 ? 0 : Math.max(4, (b.n / barMax) * 100)}%` }} />
              </span>
              <span className="text-right font-mono text-[var(--t1)]">{fmt(b.n)}</span>
            </li>
          ))}
        </ul>
      ) : null}

      {/* ③ 한국 학습자의 경로 두 줄 */}
      <dl className="mt-5 grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1 font-body text-[14px]">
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
      </dl>

      {/* 영역별 할 수 있는 것 — 한 번에 한 영역 */}
      {rung.hasCard && !canDoIsEmpty(rung.canDo) && areas.length > 0 && (
        <div className="mt-5">
          <div role="group" aria-label="영역별 할 수 있는 것" className="flex flex-wrap gap-1.5">
            {areas.map((a) => (
              <button
                key={a.area}
                type="button"
                aria-pressed={area === a.area}
                onClick={() => setArea(area === a.area ? null : a.area)}
                className={`inline-flex min-h-[44px] items-center rounded-full border px-3 font-display text-[13px] font-[600] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--p)] ${
                  area === a.area ? 'border-[var(--ju)] bg-[var(--ju)] text-[var(--on-ju)]' : 'border-[var(--bd)] text-[var(--t1)] hover:bg-[var(--bg2)]'
                }`}
              >
                {a.label}
              </button>
            ))}
          </div>
          {activeArea && (
            <ul className="mt-3 list-disc space-y-1 pl-5 font-body text-[14px] text-[var(--t1)]">
              {activeArea.items.map((t) => (
                <li key={t} className="break-keep">{t}</li>
              ))}
            </ul>
          )}
        </div>
      )}
      {rung.hasCard && rung.canDo.kind === 'list' && !canDoIsEmpty(rung.canDo) && (
        <details className="mt-5">
          <summary className="inline-flex min-h-[44px] cursor-pointer items-center font-display text-[13px] font-[600] text-[var(--t1)]">할 수 있는 것</summary>
          <ul className="mt-1 list-disc space-y-1 pl-5 font-body text-[14px] text-[var(--t1)]">
            {rung.canDo.items.map((t) => (
              <li key={t} className="break-keep">{t}</li>
            ))}
          </ul>
        </details>
      )}
    </section>
  )
}
