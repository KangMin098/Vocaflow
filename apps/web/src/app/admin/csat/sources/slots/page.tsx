// apps/web/src/app/admin/csat/sources/slots/page.tsx
//
// 원천 자리표(읽기 전용 · 작업 S). 「자리」 = 학년 띠 × 공장 유형마다 보유/필요와 판정, 칸을 누르면 그 자리 글 목록.
// 「원천」 = 원천별 수율 + 정책 값(임시 규칙 policy.ts). 데이터는 admin_source_* RPC — 오류는 0 으로 삼키지 않고 화면에 낸다.

import Link from 'next/link'

import { AdminScreenHelp } from '@/components/admin/AdminScreenHelp'
import { requireAdmin } from '@/lib/auth/require-admin'
import {
  SLOT_BAND_LABEL, SLOT_BANDS, SLOT_TYPES, SLOT_VERDICT_LABEL, SOURCE_POLICY_LABEL, slotTypeLabel,
  type SlotVerdict,
} from '@/lib/factory/source-slots/definition'
import { DEMAND_SOURCES, type DemandSource } from '@/lib/factory/source-slots/demand-sources'
import { sourcePolicyOf } from '@/lib/factory/source-slots/policy'
import {
  applyPlans, buildSlotGrid, demandPlanUnset, parseDemand, parseSlotSelection, slotKey, summarizeGaps,
  type DemandPlanRow, type DemandSelection, type LedgerGapRow, type SlotCountRow,
} from '@/lib/factory/source-slots/view'
import { createClient } from '@/lib/supabase/server'

import { saveDemandPlanAction } from './actions'
import s from './slots.module.css'

export const dynamic = 'force-dynamic'

const TABS = { slots: '자리', sources: '원천' } as const
type Tab = keyof typeof TABS

interface SpanRow {
  span_id: string; article_id: string; title: string | null; source: string | null; band_fit: string | null
  as_type: string | null; level: string | null; quality: number | null; word_count: number | null
  used: boolean | null; exclude_reason: string | null
}
interface YieldRow {
  source: string; articles: number; judged: number; in_band: number; below: number; not_used: number
  unjudged: number; exclude_reasons: Record<string, number> | null
}

type Db = Awaited<ReturnType<typeof createClient>>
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
function slotsHref(p: { tab?: Tab; demand?: DemandSelection; band?: string; type?: string }): string {
  const q = new URLSearchParams()
  if (p.tab === 'sources') q.set('tab', 'sources')
  if (p.demand && p.demand !== 'all') q.set('demand', p.demand)
  if (p.band && p.type) { q.set('band', p.band); q.set('type', p.type) }
  const qs = q.toString()
  return `/admin/csat/sources/slots${qs ? `?${qs}` : ''}`
}

