// apps/web/src/lib/csat/cover-art-view.ts
//
// **표지 화면의 실측** — 표지 주문 대장 · 후보 · 적용 · 일꾼 박동을 읽어 구간→브랜드→시리즈→권 격자로 묶는다.
//
// ⚠️ 마이그레이션 `20261205220000_cover_art_pipeline` 이 아직 안 들어간 DB 에서 표를 읽으면 오류가 온다.
//   그것을 「표지 0」으로 뭉개지 않는다 — `ready: false` 로 돌려 화면이 「표지 공정 준비 중(DB 미적용)」을 말한다.
//   격자(권 목록)는 코드 정본에서 오므로 표가 없어도 그린다.

import 'server-only'

import type { SupabaseClient } from '@supabase/supabase-js'

import { SERIES_CATALOG } from '@vocaflow/library-pipeline/textbook-series-catalog'
import type { CoverSpec } from '@vocaflow/library-pipeline/textbook-cover'

import { createAdminClient } from '@/lib/supabase/admin'
import { volumeCoverSpec } from '@/lib/textbook/volume-cover'

import { assembleVolumeBrief, brandGrammarText } from './cover-brief-adapter'
import {
  checkFacts,
  countStates,
  coverNeedsScrim,
  isMissingTable,
  judgeCoverCell,
  volumeTargetKey,
  workerAlive,
  type CoverAppliedRow,
  type CoverCandidateRow,
  type CoverCellState,
  type CoverOrderRow,
  type CoverTargetKind,
  type CoverWorkerRow,
} from './cover-art-model'
import { groupByBrand, type LevelGroup } from './series-model'

export const COVER_BUCKET = 'cover-art'

export interface CoverCandidateView {
  id: string
  url: string
  width: number | null
  height: number | null
  passed: boolean | null
  metrics: [string, string][]
  reasons: string[]
  picked: boolean
  /** 검사가 그림 위 글자 자리의 대비 미달을 잡았다 — 합성 때 종이색 판을 깐다. */
  needsScrim: boolean
  /** 지금 이 물건에 붙어 있는 후보인가. */
  current: boolean
}

export interface CoverCellView {
  targetKey: string
  /** 칸에 쓰는 짧은 이름(「3권 · 선행」). */
  label: string
  title: string
  state: CoverCellState
  /** 교재 권만 — 코드 신원 층 사양. 도서 등은 null(그림만 보인다). */
  coverSpec: CoverSpec | null
  appliedUrl: string | null
  /** 붙은 그림의 needsScrim — 표지 합성(`artPlate.needsScrim`)에 그대로 넘긴다. */
  appliedNeedsScrim: boolean
  provisional: boolean | null
  holdReason: string | null
  lastError: string | null
  candidates: CoverCandidateView[]
  /** 적용·주문된 브리프가 지금 문법과 다르다 — 다시 그릴 것. */
  briefStale: boolean
  brief: string | null
}

export interface CoverSeriesView {
  id: string
  name: string
  brandId: string
  accent: string | null
  cells: CoverCellView[]
}

export interface CoverBrandMeta {
  grammar: string
  /** 문법을 고치면 브리프가 바뀌는 권 수 = 이 브랜드의 보류 아닌 권. */
  affected: number
  /** 이미 그림이 붙었거나 진행 중인 권 — 고치면 이것들이 「다시 그릴 것」이 된다. */
  inFlight: number
  stale: number
}

export interface CoverWorkerView {
  id: string
  heartbeatAt: string
  alive: boolean
  state: string
  drawnToday: number
  note: string | null
}

export interface CoverBoardView {
  targetKind: CoverTargetKind
  ready: boolean
  /** ready=false 일 때 화면이 그대로 보일 한 줄. */
  notReady: string | null
  groups: LevelGroup<CoverSeriesView>[]
  brandMeta: Record<string, CoverBrandMeta>
  counts: Record<CoverCellState, number>
  total: number
  workers: CoverWorkerView[]
  drawnToday: number
  failures: { targetKey: string; error: string; attempts: number }[]
  loadError: string | null
}

const ORDER_COLS =
  'id, target_kind, target_key, brief_hash, grammar_version, status, hold_reason, attempts, consecutive_failures, last_error, created_at, updated_at'

