// apps/web/src/app/admin/csat/sources/slots/page.tsx
//
// 원천 자리표(읽기 전용 · 작업 S). 「자리」 = 학년 띠 × 공장 유형마다 보유/필요와 판정, 칸을 누르면 그 자리 글 목록.
// 「원천」 = 원천별 수율 + 정책 값(임시 규칙 policy.ts). 데이터는 admin_source_* RPC — 오류는 0 으로 삼키지 않고 화면에 낸다.

import { readFile } from 'node:fs/promises'
import path from 'node:path'

import Link from 'next/link'
import { Fragment } from 'react'

import { AdminScreenHelp } from '@/components/admin/AdminScreenHelp'
import { requireAdmin } from '@/lib/auth/require-admin'
import { FACTORY_TYPE } from '@/lib/csat/map/v5/bank'
import {
  ANY_PASSAGE_TYPES, isSlotBand, isSlotType, SLOT_BAND_LABEL, SLOT_BANDS, SLOT_TYPES, SLOT_VERDICT_LABEL, SOURCE_POLICY_LABEL, slotTypeLabel,
  type SlotVerdict,
} from '@/lib/factory/source-slots/definition'
import type { ReuseMode } from '@/lib/factory/source-slots/demand'
import { DEMAND_SOURCES, type DemandSource } from '@/lib/factory/source-slots/demand-sources'
import { sourcePolicyOf } from '@/lib/factory/source-slots/policy'
import {
  applyPlans, buildSlotGrid, groupYieldRows, neighborReason, plainLedgerHeadline, shortByVerdict, SOURCE_GROUP_LABEL, demandPlanUnset, parseDemand, parsePlanView, parseReuseRule, parseSlotSelection, planStatusOf,
  DEFAULT_STOP_PCT, DEFAULT_STOP_ROUNDS, defaultOrderCount, openOrdersBySlot, writtenBySlot, orderDone, orderKindFor, orderResultText, ORDER_STATUS_LABEL, READ_ORDER_STOP_RULE, bandMixBySource, rankReadSources,
  slotKey, summarizeGaps, summarizeOrders, summarizeUnjudged, type PlanView, type SlotOrderRow,
  type DemandPlanRow, type DemandSelection, type LedgerGapRow, type SlotCountRow, type SlotFitRow,
} from '@/lib/factory/source-slots/view'
import { genreBaseline, genreTotals, sharesText, type GenreRow } from '@/lib/factory/source-slots/genre'
import { DEMAND_SLACK, demandGrid, demandTerm, EDITIONS_DEFAULT, isMissingRpc, PLAN_STATUS_LABEL, planStatus, type RoutePassRow, type RouteTypedRow } from '@/lib/factory/source-slots/demand-tab'
import { countsText, originKinds, originLabel, type OriginKindRow } from '@/lib/factory/source-slots/origins'
import { baselineRatios, BUNDLE_CONFUSION_SAMPLE, BUNDLE_LABEL, genreCell, genreCountsBySlot, type GenreCell } from '@/lib/factory/source-slots/genre-shortfall'
import { writeTotal, yieldTable, type WriteYieldInput } from '@/lib/factory/source-slots/write-yield'
import { createAdminClient } from '@/lib/supabase/admin'

import { createSlotOrderAction, saveDemandPlanAction, saveReuseRuleAction } from './actions'
import s from './slots.module.css'

export const dynamic = 'force-dynamic'

const TABS = { demand: '수요', slots: '자리', sources: '원천', orders: '주문', genre: '갈래 기준' } as const
type Tab = keyof typeof TABS

interface SpanRow {
  span_id: string; article_id: string; title: string | null; source: string | null; band_fit: string | null
  as_type: string | null; level: string | null; quality: number | null; word_count: number | null
  used: boolean | null; exclude_reason: string | null
}
/** admin_source_span_fits(p_band, p_type) 한 행 — 표시 없는 구간은 행이 없다 */
interface SpanFitRow { span_id: string; fit: string | null; reason: string | null }
const FIT_LABEL: Record<string, string> = { yes: '적합', no: '부적합', unsure: '애매' }

interface YieldRow {
  source: string; articles: number; judged: number; in_band: number; below: number; not_used: number
  unjudged: number; exclude_reasons: Record<string, number> | null
}

type Db = Awaited<ReturnType<typeof createAdminClient>>
type Rpc<T> = { data: T[]; error: string | null }
type RpcFn = (f: string, a?: Record<string, unknown>) => Promise<{ data: unknown; error: { message: string } | null }>

// 계약 RPC 는 생성 타입에 아직 없을 수 있다 — 이름으로 부르고 결과 모양을 확인한다.
async function call<T>(db: Db, fn: string, args?: Record<string, unknown>): Promise<Rpc<T>> {
  const rpc = (db.rpc as unknown as RpcFn).bind(db)
  const { data, error } = await rpc(fn, args)
  if (error) return { data: [], error: `${fn}: ${error.message}` }
  if (!Array.isArray(data)) return { data: [], error: `${fn}: 결과가 표가 아닙니다` }
  return { data: data as T[], error: null }
}

const VERDICT_CLASS: Record<SlotVerdict, string> = {
  enough: s.vEnough, read: s.vRead, write: s.vWrite, neighbor: s.vNeighbor, out: s.vOut,
}

type SP = Record<string, string | string[] | undefined>
const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)
const planUnset = (d: DemandSource) => d.kind !== 'map' && demandPlanUnset(d)

/** 주소 조립 — 탭 · 수요원 · 자리를 함께 남긴다(하나를 바꿔도 나머지는 유지). */
function slotsHref(p: { tab?: Tab; demand?: DemandSelection; plan?: PlanView; band?: string; type?: string; view?: 'genre' | null }): string {
  const q = new URLSearchParams()
  if (p.tab === 'sources' || p.tab === 'orders' || p.tab === 'genre' || p.tab === 'demand') q.set('tab', p.tab)
  if (p.demand && p.demand !== 'all') q.set('demand', p.demand)
  if (p.plan === 'proposed') q.set('plan', 'proposed')
  if (p.view === 'genre') q.set('view', 'genre')
  if (p.band && p.type) { q.set('band', p.band); q.set('type', p.type) }
  const qs = q.toString()
  return `/admin/csat/sources/slots${qs ? `?${qs}` : ''}`
}

