// apps/web/src/components/csat/goal/scene/WalkScene.tsx
// 꼭지를 마친 순간 — 길 위 내 자리가 가운데, 그 아래 확인 줄(✓/✗ 네모, 그대로)과 걸음 줄(둥근 점, 하나가 찬다).
// 진행도 p(0 = 마치기 전 · 1 = 걸음 하나가 찬 뒤)와 자료만 받는다 — 시계를 읽지 않는다(화면 · 영상 공용).
// 걸음이 다 차도 자리 칸은 빈 칸(점선)으로 남는다. 자리를 채우는 것은 다음 시험의 확인 줄뿐이다.
// 검수 묶음1 ①: 학습자가 가장 자주 만나는 순간이라 길 표시의 두 배 크기로 그린다. 이름 없는 길 조각은 두지 않는다.
import type { SceneCell } from './types'
import { INK, MARK, RULE, SOFT, clamp01, lerp, type MarkPos } from './layout'
import { Mark } from './ResponseMarks'

export const WALK_W = 640
/** 완료 장면의 확인 네모 · 걸음 점 — 길(MARK 24 · 반지름 5)의 두 배 */
export const WALK_MARK = MARK * 2
export const WALK_DOT_R = 10
const GAP = 8
const DOT_GAP = 30

export interface WalkData {
  /** 이 꼭지의 교재가 놓인 자리 — 찾지 못하면 null(걸음 줄만 그린다) */
  cell: SceneCell | null
  /** 마친 뒤의 걸음 */
  steps: { done: number; total: number }
  /** 이번에 새로 찬 걸음이 있다(이미 마친 꼭지를 다시 풀었으면 false) */
  fresh: boolean
}

export function walkHeight(d: WalkData): number {
  return d.cell ? 300 : 110
}

/** 확인 줄 끝의 빈 네모 수 — 길과 같은 규칙(다음 시험 1 · 모자라면 N · 본 문제 없음 0) */
function pendingOf(c: SceneCell): number {
  return c.short === 'none' ? 0 : (c.short ?? 0) > 0 ? (c.short as number) : 1
}

