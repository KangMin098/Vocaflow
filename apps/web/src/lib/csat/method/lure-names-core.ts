// apps/web/src/lib/csat/method/lure-names-core.ts
//
// 함정 이름 한 벌 — 순수 함수 묶음(JSON import 없음). 대응표(`ledger/lure-names.json`)는 서버가 읽어 넘긴다.
//   · 서버 · 공개 뒤 화면은 `makeLureNames(table)` 로 만든 함수를 쓴다. 기존 서버 모듈 `./lure-names` 는 원장 대응표로 만든 같은 함수를 내보낸다.
//   · 클라이언트 조각에 대응표가 미리 실리지 않게 — 공개 뒤 응답(`lureBundleOf`)으로 받은 표를 이 함수에 넘긴다.

export type LureSystem = 'atlas' | 'diagnosis' | 'pattern' | 'inquiry' | 'facet'
export const OTHER_BRANCH = '기타'

/** 대응표 — 원장 오답 갈래 목록 + 체계별 옛 키 → 갈래 */
export interface LureNameTable {
  branches: readonly string[]
  /** 원장 물음 묶음에 없는 갈래 → 거르는 물음 */
  added?: Record<string, string>
  systems: Partial<Record<LureSystem, Record<string, string | null>>>
}

export function makeLureNames(table: LureNameTable) {
  const BRANCH_SET = new Set(table.branches)
  const SYSTEMS = table.systems
  const isLureBranch = (s: unknown): s is string => typeof s === 'string' && BRANCH_SET.has(s.trim())
  /** 한 체계의 키 → 갈래. 오답 만드는 방법이 아닌 키(정답 쪽 바꿔 말하기)는 null. 모르는 키도 null. */
  const lureBranchOf = (system: LureSystem, key: string | null | undefined): string | null => {
    if (!key) return null
    const k = key.trim()
    if (BRANCH_SET.has(k)) return k
    return SYSTEMS[system]?.[k] ?? null
  }
  /** 어느 체계의 이름이든 갈래로. 이미 갈래면 그대로, 모르면 `fallback`(기본 null). */
  const lureName = (raw: string | null | undefined, fallback: string | null = null): string | null => {
    if (!raw) return fallback
    const k = raw.trim()
    if (BRANCH_SET.has(k)) return k
    for (const sys of Object.keys(SYSTEMS) as LureSystem[]) {
      const v = SYSTEMS[sys]?.[k]
      if (v) return v
    }
    // 「지시어 선행사 절단 (this area)」처럼 뒤에 괄호 설명이 붙은 이름 — 설명을 떼고 한 번 더 찾는다
    const bare = k.replace(/\s*[(（].*[)）]\s*$/, '')
    if (bare && bare !== k) return lureName(bare, fallback)
    return fallback
  }
  const lureKeysOf = (system: LureSystem): string[] => Object.keys(SYSTEMS[system] ?? {})
  /** 옛 이름으로 센 줄들을 갈래로 합친다 — 수치는 더하고, 나머지 칸은 `merge` 가 정한다. */
  const foldByBranch = <T,>(rows: readonly T[], keyOf: (r: T) => string, merge: (into: T | undefined, row: T, branch: string) => T): Map<string, T> => {
    const out = new Map<string, T>()
    for (const r of rows) {
      const b = lureName(keyOf(r), OTHER_BRANCH) as string
      out.set(b, merge(out.get(b), r, b))
    }
    return out
  }
  /** 화면에 찍을 함정 이름 — 언제나 갈래 한 벌. 대응표 밖 자유 이름은 「기타」. 값이 없으면 null. */
  const trapLabel = (raw: string | null | undefined): string | null => (raw && raw.trim() ? lureName(raw, OTHER_BRANCH) : null)
  return { LURE_BRANCHES: table.branches, isLureBranch, lureBranchOf, lureName, lureKeysOf, foldByBranch, trapLabel }
}
