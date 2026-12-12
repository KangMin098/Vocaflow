// apps/web/src/components/play-kid/Figure.tsx
//
// 그림 자산 없이 SVG 로 그리는 낱말 그림 — 색(칠한 원) · 모양 · 수(점).
// `tint` 가 있으면 모양을 그 색으로 칠한다(한 줄 따라 읽기의 「수 색 모양」 그림).

import type { KidWord } from '@/lib/play-kid/drawables'

const INK = '#3A3530'

function Shape({ id, fill }: { id: string; fill: string }) {
  switch (id) {
    case 'star':
      return <polygon points="50,8 61,38 93,38 67,57 77,89 50,70 23,89 33,57 7,38 39,38" fill={fill} stroke={INK} strokeWidth={3} strokeLinejoin="round" />
    case 'sun':
      return (
        <g stroke={INK} strokeWidth={3}>
          {Array.from({ length: 8 }, (_, i) => {
            const a = (i * Math.PI) / 4
            return <line key={i} x1={50 + 30 * Math.cos(a)} y1={50 + 30 * Math.sin(a)} x2={50 + 44 * Math.cos(a)} y2={50 + 44 * Math.sin(a)} strokeLinecap="round" />
          })}
          <circle cx={50} cy={50} r={22} fill={fill} />
        </g>
      )
    case 'moon':
      return <path d="M62 10 A40 40 0 1 0 62 90 A30 30 0 1 1 62 10 Z" fill={fill} stroke={INK} strokeWidth={3} strokeLinejoin="round" />
    default:
      return <rect x={14} y={14} width={72} height={72} rx={6} fill={fill} stroke={INK} strokeWidth={3} />
  }
}

const SHAPE_DEFAULT: Record<string, string> = { star: '#E6C23A', sun: '#E08A33', moon: '#F2E6B0', box: '#C9A574' }

/** `className` 을 주면 크기는 CSS 가 정한다(카드 폭에 맞춰 늘어나는 그림 — 예: `h-auto w-full`). */
export function Figure({ word, tint, size = 96, className }: { word: KidWord; tint?: string; size?: number; className?: string }) {
  const box = className ? { className } : { width: size, height: size }
  if (word.kind === 'color') {
    return (
      <svg {...box} viewBox="0 0 100 100" aria-hidden="true">
        <circle cx={50} cy={50} r={40} fill={String(word.value)} stroke={INK} strokeWidth={3} />
      </svg>
    )
  }
  if (word.kind === 'shape') {
    return (
      <svg {...box} viewBox="0 0 100 100" aria-hidden="true">
        <Shape id={String(word.value)} fill={tint ?? SHAPE_DEFAULT[String(word.value)] ?? '#ccc'} />
      </svg>
    )
  }
  const n = Number(word.value)
  const cols = n > 5 ? 5 : n
  const rows = Math.ceil(n / cols)
  return (
    <svg {...box} viewBox="0 0 100 100" aria-hidden="true">
      {Array.from({ length: n }, (_, i) => {
        const c = i % cols
        const r = Math.floor(i / cols)
        const cx = 50 + (c - (cols - 1) / 2) * 18
        const cy = 50 + (r - (rows - 1) / 2) * 22
        return <circle key={i} cx={cx} cy={cy} r={7} fill={INK} />
      })}
    </svg>
  )
}
