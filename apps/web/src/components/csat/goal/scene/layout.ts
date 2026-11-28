// apps/web/src/components/csat/goal/scene/layout.ts
// 장면 배치 — 너비 · 진행도(p)만으로 모든 위치를 계산한다. 시계를 읽지 않는다.
// p: 0 = 길(누르기 전) · 1 = 응답(고른 칸이 커지고 표시가 회차 줄로 갈라짐) · 2 = 교재(빈 칸을 메우는 조각)
import type { GuideSceneData, SceneCell } from './types'

export const INK = '#151412'
export const SOFT = '#5b5852'
export const RULE = '#dedbd5'
export const OK = '#2E7D5A'
export const MISS = '#9C3A30'
export const TODAY = '#1F5FAF'

export const MARK = 24 // 길 위 표시(최소 20px)
const GAP = 4
const ROAD_Y = 50
const ROW_H = 112
const SHEET_ROW = 74

export const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v)
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t

export interface Box { x: number; y: number; w: number; h: number }
export interface MarkPos { cell: string; x: number; y: number; size: number; good: boolean; sheet: number; index: number }

export interface SceneLayout {
  width: number
  height: number
  cell: { w: number; h: number; gap: number }
  roadY: number
  /** 길 칸 위치(필수 능력 순서) */
  road: Box[]
  /** 남은 칸의 길 위치 index */
  roadIndex: Record<string, number>
  rowsTop: number
  contentRight: number
  /** 칸별 줄 상자 — 진행도 반영 */
  rows: Record<string, Box>
  /** 고른 칸의 틀(응답 · 교재) */
  frame: Box | null
  marks: MarkPos[]
  /** 회차 줄 기준(이름표 · 채움 막대) */
  sheetRows: { y: number; x: number; size: number; label: string; correct: number; n: number }[]
  number: { x: number; y: number; size: number }
  piece: Box | null
}

function markRowWidth(c: SceneCell, size: number) {
  const total = c.sheets.reduce((n, s) => n + s.marks.length, 0)
  return total * (size + GAP) + Math.max(0, c.sheets.length - 1) * 10
}

/** p=1 상태의 틀 높이 · 표시 크기 */
function responseGeom(c: SceneCell, width: number) {
  const maxN = Math.max(1, ...c.sheets.map((s) => s.marks.length))
  const size = Math.max(22, Math.min(44, Math.floor((width - 120) / maxN) - 8))
  const h = 112 + c.sheets.length * SHEET_ROW + 8
  return { size, h }
}
function bookGeom(c: SceneCell) {
  const trail = c.sheets.length * (MARK + 6)
  const pieceTop = 50 + trail + 40
  return { trail, pieceTop, h: pieceTop + 52 + 66 }
}

export function sceneHeight(data: GuideSceneData, width: number) {
  const top = ROAD_Y + cellSize(width).h + 46
  let max = top + data.missing.length * ROW_H
  for (const c of data.missing) {
    const others = (data.missing.length - 1) * ROW_H
    max = Math.max(max, top + responseGeom(c, width).h + 20 + others, top + bookGeom(c).h + 20 + others)
  }
  return Math.ceil(max + 8)
}

function cellSize(width: number) {
  const gap = 4
  const n = 14
  const w = (width - (n - 1) * gap) / n
  return { w, h: Math.min(w, 34), gap }
}

