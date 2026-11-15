// apps/web/src/lib/csat/map/v5/check-view.ts
//
// 「짧은 확인」 화면 한 벌 — 저장된 확인 기록 → 도구마다 가장 최근 결과 · 앞 결과 · 나란히 · 다시 권하는 날 · 고른 방법. 순수 함수(시각 주입).
// **지도 화면 한 벌(compose)과 따로 만든다** — 짧은 확인의 결과는 칸 상태 · 채울 칸 · 전망에 들어가지 않는다.

import { recheckDue, recheckOn } from './short-check'
import { SPEED_METHODS, speedCompare, speedSays, type SpeedResult, type SpeedSays } from './speed-check'
import { VOCAB_METHODS, vocabCompare, vocabSays, type BasicsMethod, type CheckCompare, type VocabResult, type VocabSays } from './vocab-check'

export type LiveTool = 'vocab_check' | 'speed_check'
export const LIVE_TOOLS: readonly LiveTool[] = ['vocab_check', 'speed_check']
export const METHODS_OF: Record<LiveTool, readonly BasicsMethod[]> = { vocab_check: VOCAB_METHODS, speed_check: SPEED_METHODS }
export const methodOfTool = (tool: LiveTool, id: string | null | undefined): BasicsMethod | null => METHODS_OF[tool].find((m) => m.id === id) ?? null
/** 앞서 시범 파일로 저장된 묶음 이름 → 재료 표의 이름(같은 문항이다 — 다시 낼 때 「안 한 묶음」 으로 세지 않는다) */
const SET_ALIAS: Record<string, string> = { 'vocab-pilot-1': 'vocab-set-1' }
export const canonicalSetId = (setId: string) => SET_ALIAS[setId] ?? setId

export interface ShortCheckRow {
  id: number
  tool: string
  materialRev: string
  setId: string
  cell: string | null
  takenAt: string
  enteredAt: string
  skipped: boolean
  result: VocabResult | SpeedResult | null
  methodChosen: string | null
}
export type CheckSays = { kind: 'vocab'; vocab: VocabSays } | { kind: 'speed'; speed: SpeedSays }
export interface CheckResultView { id: number; takenAt: string; setId: string; says: CheckSays; method: BasicsMethod | null }
export interface ToolView {
  tool: LiveTool
  latest: CheckResultView | null
  prior: CheckResultView | null
  compare: CheckCompare | null
  methods: readonly BasicsMethod[]
  /** 다시 권하는 날(방법을 한 주기 한 뒤) · 그날이 됐는가 */
  recheckOn: string | null
  recheckDue: boolean
  /** 다시 할 때 아직 하지 않은 묶음이 있는가 */
  freshSetLeft: boolean
  skipped: number
}
export interface ShortChecksView {
  /** 저장 표를 읽었는가 — false 면 도구를 열지 않는다(「준비 중」) */
  available: boolean
  vocab: ToolView
  speed: ToolView
  /** 계획의 「기초를 매일 조금씩」 줄에 반영된 방법(도구마다 가장 최근에 고른 것) */
  basicsMethods: BasicsMethod[]
}

const isVocab = (v: unknown): v is VocabResult => !!v && typeof v === 'object' && (v as { kind?: unknown }).kind === 'vocab' && Array.isArray((v as { perStratum?: unknown }).perStratum)
const isSpeed = (v: unknown): v is SpeedResult => !!v && typeof v === 'object' && (v as { kind?: unknown }).kind === 'speed' && !!(v as { fact?: unknown }).fact && Array.isArray((v as { passages?: unknown }).passages)
const valid = (tool: LiveTool, v: unknown) => (tool === 'vocab_check' ? isVocab(v) : isSpeed(v))

function toolView(tool: LiveTool, rows: readonly ShortCheckRow[], asOf: string, setIds: readonly string[]): ToolView {
  const mine = rows.filter((r) => r.tool === tool && Date.parse(r.takenAt) <= Date.parse(asOf)).sort((a, b) => Date.parse(a.takenAt) - Date.parse(b.takenAt) || a.id - b.id)
  const done = mine.filter((r) => !r.skipped && valid(tool, r.result))
  const says = (r: ShortCheckRow): CheckSays => (tool === 'vocab_check' ? { kind: 'vocab', vocab: vocabSays(r.result as VocabResult) } : { kind: 'speed', speed: speedSays(r.result as SpeedResult, canonicalSetId(r.setId)) })
  const view = (r: ShortCheckRow): CheckResultView => ({ id: r.id, takenAt: r.takenAt, setId: canonicalSetId(r.setId), says: says(r), method: methodOfTool(tool, r.methodChosen) })
  const last = done.at(-1) ?? null, before = done.at(-2) ?? null
  const pair = (r: ShortCheckRow) => ({ setId: canonicalSetId(r.setId), materialRev: r.materialRev })
  const compare = !last || !before ? null
    : tool === 'vocab_check' ? vocabCompare({ result: before.result as VocabResult, ...pair(before) }, { result: last.result as VocabResult, ...pair(last) })
    : speedCompare({ result: before.result as SpeedResult, ...pair(before) }, { result: last.result as SpeedResult, ...pair(last) })
  const used = new Set(done.map((r) => canonicalSetId(r.setId)))
  return {
    tool, latest: last ? view(last) : null, prior: before ? view(before) : null, compare, methods: METHODS_OF[tool],
    recheckOn: last ? recheckOn(last.takenAt) : null, recheckDue: last ? recheckDue(last.takenAt, asOf) : false,
    freshSetLeft: setIds.some((s) => !used.has(s)), skipped: mine.filter((r) => r.skipped).length,
  }
}

/** rows = null 이면 저장 표를 읽지 못한 것(도구를 열지 않는다). sets = 도구마다 열려 있는 묶음 이름 */
export function shortChecksView(rows: readonly ShortCheckRow[] | null, asOf: string, sets: Record<LiveTool, readonly string[]>): ShortChecksView {
  const all = rows ?? []
  const vocab = toolView('vocab_check', all, asOf, sets.vocab_check), speed = toolView('speed_check', all, asOf, sets.speed_check)
  const chosen = (tool: LiveTool) => all.filter((r) => r.tool === tool && !r.skipped && Date.parse(r.takenAt) <= Date.parse(asOf)).sort((a, b) => Date.parse(b.takenAt) - Date.parse(a.takenAt) || b.id - a.id).map((r) => methodOfTool(tool, r.methodChosen)).find((m) => m !== null) ?? null
  return { available: rows !== null, vocab, speed, basicsMethods: LIVE_TOOLS.map(chosen).filter((m): m is BasicsMethod => m !== null) }
}

/** 그 도구에서 끝낸 확인의 묶음 이름(오래된 것부터) — 다음 묶음을 고르는 데 쓴다 */
export const doneSetIds = (rows: readonly ShortCheckRow[], tool: LiveTool): string[] =>
  rows.filter((r) => r.tool === tool && !r.skipped && valid(tool, r.result)).sort((a, b) => Date.parse(a.takenAt) - Date.parse(b.takenAt) || a.id - b.id).map((r) => canonicalSetId(r.setId))
