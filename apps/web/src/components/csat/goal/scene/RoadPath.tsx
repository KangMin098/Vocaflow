// apps/web/src/components/csat/goal/scene/RoadPath.tsx
// 길 — 필수 능력 14칸이 지금 등급에서 목표 등급까지 이어진 한 줄. 안정 칸은 채움, 남은 칸은 비움.
// 순수 SVG: 배치(layout)와 진행도만 받는다.
import type { GuideSceneData } from './types'
import { INK, RULE, SOFT, TODAY, clamp01, type SceneLayout } from './layout'

export function RoadPath({ data, layout: l, selected, p, hasBook }: { data: GuideSceneData; layout: SceneLayout; selected: string | null; p: number; hasBook: boolean }) {
  const a = clamp01(p)
  const b = clamp01(p - 1)
  const y = l.roadY + l.cell.h / 2
  const last = l.road[l.road.length - 1]
  const first = data.firstId ? l.road[l.roadIndex[data.firstId]] : null
  return (
    <g>
      <text x={0} y={24} fontSize={24} fontWeight={800} fill={INK}>{data.score === null ? '' : `${data.score}점 · `}{data.grade ?? '—'}등급</text>
      <text x={l.width} y={24} fontSize={24} fontWeight={800} fill={INK} textAnchor="end">목표 {data.targetGrade ?? '—'}등급</text>
      <line x1={0} x2={last ? last.x + last.w : l.width} y1={y} y2={y} stroke={INK} strokeWidth={2} />
      {data.road.map((r, i) => {
        const c = l.road[i]
        return r.stable
          ? <rect key={r.id} x={c.x} y={c.y} width={c.w} height={c.h} rx={3} fill={INK} />
          : <rect key={r.id} x={c.x + 1} y={c.y + 1} width={c.w - 2} height={c.h - 2} rx={3} fill="#fff" stroke={INK} strokeWidth={2} strokeDasharray={r.id === selected ? undefined : '4 3'} />
      })}
      {/* 고른 빈 칸에 오늘 조각이 들어가는 자리 — 교재 단계에서 차오른다 */}
      {selected && hasBook && b > 0 && (() => {
        const c = l.road[l.roadIndex[selected]]
        const h = (c.h - 8) * b
        return <rect x={c.x + 4} y={c.y + c.h - 4 - h} width={c.w - 8} height={h} rx={1.5} fill={TODAY} />
      })()}
      {first && (
        <g>
          <text x={first.x + first.w / 2} y={l.roadY - 8} fontSize={13} fontWeight={700} fill={INK} textAnchor="middle">먼저</text>
        </g>
      )}
      {/* 빈 칸에서 그 칸의 줄(또는 틀)까지 내려오는 끈 */}
      {data.missing.map((c) => {
        const cell = l.road[l.roadIndex[c.id]]
        if (!cell) return null
        const box = l.rows[c.id]
        const isSel = c.id === selected
        const cx = cell.x + cell.w / 2
        const top = cell.y + cell.h
        if (isSel && l.frame) {
          const ty = l.frame.y
          return <path key={c.id} d={`M${cx} ${top} V${ty}`} stroke={INK} strokeWidth={2} fill="none" />
        }
        const opacity = selected ? 1 - a : 1
        if (opacity <= 0) return null
        const my = box.y + 18
        // 줄이 그 칸보다 오른쪽까지 넓어졌으면(이름이 길 때) 줄 머리 위에서 멈춘다 — 글자 위로 끈이 지나가지 않게
        if (box.x + box.w + 6 >= cx) return <path key={c.id} d={`M${cx} ${top} V${box.y - 6}`} stroke={SOFT} strokeWidth={1.5} fill="none" opacity={opacity} />
        return <path key={c.id} d={`M${cx} ${top} V${my} H${box.x + box.w + 6}`} stroke={SOFT} strokeWidth={1.5} fill="none" opacity={opacity} />
      })}
      <line x1={0} x2={l.width} y1={l.rowsTop - 18} y2={l.rowsTop - 18} stroke={RULE} strokeWidth={1} />
    </g>
  )
}
