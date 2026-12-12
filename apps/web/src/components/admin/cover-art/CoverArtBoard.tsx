// apps/web/src/components/admin/cover-art/CoverArtBoard.tsx
//
// **표지 그림 판 화면** — 구간 → 브랜드 → 묶음 → 물건 격자 · 주문 · 고르기 · 일꾼 상태.
// (COVER-IMAGE-WORKORDER 7절)
//
// 이 화면이 답할 셋: **표지가 없는 물건이 몇인가 · 지금 무엇이 그려지는 중인가 · 내가 골라야 할 것이 무엇인가.**
//
// ⚠️ 대상 종류는 props(`view.targetKind`)로 연다 — 교재 권(`/admin/csat/covers`)과 도서(팀원 F)가 같은 컴포넌트를 쓴다.
//   교재 권은 칸마다 `coverSpec`(코드 신원 층)이 있어 **실제 표지**로 보이고, 없는 대상은 그림 판만 보인다.
// ⚠️ 표지 모양은 여기서 정하지 않는다 — `coverSvg` 가 정본이다. 그림 판은 `artPlate` 로 넘긴다. 합성기가 그림을
//   싣지 않는 경우(준비 중 권 · 기존 시리즈 경로 — 출력에 그림 URL 이 없으면)와 신원 층이 없는 대상만 윗면에 얹어 보인다.
// ⚠️ 쓰기는 부모가 내린 액션으로만 한다 — 화면이 직접 import 하면 렌더 테스트가 인증 경로를 끌고 온다.

'use client'

import { useMemo, useState, useTransition } from 'react'

import { coverSvg, type CoverSpec } from '@vocaflow/library-pipeline/textbook-cover'

import {
  COVER_STATE_KO,
  COVER_STATE_ORDER,
  type CoverActionResult,
  type CoverCellState,
  type CoverOrderRequest,
} from '@/lib/csat/cover-art-model'
import type { CoverBoardView, CoverCellView, CoverSeriesView } from '@/lib/csat/cover-art-view'

/** KST 시각 — 로캘 API 를 안 쓴다(서버·브라우저 하이드레이션 갈림, SeriesShelf 와 같은 이유). */
function kst(iso: string): string {
  const t = Date.parse(iso)
  if (Number.isNaN(t)) return '—'
  const k = new Date(t + 9 * 3600_000)
  const p = (n: number) => String(n).padStart(2, '0')
  return `${p(k.getUTCMonth() + 1)}-${p(k.getUTCDate())} ${p(k.getUTCHours())}:${p(k.getUTCMinutes())} KST`
}

const FOCUS =
  'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--p)]'
const BTN = `inline-flex min-h-[44px] items-center justify-center rounded-[var(--r-sm)] border border-[var(--bd)] px-3 text-[13px] font-[600] text-[var(--t1)] hover:bg-[var(--bg2)] disabled:opacity-50 ${FOCUS}`

/** 실제 표지 — 코드 신원 층 + 그림 판. 신원 층이 없는 대상(도서 등)은 그림만. */
export function CoverWithArt({
  spec,
  artUrl,
  needsScrim = false,
  width,
  label,
}: {
  spec: CoverSpec | null
  artUrl: string | null
  /** 검사가 잡은 대비 미달 — 글자 자리에 종이색 판(`artPlate.needsScrim`). */
  needsScrim?: boolean
  width: number
  label?: string
}) {
  const svg = useMemo(() => {
    if (!spec) return null
    // 합성기(팀원 D · `CoverSpec.artPlate`)가 그림 판을 신원 층 아래에 깐다 — 조판·매대와 같은 함수.
    return coverSvg(artUrl ? { ...spec, artPlate: { url: artUrl, needsScrim } } : spec, width)
  }, [spec, artUrl, needsScrim, width])
  const overlay = artUrl != null && (svg == null || !svg.includes(artUrl))
  return (
    <span
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className="relative inline-block shrink-0 overflow-hidden rounded-[var(--r-sm)] bg-[var(--bg2)]"
      style={{ width, aspectRatio: '5 / 7' }}
    >
      {svg && <span className="block" dangerouslySetInnerHTML={{ __html: svg }} />}
      {overlay && (
        // eslint-disable-next-line @next/next/no-img-element -- 공개 버킷 원본을 그대로 본다(최적화 경로를 거치면 검사한 파일과 달라진다)
        <img
          src={artUrl!}
          alt=""
          className={`absolute left-0 top-0 w-full object-cover ${svg ? 'h-[46%]' : 'h-full'}`}
        />
      )}
    </span>
  )
}

