// apps/web/src/lib/csat/method/transfer.ts
//
// 전이 연결(INBOX 2026-12-06 18:15 ⓑ #6) — 문항 끝 「같은 방식으로 나온 다른 문항」 하나.
// 빌드본 `ledger/transfer.json`(scripts/csat/method/m5/transfer-map.mjs): 같은 유형 · 같은 굵은 걸음 · 같은 오답 갈래 · 다른 회차.
// 짝이 없으면(INBOX 19:00 ⓐ) 같은 유형 · 같은 굵은 걸음의 다른 회차 문항으로, 그것도 없으면 그 유형 묶음(bundle)으로 잇는다.
// 정답 · 선지 번호는 빌드본에 없다. 걸음 · 물음 글은 원장(getCriteria)에서 순번으로 읽는다.
import built from './ledger/transfer.json'
import { getCriteria, type CriteriaLedger, ACTIVE_LEDGER } from './ledger'
import { ROOTS, type RootId, type RootsLedger } from './roots'

export type TransferEntry = ({ to: string; bundle?: undefined } | { bundle: string; to?: undefined }) & {
  /** 빌드 때의 유형 — 화면 유형과 다르면 순번이 다른 원장을 가리키므로 링크를 세우지 않는다 */
  type: string
  step: number
  lure: number
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const ITEM_ID = /^[A-Z0-9]+#\d+$/
const BUNDLE_ID = /^[a-z][a-z0-9]*-\d{2}$/

export function parseTransfer(raw: unknown): Record<string, TransferEntry> {
  const out: Record<string, TransferEntry> = {}
  if (!isObj(raw) || !isObj(raw.items)) return out
  for (const [k, v] of Object.entries(raw.items)) {
    if (!ITEM_ID.test(k) || !isObj(v) || typeof v.type !== 'string') continue
    if (!Number.isInteger(v.step) || !Number.isInteger(v.lure)) continue
    const base = { type: v.type, step: v.step as number, lure: v.lure as number }
    if (typeof v.to === 'string') {
      if (!ITEM_ID.test(v.to) || v.to.split('#')[0] === k.split('#')[0]) continue
      out[k] = { to: v.to, ...base }
    } else if (typeof v.bundle === 'string' && BUNDLE_ID.test(v.bundle)) {
      out[k] = { bundle: v.bundle, ...base }
    }
  }
  return out
}

const MAP = parseTransfer(built)

export interface TransferLinkData {
  /** 도착 문항 id(`2024#31`) — 묶음 연결이면 null */
  to: string | null
  /** 도착 묶음 id(`imply-02`) — 문항 연결이면 null */
  bundle: string | null
  /** 같은 굵은 걸음(원장 문장) */
  step: string
  /** 같은 오답 갈래의 거르는 물음(원장 문장) */
  ask: string
  /** 유형의 본 뿌리 — 계측 속성(닫힌 값) */
  root: RootId | null
}

/** 이 문항의 전이 연결 — 빌드본에 없거나 원장 문장을 못 읽으면 null(링크를 세우지 않는다) */
export function transferFor(
  itemId: string,
  typeId: string | null | undefined,
  map: Record<string, TransferEntry> = MAP,
  ledger: CriteriaLedger | null = ACTIVE_LEDGER,
  roots: RootsLedger = ROOTS,
): TransferLinkData | null {
  const e = map[itemId]
  if (!e || !typeId || e.type !== typeId) return null
  const c = getCriteria(typeId, ledger)
  const step = c?.method[e.step]?.step
  const ask = c?.lure_questions[e.lure]?.ask
  if (!step || !ask) return null
  return { to: e.to ?? null, bundle: e.bundle ?? null, step, ask, root: roots.types[typeId]?.home ?? null }
}
