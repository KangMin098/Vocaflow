// apps/web/src/components/kids/papercut/CutPaper.tsx
// 오린 종이 그릇 — 모양 다섯 중 하나를 SVG 경로로 그리고 종이 결(색마다 방향이 다른 결)·종이 두께(위 밝은 선·아래 어두운 선)·두 겹 색 그림자를 얹는다.
// 그릇 자체는 배경색·border-radius 가 없다(색은 SVG 가 칠한다) — 「직사각형 그릇 0」 검사를 구조로 지킨다.
'use client'
import { forwardRef, useId, type CSSProperties, type ReactNode, type ButtonHTMLAttributes, type HTMLAttributes } from 'react'
import { cutPath, tagHole, tiltOf, type CutKind } from './cut-shapes'
import { grainOf, shiftPath } from './art/paper'
import { useLayer } from './game-art/context'

type Common = {
  kind: CutKind
  /** 같은 씨앗이면 같은 모양·기울기 */
  seed: number
  /** 칠할 색(CSS 값 — 보통 var(--pc-*) 토큰) */
  fill: string
  /** 가로/세로 비 — 경로 좌표계의 모양(기본 2) */
  aspect?: number
  /** 높이(그림자 길이) 1=땅에 닿음 · 2=서 있음 · 3=떠 있음 */
  lift?: 1 | 2 | 3
  /** 기울기를 끌 때(글 읽는 면 등) */
  straight?: boolean
  /** 깊이 — far(하늘·먼 층·큰 바탕: 고운 섬유) · mid · near(기본: 앞·누를 것, 보이는 결). 결의 세기·종류를 정한다 */
  depth?: 'far' | 'mid' | 'near'
  children?: ReactNode
  className?: string
  style?: CSSProperties
}

function Paper({ kind, seed, fill, aspect = 2, depth = 'near' }: Pick<Common, 'kind' | 'seed' | 'fill' | 'aspect' | 'depth'>) {
  const raw = useId().replace(/[^a-zA-Z0-9_-]/g, '')
  const W = Math.round(100 * aspect), H = 100
  const d = cutPath(kind, W, H, seed)
  const hole = kind === 'tag' ? tagHole(W, H) : null
  // 게임 그림 켬(3차 지시 §2): 같은 재료로 맞춘다 — 생성 종이(판정 통과 그림에서 오린 결)를 곱해 얹고, 바깥 두께(아래로 4 단위 어두운 겹)를 더한다.
  // 맞춘 면은 data-paper="matched" — 원화 일치 검사가 이것만 평면 조각에서 뺀다. 투명 칠(낱말 그림이 바로 서는 보기)은 그리지 않는다.
  const grain = useLayer('paper-grain')
  const matched = !!grain && fill !== 'transparent'
  return (
    <svg className="pc-cut-bg" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden="true" focusable="false" data-papercut="shape" data-cut={kind} data-depth={depth} data-paper={matched ? 'matched' : undefined} overflow="visible">
      <defs>
        <clipPath id={`c${raw}`}><path d={d} /></clipPath>
        {matched && <pattern id={`g${raw}`} patternUnits="userSpaceOnUse" width={64} height={64}><image href={grain.src} width={64} height={64} preserveAspectRatio="xMidYMid slice" /></pattern>}
      </defs>
      {matched && <path d={shiftPath(d, 4)} fill="var(--pc-edge-dark)" className="pc-edge-thick" />}
      <path d={d} fill={fill} />
      {matched && <rect width={W} height={H} fill={`url(#g${raw})`} clipPath={`url(#c${raw})`} className="pc-grain-raster" />}
      <rect width={W} height={H} fill={`url(#${depth === 'far' ? 'pc-grain' : grainOf(fill)})`} clipPath={`url(#c${raw})`} className="pc-grain-fill" />
      {/* 종이 두께 — 위쪽 안 밝은 선 + 아래쪽 어두운 선(원래 모양 XOR 옮긴 모양) */}
      <path d={`${d}${shiftPath(d, 2)}`} fillRule="evenodd" fill="var(--pc-edge-light)" clipPath={`url(#c${raw})`} className="pc-edge-top" />
      <path d={`${d}${shiftPath(d, -2.6)}`} fillRule="evenodd" fill="var(--pc-edge-dark)" clipPath={`url(#c${raw})`} className="pc-edge-bottom" />
      {hole && <circle cx={hole.x} cy={hole.y} r={hole.r} fill="var(--pc-hole)" />}
    </svg>
  )
}

function rootStyle({ seed, straight, style }: Pick<Common, 'seed' | 'straight' | 'style'>): CSSProperties {
  return { ...style, ['--pc-tilt' as string]: straight ? '0deg' : `${tiltOf(seed)}deg` }
}

