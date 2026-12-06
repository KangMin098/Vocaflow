// apps/web/src/lib/csat/cover-art-model.ts
//
// **표지 그림 판 공정의 순수 모델** — 칸 상태 판정 · 집계 · 일꾼 신선도. DB 도 파일도 안 읽는다.
// (COVER-IMAGE-WORKORDER 7절 · 스키마 `20261205220000_cover_art_pipeline.sql`)
//
// ⚠️ 화면(클라이언트)과 서버가 함께 쓰는 것만 둔다 — 실측 쪽(`cover-art-view.ts`)은 `server-only` 라
//   클라이언트가 거기서 값을 하나라도 가져오면 라우트가 500 이 난다(`series-model.ts` 머리말의 사고).
// ⚠️ 대상 종류(`target_kind`)를 열어 둔다 — 교재 권과 도서가 **같은 판정**을 쓴다(도서 배선은 팀원 F).

export type CoverTargetKind =
  | 'textbook_volume'
  | 'library_book'
  | 'lcp_story'
  | 'comic'
  | 'word_set'
  | 'other'

export type CoverOrderStatus =
  | 'queued'
  | 'drawing'
  | 'checking'
  | 'awaiting_pick'
  | 'applied'
  | 'rejected'
  | 'held'

/** 칸 하나의 상태 — 주문 상태와 「지금 쓰는 그림 판」을 합쳐 **다음에 할 일**로 가른다. */
export type CoverCellState =
  /** 주문도 적용도 없다 — 코드 표지만 나간다. */
  | 'none'
  | 'queued'
  /** 일꾼이 그리거나 검사하는 중. */
  | 'drawing'
  /** 후보가 있고 아직 아무것도 안 붙었다. */
  | 'awaiting_pick'
  /** 검사 통과 1위가 임시로 붙었다 — 사람이 아직 안 골랐다. */
  | 'applied_provisional'
  /** 사람이 골랐다. */
  | 'applied'
  /** 통과 후보 0 · 연속 실패로 세웠다. */
  | 'rejected'
  /** 보류 — 기존 Vocaflow 19권(개정 결정 필요) 등. */
  | 'held'

/** 기호 + 글자 + 색 — 색만으로 말하지 않는다(접근성). 색은 Memory Decay 4색 계열을 다시 쓴다. */
export const COVER_STATE_KO: Record<CoverCellState, { label: string; mark: string; color: string }> = {
  none: { label: '없음', mark: '·', color: '#8A8278' },
  queued: { label: '대기', mark: '◌', color: '#8A8278' },
  drawing: { label: '그리는 중', mark: '◐', color: '#B5803A' },
  awaiting_pick: { label: '고르기 대기', mark: '◆', color: '#B5803A' },
  applied_provisional: { label: '적용됨(임시)', mark: '○', color: '#2E7D5A' },
  applied: { label: '적용됨(확정)', mark: '●', color: '#2E7D5A' },
  rejected: { label: '탈락', mark: '✕', color: '#9C3A30' },
  held: { label: '보류', mark: '‖', color: '#8A8278' },
}

export const COVER_STATE_ORDER: readonly CoverCellState[] = [
  'none',
  'queued',
  'drawing',
  'awaiting_pick',
  'applied_provisional',
  'applied',
  'rejected',
  'held',
]

/** 기존 Vocaflow 권의 보류 사유 — 그림 판을 더하면 `brandFingerprint` · `legacy-cover-lock` 이 걸린다(2절). */
export const LEGACY_HOLD_REASON = '개정 결정 필요'

/** 교재 권의 대상 키 — `series:step`. 화면·서버 액션·일꾼이 같은 키를 쓴다. */
export function volumeTargetKey(seriesId: string, step: number): string {
  return `${seriesId}:${step}`
}

export interface CoverOrderRow {
  id: string
  target_kind: string
  target_key: string
  brief_hash: string
  grammar_version: string
  status: CoverOrderStatus
  hold_reason: string | null
  attempts: number
  consecutive_failures: number
  last_error: string | null
  created_at: string
  updated_at: string
}

export interface CoverCandidateRow {
  id: string
  order_id: string
  storage_path: string
  thumb_path: string | null
  width: number | null
  height: number | null
  checks: Record<string, unknown>
  passed: boolean | null
  picked_at: string | null
  created_at: string
}

export interface CoverAppliedRow {
  id: string
  target_kind: string
  target_key: string
  candidate_id: string
  provisional: boolean
  applied_at: string
}

export interface CoverWorkerRow {
  worker_id: string
  heartbeat_at: string
  state: string
  drawn_today: number
  note: string | null
}

const ACTIVE: readonly CoverOrderStatus[] = ['queued', 'drawing', 'checking', 'awaiting_pick']

/** 주문이 아직 진행 중인가 — 「표지 없는 것 전부 그리기」가 겹쳐 주문하지 않게. */
export function isActiveOrder(s: CoverOrderStatus): boolean {
  return ACTIVE.includes(s)
}

