// apps/web/src/components/csat/goal/scene/WalkScene.tsx
// 꼭지를 마친 순간 — 길 위 내 자리가 가운데, 그 아래 확인 줄(✓/✗ 네모, 그대로)과 걸음 줄(둥근 점, 하나가 찬다).
// 진행도 p(0 = 마치기 전 · 1 = 걸음 하나가 찬 뒤)와 자료만 받는다 — 시계를 읽지 않는다(화면 · 영상 공용).
// 걸음이 다 차도 자리 칸은 빈 칸(점선)으로 남는다. 자리를 채우는 것은 다음 시험의 확인 줄뿐이다.
import type { SceneCell } from './types'
import { INK, MARK, RULE, SOFT, clamp01, lerp, trailOf, type MarkPos } from './layout'
import { Mark, TrailMarks } from './ResponseMarks'

export const WALK_W = 640

export interface WalkData {
  /** 이 꼭지의 교재가 놓인 자리 — 찾지 못하면 null(걸음 줄만 그린다) */
  cell: SceneCell | null
  /** 마친 뒤의 걸음 */
  steps: { done: number; total: number }
  /** 이번에 새로 찬 걸음이 있다(이미 마친 꼭지를 다시 풀었으면 false) */
  fresh: boolean
}

export function walkHeight(d: WalkData): number {
  return d.cell ? 228 : 120
}

export function WalkScene({ data, p, title }: { data: WalkData; p: number; title?: string }) {
  const t = clamp01(p)
  const w = WALK_W
  const h = walkHeight(data)
  const cx = w / 2
  const roadY = 40
  const cellW = 34
  const c = data.cell
  // 확인 줄 · 걸음 줄은 길 칸 아래 가운데 정렬(줄 폭만큼 왼쪽으로)
  const marks = c ? c.sheets.reduce((n, s) => n + s.marks.length, 0) : 0
  const pendingN = !c ? 0 : c.short === 'none' ? 0 : (c.short ?? 0) > 0 ? (c.short as number) : 1
  const checkW = marks * (MARK + 4) + pendingN * (MARK + 4) + 120
  const box = { x: Math.max(60, cx - checkW / 2), y: roadY + 56, w: checkW, h: 104 }
  const trail = c ? trailOf({ ...c, steps: data.steps }, box) : null
  const before = data.fresh ? data.steps.done - 1 : data.steps.done
  const dots = (trail?.dots ?? Array.from({ length: data.steps.total }, (_, i) => ({ x: Math.max(12, cx - (data.steps.total * 14) / 2) + 5 + i * 14, y: 60, r: 5, filled: i < data.steps.done })))
  const newIndex = data.fresh ? data.steps.done - 1 : -1
  let x0 = 0
  const markPos: MarkPos[] = []
  c?.sheets.forEach((s, j) => {
    s.marks.forEach((good, m) => markPos.push({ cell: c.id, x: box.x + x0 + m * (MARK + 4), y: box.y + 48, size: MARK, good, sheet: j, index: m }))
    x0 += s.marks.length * (MARK + 4) + 10
  })
  return (
    <svg width="100%" viewBox={`0 0 ${w} ${h}`} role="img" aria-label={title} style={{ display: 'block', maxWidth: w, fontFamily: 'inherit' }} data-testid="walk-scene" data-p={t >= 1 ? 'after' : t <= 0 ? 'before' : 'moving'}>
      {c && (
        <g>
          {/* 길 — 내 자리가 가운데. 양옆 칸은 이어진 길만 보이게 흐리게 */}
          <line x1={0} x2={w} y1={roadY + 17} y2={roadY + 17} stroke={RULE} strokeWidth={2} />
          {[-2, -1, 1, 2].map((k) => <rect key={k} x={cx - cellW / 2 + k * (cellW + 10)} y={roadY} width={cellW} height={34} rx={3} fill="#fff" stroke={RULE} strokeWidth={2} />)}
          <rect data-walk-cell="open" x={cx - cellW / 2 + 1} y={roadY + 1} width={cellW - 2} height={32} rx={3} fill="#fff" stroke={INK} strokeWidth={2} strokeDasharray="4 3" />
          <text x={cx} y={roadY - 12} fontSize={17} fontWeight={700} fill={INK} textAnchor="middle">{c.name}{c.gate ? ' ◆' : ''}</text>
          <path d={`M${cx} ${roadY + 34} V${box.y + 8}`} stroke={SOFT} strokeWidth={1.5} fill="none" />
          <text x={box.x - 12} y={box.y + 65} fontSize={13} fontWeight={700} fill={SOFT} textAnchor="end">확인</text>
          <text x={box.x - 12} y={box.y + 104} fontSize={13} fontWeight={700} fill={SOFT} textAnchor="end">걸음</text>
          <g opacity={trail?.faded ? 0.5 : 1}>{markPos.map((m) => <Mark key={`${m.sheet}-${m.index}`} m={m} />)}</g>
          {trail && <TrailMarks id={c.id} t={{ ...trail, dots: [] }} />}
        </g>
      )}
      {dots.map((d, i) => {
        const isNew = i === newIndex
        const filled = isNew ? t : i < before ? 1 : 0
        const y = c ? d.y + 8 : d.y
        return (
          <g key={i} data-step={i < data.steps.done && (!isNew || t >= 1) ? 'done' : 'left'} data-new={isNew ? 'true' : undefined}>
            <circle cx={d.x} cy={y} r={d.r} fill="#fff" stroke={INK} strokeWidth={1.5} />
            {filled > 0 && <circle cx={d.x} cy={y} r={lerp(isNew ? 1.5 : d.r, d.r, isNew ? t : 1)} fill={INK} opacity={isNew ? t : 1} />}
            {/* 방금 찬 걸음 — 움직임을 줄여도 전 · 후가 보이게 고리로 표시 */}
            {isNew && t >= 1 && <circle cx={d.x} cy={y} r={d.r + 3.5} fill="none" stroke={INK} strokeWidth={1} />}
          </g>
        )
      })}
    </svg>
  )
}