export function sceneLayout(data: GuideSceneData, width: number, selected: string | null, p: number): SceneLayout {
  const cs = cellSize(width)
  const n = data.road.length || 14
  const cw = (width - (n - 1) * cs.gap) / n
  const road = data.road.map((_, i) => ({ x: i * (cw + cs.gap), y: ROAD_Y, w: cw, h: cs.h }))
  const roadIndex: Record<string, number> = {}
  data.road.forEach((r, i) => { roadIndex[r.id] = i })
  const firstMissing = Math.min(...data.missing.map((c) => roadIndex[c.id] ?? n))
  const contentRight = Math.min(width, (road[firstMissing]?.x ?? width) - 14)
  const rowsTop = ROAD_Y + cs.h + 46
  const a = clamp01(p)
  const b = clamp01(p - 1)
  const sel = data.missing.find((c) => c.id === selected) ?? null
  const si = sel ? data.missing.indexOf(sel) : -1

  let frame: Box | null = null
  let frameH = 0
  if (sel) {
    const rg = responseGeom(sel, width)
    const bg = bookGeom(sel)
    frameH = lerp(rg.h, bg.h, b)
    const from: Box = { x: 0, y: rowsTop + si * ROW_H, w: contentRight, h: ROW_H - 8 }
    frame = { x: lerp(from.x, 0, a), y: lerp(from.y, rowsTop, a), w: lerp(from.w, width, a), h: lerp(from.h, frameH, a) }
  }

  // 다른 칸 줄은 틀 아래로 비켜 선다(같은 줄이 이어서 움직임)
  const rows: Record<string, Box> = {}
  let k = 0
  data.missing.forEach((c, i) => {
    const base: Box = { x: 0, y: rowsTop + i * ROW_H, w: contentRight, h: ROW_H - 8 }
    if (!sel || c.id === sel.id) { rows[c.id] = c.id === sel?.id && frame ? frame : base; return }
    const open: Box = { ...base, y: rowsTop + frameH + 20 + k * ROW_H }
    k++
    rows[c.id] = { ...base, y: lerp(base.y, open.y, a) }
  })

  // 표시 — p0: 줄 안 한 줄 · p1: 회차별 큰 줄 · p2: 위쪽 흔적
  const marks: MarkPos[] = []
  const sheetRows: SceneLayout['sheetRows'] = []
  for (const c of data.missing) {
    const box = rows[c.id]
    const isSel = c.id === sel?.id
    const rg = responseGeom(c, width)
    let x0 = 0
    c.sheets.forEach((s, j) => {
      const yR = rowsTop + 112 + j * SHEET_ROW
      const yB = rowsTop + 50 + j * (MARK + 6)
      const labelPos = { x: lerp(56, 56, b), y: lerp(yR, yB, b), size: lerp(rg.size, MARK, b) }
      if (isSel) sheetRows.push({ ...labelPos, label: s.label, correct: s.marks.filter(Boolean).length, n: s.marks.length })
      s.marks.forEach((good, m) => {
        const p0 = { x: x0 + m * (MARK + GAP), y: rowsTop + si * ROW_H + 48, size: MARK }
        if (!isSel) { marks.push({ x: box.x + x0 + m * (MARK + GAP), y: box.y + 48, size: MARK, good, sheet: j, index: m, cell: c.id }); return }
        const p1 = { x: 56 + m * (rg.size + 8), y: yR, size: rg.size }
        const p2 = { x: 56 + m * (MARK + 6), y: yB, size: MARK }
        const q = p <= 1 ? { t: a, f: p0, to: p1 } : { t: b, f: p1, to: p2 }
        marks.push({ x: lerp(q.f.x, q.to.x, q.t), y: lerp(q.f.y, q.to.y, q.t), size: lerp(q.f.size, q.to.size, q.t), good, sheet: j, index: m, cell: c.id })
      })
      x0 += s.marks.length * (MARK + GAP) + 10
    })
  }

  // 큰 숫자(1/4 → 4/4): 응답에서 가장 크고, 교재에서는 머리줄 오른쪽 이름표 크기로
  const numText = sel ? sel.sheets.map((s) => `${s.marks.filter(Boolean).length}/${s.marks.length}`).join(' → ') : ''
  const endX = width - 12 - numText.length * 26 * 0.56
  const number = { x: lerp(12, endX, b), y: rowsTop + lerp(92, 30, b), size: lerp(44, 26, b) }
  let piece: Box | null = null
  if (sel && p > 1) {
    const bg = bookGeom(sel)
    piece = { x: 12, y: rowsTop + bg.pieceTop, w: width - 24, h: 52 * b }
  }
  return { width, height: sceneHeight(data, width), cell: { w: cw, h: cs.h, gap: cs.gap }, roadY: ROAD_Y, road, roadIndex, rowsTop, contentRight, rows, frame, marks, sheetRows, number, piece }
}

/** 누를 수 있는 자리(화면 단추 덮개용). 고른 칸은 틀의 머리줄. */
export function hitBoxes(l: SceneLayout, data: GuideSceneData, selected: string | null): { id: string; box: Box }[] {
  return data.missing.map((c) => {
    const r = l.rows[c.id]
    return { id: c.id, box: c.id === selected && l.frame ? { x: l.frame.x, y: l.frame.y, w: l.frame.w, h: 52 } : { x: r.x, y: r.y, w: Math.max(r.w, 1), h: r.h } }
  })
}

export { markRowWidth }