export default async function SourceSlotsPage({ searchParams = {} }: { searchParams?: SP }) {
  await requireAdmin('/admin/csat/sources/slots')
  const tabRaw = first(searchParams.tab)
  const tab: Tab = tabRaw === 'sources' || tabRaw === 'orders' || tabRaw === 'genre' || tabRaw === 'demand' ? tabRaw : 'slots'
  const demand = parseDemand(searchParams.demand, DEMAND_SOURCES)
  const db = createAdminClient()
  const planView = parsePlanView(searchParams.plan)
  const [plans, settings] = await Promise.all([
    call<DemandPlanRow>(db, 'admin_source_demand_plans_v2'),
    call<{ key: string; value: unknown; updated_at: string | null }>(db, 'admin_source_slot_settings'),
  ])
  const sources = applyPlans(DEMAND_SOURCES, plans.data, planView)
  const unsetNames = sources.filter((d) => planUnset(d)).map((d) => d.name)
  const reuse = parseReuseRule(settings.data.find((r) => r.key === 'reuse_rule')?.value)
  const reuseError = first(searchParams.reuseError)
  const chosen = demand === 'all' ? null : sources.find((d) => d.id === demand) ?? null
  const plan = chosen ? plans.data.find((p) => p.demand_id === chosen.id) ?? null : null
  const planError = first(searchParams.planError)
  const planSaved = first(searchParams.planSaved) === '1'

  return (
    <div className={s.root}>
      <header className={s.header}>
        <div>
          <h2>원천 자리표</h2>
          <p className={s.sub}>학년 띠 × 문항 유형마다 교재를 세울 글이 있는지 — 읽기 전용</p>
        </div>
        <AdminScreenHelp screen="csat-source-slots" tab={TABS[tab]} />
      </header>
      <nav className={s.tabs} aria-label="자리표 보기">
        {(Object.keys(TABS) as Tab[]).map((t) => (
          <Link key={t} href={slotsHref({ tab: t, demand, plan: planView })}
            className={s.tab} aria-current={t === tab ? 'page' : undefined}>{TABS[t]}</Link>
        ))}
      </nav>
      <nav className={s.demand} aria-label="수요원">
        <span className={s.demandLabel}>수요원</span>
        {[{ id: 'all', name: '전체', unset: false }, ...sources.map((d) => ({ id: d.id, name: d.name, unset: planUnset(d) }))].map((d) => (
          <Link key={d.id} href={slotsHref({ tab, demand: d.id, plan: planView })} className={s.demandChip} aria-current={d.id === demand ? 'true' : undefined}>
            {d.name}{d.unset ? <span className={s.flags}> · 계획 미정</span> : null}
          </Link>
        ))}
      </nav>
      <div className={s.demand} role="group" aria-label="계획 보기 · 겹쳐 쓰기">
        <span className={s.demandLabel}>계획 보기</span>
        {(['confirmed', 'proposed'] as PlanView[]).map((v) => (
          <Link key={v} href={slotsHref({ tab, demand, plan: v })} className={s.demandChip} aria-current={v === planView ? 'true' : undefined}>
            {v === 'confirmed' ? '확정 기준' : '제안 포함'}
          </Link>
        ))}
        <form action={saveReuseRuleAction} className={s.reuseForm}>
          <label className={s.demandLabel}>겹쳐 쓰기
            <select name="mode" defaultValue={reuse.mode} className={s.reuseSelect}>
              <option value="one_open_book">한 글은 한 권에만(필요 = 합)</option>
              <option value="shared">여러 권이 같이 씀(필요 = 최댓값)</option>
            </select>
          </label>
          <input type="hidden" name="back" value={slotsHref({ tab, demand, plan: planView })} />
          <button type="submit" className={s.demandChip}>바꾸기</button>
          {!settings.error && !reuse.known ? <span className={s.flags}>저장된 규칙 없음 — 기본(한 권) 사용</span> : null}
        </form>
      </div>
      {settings.error ? <ErrorBox msg={`${settings.error} — 기본(한 권) 규칙으로 셈`} /> : null}
      {reuseError ? <p role="alert" className={s.error}>{reuseError}</p> : null}
      {plans.error ? <ErrorBox msg={plans.error} /> : null}
      {unsetNames.length ? (
        <p className={s.note}>
          계획 미정 {unsetNames.length} — {unsetNames.join(' · ')}: 필요량에 넣지 않았습니다({planView === 'confirmed' ? '확정된 계획 없음' : '제안 · 확정 계획 없음'}).
        </p>
      ) : null}
      {chosen && chosen.kind !== 'map' ? (
        <form action={saveDemandPlanAction} className={s.planForm} aria-label={`${chosen.name} 계획 값`}>
          <input type="hidden" name="demandId" value={chosen.id} />
          <strong className={s.planTitle}>
            계획 값 — {chosen.name} · {plan ? (planStatusOf(plan) === 'confirmed' ? '확정' : '제안') : '저장 없음'}
          </strong>
          {plan?.evidence ? <p className={s.note}>근거: {plan.evidence}</p> : null}
          <label className={s.planField}>권 수<input name="books" inputMode="numeric" pattern="[0-9]*" defaultValue={plan?.books ?? chosen.books ?? ''} /></label>
          <label className={s.planField}>권당 지문<input name="passagesPerBook" inputMode="numeric" pattern="[0-9]*" defaultValue={plan?.passages_per_book ?? chosen.passagesPerBook ?? ''} /></label>
          <label className={s.planField}>권당 문항<input name="itemsPerBook" inputMode="numeric" pattern="[0-9]*" defaultValue={plan?.items_per_book ?? chosen.itemsPerBook ?? ''} /></label>
          <label className={`${s.planField} ${s.planNote}`}>근거(확정에 필수)<input name="evidence" maxLength={500} defaultValue={plan?.evidence ?? ''} /></label>
          <label className={`${s.planField} ${s.planNote}`}>메모<input name="note" maxLength={500} defaultValue={plan?.note ?? ''} /></label>
          <button type="submit" name="status" value="proposed" className={s.demandChip}>제안으로 저장</button>
          <button type="submit" name="status" value="confirmed" className={s.planSave}>확정</button>
          <p className={s.note}>빈 칸 = 계획 미정(0 으로 세지 않음). 제안값은 「제안 포함」 보기에서만 셈에 들어갑니다.{plan?.updated_at ? ` 마지막 저장 ${plan.updated_at.slice(0, 16).replace('T', ' ')}` : ''}</p>
          {planError ? <p role="alert" className={s.error}>{planError}</p> : planSaved ? <p role="status" className={s.note}>저장했습니다.</p> : null}
        </form>
      ) : null}
      {tab === 'slots' ? <SlotsTab db={db} sp={searchParams} demand={demand} sources={sources} reuse={reuse.mode} planView={planView} />
        : tab === 'demand' ? <DemandTab db={db} demand={demand} sources={sources} plans={plans.data} reuse={reuse.mode} planView={planView} />
        : tab === 'orders' ? <OrdersTab db={db} /> : tab === 'genre' ? <GenreTab db={db} /> : <SourcesTab db={db} />}
    </div>
  )
}