export default async function SourceSlotsPage({ searchParams = {} }: { searchParams?: SP }) {
  await requireAdmin('/admin/csat/sources/slots')
  const tab: Tab = first(searchParams.tab) === 'sources' ? 'sources' : 'slots'
  const demand = parseDemand(searchParams.demand, DEMAND_SOURCES)
  const db = await createClient()
  const plans = await call<DemandPlanRow>(db, 'admin_source_demand_plans')
  const sources = applyPlans(DEMAND_SOURCES, plans.data)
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
          <Link key={t} href={slotsHref({ tab: t, demand })}
            className={s.tab} aria-current={t === tab ? 'page' : undefined}>{TABS[t]}</Link>
        ))}
      </nav>
      <nav className={s.demand} aria-label="수요원">
        <span className={s.demandLabel}>수요원</span>
        {[{ id: 'all', name: '전체', unset: false }, ...sources.map((d) => ({ id: d.id, name: d.name, unset: planUnset(d) }))].map((d) => (
          <Link key={d.id} href={slotsHref({ tab, demand: d.id })} className={s.demandChip} aria-current={d.id === demand ? 'true' : undefined}>
            {d.name}{d.unset ? <span className={s.flags}> · 계획 미정</span> : null}
          </Link>
        ))}
      </nav>
      {plans.error ? <ErrorBox msg={plans.error} /> : null}
      {chosen && chosen.kind !== 'map' ? (
        <form action={saveDemandPlanAction} className={s.planForm} aria-label={`${chosen.name} 계획 값`}>
          <input type="hidden" name="demandId" value={chosen.id} />
          <strong className={s.planTitle}>계획 값 — {chosen.name}</strong>
          <label className={s.planField}>권 수<input name="books" inputMode="numeric" pattern="[0-9]*" defaultValue={chosen.books ?? ''} /></label>
          <label className={s.planField}>권당 지문<input name="passagesPerBook" inputMode="numeric" pattern="[0-9]*" defaultValue={chosen.passagesPerBook ?? ''} /></label>
          <label className={s.planField}>권당 문항<input name="itemsPerBook" inputMode="numeric" pattern="[0-9]*" defaultValue={chosen.itemsPerBook ?? ''} /></label>
          <label className={`${s.planField} ${s.planNote}`}>메모(근거)<input name="note" maxLength={500} defaultValue={plan?.note ?? ''} /></label>
          <button type="submit" className={s.planSave}>저장</button>
          <p className={s.note}>빈 칸 = 계획 미정(0 으로 세지 않음). 정해진 계획만 넣습니다.{plan?.updated_at ? ` 마지막 저장 ${plan.updated_at.slice(0, 16).replace('T', ' ')}` : ''}</p>
          {planError ? <p role="alert" className={s.error}>{planError}</p> : planSaved ? <p role="status" className={s.note}>저장했습니다.</p> : null}
        </form>
      ) : null}
      {tab === 'slots' ? <SlotsTab db={db} sp={searchParams} demand={demand} sources={sources} /> : <SourcesTab db={db} />}
    </div>
  )
}

function ErrorBox({ msg }: { msg: string }) {
  return <p role="alert" className={s.error}>불러오기 실패 — {msg}</p>
}