export function WalkScene({ data, p, title, lit = null }: { data: WalkData; p: number; title?: string; lit?: 'steps' | 'checks' | null }) {
  const t = clamp01(p)
  const w = WALK_W
  const h = walkHeight(data)
  const cx = w / 2
  const c = data.cell
  const roadY = 44
  const cellW = 56
  const marks = c ? c.sheets.reduce((n, s) => n + s.marks.length, 0) : 0
  const pendingN = c ? pendingOf(c) : 0
  const label = !c ? '' : c.short === 'none' ? '아직 본 문제가 없어요' : (c.short ?? 0) > 0 ? `${c.short}문제 더 보면 정해져요` : '다음 시험'
  // 네모가 많아도 한 줄에 들어오게 — 넘치면 줄인다(최소 길과 같은 크기)
  const size = Math.max(MARK, Math.min(WALK_MARK, Math.floor((w - 140 - label.length * 15) / Math.max(1, marks + pendingN)) - GAP))
  const checkW = (marks + pendingN) * (size + GAP) + (c ? Math.max(0, c.sheets.length - 1) * 12 : 0) + label.length * 15
  const left = Math.max(70, cx - checkW / 2)
  const checkY = roadY + 84
  const stepY = checkY + size + 52
  const dotGap = Math.min(DOT_GAP, (w - 140) / Math.max(1, data.steps.total))
  const dotsLeft = c ? left + WALK_DOT_R : Math.max(WALK_DOT_R + 4, cx - (data.steps.total * dotGap) / 2 + WALK_DOT_R)
  const dotY = c ? stepY : h / 2
  const before = data.fresh ? data.steps.done - 1 : data.steps.done
  const newIndex = data.fresh ? data.steps.done - 1 : -1
  let x0 = 0
  const markPos: MarkPos[] = []
  c?.sheets.forEach((s, j) => {
    s.marks.forEach((good, m) => markPos.push({ cell: c.id, x: left + x0 + m * (size + GAP), y: checkY, size, good, sheet: j, index: m }))
    x0 += s.marks.length * (size + GAP) + 12
  })
  const pendX = left + (c && c.sheets.length ? x0 - 12 : 0)
  const faded = !!c && c.short !== undefined && c.short !== 0
  return (
    <svg width="100%" viewBox={`0 0 ${w} ${h}`} role="img" aria-label={title} style={{ display: 'block', maxWidth: w, fontFamily: 'inherit' }} data-testid="walk-scene" data-p={t >= 1 ? 'after' : t <= 0 ? 'before' : 'moving'}>
      {c && (
        <g>
          {/* 길 — 내 자리 하나만. 이름이 없는 칸은 그리지 않는다 */}
          <line x1={40} x2={w - 40} y1={roadY + 20} y2={roadY + 20} stroke={RULE} strokeWidth={2} />
          <rect data-walk-cell="open" x={cx - cellW / 2 + 1} y={roadY + 1} width={cellW - 2} height={38} rx={4} fill="#fff" stroke={INK} strokeWidth={2} strokeDasharray="4 3" />
          <text x={cx} y={roadY - 14} fontSize={20} fontWeight={700} fill={INK} textAnchor="middle">{c.name}{c.gate ? ' ◆' : ''}</text>
          <path d={`M${cx} ${roadY + 40} V${checkY - 12}`} stroke={SOFT} strokeWidth={1.5} fill="none" />
          <text x={left - 14} y={checkY + size * 0.66} fontSize={15} fontWeight={700} fill={SOFT} textAnchor="end">확인</text>
          <text x={left - 14} y={stepY + 5} fontSize={15} fontWeight={700} fill={SOFT} textAnchor="end">걸음</text>
          {/* 길 강의가 이 줄을 가리킬 때 — 테두리만(SVG 묶음에는 outline 이 그려지지 않아 사각형으로) */}
          {lit === 'checks' && <rect data-lit="checks" x={left - 62} y={checkY - 10} width={Math.min(w - (left - 62) - 4, checkW + 72)} height={size + 20} rx={8} fill="none" stroke="var(--p, #4A2BC2)" strokeWidth={3} />}
          <g opacity={faded ? 0.5 : 1} data-lecture-target="goal:cell-checks">
            {markPos.map((m) => <Mark key={`${m.sheet}-${m.index}`} m={m} />)}
            {Array.from({ length: pendingN }, (_, i) => <rect key={i} data-pending="true" x={pendX + i * (size + GAP) + 1} y={checkY + 1} width={size - 2} height={size - 2} rx={size * 0.18} fill="#fff" stroke={INK} strokeWidth={1.5} strokeDasharray="5 4" />)}
          </g>
          <text x={pendX + pendingN * (size + GAP) + 6} y={checkY + size * 0.64} fontSize={16} fontWeight={600} fill={SOFT}>{label}</text>
        </g>
      )}
      {lit === 'steps' && (() => {
        const x = c ? left - 62 : dotsLeft - WALK_DOT_R - 8
        const end = dotsLeft + Math.max(0, data.steps.total - 1) * dotGap + WALK_DOT_R + 8
        return <rect data-lit="steps" x={Math.max(2, x)} y={dotY - WALK_DOT_R - 10} width={Math.min(w - 4, end - Math.max(2, x))} height={2 * WALK_DOT_R + 20} rx={8} fill="none" stroke="var(--p, #4A2BC2)" strokeWidth={3} />
      })()}
      <g data-lecture-target="goal:cell-steps">
      {Array.from({ length: data.steps.total }, (_, i) => {
        const x = dotsLeft + i * dotGap
        const r = Math.min(WALK_DOT_R, dotGap / 2 - 2)
        const isNew = i === newIndex
        const filled = isNew ? t : i < before ? 1 : 0
        return (
          <g key={i} data-step={i < data.steps.done && (!isNew || t >= 1) ? 'done' : 'left'} data-new={isNew ? 'true' : undefined}>
            <circle cx={x} cy={dotY} r={r} fill="#fff" stroke={INK} strokeWidth={2} />
            {filled > 0 && <circle cx={x} cy={dotY} r={lerp(isNew ? 2 : r, r, isNew ? t : 1)} fill={INK} opacity={isNew ? t : 1} />}
            {/* 방금 찬 걸음 — 굵은 고리 · 움직임을 줄여도 전 · 후가 보인다 */}
            {isNew && t >= 1 && <circle data-new-ring="true" cx={x} cy={dotY} r={r + 5} fill="none" stroke={INK} strokeWidth={2.5} />}
          </g>
        )
      })}
      </g>
    </svg>
  )
}
