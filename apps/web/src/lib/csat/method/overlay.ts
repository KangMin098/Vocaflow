// apps/web/src/lib/csat/method/overlay.ts
//
// 분석 overlay 로더 — 문항 분석의 칸 하나를 고친 값으로 덮어 읽는다(M5 · INBOX 2026-12-06 15:45 §4).
//   · 형식 정본: docs/csat-learner/method/analysis-overlay/README.md · schema.json.
//   · 한 줄 = 문항 id · 고친 칸 · 고친 값 · 근거. 근거 없는 줄은 받지 않는다.
//   · overlay 가 없으면 원본을 그대로(같은 객체) 돌려준다. 원본은 고치지 않는다.
//   · 활성 overlay = 빌드본 `ledger/overlay.json`(scripts/csat/method/m5/build-ledger.mjs 가 docs 쪽 줄을 모은다).
//     학습자 해설 로더(`lib/csat/learner.ts`)가 `analysisWithOverlay` 로 읽는다.
import builtOverlay from './ledger/overlay.json'

export interface OverlayEntry {
  item_id: string
  field: string
  value: unknown
  basis: string
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const nonEmpty = (v: unknown): v is string => typeof v === 'string' && v.trim().length > 0

/** overlay 파일 원본을 검사해 받는다. 꼴이 틀린 줄은 버린다(문항 id · 칸 · 근거가 모두 있어야 한다). */
export function parseOverlay(raw: unknown): OverlayEntry[] {
  const rows = isObj(raw) && Array.isArray(raw.entries) ? raw.entries : Array.isArray(raw) ? raw : []
  return rows.flatMap((r) =>
    isObj(r) && nonEmpty(r.item_id) && nonEmpty(r.field) && nonEmpty(r.basis) && 'value' in r
      ? [{ item_id: r.item_id, field: r.field, value: r.value, basis: r.basis }]
      : [],
  )
}

/** 원본 분석에 그 문항의 overlay 를 덮는다. 같은 칸이 여러 줄이면 뒤 줄이 이긴다. */
export function withOverlay<T extends Record<string, unknown>>(itemId: string, original: T, overlay: readonly OverlayEntry[] | null | undefined): T {
  const mine = (overlay ?? []).filter((o) => o.item_id === itemId)
  if (!mine.length) return original
  const out: Record<string, unknown> = { ...original }
  for (const o of mine) out[o.field] = o.value
  return out as T
}

/** 그 문항에서 overlay 로 바뀐 칸과 근거 — 화면이 「고친 칸」을 밝힐 때 쓴다. */
export function overlaidFields(itemId: string, overlay: readonly OverlayEntry[] | null | undefined): { field: string; basis: string }[] {
  const seen = new Map<string, string>()
  for (const o of overlay ?? []) if (o.item_id === itemId) seen.set(o.field, o.basis)
  return [...seen].map(([field, basis]) => ({ field, basis }))
}

/** 지금 활성 overlay — 빌드본. 줄이 없으면 원본 그대로. */
export const ACTIVE_OVERLAY: OverlayEntry[] = parseOverlay(builtOverlay)

/** 활성 overlay 로 문항 분석 한 행을 덮어 읽는다. */
export function analysisWithOverlay<T extends object>(itemId: string, original: T): T {
  return withOverlay(itemId, original as unknown as Record<string, unknown>, ACTIVE_OVERLAY) as unknown as T
}

/** 유형 보고 overlay 키 — 평가원(kice · grade 0) 보고만 덮는다. 문항 id 와 겹치지 않는다. */
export const typeReportOverlayId = (typeId: string) => `type-report:${typeId}`

/** 유형 보고 한 행을 활성 overlay 로 덮어 읽는다(평가원 보고만 — 다른 집합은 원본 그대로). */
export function typeReportWithOverlay<T extends object>(typeId: string, original: T, scope: { organizer: string; grade: number } = { organizer: 'kice', grade: 0 }): T {
  if (scope.organizer !== 'kice' || scope.grade !== 0) return original
  return withOverlay(typeReportOverlayId(typeId), original as unknown as Record<string, unknown>, ACTIVE_OVERLAY) as unknown as T
}
