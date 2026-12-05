// apps/web/src/components/csat/goal/scene/BookPiece.tsx
// 교재 — 빈 칸을 메우는 조각. 단원 · 꼭지가 조각의 마디이고, 오늘 할 꼭지 하나만 다른 색.
// 교재가 없는 칸은 점선 빈 조각.
import type { SceneCell } from './types'
import { INK, RULE, SOFT, TODAY, clamp01, type SceneLayout } from './layout'

export function BookPiece({ cell, layout: l, p }: { cell: SceneCell; layout: SceneLayout; p: number }) {
  const b = clamp01(p - 1)
  const box = l.piece
  if (!box || b <= 0) return null
  const full = 52
  const y = box.y
  // 조각은 틀 아래 선에서 자라난다(높이만) — 마디는 처음부터 제자리
  const h = full * b
  if (!cell.book) {
    return (
      <g opacity={b}>
        <rect x={box.x} y={y} width={box.w} height={h} rx={6} fill="#fff" stroke={INK} strokeWidth={1.5} strokeDasharray="6 5" />
        <text x={box.x + box.w / 2} y={y + h / 2 + 5} fontSize={15} fontWeight={700} fill={SOFT} textAnchor="middle">교재 없음</text>
      </g>
    )
  }
  if (cell.book.lessons.length === 0) {
    return (
      <g opacity={b}>
        <rect x={box.x} y={y} width={box.w} height={h} rx={6} fill="#fff" stroke={INK} strokeWidth={1.5} />
        <text x={box.x + box.w / 2} y={y + h / 2 + 5} fontSize={15} fontWeight={700} fill={INK} textAnchor="middle">{cell.book.label}</text>
      </g>
    )
  }
  const lessons = [...cell.book.lessons].sort((p1, p2) => p1.unitNo - p2.unitNo || p1.lessonNo - p2.lessonNo)
  const units = [...new Set(lessons.map((x) => x.unitNo))]
  const uGap = 14
  const lGap = 4
  const segW = (box.w - (lessons.length - units.length) * lGap - (units.length - 1) * uGap) / Math.max(1, lessons.length)
  let x = box.x
  const segs = lessons.map((x0, i) => {
    if (i > 0) x += lessons[i - 1].unitNo !== x0.unitNo ? uGap : lGap
    const s = { ...x0, x }
    x += segW
    return s
  })
  const today = segs.find((s) => s.today) ?? null
  const unitSpans = units.map((u) => { const ss = segs.filter((s) => s.unitNo === u); return { u, x: ss[0].x, w: ss[ss.length - 1].x + segW - ss[0].x } })
  return (
    <g>
      <text x={box.x} y={y - 12} fontSize={14} fontWeight={700} fill={INK} opacity={b}>{cell.book.label}</text>
      {segs.map((s) => (
        <rect key={`${s.unitNo}-${s.lessonNo}`} x={s.x + 1} y={y + full - h + 1} width={segW - 2} height={Math.max(0, h - 2)} rx={4}
          fill={s.today ? TODAY : s.done ? INK : '#fff'} stroke={s.today ? TODAY : INK} strokeWidth={1.5} />
      ))}
      {unitSpans.map((u) => (
        <g key={u.u} opacity={b}>
          <line x1={u.x} x2={u.x + u.w} y1={y + full + 10} y2={y + full + 10} stroke={RULE} strokeWidth={2} />
          <text x={u.x} y={y + full + 28} fontSize={13} fontWeight={600} fill={SOFT}>{u.u}단원</text>
        </g>
      ))}
      {today && (
        <g opacity={b}>
          <text x={today.x + segW / 2} y={y + full / 2 + 6} fontSize={15} fontWeight={800} fill="#fff" textAnchor="middle">오늘</text>
          <text x={today.x} y={y + full + 48} fontSize={15} fontWeight={700} fill={TODAY}>{today.unitNo}단원 {today.lessonNo}꼭지 · {today.items}문항</text>
        </g>
      )}
    </g>
  )
}