/** 집필량 실측 입력(scripts/source-order/write-yield.input.json) — 저장소 파일을 서버에서 읽는다. 못 읽으면 오류 문자열(통과율 모름으로 셈). */
async function readWriteYield(): Promise<{ data: WriteYieldInput | null; error: string | null }> {
  const f = path.resolve(process.cwd(), '../../scripts/source-order/write-yield.input.json')
  try {
    return { data: JSON.parse(await readFile(f, 'utf8')) as WriteYieldInput, error: null }
  } catch (e) {
    return { data: null, error: `write-yield.input.json: ${e instanceof Error ? e.message : String(e)}` }
  }
}

/** 수요 — 수요원 × 띠 × 유형 필요 지문(설계 §1-3 계산식 그대로) · 수요원마다 제안/확정 · 근거 한 줄. */
async function DemandTab({ db, demand, sources, plans, reuse, planView }: { db: Db; demand: DemandSelection; sources: readonly DemandSource[]; plans: readonly DemandPlanRow[]; reuse: ReuseMode; planView: PlanView }) {
  // 머리 한 줄(02:56) — 「써야 함」 모자람을 권당 글 수(WRITE_YIELD)로 다시 센 총 집필 편수. 자리표 탭과 같은 기본 격자(갈래 차원 없이).
  const [counts, fitCounts, wy] = await Promise.all([
    call<SlotCountRow>(db, 'admin_source_slot_counts'),
    call<SlotFitRow>(db, 'admin_source_slot_fit_counts'),
    readWriteYield(),
  ])
  const slotGrid = counts.error ? null : buildSlotGrid(counts.data, { demand, sources, fits: fitCounts.data, reuse })
  const wt = slotGrid ? writeTotal(slotGrid.cells.values(), wy.data ? yieldTable(wy.data) : []) : null
  const head = (
    <>
      {counts.error ? <ErrorBox msg={`${counts.error} — 「써야 함」 집필 편수를 셈하지 않았습니다`} /> : null}
      {fitCounts.error ? <ErrorBox msg={`${fitCounts.error} — 적합 표시 없이(as_type) 셈`} /> : null}
      {wy.error ? <ErrorBox msg={`${wy.error} — 권당 글 수를 몰라 모든 써서 칸을 「통과율 모름」으로 셈`} /> : null}
      {wt ? (
        <p className={s.note}>
          <strong>써야 함 총 집필 {wt.texts.toLocaleString()}편</strong>
          {' '}— 모자람 {(wt.knownShort + wt.unknownShort + wt.zeroShort).toLocaleString()} 가운데 통과율 아는 {wt.knownCells}칸 {wt.knownShort.toLocaleString()}편 × 권당 글 ÷ 16
          {wt.unknownCells ? ` · 통과율 모름 ${wt.unknownCells}칸 · 모자람 ${wt.unknownShort.toLocaleString()}편(셈 밖)` : ''}
          {wt.zeroCells ? ` · 통과 0 ${wt.zeroCells}칸 · 모자람 ${wt.zeroShort.toLocaleString()}편(지금 길로 못 채움)` : ''}
          <span className={s.flags}> (권당 글 = 16 ÷ 띠 × 예비 거름 × K1 · write-yield.input.json · {planView === 'proposed' ? '제안 포함' : '확정 기준'})</span>
        </p>
      ) : null}
    </>
  )
  // 길별 통과율 — 주문 결과만. 못 읽으면 오류를 보이고 모든 자리를 「아직 모름」으로(어림값으로 메우지 않는다).
  const [routes, typed] = await Promise.all([
    call<RoutePassRow>(db, 'admin_source_route_pass_rates'),
    call<RouteTypedRow>(db, 'admin_source_route_typed'),
  ])
  // 유형 붙음(typed=n/m)은 덧붙이는 정보 — 못 읽으면 셈에서 그 표시만 뺀다(0 으로 메우지 않는다). 함수가 아직 없으면(적용 전) 조용히, 그 밖의 오류는 보인다.
  const g = demandGrid(sources, { reuse, routes: routes.error ? [] : routes.data, typed: typed.error ? [] : typed.data })
  const byKey = new Map(g.cells.map((c) => [`${c.band}:${c.type}`, c]))
  const rowsWithNeed = SLOT_TYPES.filter((t) => SLOT_BANDS.some((b) => (byKey.get(`${b}:${t}`)?.sum ?? 0) > 0))
  return (
    <div className={s.scroll}>
      {head}
      <p className={s.note}>
        <strong>필요 지문 = 필요 문항(Σ수요원 권 × 판 × 권당 지문 × 유형 몫 ÷ 겹쳐 쓰기) ÷ 길별 통과율 × 여유 {DEMAND_SLACK}</strong>
        {' '}— 셈된 자리 합 {g.total.toLocaleString()}편 · 통과율 아직 모름 {g.unknown}자리 · {planView === 'confirmed' ? '확정 계획만' : '제안 포함'} · 겹쳐 쓰기 {reuse === 'shared' ? '여러 권이 같이 씀(최댓값)' : '한 글은 한 권(합)'}
        <span className={s.flags}> (판 {EDITIONS_DEFAULT}: 판 값 없음 · 유형 몫: 값 없어 고르게 나눔 · 길별 통과율: 주문 결과 표에서 · 표본 20 미만은 어림 · 결과 없는 길은 아직 모름)</span>
      </p>
      {routes.error ? <ErrorBox msg={`${routes.error} — 길별 통과율을 못 읽어 필요 지문을 셈하지 않았습니다`} /> : null}
      {typed.error && !isMissingRpc(typed.error, 'admin_source_route_typed') ? <ErrorBox msg={`${typed.error} — 유형 붙음(typed) 수를 못 읽어 셈 줄에서 뺐습니다`} /> : null}
      <table className={s.list}>
        <caption className={s.srOnly}>수요원 계획 상태와 근거</caption>
        <thead><tr><th scope="col">수요원</th><th scope="col">상태</th><th scope="col">고1 주제 한 자리 셈(예)</th><th scope="col">근거</th></tr></thead>
        <tbody>
          {sources.map((d) => {
            const plan = plans.find((p) => p.demand_id === d.id) ?? null
            const st = planStatus(d, plan)
            const shown = st === 'proposed' && planView === 'confirmed' ? '제안(확정 보기에서 셈 밖)' : PLAN_STATUS_LABEL[st]
            return (
              <tr key={d.id}>
                <th scope="row" className="break-keep">{d.name}</th>
                <td>{shown}</td>
                <td className="break-keep">{demandTerm(d, 'hak1', 'topic').text}</td>
                <td className="break-keep">{plan?.evidence ?? d.evidence[0] ?? '—'}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
      <table className={s.list}>
        <caption className={s.srOnly}>띠 × 유형 필요 지문과 계산식</caption>
        <thead><tr><th scope="col">유형</th>{SLOT_BANDS.map((b) => <th key={b} scope="col">{SLOT_BAND_LABEL[b]}</th>)}</tr></thead>
        <tbody>
          {rowsWithNeed.map((t) => (
            <tr key={t}>
              <th scope="row">{slotTypeLabel(t)}</th>
              {SLOT_BANDS.map((b) => {
                const c = byKey.get(`${b}:${t}`)!
                return (
                  <td key={b} className="break-keep">
                    <strong>{c.sum <= 0 ? '—' : c.needed == null ? '아직 모름' : c.needed.toLocaleString()}</strong>
                    {c.sum > 0 ? <span className={s.flags}><br />{c.terms.filter((x) => x.term.base).map((x) => `${sources.find((d) => d.id === x.id)?.name.split(' ')[0] ?? x.id} ${x.term.text}`).join(' + ')}<br />{c.formula}</span> : null}
                    {c.unset.length ? <span className={s.flags}><br />미정 {c.unset.length}곳 빠짐</span> : null}
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>
      {rowsWithNeed.length === 0 ? <p className={s.note}>필요가 셈해지는 자리가 없습니다 — 계획 값을 넣으세요.</p> : null}
    </div>
  )
}

function ErrorBox({ msg }: { msg: string }) {
  return <p role="alert" className={s.error}>불러오기 실패 — {msg}</p>
}

async function SlotsTab({ db, sp, demand, sources, reuse, planView }: {
  db: Db; sp: SP; demand: DemandSelection; sources: readonly DemandSource[]; reuse: ReuseMode; planView: PlanView
}) {
  const [counts, gaps, fitCounts, orders, yieldAll] = await Promise.all([
    call<SlotCountRow>(db, 'admin_source_slot_counts'),
    call<LedgerGapRow>(db, 'admin_source_ledger_gaps'),
    call<SlotFitRow>(db, 'admin_source_slot_fit_counts'),
    call<SlotOrderRow>(db, 'admin_source_slot_orders', { p_status: null }),
    call<{ source: string; articles: number | null; judged: number | null; unjudged: number | null }>(db, 'admin_source_yield'),
  ])
  const sel = parseSlotSelection(sp.band, sp.type)
  // 갈래 차원(?view=genre) — 기출 갈래 비율 × 필요 · 원장 genre 보유(보정 혼동표). 못 읽으면 오류를 보이고 기본 판정으로.
  const view = first(sp.view) === 'genre' ? 'genre' as const : null
  const [genreCounts, genreBase] = view ? await Promise.all([
    call<{ band: string; type: string; genre: string | null; n: number }>(db, 'admin_source_slot_genre_counts'),
    call<GenreRow>(db, 'admin_csat_genre_baseline'),
  ]) : [null, null]
  const genreError = genreCounts?.error ?? genreBase?.error ?? null
  const [spans, spanFits] = sel ? await Promise.all([
    call<SpanRow>(db, 'admin_source_slot_spans', { p_band: sel.band, p_type: sel.type, p_limit: 200 }),
    call<SpanFitRow>(db, 'admin_source_span_fits', { p_band: sel.band, p_type: sel.type }),
  ]) : [null, null]
  const fitBySpan = new Map((spanFits?.data ?? []).map((f) => [f.span_id, f]))
  // 적합 표시를 못 읽으면 표시 없이(as_type 셈) 판정하고 오류를 알린다 — 0 으로 삼키지 않는다.
  const grid = counts.error ? null : buildSlotGrid(counts.data, { demand, sources, fits: fitCounts.data, reuse })
  const gapSum = summarizeGaps(gaps.data)
  const headline = yieldAll.error ? null : plainLedgerHeadline(yieldAll.data)
  const genreCells = new Map<string, GenreCell>()
  if (view && grid && !genreError && genreCounts && genreBase) {
    const bySlot = genreCountsBySlot(genreCounts.data)
    const ratios = baselineRatios(genreBase.data)
    for (const [k, r] of Array.from(grid.cells)) {
      if (r.verdict === 'out') continue
      const kice = FACTORY_TYPE[r.type]
      const byGenre = bySlot.get(ANY_PASSAGE_TYPES.has(r.type) ? `${r.band}:*` : k) ?? {}
      genreCells.set(k, genreCell(r, byGenre, kice ? ratios[kice]?.ratio ?? null : null))
    }
  }
  const shorts = grid ? shortByVerdict(Array.from(grid.cells.values()).map((r) => {
    const g = genreCells.get(slotKey(r.band, r.type))
    return g ? { verdict: g.verdict, needed: r.needed, have: r.needed - g.short } : r
  })) : null
  const selResult = grid && sel ? grid.cells.get(slotKey(sel.band, sel.type)) : undefined
  const openOrders = openOrdersBySlot(orders.data)
  const written = writtenBySlot(orders.data)
  const orderKind = selResult ? orderKindFor(selResult.verdict) : null
  // 읽기 주문의 원천 후보는 원천 탭의 미판정 큰 순 — 읽기 주문을 낼 수 있을 때만 읽는다.
  const yieldRows = orderKind === 'read' ? yieldAll : null
  const bandMix = orderKind === 'read' ? await call<{ source: string | null; exam_band: string | null; band_fit: string | null; n: number | null }>(db, 'admin_source_band_mix') : null
  // 띠 분포를 못 읽으면 오류를 보이고 모든 원천을 「띠 모름」으로(미판정 큰 순) — 0 으로 삼키지 않는다.
  const orderSources = yieldRows && sel ? rankReadSources(yieldRows.data, bandMixBySource(bandMix?.data ?? []), sel.band) : []
  const orderError = first(sp.orderError)
  const orderSaved = first(sp.orderSaved) === '1'

  return (
    <>
      <section className={s.gapLine} aria-label="적재 빠짐">
        {yieldAll.error ? <ErrorBox msg={yieldAll.error} /> : null}
        {headline ? (
          <strong>
            원글 {headline.total.toLocaleString()}편 가운데 판정 끝 {headline.judged.toLocaleString()} · 아직 안 읽음 {headline.unread.toLocaleString()}
            <span className={s.flags}> (원천별은 <Link href={slotsHref({ tab: 'sources' })}>원천 탭</Link>)</span>
          </strong>
        ) : null}
        {gaps.error ? <ErrorBox msg={gaps.error} /> : gapSum.total === 0 ? <span className={s.flags}> 적재 빠짐 없음</span> : null}
        {shorts ? (
          <p className={s.note}>
            모자람 — 읽어서 {shorts.read.toLocaleString()} · 써서 {shorts.write.toLocaleString()} · 함께 씀 {shorts.neighbor.toLocaleString()}
            {planView === 'proposed' ? ' (제안 포함)' : ' (확정 기준)'}
          </p>
        ) : null}
        {!gaps.error && gapSum.total > 0 ? (
          <details className={s.flags}>
            <summary>빠짐 줄별로 보기({gapSum.items.length}줄)</summary>
            {gapSum.items.map((g) => `${g.label} ${g.missing.toLocaleString()}/${g.expected.toLocaleString()}`).join(' · ')}
          </details>
        ) : null}
      </section>

      {counts.error || !grid ? <ErrorBox msg={counts.error ?? '자리 수를 읽지 못했습니다'} /> : (
        <>
          {fitCounts.error ? <ErrorBox msg={`${fitCounts.error} — 적합 표시 없이 셈`} /> : null}
          <nav className={s.demandRow} aria-label="보기">
            <Link href={slotsHref({ demand, plan: planView })} className={s.demandChip} aria-current={!view ? 'true' : undefined}>보유 전체</Link>
            <Link href={slotsHref({ demand, plan: planView, view: 'genre' })} className={s.demandChip} aria-current={view ? 'true' : undefined}>기출 갈래에 맞춰</Link>
          </nav>
          {view && genreError ? <ErrorBox msg={`${genreError} — 갈래 없이 기본 판정`} /> : null}
          {view && !genreError ? <p className={s.note}>칸 숫자 = 기출 갈래에 맞는 보유 / 필요. 필요를 그 유형 기출의 갈래 비율로 나누고, 원장 보유는 표본 {BUNDLE_CONFUSION_SAMPLE}편 혼동표로 갈래에 나눴습니다. 갈래 하나라도 모자라면 충분이 아닙니다.</p> : null}
          {grid.unknownRows > 0 ? <p className={s.note}>정의에 없는 띠·유형 행 {grid.unknownRows}개는 표에 올리지 않았습니다.</p> : null}
          <ul className={s.legend} aria-label="판정 범례">
            {(Object.keys(SLOT_VERDICT_LABEL) as SlotVerdict[]).map((v) => (
              <li key={v}><span className={`${s.swatch} ${VERDICT_CLASS[v]}`} aria-hidden="true" />{SLOT_VERDICT_LABEL[v]}</li>
            ))}
            <li>「어림」 = K1 통과율 기록 없음(50%) · 「유형 미확인」 = 유형 적합 표시 없이 셈</li>
          </ul>
          <div className={s.scroll}>
            <table className={s.grid}>
              <caption className={s.srOnly}>자리 판정 — 칸마다 판정 · 보유/필요</caption>
              <thead>
                <tr><th scope="col">유형</th>{SLOT_BANDS.map((b) => <th key={b} scope="col">{SLOT_BAND_LABEL[b]}</th>)}</tr>
              </thead>
              <tbody>
                {SLOT_TYPES.map((t) => (
                  <tr key={t}>
                    <th scope="row">{slotTypeLabel(t)}</th>
                    {SLOT_BANDS.map((b) => {
                      const r = grid.cells.get(slotKey(b, t))
                      if (!r) return <td key={b}>—</td>
                      const active = sel?.band === b && sel?.type === t
                      const k = slotKey(b, t)
                      const openN = openOrders.get(k) ?? 0
                      const writtenN = written.get(k) ?? 0
                      const unsetHere = grid.planUnset.has(k)
                      const why = neighborReason(r)
                      const fit = grid.fits.get(k)
                      const flags = [
                        `표본 ${r.passSample}${r.passKind === 'designed' ? '(설계 글)' : ''}`,
                        r.passEstimated ? '어림' : null, r.typeUnconfirmed ? '유형 미확인' : null,
                        fit && fit.marked > 0 ? `표시 ${fit.yes}/${fit.marked}` : null,
                      ].filter(Boolean).join(' · ')
                      const gc = genreCells.get(k)
                      const verdict = gc?.verdict ?? r.verdict
                      const haveShown = gc ? gc.matchedHave : r.have
                      const verdictText = unsetHere ? '계획 미정' : SLOT_VERDICT_LABEL[verdict]
                      const numsText = unsetHere ? `보유 ${r.have.toLocaleString()}` : `${haveShown.toLocaleString()} / ${r.needed.toLocaleString()}`
                      const gapLine = gc?.gapText ? `갈래 모자람: ${gc.gapText}` : null
                      return (
                        <td key={b}>
                          <Link href={`${slotsHref({ demand, plan: planView, band: b, type: t, view })}#detail`} scroll={false}
                            className={`${s.cell} ${unsetHere ? s.vOut : VERDICT_CLASS[verdict]}`} aria-current={active ? 'true' : undefined}
                            aria-label={`${SLOT_BAND_LABEL[b]} ${slotTypeLabel(t)} — ${verdictText}, ${unsetHere ? numsText : `${gc ? '갈래에 맞는 보유' : '보유'} ${haveShown} / 필요 ${r.needed}`}${flags ? `, ${flags}` : ''}${why ? `, ${why}` : ''}${gapLine ? `, ${gapLine}` : ''}`}>
                            <span className={s.verdict}>{verdictText}</span>
                            <span className={s.nums}>{numsText}</span>
                            {flags ? <span className={s.flags}>{flags}</span> : null}
                            {why ? <span className={s.flags}>{why}</span> : null}
                            {gapLine ? <span className={s.flags}>{gapLine}</span> : null}
                            {openN ? <span className={s.flags}>열린 주문 {openN}</span> : null}
                            {writtenN ? <span className={s.flags}>써서 채움 진행 {writtenN.toLocaleString()}</span> : null}
                          </Link>
                        </td>
                      )
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      <section id="detail" className={s.detail} aria-label="자리 상세">
        {!sel ? <p className={s.note}>칸을 누르면 그 자리의 글 목록이 여기에 열립니다.</p> : (
          <>
            <h3>{SLOT_BAND_LABEL[sel.band]} · {slotTypeLabel(sel.type)}</h3>
            {selResult && grid ? (
              <p className={s.note}>
                {SLOT_VERDICT_LABEL[selResult.verdict]} — 보유 {selResult.have} / 필요 {selResult.needed} · 칸 {selResult.cells} ·
                통과율 {Math.round(selResult.passRate * 100)}%({selResult.passKind === 'designed' ? '설계 글' : '일반 글'} · 표본 {selResult.passSample}{selResult.passEstimated ? ' · 어림' : ''}) · 이미 씀 {grid.used.get(slotKey(sel.band, sel.type)) ?? 0}
                {written.get(slotKey(sel.band, sel.type)) ? <> · 써서 채움 진행 {written.get(slotKey(sel.band, sel.type))!.toLocaleString()}<span className={s.flags}>(끝난 집필 주문의 통과 글 · 원장 길 밖이라 보유에 더하지 않음)</span></> : null}
              </p>
            ) : null}
            {sel && genreCells.get(slotKey(sel.band, sel.type)) ? (
              <table className={s.list}>
                <caption className={s.note}>기출 갈래별 — 필요(필요 × 기출 비율) · 보유(혼동표로 나눔) · 모자람</caption>
                <thead><tr><th scope="col">갈래</th><th scope="col">필요</th><th scope="col">보유</th><th scope="col">모자람</th></tr></thead>
                <tbody>
                  {genreCells.get(slotKey(sel.band, sel.type))!.rows.filter((x) => (x.need ?? 0) > 0 || x.have >= 1).map((x) => (
                    <tr key={x.bundle}><th scope="row">{BUNDLE_LABEL[x.bundle]}</th><td>{x.need ?? '—'}</td><td>{Math.round(x.have).toLocaleString()}</td><td>{x.short == null ? '—' : x.short.toLocaleString()}</td></tr>
                  ))}
                </tbody>
              </table>
            ) : null}
            {orders.error ? <ErrorBox msg={orders.error} /> : null}
            {sel && selResult && orderKind ? (
              <form action={createSlotOrderAction} className={s.planForm} aria-label="이 자리 주문">
                <input type="hidden" name="kind" value={orderKind} />
                <input type="hidden" name="band" value={sel.band} />
                <input type="hidden" name="type" value={sel.type} />
                <input type="hidden" name="back" value={slotsHref({ demand, plan: planView, band: sel.band, type: sel.type })} />
                <strong className={s.planTitle}>
                  {orderKind === 'read' ? '읽기 주문' : '집필 주문'} — 모자람 {defaultOrderCount(selResult).toLocaleString()}편
                  {openOrders.get(slotKey(sel.band, sel.type)) ? ` · 이미 열린 주문 ${openOrders.get(slotKey(sel.band, sel.type))}` : ''}
                </strong>
                {orderKind === 'read' ? (
                  <label className={s.planField}>원천
                    <select name="source" required defaultValue={orderSources[0]?.source ?? ''} className={s.reuseSelect}>
                      {orderSources.length === 0 ? <option value="">미판정 원천 없음</option> : null}
                      {orderSources.map((o) => <option key={o.source} value={o.source}>{o.source} · {SLOT_BAND_LABEL[sel.band]} 맞음 {o.share == null ? '띠 모름' : `${Math.round(o.share * 100)}%`}{o.smallSample ? ' (표본 적음)' : ''} · 미판정 {o.unjudged.toLocaleString()}</option>)}
                    </select>
                  </label>
                ) : null}
                {orderKind === 'read' && bandMix?.error ? <ErrorBox msg={`${bandMix.error} — 띠 분포 없이 미판정 순`} /> : null}
                {orderKind === 'read' && orderSources.length ? (
                  <table className={s.list}>
                    <caption className={s.note}>원천별 띠 분포(이미 띠 판정된 구간 · in·edge 비율) — {SLOT_BAND_LABEL[sel.band]}에 맞는 원천 순</caption>
                    <thead><tr><th scope="col">원천</th><th scope="col">{SLOT_BAND_LABEL[sel.band]} 맞음</th><th scope="col">띠 분포</th><th scope="col">미판정</th></tr></thead>
                    <tbody>
                      {orderSources.map((o) => (
                        <tr key={o.source}><th scope="row">{o.source}</th><td>{o.share == null ? '띠 모름' : `${Math.round(o.share * 100)}%`}</td><td className="break-keep">{o.mixText}</td><td>{o.unjudged.toLocaleString()}</td></tr>
                      ))}
                    </tbody>
                  </table>
                ) : null}
                <label className={s.planField}>편수<input name="targetCount" inputMode="numeric" pattern="[0-9]*" required defaultValue={Math.min(5000, Math.max(1, defaultOrderCount(selResult)))} /></label>
                <label className={s.planField}>멈춤 통과율(%)<input name="stopPct" inputMode="decimal" defaultValue={DEFAULT_STOP_PCT} /></label>
                <label className={s.planField}>연속 실패(1~5)<input name="stopRounds" inputMode="numeric" pattern="[1-5]" defaultValue={DEFAULT_STOP_ROUNDS} /></label>
                <label className={`${s.planField} ${s.planNote}`}>메모<input name="note" maxLength={500} /></label>
                <button type="submit" className={s.planSave}>대기열에 넣기</button>
                <p className={s.note}>
                  주문은 대기열에 넣기만 합니다 — 실행은 일꾼이 합니다. 멈춤: 통과율이 정한 % 미만인 회차가 정한 횟수만큼 이어지면 멈춤(기본 {READ_ORDER_STOP_RULE}).
                </p>
                {yieldRows?.error ? <ErrorBox msg={`${yieldRows.error} — 원천 후보를 못 읽음`} /> : null}
                {orderError ? <p role="alert" className={s.error}>{orderError}</p> : orderSaved ? <p role="status" className={s.note}>대기열에 넣었습니다.</p> : null}
              </form>
            ) : null}
            {spanFits?.error ? <ErrorBox msg={`${spanFits.error} — 유형 적합 열을 비움`} /> : null}
            {spans?.error ? <ErrorBox msg={spans.error} /> : spans && spans.data.length === 0 ? <p className={s.note}>이 자리에 걸린 글이 없습니다.</p> : spans ? (
              <div className={s.scroll}>
                <table className={s.list}>
                  <caption className={s.srOnly}>이 자리의 글 — 상위 200</caption>
                  <thead><tr><th scope="col">제목</th><th scope="col">원천</th><th scope="col">띠 맞음</th><th scope="col">유형</th><th scope="col">수준</th><th scope="col">품질</th><th scope="col">낱말</th><th scope="col">씀</th><th scope="col">탈락 까닭</th><th scope="col">유형 적합</th></tr></thead>
                  <tbody>
                    {spans.data.map((x) => (
                      <tr key={x.span_id}>
                        <td>{x.title ?? x.article_id}</td><td>{x.source ?? '—'}</td><td>{x.band_fit ?? '—'}</td>
                        <td>{x.as_type ? slotTypeLabel(x.as_type) : '—'}</td><td>{x.level ?? '—'}</td><td>{x.quality ?? '—'}</td>
                        <td>{x.word_count ?? '—'}</td><td>{x.used ? '씀' : '안 씀'}</td><td>{x.exclude_reason ?? '—'}</td>
                        <td>{spanFits?.error ? '읽기 실패' : (() => {
                          const f = fitBySpan.get(x.span_id)
                          if (!f?.fit) return '표시 없음'
                          return `${FIT_LABEL[f.fit] ?? f.fit}${f.reason ? ` — ${f.reason}` : ''}`
                        })()}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : null}
          </>
        )}
      </section>
    </>
  )
}

/** 갈래 기준 — 기출(in_scope) 유형마다 서술 방식 · 분야 · 문체 · 추상도 비율과 낱말 수 평균. RPC 는 집계만(본문 없음). */
async function GenreTab({ db }: { db: Db }) {
  const g = await call<GenreRow>(db, 'admin_csat_genre_baseline')
  if (g.error) return <ErrorBox msg={g.error} />
  const all = genreBaseline(g.data)
  const rows = all.filter((r) => !r.retired)
  const retired = all.filter((r) => r.retired)
  if (all.length === 0) return <p className={s.note}>기출 문항이 없습니다.</p>
  const t = genreTotals(all)
  return (
    <div className={s.scroll}>
      <p className={s.note}>
        <strong>기출 {t.items.toLocaleString()}문항</strong> · 아직 판정 안 됨 {t.unjudged.toLocaleString()}
        <span className={s.flags}> (비율은 판정된 문항만 분모 · 규칙 docs/source-admin/GENRE_RULES.md)</span>
      </p>
      <table className={s.list}>
        <caption className={s.srOnly}>기출 유형별 갈래 기준</caption>
        <thead><tr><th scope="col">유형</th><th scope="col">문항</th><th scope="col">아직 판정 안 됨</th><th scope="col">서술 방식</th><th scope="col">분야</th><th scope="col">문체</th><th scope="col">추상도</th><th scope="col">낱말 수 평균</th></tr></thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.type_id}>
              <th scope="row" className="break-keep">{r.type_name}<span className={s.flags}> {r.type_id}</span></th>
              <td>{r.items.toLocaleString()}</td>
              <td>{r.unjudged ? r.unjudged.toLocaleString() : '0'}</td>
              <td className="break-keep">{sharesText(r.mode)}</td>
              <td className="break-keep">{sharesText(r.field)}</td>
              <td className="break-keep">{sharesText(r.register)}</td>
              <td className="break-keep">{sharesText(r.abstraction)}</td>
              <td>{r.wordsAvg ?? '—'}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {retired.length ? (
        <p className={s.note}>폐지 유형은 표에서 뺐습니다(머리 합에는 듦): {retired.map((r) => `${r.type_id} ${r.items}`).join(' · ')}</p>
      ) : null}
      <OriginKindsSection db={db} />
    </div>
  )
}

/** 기출 원천 종류 — 서지 있는 knowledge_csat_origins 의 원천 종류 · 독자 수준 · 공개 · 분야 · 연대(RPC 집계만). */
async function OriginKindsSection({ db }: { db: Db }) {
  const o = await call<OriginKindRow>(db, 'admin_csat_origin_kinds')
  return (
    <section aria-labelledby="origin-kinds-h">
      <h2 id="origin-kinds-h" className={s.note}><strong>기출 원천 종류</strong></h2>
      {o.error ? <ErrorBox msg={o.error} /> : (() => {
        const k = originKinds(o.data)
        if (k.origins === 0) return <p className={s.note}>서지가 확인된 기출 원천이 없습니다.</p>
        return (
          <>
            <p className={s.note}>
              서지 있는 원천 <strong>{k.origins.toLocaleString()}</strong> · 종류 판정 전 {k.unjudged.toLocaleString()}
              <span className={s.flags}> (원천 하나 = 지문 하나 · 유형 표는 장문 세트를 유형마다 셈)</span>
            </p>
            <ul className={s.note}>
              <li className="break-keep">원천 종류: {countsText(k.margin.source_kind)}</li>
              <li className="break-keep">독자 수준: {countsText(k.margin.audience_level)}</li>
              <li className="break-keep">공개: {countsText(k.margin.oa_status)}</li>
              <li className="break-keep">분야: {countsText(k.margin.field)}</li>
              <li className="break-keep">출간 연대: {countsText(k.margin.decade, true)}</li>
            </ul>
            <table className={s.list}>
              <caption className={s.srOnly}>유형별 기출 원천 종류</caption>
              <thead><tr><th scope="col">유형</th><th scope="col">원천</th>{k.columns.map((c) => <th key={c} scope="col" className="break-keep">{originLabel(c)}</th>)}</tr></thead>
              <tbody>
                {k.types.map((t) => (
                  <tr key={t.type_id}>
                    <th scope="row" className="break-keep">{t.type_name}<span className={s.flags}> {t.type_id}</span></th>
                    <td>{t.total.toLocaleString()}</td>
                    {k.columns.map((c) => <td key={c}>{t.kinds[c] ? t.kinds[c].toLocaleString() : '—'}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        )
      })()}
    </section>
  )
}

async function SourcesTab({ db }: { db: Db }) {
  const y = await call<YieldRow>(db, 'admin_source_yield')
  if (y.error) return <ErrorBox msg={y.error} />
  if (y.data.length === 0) return <p className={s.note}>원천 기록이 없습니다.</p>
  const un = summarizeUnjudged(y.data)
  const groups = groupYieldRows(y.data)
  return (
    <div className={s.scroll}>
      <section className={un.total > 0 ? s.unjudged : s.gapLine} aria-label="미판정">
        <strong>미판정 {un.total.toLocaleString()}편</strong>
        {un.total > 0
          ? <> — 판정해야 자리표 보유에 들어갑니다 · {groups.map((g) => `${SOURCE_GROUP_LABEL[g.group]} ${g.subtotal.unjudged.toLocaleString()}`).join(' · ')}</>
          : <> — 모든 원천 판정 끝</>}
      </section>
      <table className={s.list}>
        <caption className={s.srOnly}>원천별 수율과 정책</caption>
        <thead><tr><th scope="col">원천</th><th scope="col">글</th><th scope="col">판정</th><th scope="col">띠 안</th><th scope="col">띠 아래</th><th scope="col">안 씀</th><th scope="col">미판정</th><th scope="col">탈락 까닭</th><th scope="col">정책</th></tr></thead>
        <tbody>
          {groups.map((g) => (
            <Fragment key={g.group}>
              <tr className={s.groupRow}>
                <th scope="rowgroup">{SOURCE_GROUP_LABEL[g.group]} 소계 · {g.rows.length}곳</th>
                <td>{g.subtotal.articles.toLocaleString()}</td><td>{g.subtotal.judged.toLocaleString()}</td>
                <td>{g.subtotal.in_band.toLocaleString()}</td><td>{g.subtotal.below.toLocaleString()}</td>
                <td>{g.subtotal.not_used.toLocaleString()}</td><td>{g.subtotal.unjudged.toLocaleString()}</td>
                <td>—</td><td>—</td>
              </tr>
              {g.rows.map((r) => {
            const reasons = Object.entries(r.exclude_reasons ?? {}).sort((a, b) => Number(b[1]) - Number(a[1]))
            const policy = sourcePolicyOf(r.source)
            return (
              <tr key={r.source}>
                <th scope="row">{r.source}</th><td>{r.articles}</td><td>{r.judged}</td><td>{r.in_band}</td><td>{r.below}</td>
                <td>{r.not_used}</td><td>{r.unjudged}</td>
                <td>{reasons.length ? reasons.slice(0, 3).map(([k, v]) => `${k} ${v}`).join(' · ') : '—'}</td>
                <td>{SOURCE_POLICY_LABEL[policy]}</td>
              </tr>
            )
              })}
            </Fragment>
          ))}
        </tbody>
      </table>
      <p className={s.note}>정책은 임시 규칙입니다 — 학술 원천(plos · europe_pmc · frontiers · elife)은 보류, 나머지는 유지.</p>
    </div>
  )
}

async function OrdersTab({ db }: { db: Db }) {
  const o = await call<SlotOrderRow>(db, 'admin_source_slot_orders', { p_status: null })
  if (o.error) return <ErrorBox msg={o.error} />
  const sum = summarizeOrders(o.data)
  return (
    <div className={s.scroll}>
      <p className={s.gapLine}>
        <strong>열린 주문 {sum.open}건 · 남은 {sum.openRemaining.toLocaleString()}편</strong>
        {' — '}{Object.entries(sum.byStatus).map(([k, v]) => `${ORDER_STATUS_LABEL[k] ?? k} ${v}`).join(' · ') || '주문 없음'}
      </p>
      <p className={s.note}>주문은 대기열에 넣기만 합니다 — 실행은 일꾼이 합니다. 자리 칸을 눌러 상세에서 주문을 냅니다.</p>
      {o.data.length === 0 ? null : (
        <table className={s.list}>
          <caption className={s.srOnly}>주문 대기열</caption>
          <thead><tr><th scope="col">종류</th><th scope="col">자리</th><th scope="col">원천</th><th scope="col">편수</th><th scope="col">상태</th><th scope="col">진행</th><th scope="col">결과</th><th scope="col">넣은 때</th></tr></thead>
          <tbody>
            {o.data.map((r) => {
              const band = isSlotBand(r.band) ? SLOT_BAND_LABEL[r.band] : r.band
              return (
                <tr key={r.id}>
                  <td>{r.kind === 'read' ? '읽기' : r.kind === 'write' ? '집필' : r.kind}</td>
                  <td>
                    {isSlotBand(r.band) && isSlotType(r.type)
                      ? <Link href={`${slotsHref({ band: r.band, type: r.type })}#detail`}>{band} · {slotTypeLabel(r.type)}</Link>
                      : `${band} · ${r.type}`}
                  </td>
                  <td>{r.source ?? '—'}</td><td>{r.target_count ?? '—'}</td>
                  <td>{ORDER_STATUS_LABEL[r.status] ?? r.status}</td>
                  <td>{orderDone(r)} / {r.target_count ?? '—'}</td>
                  <td>{orderResultText(r.result)}</td>
                  <td>{r.created_at ? r.created_at.slice(0, 16).replace('T', ' ') : '—'}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      )}
    </div>
  )
}
