// apps/web/src/components/kids/papercut/art/creatures.tsx
// 풀밭의 작은 생명 셋 — 달팽이·나비·개구리(라운드 2 지시 §4 「누르면 반응하되 어디로도 가지 않는다」).
// 같은 오린 종이 재료(§4.2) · 강조색 묶음. 몸의 부분(data-part)이 따로 묶여 CSS 가 느린 대기 움직임을 준다.
'use client'
import { ArtSvg, C, Contact, Piece, blob, capsule, cut, leaf, type ArtProps } from './paper'

/* ── 달팽이 ── */
const SN = {
  foot: cut([[10, 62], [22, 54], [60, 54], [84, 50], [92, 56], [90, 62], [70, 64]], 501, 0.6),
  neck: capsule(76, 56, 82, 36, 6, 5, 502),
  stalkL: capsule(80, 36, 76, 20, 1.6, 1.4, 503),
  stalkR: capsule(84, 36, 90, 22, 1.6, 1.4, 504),
  shell: blob(44, 34, 26, 24, 505, 0.03, 16),
  shellIn: blob(46, 36, 16, 15, 506, 0.04, 14),
  shellCore: blob(48, 37, 7, 7, 507, 0.05, 10),
}

export function Snail({ size, className, title }: ArtProps) {
  return (
    <ArtSvg name="Snail" w={100} h={70} defaultSize={44} size={size} title={title} className={className}>
      <Contact cx={50} cy={64} rx={42} ry={3.5} />
      <g className="pc-snail-body" data-part="body">
        <Piece d={SN.foot} fill={C.aYellow} lift={1} />
        <Piece d={SN.neck} fill={C.aYellow} />
        <Piece d={SN.stalkL} fill={C.aYellowDeep} edge={false} />
        <Piece d={SN.stalkR} fill={C.aYellowDeep} edge={false} />
        <circle cx={76} cy={19} r={3} fill={C.ink} />
        <circle cx={90} cy={21} r={3} fill={C.ink} />
        <circle cx={83} cy={44} r={2} fill={C.ink} />
      </g>
      <g className="pc-snail-shell" data-part="shell">
        <Piece d={SN.shell} fill={C.aPurple} lift={2} />
        <Piece d={SN.shellIn} fill={C.aPurpleDeep} edge={false} />
        <Piece d={SN.shellCore} fill={C.aPink} edge={false} />
      </g>
    </ArtSvg>
  )
}

/* ── 나비 ── */
const BF = {
  upL: leaf(28, 26, 34, 24, -150, 511),
  loL: leaf(32, 46, 24, 16, 150, 512),
  upR: leaf(62, 26, 34, 24, -30, 513),
  loR: leaf(58, 46, 24, 16, 30, 514),
  dotL: blob(24, 24, 5, 5, 515),
  dotR: blob(66, 24, 5, 5, 516),
  body: capsule(45, 22, 45, 54, 3.4, 2.6, 517),
  antL: 'M44 22 Q38 10 34 8',
  antR: 'M46 22 Q52 10 56 8',
}

export function Butterfly({ size, className, title }: ArtProps) {
  return (
    <ArtSvg name="Butterfly" w={90} h={70} defaultSize={40} size={size} title={title} className={className}>
      <g className="pc-bfly-wing pc-bfly-wing-l" data-part="wing-l">
        <Piece d={BF.upL} fill={C.aBlue} lift={1.5} />
        <Piece d={BF.loL} fill={C.aPink} />
        <Piece d={BF.dotL} fill={C.aYellow} edge={false} />
      </g>
      <g className="pc-bfly-wing pc-bfly-wing-r" data-part="wing-r">
        <Piece d={BF.upR} fill={C.aBlue} lift={1.5} />
        <Piece d={BF.loR} fill={C.aPink} />
        <Piece d={BF.dotR} fill={C.aYellow} edge={false} />
      </g>
      <g data-part="body">
        <Piece d={BF.body} fill={C.night} edge={false} />
        <path d={BF.antL} fill="none" stroke={C.night} strokeWidth={1.6} strokeLinecap="round" />
        <path d={BF.antR} fill="none" stroke={C.night} strokeWidth={1.6} strokeLinecap="round" />
      </g>
    </ArtSvg>
  )
}

/* ── 개구리 ── */
const FR = {
  legL: leaf(20, 66, 30, 12, 10, 521),
  legR: leaf(80, 66, 30, 12, 170, 522),
  body: blob(50, 54, 30, 22, 523, 0.03, 16),
  belly: blob(50, 62, 18, 11, 524, 0.04),
  eyeL: blob(36, 32, 10, 10, 525, 0.03, 12),
  eyeR: blob(64, 32, 10, 10, 526, 0.03, 12),
  footL: blob(38, 74, 7, 3.6, 527),
  footR: blob(62, 74, 7, 3.6, 528),
}

export function Frog({ size, className, title }: ArtProps) {
  return (
    <ArtSvg name="Frog" w={100} h={80} defaultSize={44} size={size} title={title} className={className}>
      <Contact cx={50} cy={76} rx={40} ry={3.5} />
      <g className="pc-frog-body" data-part="body">
        <Piece d={FR.legL} fill={C.aGreenDeep} />
        <Piece d={FR.legR} fill={C.aGreenDeep} />
        <Piece d={FR.body} fill={C.aGreen} lift={2} />
        <Piece d={FR.belly} fill="#C9F0B8" edge={false} />
        <Piece d={FR.footL} fill={C.aGreenDeep} edge={false} />
        <Piece d={FR.footR} fill={C.aGreenDeep} edge={false} />
        <circle cx={42} cy={50} r={3.4} fill={C.aPink} opacity={0.5} />
        <circle cx={58} cy={50} r={3.4} fill={C.aPink} opacity={0.5} />
        <path d="M42 54 Q50 59 58 54" fill="none" stroke={C.ink} strokeWidth={1.8} strokeLinecap="round" />
      </g>
      <g className="pc-frog-eyes" data-part="eyes">
        <Piece d={FR.eyeL} fill={C.aGreen} lift={1} />
        <Piece d={FR.eyeR} fill={C.aGreen} lift={1} />
        <circle cx={36} cy={31} r={5.6} fill={C.paper} />
        <circle cx={64} cy={31} r={5.6} fill={C.paper} />
        <g className="pc-frog-blink">
          <circle cx={37} cy={31} r={3} fill={C.ink} />
          <circle cx={65} cy={31} r={3} fill={C.ink} />
        </g>
      </g>
    </ArtSvg>
  )
}
