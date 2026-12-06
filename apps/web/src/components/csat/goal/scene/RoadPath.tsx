// apps/web/src/components/csat/goal/scene/RoadPath.tsx
// 길 — 필수 능력 14칸이 지금 등급에서 목표 등급까지 이어진 한 줄. 안정 칸은 채움, 남은 칸은 비움.
// 순수 SVG: 배치(layout)와 진행도만 받는다.
import type { GuideSceneData } from './types'
import { INK, RULE, SOFT, TODAY, clamp01, type SceneLayout } from './layout'

/** 가까운 목적지 밖의 남은 칸 투명도(검수 첫화면 ②) */
export const FAR = 0.35

export function RoadPath({ data, layout: l, selected, p, hasBook, near = null }: { data: GuideSceneData; layout: SceneLayout; selected: string | null; p: number; hasBook: boolean
  /** 가까운 목적지의 자리 — 있으면 그 남은 칸만 또렷한 점선, 나머지 남은 칸은 흐리게. 없으면 전부 또렷 */
  near?: readonly string[] | null }) {
  const a = clamp01(p)
  const b = clamp01(p - 1)
  const y = l.roadY + l.cell.h / 2
  const last = l.road[l.road.length - 1]
  const first = data.firstId ? l.road[l.roadIndex[data.firstId]] : null
  return (
    <g>
      {/* 길 양끝의 점수 · 목표 글자는 뺐다 — 머리 「78점 · 3등급 → 목표 2등급」과 겹친다(검수 묶음3 ⑥) */}
      <line x1={0} x2={last ? last.x + last.w : l.width} y1={y} y2={y} stroke={INK} strokeWidth={2} />
      {data.road.map((r, i) => {
        const c = l.road[i]
        return r.stable
          ? <rect key={r.id} x={c.x} y={c.y} width={c.w} height={c.h} rx={3} fill={INK} />
          : <rect key={r.id} x={c.x + 1} y={c.y + 1} width={c.w - 2} height={c.h - 2} rx={3} fill="#fff" stroke={INK} strokeWidth={2} strokeDasharray={r.id === selected ? undefined : '4 3'}
            opacity={near && !near.includes(r.id) && r.id !== selected ? FAR : 1} data-near={near ? (near.includes(r.id) ? 'true' : 'false') : undefined} />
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
        // 세로 끈은 줄 글자 오른쪽에서만 내려온다(layout.strings) — 이름 · 「다음 시험」 위를 지나지 않게
        const sp = l.strings[c.id]
        if (!sp || !box) return null
        return <path key={c.id} data-string={c.id} data-x={Math.round(sp.x)} d={sp.points.map(([x, y], k) => `${k ? 'L' : 'M'}${x} ${y}`).join(' ')} stroke={SOFT} strokeWidth={1.5} fill="none" opacity={opacity} />
      })}
      <line x1={0} x2={l.width} y1={l.rowsTop - 18} y2={l.rowsTop - 18} stroke={RULE} strokeWidth={1} />
    </g>
  )
}
