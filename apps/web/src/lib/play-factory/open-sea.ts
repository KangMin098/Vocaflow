// apps/web/src/lib/play-factory/open-sea.ts
//
// 열린 바다 재고 판(PLAY_SCOPE_KR_DESIGN §4·§7). 열린 바다는 레벨(섬)이 없어 책 단계(2·3·4)와 고리 유형으로 센다.
// 쓸 수 있는 재고 = 아이용(age_band=kids) + CC BY(kid-judge rightsOk). 최소 재고 출발값 = 단계마다 90권(석 달 분).
// 순수 함수 — 읽기는 kid-judge-server(입고된 그림책)와 카탈로그 단계 수(아직 안 들어온 후보)를 받는다.

import { LOOP_KINDS, type LoopKind } from './guide-pack'
import { rightsOk } from './kid-judge'

export const OPEN_SEA_STAGES = [2, 3, 4] as const
export type OpenSeaStage = (typeof OPEN_SEA_STAGES)[number]
/** 단계마다 최소 재고(출발값, §7). */
export const OPEN_SEA_MIN_STOCK = 90
/** 열린 바다의 고리 — 생각 사다리 섬 4~6 유형(까닭·견주어 말하기·알아보기)과 그 위(§4.1). 표에는 여섯 유형을 다 보이고 이것을 앞에 둔다. */
export const OPEN_SEA_LOOPS: readonly LoopKind[] = ['why', 'compare_explain', 'investigate']

export interface OpenSeaBookRow { swLevel: string | null; loop: LoopKind | null; ageBand: string | null; license: string | null }

export interface OpenSeaStageRow {
  stage: OpenSeaStage
  /** 입고된 그림책(판정 무관) */
  imported: number
  /** 아이용 + CC BY — 쓸 수 있는 재고 */
  usable: number
  /** 아이용 판정 전(age_band NULL)인데 CC BY — 판정하면 늘 수 있는 몫 */
  unjudged: number
  /** 쓸 수 있는 재고의 고리 유형별(키 'none' = 고리 판정 전) */
  byLoop: Record<LoopKind | 'none', number>
  /** 열린 바다 고리(까닭·견주어 말하기·알아보기) 합 */
  openLoops: number
  /** 카탈로그에 있으나 입고 전 */
  catalogOnly: number
  /** 최소 재고 대비 부족(0 이상) */
  shortfall: number
}

const stageOf = (lv: string | null): OpenSeaStage | null => {
  const n = Number(lv)
  return (OPEN_SEA_STAGES as readonly number[]).includes(n) ? (n as OpenSeaStage) : null
}
const emptyLoops = (): Record<LoopKind | 'none', number> => Object.fromEntries([...LOOP_KINDS, 'none'].map((k) => [k, 0])) as Record<LoopKind | 'none', number>

/** catalogByStage = 카탈로그(library_seed_catalog)의 단계별 입고 전 책 수. */
export function openSeaStock(rows: readonly OpenSeaBookRow[], catalogByStage: Partial<Record<OpenSeaStage, number>> = {}, min = OPEN_SEA_MIN_STOCK): { stages: OpenSeaStageRow[]; total: Omit<OpenSeaStageRow, 'stage'>; min: number } {
  const stages = OPEN_SEA_STAGES.map((stage): OpenSeaStageRow => ({ stage, imported: 0, usable: 0, unjudged: 0, byLoop: emptyLoops(), openLoops: 0, catalogOnly: catalogByStage[stage] ?? 0, shortfall: 0 }))
  for (const r of rows) {
    const s = stageOf(r.swLevel)
    if (s === null) continue
    const row = stages[OPEN_SEA_STAGES.indexOf(s)]!
    row.imported++
    if (!rightsOk(r.license)) continue
    if (r.ageBand === null) row.unjudged++
    if (r.ageBand !== 'kids') continue
    row.usable++
    row.byLoop[r.loop ?? 'none']++
    if (r.loop && OPEN_SEA_LOOPS.includes(r.loop)) row.openLoops++
  }
  for (const row of stages) row.shortfall = Math.max(0, min - row.usable)
  const total: Omit<OpenSeaStageRow, 'stage'> = { imported: 0, usable: 0, unjudged: 0, byLoop: emptyLoops(), openLoops: 0, catalogOnly: 0, shortfall: 0 }
  for (const row of stages) {
    for (const k of ['imported', 'usable', 'unjudged', 'openLoops', 'catalogOnly', 'shortfall'] as const) total[k] += row[k]
    for (const k of Object.keys(row.byLoop) as (LoopKind | 'none')[]) total.byLoop[k] += row.byLoop[k]
  }
  return { stages, total, min }
}

/** 열린 바다를 열 수 있는가 — 세 단계 모두 최소 재고를 채웠을 때(§10: 단계마다 수십 권 준비된 뒤). */
export const openSeaReady = (stages: readonly OpenSeaStageRow[]) => stages.every((s) => s.shortfall === 0)
