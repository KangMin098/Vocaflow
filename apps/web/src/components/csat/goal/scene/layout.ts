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
const ROAD_Y = 28
/** 줄 간격 — 걸음 점 줄(+92) 아래에 다음 자리 이름이 붙지 않게 30px 이상 띄운다(검수 묶음1 ④) */
export const ROW_H = 132
/** 걸음 점 줄의 줄 안 높이 */
export const STEP_ROW_Y = 92
const SHEET_ROW = 74
/** 「먼저」 줄(첫 줄)만 한 단계 크게 — 이름 글자 · 줄 높이(검수 · 12 §4). 다음 줄들은 그만큼 내려선다 */
export const FIRST_NAME_SIZE = 21
export const FIRST_EXTRA = 8
/** i 번째 자리 줄의 윗변 — 첫 줄 아래는 FIRST_EXTRA 만큼 내려선다 */
export const rowYOf = (rowsTop: number, i: number) => rowsTop + i * ROW_H + (i > 0 ? FIRST_EXTRA : 0)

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
  /** 길(p0) 줄의 확인 줄 끝 · 걸음 줄 — 고르지 않은 자리만 */
  trails: Record<string, Trail>
  /** 고르지 않은 자리의 끈 — x 는 세로로 내려오는 자리(줄 글자 오른쪽) */
  strings: Record<string, StringPath>
}

export interface StringPath { x: number; points: [number, number][] }

export interface Trail {
  /** 확인 줄 끝의 점선 빈 네모(다음 시험 1개 · 문항이 모자라면 N개) */
  pending: Box[]
  /** 그 뒤 이름표 */
  label: { x: number; y: number; text: string } | null
  /** 걸음 줄의 둥근 점 */
  dots: { x: number; y: number; r: number; filled: boolean }[]
  /** 문항이 모자라 아직 정해지지 않은 자리 — 반투명 */
  faded: boolean
}

/** 글자 너비 어림 — 한글은 글자 크기만큼, 나머지는 0.6 배. SVG 이름표가 겹치지 않게 자리를 잡는 데만 쓴다 */
export function textWidth(text: string, size: number): number {
  let w = 0
  for (const ch of text) w += /[ㄱ-힝◆]/.test(ch) ? size : ch === ' ' ? size * 0.3 : size * 0.6
  return w
}

export const NAME_SIZE = 17
const COUNT_GAP = 16
export const STEP_R = 5
const STEP_GAP = 14

/** 줄 머리(이름 + 합계)가 겹치지 않는 최소 폭 */
export function rowHeadWidth(c: SceneCell, nameSize = NAME_SIZE): number {
  return textWidth(`${c.name}${c.gate ? ' ◆' : ''}`, nameSize) + COUNT_GAP + textWidth(countText(c), NAME_SIZE)
}
/** 줄 끝 수 — 닫힌 줄에 「지금」 값이 있으면 그것(검수 첫화면 ③), 아니면 합계 */
export const countText = (c: SceneCell) => (c.now ? `지금 ${c.now}` : `${c.correct}/${c.n}`)