function StateTag({ state }: { state: CoverCellState }) {
  const k = COVER_STATE_KO[state]
  return (
    <span className="inline-flex items-center gap-1 text-[11px] font-[600]" style={{ color: k.color }}>
      <span aria-hidden>{k.mark}</span>
      <span>{k.label}</span>
    </span>
  )
}

export interface CoverArtBoardProps {
  view: CoverBoardView
  /** 묶음 이름(교재 「브랜드」 · 도서 「서가」). */
  groupNoun?: string
  onOrder: (req: CoverOrderRequest) => Promise<CoverActionResult>
  onPick: (candidateId: string) => Promise<CoverActionResult>
  help?: React.ReactNode
}

export function CoverArtBoard({ view, groupNoun = '브랜드', onOrder, onPick, help }: CoverArtBoardProps) {
  const [pickedKey, setPickedKey] = useState<string | null>(null)
  const [openGrammar, setOpenGrammar] = useState<string | null>(null)
  const [msg, setMsg] = useState<CoverActionResult | null>(null)
  const [pending, start] = useTransition()

  const allSeries = useMemo(() => view.groups.flatMap((g) => g.brands.flatMap((b) => b.items)), [view.groups])
  const selected = useMemo(() => {
    for (const s of allSeries) {
      const c = s.cells.find((x) => x.targetKey === pickedKey)
      if (c) return { series: s, cell: c }
    }
    return null
  }, [allSeries, pickedKey])

  const run = (f: () => Promise<CoverActionResult>) =>
    start(async () => {
      setMsg(await f())
    })
  const disabled = !view.ready || pending

  const missing = view.counts.none + view.counts.rejected
  const drawing = view.counts.queued + view.counts.drawing
  const toPick = view.counts.awaiting_pick + view.counts.applied_provisional

  return (
    <div className="flex flex-col gap-5">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h2 className="text-[18px] font-[700] text-[var(--t1)]">표지</h2>
          <p className="max-w-[60ch] break-keep text-[13px] text-[var(--t2)]">
            그림은 Codex 가, 글자는 코드가 얹는다. 그림이 없거나 탈락해도 코드 표지가 그대로 나간다.
          </p>
        </div>
        {help}
      </header>

      {!view.ready && (
        <p role="status" className="rounded-[var(--r-sm)] border border-dashed border-[var(--bd)] bg-[var(--bg2)] px-3 py-2 text-[13px] text-[var(--t1)] break-keep">
          {view.notReady}
        </p>
      )}

      {/* 세 질문 — 수치는 대장 실측. 표가 없으면 「못 잼」. */}
      <section aria-label="표지 현황" className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        {[
          { k: '표지 없음', v: missing, sub: `전체 ${view.total}권 중 · 보류 ${view.counts.held}권 제외` },
          { k: '그리는 중', v: drawing, sub: `대기 ${view.counts.queued} · 그리는 중 ${view.counts.drawing}` },
          { k: '내가 고를 것', v: toPick, sub: `고르기 대기 ${view.counts.awaiting_pick} · 임시 적용 ${view.counts.applied_provisional}` },
        ].map((x) => (
          <div key={x.k} className="rounded-[var(--r-sm)] border border-[var(--bd)] px-3 py-2">
            <div className="text-[12px] text-[var(--t2)]">{x.k}</div>
            <div className="font-mono text-[24px] font-[700] tabular-nums text-[var(--t1)]">{view.ready ? x.v : '?'}</div>
            <div className="text-[11px] text-[var(--t3)] break-keep">{view.ready ? x.sub : '못 잼 — 대장 없음'}</div>
          </div>
        ))}
      </section>

      {/* 일꾼 */}
      <section aria-label="일꾼" className="flex flex-col gap-2 rounded-[var(--r-sm)] border border-[var(--bd)] px-3 py-2">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px] text-[var(--t2)]">
          <span className="font-[600] text-[var(--t1)]">일꾼</span>
          {view.workers.length === 0 && <span>{view.ready ? '박동 기록 없음 — 일꾼이 떠 있지 않다' : '—'}</span>}
          {view.workers.map((w) => (
            <span key={w.id} className="inline-flex items-center gap-1">
              <span aria-hidden style={{ color: w.alive ? '#2E7D5A' : '#9C3A30' }}>{w.alive ? '●' : '○'}</span>
              <span className="font-mono">{w.id}</span>
              <span>{w.alive ? '살아 있음' : '멈춘 듯'} · 마지막 박동 {kst(w.heartbeatAt)} · {w.state}</span>
            </span>
          ))}
          <span>오늘 그린 장 <b className="font-mono tabular-nums text-[var(--t1)]">{view.ready ? view.drawnToday : '?'}</b></span>
        </div>
        {view.failures.length > 0 && (
          <ul className="flex flex-col gap-0.5 text-[11.5px] text-[#9C3A30]">
            {view.failures.map((f) => (
              <li key={f.targetKey + f.error} className="break-keep">
                <span aria-hidden>✕ </span>
                <span className="font-mono">{f.targetKey}</span> · 시도 {f.attempts} · {f.error}
              </li>
            ))}
          </ul>
        )}
        {view.loadError && <p className="text-[11.5px] text-[#9C3A30]">후보를 못 읽었다: {view.loadError}</p>}
      </section>

      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className={BTN} disabled={disabled} onClick={() => run(() => onOrder({ scope: 'missing' }))}>
          표지 없는 것 전부 그리기
        </button>
        <ul className="flex flex-wrap gap-x-3 gap-y-1 text-[11px]" aria-label="칸 기호">
          {COVER_STATE_ORDER.map((s) => (
            <li key={s}>
              <StateTag state={s} /> <span className="font-mono text-[var(--t3)]">{view.counts[s]}</span>
            </li>
          ))}
        </ul>
      </div>
      {msg && (
        <p role="status" className="text-[13px] break-keep" style={{ color: msg.ok ? '#2E7D5A' : '#9C3A30' }}>
          {msg.says}
        </p>
      )}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
        <div className="flex flex-col gap-6">
          {view.groups.map((g) => (
            <section key={g.level} aria-label={g.level} className="flex flex-col gap-3">
              <h3 className="text-[14px] font-[700] text-[var(--t1)]">{g.level}</h3>
              {g.brands.map((b) => {
                const meta = view.brandMeta[b.brand.id]
                const open = openGrammar === b.brand.id
                return (
                  <div key={b.brand.id} className="flex flex-col gap-2 border-l-2 border-[var(--bd)] pl-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[13px] font-[700] text-[var(--t1)]">{b.brand.name}</span>
                      <span className="text-[12px] text-[var(--t3)]">{b.brand.nameKo}</span>
                      <button
                        type="button"
                        className={BTN}
                        aria-expanded={open}
                        onClick={() => setOpenGrammar(open ? null : b.brand.id)}
                      >
                        {`${groupNoun} 문법`}
                      </button>
                      <button
                        type="button"
                        className={BTN}
                        disabled={disabled || !meta || meta.affected === 0}
                        onClick={() => run(() => onOrder({ scope: 'brand', brandId: b.brand.id }))}
                      >
                        {`이 ${groupNoun} 전 권 그리기`}
                      </button>
                    </div>
                    {open && meta && (
                      <div className="flex flex-col gap-1 rounded-[var(--r-sm)] bg-[var(--bg2)] px-3 py-2 text-[12px] text-[var(--t1)]">
                        <p className="font-[600] break-keep">
                          고치면 영향 {meta.affected}권 — 그림이 붙었거나 진행 중인 {meta.inFlight}권이 「다시 그릴 것」이 된다
                          {meta.stale > 0 ? ` (지금 이미 낡은 브리프 ${meta.stale}권)` : ''}.
                        </p>
                        <pre className="whitespace-pre-wrap font-mono text-[11.5px] text-[var(--t2)]">{meta.grammar}</pre>
                        <p className="text-[11px] text-[var(--t3)] break-keep">
                          고치는 곳: 브랜드 정본의 그림 문법(코드) 한 곳 — 브리프 해시가 바뀌어 그 {groupNoun} 권이 이 화면에 다시 뜬다.
                        </p>
                      </div>
                    )}
                    {b.items.map((s) => (
                      <SeriesRowView key={s.id} s={s} pickedKey={pickedKey} onPick={setPickedKey} />
                    ))}
                  </div>
                )
              })}
            </section>
          ))}
        </div>

        <aside aria-label="고르기" className="lg:sticky lg:top-4 lg:self-start">
          {selected ? (
            <PickPanel
              series={selected.series}
              cell={selected.cell}
              sameBrand={allSeries.filter((s) => s.brandId === selected.series.brandId)}
              disabled={disabled}
              onRedraw={() => run(() => onOrder({ scope: 'one', targetKey: selected.cell.targetKey }))}
              onPick={(id) => run(() => onPick(id))}
            />
          ) : (
            <p className="rounded-[var(--r-sm)] border border-dashed border-[var(--bd)] px-3 py-6 text-center text-[13px] text-[var(--t2)] break-keep">
              격자에서 권을 하나 누르면 후보를 실제 표지로 나란히 본다.
            </p>
          )}
        </aside>
      </div>
    </div>
  )
}