async function SlotsTab({ db, sp, demand, sources }: { db: Db; sp: SP; demand: DemandSelection; sources: readonly DemandSource[] }) {
  const [counts, gaps] = await Promise.all([
    call<SlotCountRow>(db, 'admin_source_slot_counts'),
    call<LedgerGapRow>(db, 'admin_source_ledger_gaps'),
  ])
  const sel = parseSlotSelection(sp.band, sp.type)
  const spans = sel ? await call<SpanRow>(db, 'admin_source_slot_spans', { p_band: sel.band, p_type: sel.type, p_limit: 200 }) : null
  const grid = counts.error ? null : buildSlotGrid(counts.data, { demand, sources })
  const gapSum = summarizeGaps(gaps.data)
  const selResult = grid && sel ? grid.cells.get(slotKey(sel.band, sel.type)) : undefined

  return (
    <>
      <section className={s.gapLine} aria-label="적재 빠짐">
        <strong>적재 빠짐</strong>{' '}
        {gaps.error ? <ErrorBox msg={gaps.error} /> : gapSum.total === 0 ? <span>없음 — 원장이 기대한 만큼 실렸습니다.</span> : (
          <span>
            {gapSum.total.toLocaleString()}건 빠짐 · {gapSum.items.slice(0, 5).map((g) => `${g.label} ${g.missing}/${g.expected}`).join(' · ')}
            {gapSum.items.length > 5 ? ` 외 ${gapSum.items.length - 5}` : ''}
          </span>
        )}
      </section>

      {counts.error || !grid ? <ErrorBox msg={counts.error ?? '자리 수를 읽지 못했습니다'} /> : (
        <>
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
                      const unsetHere = grid.planUnset.has(k)
                      const missing = (grid.unsetSources.get(k) ?? []).map((id) => sources.find((d) => d.id === id)?.name ?? id)
                      const flags = [r.passEstimated ? '어림' : null, r.typeUnconfirmed ? '유형 미확인' : null].filter(Boolean).join(' · ')
                      const verdictText = unsetHere ? '계획 미정' : SLOT_VERDICT_LABEL[r.verdict]
                      const numsText = unsetHere ? `보유 ${r.have.toLocaleString()}` : `${r.have.toLocaleString()} / ${r.needed.toLocaleString()}`
                      return (
                        <td key={b}>
                          <Link href={`${slotsHref({ demand, band: b, type: t })}#detail`} scroll={false}
                            className={`${s.cell} ${unsetHere ? s.vOut : VERDICT_CLASS[r.verdict]}`} aria-current={active ? 'true' : undefined}
                            aria-label={`${SLOT_BAND_LABEL[b]} ${slotTypeLabel(t)} — ${verdictText}, ${unsetHere ? numsText : `보유 ${r.have} / 필요 ${r.needed}`}${flags ? `, ${flags}` : ''}${missing.length ? `, 계획 미정 ${missing.length}: ${missing.join(' · ')}` : ''}`}>
                            <span className={s.verdict}>{verdictText}</span>
                            <span className={s.nums}>{numsText}</span>
                            {flags ? <span className={s.flags}>{flags}</span> : null}
                            {missing.length ? <span className={s.flags} title={missing.join(' · ')}>계획 미정 {missing.length} · {missing.join(' · ')}</span> : null}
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
                통과율 {Math.round(selResult.passRate * 100)}%{selResult.passEstimated ? '(어림)' : ''} · 이미 씀 {grid.used.get(slotKey(sel.band, sel.type)) ?? 0}
              </p>
            ) : null}
            {spans?.error ? <ErrorBox msg={spans.error} /> : spans && spans.data.length === 0 ? <p className={s.note}>이 자리에 걸린 글이 없습니다.</p> : spans ? (
              <div className={s.scroll}>
                <table className={s.list}>
                  <caption className={s.srOnly}>이 자리의 글 — 상위 200</caption>
                  <thead><tr><th scope="col">제목</th><th scope="col">원천</th><th scope="col">띠 맞음</th><th scope="col">유형</th><th scope="col">수준</th><th scope="col">품질</th><th scope="col">낱말</th><th scope="col">씀</th><th scope="col">탈락 까닭</th></tr></thead>
                  <tbody>
                    {spans.data.map((x) => (
                      <tr key={x.span_id}>
                        <td>{x.title ?? x.article_id}</td><td>{x.source ?? '—'}</td><td>{x.band_fit ?? '—'}</td>
                        <td>{x.as_type ? slotTypeLabel(x.as_type) : '—'}</td><td>{x.level ?? '—'}</td><td>{x.quality ?? '—'}</td>
                        <td>{x.word_count ?? '—'}</td><td>{x.used ? '씀' : '안 씀'}</td><td>{x.exclude_reason ?? '—'}</td>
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

async function SourcesTab({ db }: { db: Db }) {
  const y = await call<YieldRow>(db, 'admin_source_yield')
  if (y.error) return <ErrorBox msg={y.error} />
  if (y.data.length === 0) return <p className={s.note}>원천 기록이 없습니다.</p>
  return (
    <div className={s.scroll}>
      <table className={s.list}>
        <caption className={s.srOnly}>원천별 수율과 정책</caption>
        <thead><tr><th scope="col">원천</th><th scope="col">글</th><th scope="col">판정</th><th scope="col">띠 안</th><th scope="col">띠 아래</th><th scope="col">안 씀</th><th scope="col">미판정</th><th scope="col">탈락 까닭</th><th scope="col">정책</th></tr></thead>
        <tbody>
          {y.data.map((r) => {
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
        </tbody>
      </table>
      <p className={s.note}>정책은 임시 규칙입니다 — 학술 원천(plos · europe_pmc · frontiers · elife)은 보류, 나머지는 유지.</p>
    </div>
  )
}
