// apps/web/src/components/kids/papercut/art/Pip.tsx
// 핍 — 원래 핍(분홍 아홀로틀 · 옆 아가미 깃 셋씩 · 초록 줄무늬 모자와 조개 장식 · 목걸이 나침반 · 꼬리)을 오린 종이로 옮긴 임시 원화(정본 보완 1).
// 머리·몸·두 팔·꼬리·눈·두 쪽 아가미 깃이 따로 묶여(data-part) CSS(papercut-art.css)가 상태별로 움직인다.
// 어느 상태에서나 살아 있는 대기 움직임: 숨(breath 2.4s) · 깜빡임 · 깃·꼬리 흔들림(어긋난 박자) · 6초마다 고개 돌림(turn).
// 상태 일곱: idle(숨·깃 흔들림) point show cheer shake look listen(앞으로 기울고 한 손을 머리 옆에, 깃이 앞으로 기울어 떤다).
// 발밑에 접힌 받침 종이(base, 기본 켬). 움직임 줄이기에서는 그 상태의 정지 자세만 보인다.
'use client'
import { ArtSvg, C, Contact, FoldBase, Piece, blob, capsule, cut, leaf, type ArtProps, type Pt } from './paper'

export type PipState = 'idle' | 'point' | 'show' | 'cheer' | 'shake' | 'look' | 'listen'
export const PIP_STATES: readonly PipState[] = ['idle', 'point', 'show', 'cheer', 'shake', 'look', 'listen']

const SKIN = '#FF8FB3'
const SKIN_DEEP = '#E8689A'
const FROND = C.aPink
const FROND_DEEP = C.aPinkDeep

/** 아가미 깃 셋 — 붙는 자리와 뻗는 방향(도). */
const GILL_L: readonly (readonly [Pt, number])[] = [[[31, 50], -150], [[27, 63], 180], [[31, 76], 152]]
const GILL_R: readonly (readonly [Pt, number])[] = [[[89, 50], -30], [[93, 63], 0], [[89, 76], 28]]
function fronds(list: readonly (readonly [Pt, number])[], seed: number) {
  return list.map(([[x, y], deg], i) => {
    const t = (deg * Math.PI) / 180
    const len = i === 1 ? 26 : 22
    return {
      outer: leaf(x + Math.cos(t) * len * 0.42, y + Math.sin(t) * len * 0.42, len, 10, deg, seed + i),
      inner: leaf(x + Math.cos(t) * len * 0.5, y + Math.sin(t) * len * 0.5, len * 0.56, 3.6, deg, seed + 10 + i),
    }
  })
}

