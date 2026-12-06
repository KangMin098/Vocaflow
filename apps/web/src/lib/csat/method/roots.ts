// apps/web/src/lib/csat/method/roots.ts
//
// 뿌리 4 와 유형 연결(INBOX 2026-12-06 18:15 ⓑ #6) — 빌드본 `ledger/roots.json`(scripts/csat/method/m5/roots-map.mjs)을 읽는다.
// 수치(문항 수 · 받침 · 반례)는 빌드본에 없다. 꼴이 틀리면 빈 값 — 화면은 뿌리 판을 세우지 않는다.
import built from './ledger/roots.json'

export type RootId = 'R1' | 'R2' | 'R3' | 'R4'
export const ROOT_IDS: readonly RootId[] = ['R1', 'R2', 'R3', 'R4']

export interface Root {
  id: RootId
  name: string
  /** 손으로 하는 동작 */
  act: string
  /** 그 동작으로 거르는 것 */
  filter: string | null
}

export interface TypeRoots {
  /** 유형의 본 뿌리 */
  home: RootId
  /** 그 유형 안에 끼는 다른 뿌리의 걸음 */
  also: RootId[]
}

export interface RootsLedger {
  roots: Root[]
  types: Record<string, TypeRoots>
}

const isRoot = (v: unknown): v is RootId => typeof v === 'string' && (ROOT_IDS as readonly string[]).includes(v)
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

export function parseRoots(raw: unknown): RootsLedger {
  const empty: RootsLedger = { roots: [], types: {} }
  if (!isObj(raw) || !Array.isArray(raw.roots) || !isObj(raw.types)) return empty
  const roots: Root[] = raw.roots.flatMap((r) =>
    isObj(r) && isRoot(r.id) && typeof r.name === 'string' && typeof r.act === 'string'
      ? [{ id: r.id, name: r.name, act: r.act, filter: typeof r.filter === 'string' ? r.filter : null }]
      : [],
  )
  const types: Record<string, TypeRoots> = {}
  for (const [k, v] of Object.entries(raw.types)) {
    if (isObj(v) && isRoot(v.home)) types[k] = { home: v.home, also: Array.isArray(v.also) ? v.also.filter(isRoot) : [] }
  }
  return roots.length === ROOT_IDS.length ? { roots, types } : empty
}

export const ROOTS: RootsLedger = parseRoots(built)

/** 이 뿌리와 이어진 유형 — 본 뿌리인 것(home)과 걸음으로 끼는 것(also)을 가른다. `only` 가 있으면 그 유형만(화면에 있는 유형). */
export function typesOfRoot(root: RootId, ledger: RootsLedger = ROOTS, only?: ReadonlySet<string>): { home: string[]; also: string[] } {
  const home: string[] = []
  const also: string[] = []
  for (const [t, r] of Object.entries(ledger.types)) {
    if (only && !only.has(t)) continue
    if (r.home === root) home.push(t)
    else if (r.also.includes(root)) also.push(t)
  }
  return { home, also }
}

/** 한 유형이 이 뿌리와 어떻게 이어지나 — 본 뿌리 · 끼는 걸음 · 없음 */
export function linkOf(typeId: string, root: RootId | null, ledger: RootsLedger = ROOTS): 'home' | 'also' | 'none' | null {
  if (!root) return null
  const r = ledger.types[typeId]
  if (!r) return 'none'
  return r.home === root ? 'home' : r.also.includes(root) ? 'also' : 'none'
}
