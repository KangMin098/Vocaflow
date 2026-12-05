// apps/web/src/components/csat/goal/scene/ResponseMarks.tsx
// 응답 — 내가 푼 문항 하나가 표시 하나. 고른 칸에서는 1차 · 2차 줄로 갈라지고 채움 막대의 길이로 변화가 보인다.
// 같은 표시가 길 → 응답 → 교재 위 흔적까지 이어진다(사라졌다 새로 나타나지 않음).
import type { GuideSceneData } from './types'
import { INK, MISS, OK, RULE, SOFT, clamp01, lerp, type MarkPos, type SceneLayout } from './layout'

export function Mark({ m }: { m: MarkPos }) {
  const s = m.size
  if (m.good) return (
    <g transform={`translate(${m.x} ${m.y})`}>
      <rect width={s} height={s} rx={s * 0.18} fill={OK} />
      <path d={`M${s * 0.26} ${s * 0.52} L${s * 0.43} ${s * 0.68} L${s * 0.75} ${s * 0.33}`} stroke="#fff" strokeWidth={Math.max(2, s * 0.1)} fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </g>
  )
  return (
    <g transform={`translate(${m.x} ${m.y})`}>
      <rect x={1} y={1} width={s - 2} height={s - 2} rx={s * 0.18} fill="#fff" stroke={MISS} strokeWidth={2} />
      <path d={`M${s * 0.33} ${s * 0.33} L${s * 0.67} ${s * 0.67} M${s * 0.67} ${s * 0.33} L${s * 0.33} ${s * 0.67}`} stroke={MISS} strokeWidth={Math.max(1.8, s * 0.08)} strokeLinecap="round" />
    </g>
  )
}

export function ResponseMarks({ data, layout: l, selected, p }: { data: GuideSceneData; layout: SceneLayout; selected: string | null; p: number }) {
  const a = clamp01(p)
  const b = clamp01(p - 1)
  const sel = data.missing.find((c) => c.id === selected) ?? null
  const bigText = sel ? sel.sheets.map((s) => `${s.marks.filter(Boolean).length}/${s.marks.length}`).join(' → ') : ''
  return (
    <g>
      {l.frame && (
        <rect x={l.frame.x} y={l.frame.y} width={l.frame.w} height={l.frame.h} rx={8} fill="#fff" stroke={INK} strokeWidth={1.5} opacity={a} />
      )}
      {data.missing.map((c) => {
        const box = l.rows[c.id]
        const isSel = c.id === selected
        const nameSize = isSel ? lerp(17, 22, a) - 4 * b : 17
        const x = isSel ? lerp(0, 12, a) : box.x
        return (
          <g key={c.id}>
            <text x={x} y={box.y + (isSel ? lerp(18, 30, a) : 18)} fontSize={nameSize} fontWeight={700} fill={INK}>{c.name}{c.gate ? " ◆" : ""}</text>
            {/* 합계는 줄 끝 — 고르면 큰 숫자에 자리를 내준다 */}
            <text x={box.x + (isSel ? l.contentRight : box.w)} y={box.y + 18} fontSize={17} fontWeight={600} fill={SOFT} textAnchor="end" opacity={isSel ? 1 - a : 1} style={{ fontVariantNumeric: 'tabular-nums' }}>{c.correct}/{c.n}</text>
          </g>
        )
      })}
      {sel && a > 0 && (
        <text x={l.number.x} y={l.number.y} fontSize={l.number.size} fontWeight={800} fill={INK} opacity={a} style={{ fontVariantNumeric: 'tabular-nums', letterSpacing: '-0.02em' }}>{bigText}</text>
      )}
      {sel && a > 0 && l.sheetRows.map((r) => {
        const track = r.n * (r.size + lerp(8, 6, b)) - lerp(8, 6, b)
        const fill = r.n ? (track * r.correct) / r.n : 0
        return (
          <g key={r.label} opacity={a}>
            <text x={12} y={r.y + r.size * 0.68} fontSize={lerp(14, 12, b)} fontWeight={700} fill={SOFT}>{r.label}</text>
            <g opacity={1 - b}>
              <rect x={r.x} y={r.y + r.size + 10} width={track} height={6} rx={3} fill={RULE} />
              <rect x={r.x} y={r.y + r.size + 10} width={fill} height={6} rx={3} fill={OK} />
              <text x={r.x + track + 12} y={r.y + r.size * 0.7} fontSize={18} fontWeight={700} fill={INK} style={{ fontVariantNumeric: 'tabular-nums' }}>{r.correct}/{r.n}</text>
            </g>
          </g>
        )
      })}
      {l.marks.map((m) => <Mark key={`${m.cell}-${m.sheet}-${m.index}`} m={m} />)}
    </g>
  )
}