/**
 * 한 물건의 칸 상태.
 *
 * 우선순위: 보류 → 진행 중 주문(새 브리프로 다시 그리는 중이면 적용돼 있어도 그것을 보인다) →
 * 적용 → 탈락 → 없음. `orders` 는 그 물건의 주문 전부(최신 먼저가 아니어도 된다).
 */
export function judgeCoverCell(orders: readonly CoverOrderRow[], applied: CoverAppliedRow | null): CoverCellState {
  const latest = [...orders].sort((a, b) => b.updated_at.localeCompare(a.updated_at))
  if (latest.some((o) => o.status === 'held') && !applied) return 'held'
  const active = latest.find((o) => isActiveOrder(o.status))
  if (active) {
    if (active.status === 'queued') return 'queued'
    if (active.status === 'awaiting_pick') return applied ? (applied.provisional ? 'applied_provisional' : 'applied') : 'awaiting_pick'
    return 'drawing'
  }
  if (applied) return applied.provisional ? 'applied_provisional' : 'applied'
  if (latest[0]?.status === 'rejected') return 'rejected'
  return 'none'
}

/** 칸 상태별 수 — 0 인 상태도 키로 싣는다(없는 키를 0 으로 읽게 두지 않는다). */
export function countStates(states: readonly CoverCellState[]): Record<CoverCellState, number> {
  const out = Object.fromEntries(COVER_STATE_ORDER.map((s) => [s, 0])) as Record<CoverCellState, number>
  for (const s of states) out[s] += 1
  return out
}

/** 일꾼 박동이 이만큼 낡으면 「멈춘 듯」으로 본다. 일꾼은 주문 사이에 30초마다 박동한다(팀원 B). */
export const WORKER_STALE_MS = 3 * 60_000

export function workerAlive(heartbeatAt: string, now: number): boolean {
  const t = Date.parse(heartbeatAt)
  return !Number.isNaN(t) && now - t <= WORKER_STALE_MS
}

/** 후보 검사 결과에서 화면에 줄 수치·사유를 뽑는다. 검사 모양은 팀원 C 가 정하므로 모르는 키도 그대로 싣는다. */
export function checkFacts(checks: Record<string, unknown>): { metrics: [string, string][]; reasons: string[] } {
  const metrics: [string, string][] = []
  const reasons: string[] = []
  for (const [k, v] of Object.entries(checks ?? {})) {
    if (k === 'reasons' && Array.isArray(v)) {
      for (const r of v) reasons.push(String(r))
    } else if (typeof v === 'number') {
      metrics.push([k, Number.isInteger(v) ? String(v) : v.toFixed(2)])
    } else if (typeof v === 'boolean' || typeof v === 'string') {
      metrics.push([k, String(v)])
    } else if (v && typeof v === 'object' && 'pass' in v) {
      const o = v as { pass?: unknown; value?: unknown; reason?: unknown }
      metrics.push([k, `${o.pass ? '통과' : '탈락'}${o.value != null ? ` · ${String(o.value)}` : ''}`])
      if (!o.pass && o.reason) reasons.push(`${k}: ${String(o.reason)}`)
    }
  }
  return { metrics, reasons }
}

/**
 * 그림 위 글자 자리에 판을 깔아야 하는가 — 일꾼(`cover-art-worker.mjs`)이 checks 맨 위에 남긴 `needsScrim` 이 정본,
 * 없으면(옛 행) 대비 검사 안쪽 값(`checks.contrast.needsScrim`). 모르면 false.
 */
export function coverNeedsScrim(checks: unknown): boolean {
  if (!checks || typeof checks !== 'object') return false
  const c = checks as { needsScrim?: unknown; checks?: { contrast?: { needsScrim?: unknown } } }
  if (typeof c.needsScrim === 'boolean') return c.needsScrim
  return c.checks?.contrast?.needsScrim === true
}

/** 표가 없는 오류인가 — 마이그레이션 미적용(42P01 · PostgREST PGRST205). */
export function isMissingTable(err: { code?: string; message?: string } | null | undefined): boolean {
  if (!err) return false
  if (err.code === '42P01' || err.code === 'PGRST205') return true
  return /does not exist|could not find the table|schema cache/i.test(err.message ?? '')
}

/** 표지 화면의 쓰기 결과 — 성공이든 실패든 **왜인지** 한 줄. */
export interface CoverActionResult {
  ok: boolean
  says: string
}

/** 주문 범위 — 브랜드 전 권 · 표지 없는 것 전부 · 한 권 다시 그리기. 도서 쪽은 `brandId` 자리에 서가 키를 쓴다. */
export type CoverOrderRequest =
  | { scope: 'brand'; brandId: string }
  | { scope: 'missing' }
  | { scope: 'one'; targetKey: string }