/** 오린 종이 면(누를 수 없는 그릇). */
export const CutPaper = forwardRef<HTMLDivElement, Common & Omit<HTMLAttributes<HTMLDivElement>, 'children' | 'style' | 'className'>>(function CutPaper({ kind, seed, fill, aspect, lift = 1, straight, depth, children, className, style, ...rest }, ref) {
  return (
    <div ref={ref} {...rest} className={`pc-cut pc-lift-${lift}${className ? ` ${className}` : ''}`} style={rootStyle({ seed, straight, style })}>
      <Paper kind={kind} seed={seed} fill={fill} aspect={aspect} depth={depth} />
      <div className="pc-cut-body">{children}</div>
    </div>
  )
})

/** 오린 종이 단추 — 닿으면 흔들리고(css) 종이 소리를 낸다(호출부가 소리). */
export const CutButton = forwardRef<HTMLButtonElement, Common & Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children' | 'style' | 'className'>>(function CutButton({ kind, seed, fill, aspect, lift = 2, straight, depth, children, className, style, type = 'button', ...rest }, ref) {
  return (
    <button ref={ref} type={type} {...rest} className={`pc-cut pc-touch pc-lift-${lift}${className ? ` ${className}` : ''}`} style={rootStyle({ seed, straight, style })}>
      <Paper kind={kind} seed={seed} fill={fill} aspect={aspect} depth={depth} />
      <span className="pc-cut-body">{children}</span>
    </button>
  )
})

/**
 * 공용 종이 결 — 화면 루트에 한 번만 둔다. 결 넷(고른 결·가로 결·세로 결·비낀 결)을 색종이마다 나눠 쓴다
 * (art/paper.tsx 의 grainOf). 100% 배율에서 보이게 대비를 올리되, 잔 점이 반짝이지 않게 가는 섬유 쪽으로 늘였다.
 */
export function PaperDefs() {
  const dark = '0 0 0 0 0.16  0 0 0 0 0.13  0 0 0 0 0.24  0 0 0 2.4 -0.95'
  const fine = '0 0 0 0 0.2  0 0 0 0 0.17  0 0 0 0 0.28  0 0 0 1.2 -0.25'
  return (
    <svg className="pc-defs" width="0" height="0" aria-hidden="true" focusable="false" style={{ position: 'absolute' }}>
      <defs>
        <filter id="pc-noise" x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency="0.7" numOctaves="2" seed="7" stitchTiles="stitch" />
          <feColorMatrix type="matrix" values={dark} />
        </filter>
        {/* 먼 층·하늘·큰 바탕용 고운 섬유 — 높은 주파수 · 한 옥타브 · 낮은 대비(얼룩 없이) */}
        <filter id="pc-noise-fine" x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency="2.2 0.9" numOctaves="1" seed="5" stitchTiles="stitch" />
          <feColorMatrix type="matrix" values={fine} />
        </filter>
        <filter id="pc-noise-h" x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency="0.05 0.75" numOctaves="2" seed="11" stitchTiles="stitch" />
          <feColorMatrix type="matrix" values={dark} />
        </filter>
        <filter id="pc-noise-v" x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency="0.75 0.05" numOctaves="2" seed="23" stitchTiles="stitch" />
          <feColorMatrix type="matrix" values={dark} />
        </filter>
        {/* pc-grain = 큰 바탕(화면이 직접 쓰는 이름)·먼 층용 고운 섬유 · pc-grain-n/h/v/d = 앞·가운데 조각의 보이는 결 */}
        <pattern id="pc-grain" width="120" height="120" patternUnits="userSpaceOnUse">
          <rect width="120" height="120" filter="url(#pc-noise-fine)" />
        </pattern>
        <pattern id="pc-grain-n" width="140" height="140" patternUnits="userSpaceOnUse">
          <rect width="140" height="140" filter="url(#pc-noise)" />
        </pattern>
        <pattern id="pc-grain-h" width="160" height="160" patternUnits="userSpaceOnUse">
          <rect width="160" height="160" filter="url(#pc-noise-h)" />
        </pattern>
        <pattern id="pc-grain-v" width="160" height="160" patternUnits="userSpaceOnUse">
          <rect width="160" height="160" filter="url(#pc-noise-v)" />
        </pattern>
        <pattern id="pc-grain-d" width="160" height="160" patternUnits="userSpaceOnUse" patternTransform="rotate(34)">
          <rect width="160" height="160" filter="url(#pc-noise-h)" />
        </pattern>
      </defs>
    </svg>
  )
}