function SeriesRowView({
  s,
  pickedKey,
  onPick,
}: {
  s: CoverSeriesView
  pickedKey: string | null
  onPick: (k: string) => void
}) {
  return (
    <div className="flex flex-col gap-1">
      <span className="text-[12px] font-[600] text-[var(--t2)]">{s.name}</span>
      <div className="flex flex-wrap gap-2">
        {s.cells.map((c) => {
          const on = c.targetKey === pickedKey
          return (
            <button
              key={c.targetKey}
              type="button"
              aria-pressed={on}
              onClick={() => onPick(c.targetKey)}
              title={`${c.title} — ${COVER_STATE_KO[c.state].label}${c.holdReason ? ` (${c.holdReason})` : ''}`}
              className={`flex min-h-[44px] flex-col items-center gap-1 rounded-[var(--r-sm)] border p-1 ${FOCUS} ${
                on ? 'border-[var(--p)] bg-[color-mix(in_srgb,var(--p)_10%,transparent)]' : 'border-[var(--bd)] hover:bg-[var(--bg2)]'
              }`}
            >
              <CoverWithArt spec={c.coverSpec} artUrl={c.appliedUrl} needsScrim={c.appliedNeedsScrim} width={44} />
              <span className="font-mono text-[10.5px] text-[var(--t1)]">{c.label}</span>
              <StateTag state={c.state} />
              {c.briefStale && <span className="text-[10px] text-[#B5803A]">브리프 낡음</span>}
            </button>
          )
        })}
      </div>
    </div>
  )
}