// 모양은 한 번만 계산한다(씨앗 고정).
const P = {
  tail: cut([[70, 120], [88, 118], [104, 106], [116, 92], [117, 104], [110, 120], [96, 134], [76, 140]], 31, 0.8),
  tailFin: cut([[96, 114], [106, 104], [116, 92], [117, 102], [111, 116], [100, 126]], 32, 0.5),
  legL: capsule(52, 136, 51, 149, 6.6, 6.4, 11),
  legR: capsule(68, 136, 69, 149, 6.6, 6.4, 12),
  footL: blob(50, 151, 8.5, 4.4, 13),
  footR: blob(70, 151, 8.5, 4.4, 14),
  shorts: cut([[44, 124], [76, 124], [79, 141], [63, 142], [60, 134], [57, 142], [41, 141]], 15, 0.6),
  top: cut([[47, 94], [73, 94], [79, 130], [41, 130]], 16, 0.7),
  topHem: cut([[42, 125], [78, 125], [79, 131], [41, 131]], 17, 0.4),
  compass: blob(60, 114, 7.6, 7.6, 18, 0.02, 12),
  compassFace: blob(60, 114, 5.2, 5.2, 19, 0.02, 12),
  needleN: cut([[60, 108.6], [62.2, 114], [57.8, 114]], 20, 0.1),
  needleS: cut([[60, 119.4], [62.2, 114], [57.8, 114]], 21, 0.1),
  armL: capsule(44, 100, 39, 123, 5.6, 4.8, 22),
  handL: blob(38.5, 126, 6, 5.6, 23),
  armR: capsule(76, 100, 81, 123, 5.6, 4.8, 24),
  handR: blob(81.5, 126, 6, 5.6, 25),
  head: blob(60, 63, 35, 29, 26, 0.025, 18),
  snout: blob(60, 77, 17, 9, 27, 0.03),
  frondsL: fronds(GILL_L, 40),
  frondsR: fronds(GILL_R, 60),
  crown: cut([[37, 46], [40, 30], [50, 22], [70, 22], [80, 30], [83, 46]], 28, 0.6),
  band: cut([[38.5, 37], [81.5, 37], [82.6, 44.5], [37.4, 44.5]], 29, 0.4),
  stripe: cut([[39.6, 39.8], [80.4, 39.8], [80.8, 41.8], [39.2, 41.8]], 30, 0.2),
  brim: blob(60, 46.5, 33, 5.6, 33, 0.03, 16),
  shell: cut([[60, 23], [51, 17], [53, 11], [57, 8.5], [60, 8], [63, 8.5], [67, 11], [69, 17]], 34, 0.3),
}

/**
 * 핍 자세 그림 전부(서로 다른 그림만) — 미리 겹쳐 두고 보이기만 바꾼다.
 * 입 셋만 겹쳤던 4회차에는 listen·look·cheer 로 바뀔 때마다 새 그림이 풀리는 한 프레임 핍이 비었다(r4 모션 채점 기준 10).
 */
export const PIP_STACK: readonly string[] = ['idle', 'mouth-a', 'mouth-e', 'mouth-o', 'point', 'wave', 'cheer', 'shake', 'think', 'listen', 'walk-a', 'walk-b', 'sleepy', 'read']