/** 확인 줄 끝 · 걸음 줄 — 자리 상태(채움 · 안정)는 바꾸지 않는다. 걸음이 다 차도 같은 모양 */
export function trailOf(c: SceneCell, box: Box): Trail {
  const marks = c.sheets.reduce((n, s) => n + s.marks.length, 0)
  const end = box.x + marks * (MARK + GAP) + Math.max(0, c.sheets.length - 1) * 10
  const y = box.y + 48
  const short = c.short ?? 0
  const count = short === 'none' ? 0 : short > 0 ? short : 1
  const pending = Array.from({ length: count }, (_, i) => ({ x: end + i * (MARK + GAP), y, w: MARK, h: MARK }))
  const lx = end + count * (MARK + GAP) + 4
  const text = short === 'none' ? '아직 본 문제가 없어요' : short > 0 ? `${short}문제 더 보면 정해져요` : '다음 시험'
  const label = { x: short === 'none' ? end : lx, y: y + MARK * 0.68, text }
  const dots = c.steps ? Array.from({ length: c.steps.total }, (_, i) => ({ x: box.x + STEP_R + i * STEP_GAP, y: box.y + STEP_ROW_Y, r: STEP_R, filled: i < c.steps!.done })) : []
  return { pending, label, dots, faded: short !== 0 }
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

/** 장면 높이 — 닫힌 상태에서는 줄만큼만. 자리를 열었을 때 쓸 여유를 미리 잡지 않는다(검수 묶음3 ①).
 *  selected 를 넘기지 않으면(undefined) 예전처럼 가장 큰 열린 높이 */
export function sceneHeight(data: GuideSceneData, width: number, selected?: string | null) {
  const top = ROAD_Y + cellSize(width).h + 46
  let max = top + data.missing.length * ROW_H + (data.missing.length > 0 ? FIRST_EXTRA : 0)
  const open = selected === undefined ? data.missing : data.missing.filter((c) => c.id === selected)
  for (const c of open) {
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

/** 열린 자리의 큰 숫자 — 가장 최근 회차의 맞힌 수/문항 수 하나. 회차 줄이 없으면 빈 글자 */
export function bigNumberOf(sel: SceneCell | null): string {
  const last = sel?.sheets.at(-1)
  return last ? `${last.marks.filter(Boolean).length}/${last.marks.length}` : ''
}

export function sceneLayout(data: GuideSceneData, width: number, selected: string | null, p: number): SceneLayout {
  const cs = cellSize(width)
  const n = data.road.length || 14
  const cw = (width - (n - 1) * cs.gap) / n
  const road = data.road.map((_, i) => ({ x: i * (cw + cs.gap), y: ROAD_Y, w: cw, h: cs.h }))
  const roadIndex: Record<string, number> = {}
  data.road.forEach((r, i) => { roadIndex[r.id] = i })
  const firstMissing = Math.min(...data.missing.map((c) => roadIndex[c.id] ?? n))
  // 줄은 「먼저」 칸 왼쪽에 서지만, 이름과 합계가 겹칠 만큼 좁아지지는 않는다(길이 19자리가 되며 1440 폭에서 겹쳤다)
  const headW = Math.max(0, ...data.missing.map((c, i) => rowHeadWidth(c, i === 0 ? FIRST_NAME_SIZE : NAME_SIZE)))
  const contentRight = Math.min(width, Math.max((road[firstMissing]?.x ?? width) - 14, headW))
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
    const from: Box = { x: 0, y: rowYOf(rowsTop, si), w: contentRight, h: ROW_H - 8 + (si === 0 ? FIRST_EXTRA : 0) }
    frame = { x: lerp(from.x, 0, a), y: lerp(from.y, rowsTop, a), w: lerp(from.w, width, a), h: lerp(from.h, frameH, a) }
  }

  // 다른 칸 줄은 틀 아래로 비켜 선다(같은 줄이 이어서 움직임)
  const rows: Record<string, Box> = {}
  let k = 0
  data.missing.forEach((c, i) => {
    const base: Box = { x: 0, y: rowYOf(rowsTop, i), w: contentRight, h: ROW_H - 8 + (i === 0 ? FIRST_EXTRA : 0) }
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
        const p0 = { x: x0 + m * (MARK + GAP), y: rowYOf(rowsTop, si) + 48, size: MARK }
        if (!isSel) { marks.push({ x: box.x + x0 + m * (MARK + GAP), y: box.y + 48, size: MARK, good, sheet: j, index: m, cell: c.id }); return }
        const p1 = { x: 56 + m * (rg.size + 8), y: yR, size: rg.size }
        const p2 = { x: 56 + m * (MARK + 6), y: yB, size: MARK }
        const q = p <= 1 ? { t: a, f: p0, to: p1 } : { t: b, f: p1, to: p2 }
        marks.push({ x: lerp(q.f.x, q.to.x, q.t), y: lerp(q.f.y, q.to.y, q.t), size: lerp(q.f.size, q.to.size, q.t), good, sheet: j, index: m, cell: c.id })
      })
      x0 += s.marks.length * (MARK + GAP) + 10
    })
  }

  // 큰 숫자는 지금 값 하나(가장 최근 회차) — 회차 사이 변화는 회차 줄의 작은 글자로만(검수 첫화면 ③). 교재에서는 머리줄 오른쪽 이름표 크기로
  const numText = bigNumberOf(sel)
  const endX = width - 12 - numText.length * 26 * 0.56
  const number = { x: lerp(12, endX, b), y: rowsTop + lerp(92, 30, b), size: lerp(44, 26, b) }
  let piece: Box | null = null
  if (sel && p > 1) {
    const bg = bookGeom(sel)
    piece = { x: 12, y: rowsTop + bg.pieceTop, w: width - 24, h: 52 * b }
  }
  const trails: Record<string, Trail> = {}
  for (const c of data.missing) if (c.id !== sel?.id) trails[c.id] = trailOf(c, rows[c.id])
  // 끈 — 길 칸에서 그 줄까지. 세로로 내려오는 x 는 그 줄과 위 줄들의 글자(이름 · 합계 · 확인 줄 끝 이름표) 오른쪽이다(검수 묶음12 ①).
  // 칸이 그보다 왼쪽이면 줄 위 여백에서 오른쪽으로 비켜 내려온다.
  const strings: Record<string, StringPath> = {}
  let detour = 0
  data.missing.forEach((c, i) => {
    const cell = road[roadIndex[c.id]]
    if (!cell || c.id === sel?.id) return
    const box = rows[c.id]
    const cx = cell.x + cell.w / 2
    const top = cell.y + cell.h
    let clear = box.x + box.w
    for (let j = 0; j <= i; j++) {
      const o = data.missing[j]
      if (o.id === sel?.id) continue
      clear = Math.max(clear, rows[o.id].x + rows[o.id].w)
      const t = j < i ? trails[o.id] : null
      if (t?.label) clear = Math.max(clear, t.label.x + textWidth(t.label.text, 13))
      else if (t && t.pending.length) clear = Math.max(clear, t.pending[t.pending.length - 1].x + MARK)
    }
    const end = box.x + box.w + 6
    const my = box.y + 18
    if (cx > clear + 6) { strings[c.id] = { x: cx, points: [[cx, top], [cx, my], [end, my]] }; return }
    const sx = Math.min(width - 3, clear + 10 + detour * 8)
    detour++
    const by = rowsTop - 26
    strings[c.id] = { x: sx, points: [[cx, top], [cx, by], [sx, by], [sx, my], [end, my]] }
  })
  return { width, height: sceneHeight(data, width, selected),cell: { w: cw, h: cs.h, gap: cs.gap }, roadY: ROAD_Y, road, roadIndex, rowsTop, contentRight, rows, frame, marks, sheetRows, number, piece, trails, strings }
}

/** 누를 수 있는 자리(화면 단추 덮개용). 고른 칸은 틀의 머리줄. */
export function hitBoxes(l: SceneLayout, data: GuideSceneData, selected: string | null): { id: string; box: Box }[] {
  return data.missing.map((c) => {
    const r = l.rows[c.id]
    return { id: c.id, box: c.id === selected && l.frame ? { x: l.frame.x, y: l.frame.y, w: l.frame.w, h: 52 } : { x: r.x, y: r.y, w: Math.max(r.w, 1), h: r.h } }
  })
}

export { markRowWidth }