function PickPanel({
  series,
  cell,
  sameBrand,
  disabled,
  onRedraw,
  onPick,
}: {
  series: CoverSeriesView
  cell: CoverCellView
  sameBrand: CoverSeriesView[]
  disabled: boolean
  onRedraw: () => void
  onPick: (candidateId: string) => void
}) {
  const [showBrief, setShowBrief] = useState(false)
  const neighbours = sameBrand
    .flatMap((s) => s.cells)
    .filter((c) => c.appliedUrl && c.targetKey !== cell.targetKey)
    .slice(0, 8)
  const held = cell.state === 'held'
  return (
    <div className="flex flex-col gap-3 rounded-[var(--r-sm)] border border-[var(--bd)] p-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-[14px] font-[700] text-[var(--t1)]">
          {series.name} {cell.label}
        </span>
        <StateTag state={cell.state} />
        {cell.provisional === true && (
          <span className="rounded-[var(--r-sm)] border border-[#B5803A] px-1.5 py-0.5 text-[11px] font-[600] text-[#B5803A]">
            사람이 아직 안 골랐음
          </span>
        )}
      </div>
      {cell.holdReason && <p className="text-[12px] text-[var(--t2)] break-keep">보류 — {cell.holdReason}. 표지 지문이 바뀌므로 개정 결정 전에는 그리지 않는다.</p>}
      {cell.lastError && <p className="text-[12px] text-[#9C3A30] break-keep">마지막 실패: {cell.lastError}</p>}

      {cell.candidates.length === 0 ? (
        <div className="flex items-center gap-3">
          <CoverWithArt spec={cell.coverSpec} artUrl={null} width={120} label={`${cell.title} 코드 표지`} />
          <p className="text-[12px] text-[var(--t2)] break-keep">후보가 아직 없다 — 지금은 코드 표지가 나간다.</p>
        </div>
      ) : (
        <ul className="grid grid-cols-3 gap-2" aria-label="후보">
          {cell.candidates.map((c, i) => (
            <li key={c.id} className="flex flex-col gap-1">
              <CoverWithArt spec={cell.coverSpec} artUrl={c.url} needsScrim={c.needsScrim} width={140} label={`후보 ${i + 1}`} />
              <span className="text-[11px] font-[600]" style={{ color: c.passed === false ? '#9C3A30' : c.passed ? '#2E7D5A' : '#8A8278' }}>
                {c.passed === false ? '✕ 탈락' : c.passed ? '✓ 검사 통과' : '? 검사 전'}
                {c.current ? ' · 지금 붙음' : ''}
              </span>
              <dl className="grid grid-cols-[auto_1fr] gap-x-1 text-[10.5px] text-[var(--t2)]">
                {c.metrics.map(([k, v]) => (
                  <div key={k} className="contents">
                    <dt className="font-mono">{k}</dt>
                    <dd className="font-mono tabular-nums text-[var(--t1)]">{v}</dd>
                  </div>
                ))}
              </dl>
              {c.reasons.map((r) => (
                <p key={r} className="text-[10.5px] text-[#9C3A30] break-keep">{r}</p>
              ))}
              <button
                type="button"
                className={BTN}
                disabled={disabled || held || c.passed === false || (c.current && cell.provisional === false)}
                onClick={() => onPick(c.id)}
              >
                이것으로
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="flex flex-wrap gap-2">
        <button type="button" className={BTN} disabled={disabled || held} onClick={onRedraw}>
          다시 그리기
        </button>
        <button type="button" className={BTN} aria-expanded={showBrief} onClick={() => setShowBrief((v) => !v)}>
          브리프 보기
        </button>
      </div>
      {showBrief && cell.brief && (
        <pre className="whitespace-pre-wrap rounded-[var(--r-sm)] bg-[var(--bg2)] p-2 font-mono text-[11px] text-[var(--t2)]">{cell.brief}</pre>
      )}

      <div className="flex flex-col gap-1">
        <span className="text-[12px] font-[600] text-[var(--t2)]">같은 브랜드에 붙은 표지 — 한 벌로 보이는가</span>
        {neighbours.length === 0 ? (
          <span className="text-[11.5px] text-[var(--t3)]">아직 붙은 권이 없다.</span>
        ) : (
          <div className="flex flex-wrap gap-1.5">
            {neighbours.map((n) => (
              <CoverWithArt key={n.targetKey} spec={n.coverSpec} artUrl={n.appliedUrl} needsScrim={n.appliedNeedsScrim} width={56} label={n.title} />
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
