// apps/web/src/components/kids/papercut/motion/symbol/plan.ts
// 섬 상징물 — 유닛 하나를 마치면 한 조각이 붙어, 섬 하나(유닛 서른)를 마치면 다 지어진다. 화면을 모르는 셈만 있다.
// 섬 1 큰 소라 · 섬 2 블록 탑 · 섬 3 실로폰 다리 · 섬 4 낱말 풍차 · 섬 5 종이 기차역 · 섬 6 종이 성(문 · 다리 · 안뜰 · 탑 · 잔치).
import symbols from './symbols.json'

export type SymbolIsland = 1 | 2 | 3 | 4 | 5 | 6
export type Piece = { x: number; y: number; w: number; h: number; /** 가운데 자리. 원점은 다 지은 모습의 바닥 가운데 */ cx: number; cy: number }
export type SymbolPlan = { name: string; w: number; h: number; pieces: Piece[] }
export const SYMBOLS = symbols as unknown as Record<`${SymbolIsland}`, SymbolPlan>
export const PIECES = 30
export const hasSymbol = (island: number): island is SymbolIsland => island >= 1 && island <= 6
/** 이 유닛까지 마치면 몇 조각인가: 섬 안의 차례(레벨 1~5 · 유닛 1~6) → 1~30 */
export function pieceNumber(levelOrder: number, unitInLevel: number): number { return ((levelOrder - 1) % 5) * 6 + unitInLevel }

/** 앞의 n 조각이 차지하는 상자 */
export function builtBox(plan: SymbolPlan, n: number): { x0: number; y0: number; x1: number; y1: number } {
  const p = plan.pieces.slice(0, Math.max(1, n))
  return { x0: Math.min(...p.map(a => a.cx - a.w / 2)), x1: Math.max(...p.map(a => a.cx + a.w / 2)), y0: Math.min(...p.map(a => a.cy - a.h / 2)), y1: Math.max(...p.map(a => a.cy + a.h / 2)) }
}
/** 처음 몇 조각일 때는 가까이 본다. 상자를 room 안에 채우되, 다 지은 모습의 두 배 반을 넘게 키우지 않는다 */
export function viewOf(plan: SymbolPlan, n: number, room: { w: number; h: number }): { zoom: number; x: number; y: number } {
  const whole = Math.min(room.w / plan.w, room.h / plan.h), b = builtBox(plan, n), zoom = Math.max(whole, Math.min(room.w / (b.x1 - b.x0), room.h / (b.y1 - b.y0), whole * 2.5))
  return { zoom, x: (b.x0 + b.x1) / 2, y: b.y1 }
}