export function PipFigure({ state = 'idle', size, className, title, base = true, pose }: ArtProps & { state?: PipState; base?: boolean; /** 게임 그림의 자세(상태가 아닌 것: walk-a·walk-b·sleepy·read·wave·think) — 없으면 상태의 자세 */ pose?: string }) {
  return (
    <ArtSvg
      name="PipFigure"
      w={120}
      h={160}
      defaultSize={160}
      size={size}
      title={title}
      className={`pc-pip${className ? ` ${className}` : ''}`}
      extra={{ 'data-pip-state': state, 'data-pip-pose': pose }}
      raster={pose ?? state}
      stack={PIP_STACK}
    >
      <Contact cx={60} cy={155} rx={32} ry={4.5} />
      {base && <FoldBase cx={60} y={149} w={42} h={7} />}
      <g className="pc-pip-all" data-part="all">
        <g className="pc-pip-breath" data-part="breath">
        <g className="pc-pip-tail" data-part="tail">
          <Piece d={P.tail} fill={SKIN} lift={1.5} />
          <Piece d={P.tailFin} fill={FROND} edge={false} />
        </g>
        <g className="pc-pip-body" data-part="body">
          <Piece d={P.legL} fill={SKIN} />
          <Piece d={P.legR} fill={SKIN} />
          <Piece d={P.footL} fill={SKIN_DEEP} edge={false} />
          <Piece d={P.footR} fill={SKIN_DEEP} edge={false} />
          <Piece d={P.shorts} fill={C.night} lift={1} />
          <Piece d={P.top} fill={C.aYellow} lift={2} />
          <Piece d={P.topHem} fill={C.aYellowDeep} edge={false} />
          <path d="M49 95 Q55 110 60 107 Q65 110 71 95" fill="none" stroke={C.aGreenDeep} strokeWidth={2.4} strokeLinecap="round" />
          <g className="pc-pip-compass" data-part="compass">
            <Piece d={P.compass} fill={C.aYellowDeep} lift={1} />
            <Piece d={P.compassFace} fill={C.paper} edge={false} />
            <Piece d={P.needleN} fill={C.aPink} edge={false} />
            <Piece d={P.needleS} fill={C.ink} edge={false} />
          </g>
        </g>
        <g className="pc-pip-head" data-part="head">
          <g className="pc-pip-turn" data-part="turn">
          <g className="pc-pip-gills pc-pip-gills-l" data-part="gills-l">
            {P.frondsL.map((g, i) => <g key={i}><Piece d={g.outer} fill={FROND} /><Piece d={g.inner} fill={FROND_DEEP} edge={false} /></g>)}
          </g>
          <g className="pc-pip-gills pc-pip-gills-r" data-part="gills-r">
            {P.frondsR.map((g, i) => <g key={i}><Piece d={g.outer} fill={FROND} /><Piece d={g.inner} fill={FROND_DEEP} edge={false} /></g>)}
          </g>
          <Piece d={P.head} fill={SKIN} lift={2.5} />
          <Piece d={P.snout} fill="#FFB3CB" edge={false} opacity={0.75} />
          <circle cx={40} cy={74} r={5.4} fill={C.aPink} opacity={0.5} />
          <circle cx={80} cy={74} r={5.4} fill={C.aPink} opacity={0.5} />
          <g className="pc-pip-eyes" data-part="eyes">
            <g className="pc-pip-blink">
              <ellipse cx={47} cy={63} rx={4} ry={5} fill={C.ink} />
              <ellipse cx={73} cy={63} rx={4} ry={5} fill={C.ink} />
              <circle cx={48.5} cy={61} r={1.5} fill={C.paper} />
              <circle cx={74.5} cy={61} r={1.5} fill={C.paper} />
            </g>
          </g>
          {state === 'cheer' ? (
            <g className="pc-pip-mouth">
              <path d="M52 74 Q60 73 68 74 Q66 85 60 85 Q54 85 52 74 Z" fill={C.ink} />
              <path d="M55.5 81 Q60 78 64.5 81 Q62.5 84.5 60 84.5 Q57.5 84.5 55.5 81 Z" fill={C.aPink} />
            </g>
          ) : state === 'shake' ? (
            <path className="pc-pip-mouth" d="M54 79 Q60 76 66 79" fill="none" stroke={C.ink} strokeWidth={2.4} strokeLinecap="round" />
          ) : state === 'listen' ? (
            <ellipse className="pc-pip-mouth" cx={60} cy={77.5} rx={3} ry={2.6} fill={C.ink} />
          ) : (
            <path className="pc-pip-mouth" d="M53.5 75 Q60 81 66.5 75" fill="none" stroke={C.ink} strokeWidth={2.4} strokeLinecap="round" />
          )}
          <g className="pc-pip-hat" data-part="hat">
            <Piece d={P.shell} fill={C.aYellow} lift={1} />
            <path d="M60 22 L60 10 M60 22 L55 12 M60 22 L65 12" stroke={C.aYellowDeep} strokeWidth={1.1} strokeLinecap="round" />
            <Piece d={P.crown} fill={C.aGreen} lift={1.5} />
            <Piece d={P.band} fill={C.paper} edge={false} />
            <Piece d={P.stripe} fill={C.aGreenDeep} edge={false} />
            <Piece d={P.brim} fill={C.aGreenDeep} lift={1.5} />
          </g>
          </g>
        </g>
        <g className="pc-pip-arm-l" data-part="arm-l">
          <Piece d={P.armL} fill={SKIN} />
          <Piece d={P.handL} fill={SKIN} />
        </g>
        <g className="pc-pip-arm-r" data-part="arm-r">
          <Piece d={P.armR} fill={SKIN} />
          <Piece d={P.handR} fill={SKIN} />
        </g>
        </g>
      </g>
    </ArtSvg>
  )
}