export async function loadTextbookCoverBoard(now: number = Date.now()): Promise<CoverBoardView> {
  const db = createAdminClient() as unknown as SupabaseClient
  const kind: CoverTargetKind = 'textbook_volume'

  const [orders, applied, workers] = await Promise.all([
    db.from('cover_art_orders').select(ORDER_COLS).eq('target_kind', kind),
    db
      .from('cover_art_applied')
      .select('id, target_kind, target_key, candidate_id, provisional, applied_at')
      .eq('target_kind', kind)
      .is('superseded_at', null),
    db.from('cover_art_workers').select('worker_id, heartbeat_at, state, drawn_today, note'),
  ])

  const missing = [orders.error, applied.error, workers.error].some(isMissingTable)
  const firstErr = orders.error ?? applied.error ?? workers.error
  const ready = !firstErr
  const notReady = missing
    ? '표지 공정 준비 중(DB 미적용) — 마이그레이션 20261205220000_cover_art_pipeline 이 승인·적용되면 열린다.'
    : firstErr
      ? `표지 대장을 못 읽었다: ${firstErr.message}`
      : null

  const orderRows = ready ? ((orders.data ?? []) as CoverOrderRow[]) : []
  const appliedRows = ready ? ((applied.data ?? []) as CoverAppliedRow[]) : []
  const workerRows = ready ? ((workers.data ?? []) as CoverWorkerRow[]) : []

  // 후보 — 진행 중·고르기 대기 주문과 지금 붙은 후보만 읽는다(전량을 끌어오지 않는다).
  const orderIds = orderRows
    .filter((o) => o.status === 'awaiting_pick' || o.status === 'applied' || o.status === 'checking')
    .map((o) => o.id)
  const appliedCandIds = appliedRows.map((a) => a.candidate_id)
  let candRows: CoverCandidateRow[] = []
  let candErr: string | null = null
  if (ready && (orderIds.length || appliedCandIds.length)) {
    const cols = 'id, order_id, storage_path, thumb_path, width, height, checks, passed, picked_at, created_at'
    const [byOrder, byId] = await Promise.all([
      orderIds.length
        ? db.from('cover_art_candidates').select(cols).in('order_id', orderIds)
        : Promise.resolve({ data: [], error: null }),
      appliedCandIds.length
        ? db.from('cover_art_candidates').select(cols).in('id', appliedCandIds)
        : Promise.resolve({ data: [], error: null }),
    ])
    candErr = byOrder.error?.message ?? byId.error?.message ?? null
    const seen = new Map<string, CoverCandidateRow>()
    for (const r of [...((byOrder.data ?? []) as CoverCandidateRow[]), ...((byId.data ?? []) as CoverCandidateRow[])]) {
      seen.set(r.id, r)
    }
    candRows = [...seen.values()]
  }

  // 저장 키는 날 것(`seriesId:step`)이다 — getPublicUrl 이 인코딩한다. 초기 견본 45행은 인코딩된 키(`%3A`)로
  // 남아 있어 한 번 풀어 둔다(이중 인코딩 → 400). 날 키에는 영향이 없다.
  const urlOf = (path: string) => db.storage.from(COVER_BUCKET).getPublicUrl(decodeURIComponent(path)).data.publicUrl
  const ordersByTarget = new Map<string, CoverOrderRow[]>()
  for (const o of orderRows) ordersByTarget.set(o.target_key, [...(ordersByTarget.get(o.target_key) ?? []), o])
  const appliedByTarget = new Map(appliedRows.map((a) => [a.target_key, a]))
  const candById = new Map(candRows.map((c) => [c.id, c]))
  const orderById = new Map(orderRows.map((o) => [o.id, o]))

  const seriesViews: CoverSeriesView[] = []
  const brandMeta: Record<string, CoverBrandMeta> = {}
  const states: CoverCellState[] = []

  for (const s of SERIES_CATALOG) {
    const cells: CoverCellView[] = []
    for (const r of s.rungs) {
      const key = volumeTargetKey(s.id, r.step)
      const brief = assembleVolumeBrief(s.id, r.step)
      const os = ordersByTarget.get(key) ?? []
      const ap = appliedByTarget.get(key) ?? null
      let state = judgeCoverCell(os, ap)
      // 기존 Vocaflow 권은 주문이 아직 없어도 보류로 보인다 — 「없음」이면 누르고 싶어진다.
      if (brief?.legacy && state === 'none') state = 'held'
      states.push(state)

      // 후보: 고르기 대기·임시 적용 주문의 것 + 지금 붙은 것.
      const relevant = os.filter((o) => o.status === 'awaiting_pick' || o.status === 'applied' || o.status === 'checking')
      const latestOrder = [...relevant].sort((a, b) => b.updated_at.localeCompare(a.updated_at))[0]
      const cands = candRows
        .filter((c) => latestOrder && c.order_id === latestOrder.id)
        .sort((a, b) => Number(b.passed ?? false) - Number(a.passed ?? false) || a.created_at.localeCompare(b.created_at))
        .slice(0, 3)
      const apCand = ap ? candById.get(ap.candidate_id) : undefined
      const toView = (c: CoverCandidateRow): CoverCandidateView => {
        const f = checkFacts(c.checks)
        return {
          id: c.id,
          url: urlOf(c.storage_path),
          width: c.width,
          height: c.height,
          passed: c.passed,
          metrics: f.metrics,
          reasons: f.reasons,
          picked: c.picked_at != null,
          needsScrim: coverNeedsScrim(c.checks),
          current: ap?.candidate_id === c.id,
        }
      }
      const candidateViews = cands.map(toView)
      if (apCand && !candidateViews.some((c) => c.id === apCand.id)) candidateViews.unshift(toView(apCand))

      const held = os.find((o) => o.status === 'held')
      const lastErr = [...os].sort((a, b) => b.updated_at.localeCompare(a.updated_at)).find((o) => o.last_error)
      const appliedOrder = apCand ? orderById.get(apCand.order_id) : undefined
      const briefStale =
        brief != null && !brief.legacy && ((appliedOrder && appliedOrder.brief_hash !== brief.briefHash) ||
          (latestOrder != null && latestOrder.brief_hash !== brief.briefHash && !ap))
          ? true
          : false

      cells.push({
        targetKey: key,
        label: `${r.step}권`,
        title: r.volumeTitle,
        state,
        coverSpec: volumeCoverSpec({
          seriesId: s.id,
          step: r.step,
          title: r.volumeTitle,
          schoolBand: r.schoolBand,
          rationale: r.rationale,
          status: 'ready',
        }),
        appliedUrl: apCand ? urlOf(apCand.storage_path) : null,
        appliedNeedsScrim: apCand ? coverNeedsScrim(apCand.checks) : false,
        provisional: ap ? ap.provisional : null,
        holdReason: held?.hold_reason ?? (brief?.legacy ? '개정 결정 필요' : null),
        lastError: lastErr?.last_error ?? null,
        candidates: candidateViews,
        briefStale,
        brief: brief?.brief ?? null,
      })

      const m = (brandMeta[s.brandId] ??= { grammar: brandGrammarText(s.brandId), affected: 0, inFlight: 0, stale: 0 })
      if (!brief?.legacy) {
        m.affected += 1
        if (state !== 'none' && state !== 'held') m.inFlight += 1
        if (briefStale) m.stale += 1
      }
    }
    seriesViews.push({ id: s.id, name: s.brand, brandId: s.brandId, accent: s.accent ?? null, cells })
  }

  const workerViews: CoverWorkerView[] = workerRows.map((w) => ({
    id: w.worker_id,
    heartbeatAt: w.heartbeat_at,
    alive: workerAlive(w.heartbeat_at, now),
    state: w.state,
    drawnToday: w.drawn_today,
    note: w.note,
  }))

  return {
    targetKind: kind,
    ready,
    notReady,
    groups: groupByBrand(seriesViews, (s) => s.brandId),
    brandMeta,
    counts: countStates(states),
    total: states.length,
    workers: workerViews,
    drawnToday: workerViews.reduce((n, w) => n + (w.drawnToday ?? 0), 0),
    failures: orderRows
      .filter((o) => o.last_error)
      .sort((a, b) => b.updated_at.localeCompare(a.updated_at))
      .slice(0, 8)
      .map((o) => ({ targetKey: o.target_key, error: o.last_error!, attempts: o.attempts })),
    loadError: candErr,
  }
}
