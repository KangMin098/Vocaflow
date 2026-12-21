// apps/web/src/components/kids/papercut/art/landmarks.tsx
// 섬마다 하나뿐인 큰 것(정본 §6 「섬 여섯의 큰 것」) — 1 큰 조개 · 2 글자 산(A·B) · 3 소리 종 · 4 낱말 나무 ·
// 5 문장 다리 · 6 이야기 성과 달. 모두 viewBox 0 0 240 220, 기준점은 아래 가운데(땅 y≈214).
'use client'
import { cutPath } from '../cut-shapes'
import { ArtSvg, C, Contact, Piece, blob, capsule, cut, starPoints, type ArtProps, type Pt } from './paper'

export type IslandNo = 1 | 2 | 3 | 4 | 5 | 6

const W = 240, H = 220

/* ── 1 큰 조개(소리의 섬 — 귀에 대면 바다 소리) ── */
const SHELL = (() => {
  const base: Pt = [120, 196]
  const n = 7
  const ribs: { d: string; light: boolean }[] = []
  const edge: Pt[] = []
  for (let i = 0; i <= n * 2; i++) {
    const t = Math.PI * (1.08 + (i / (n * 2)) * 0.84)
    const r = i % 2 ? 110 : 118
    edge.push([base[0] + Math.cos(t) * r, base[1] + Math.sin(t) * r * 1.25])
  }
  for (let k = 0; k < n; k++) {
    const a = edge[k * 2], m = edge[k * 2 + 1], b = edge[k * 2 + 2]
    ribs.push({ d: cut([base, a, m, b], 401 + k, 0.6), light: k % 2 === 0 })
  }
  return {
    ribs,
    earL: cut([[120, 196], [92, 188], [86, 210], [120, 212]], 410, 0.5),
    earR: cut([[120, 196], [148, 188], [154, 210], [120, 212]], 411, 0.5),
    pearl: blob(120, 200, 9, 8, 412),
  }
})()

function ShellBody() {
  return (
    <>
      <Contact cx={120} cy={214} rx={90} ry={5} />
      <Piece d={SHELL.earL} fill={C.accentDeep} />
      <Piece d={SHELL.earR} fill={C.accentDeep} />
      {SHELL.ribs.map((r, i) => <Piece key={i} d={r.d} fill={r.light ? '#FFB08F' : C.accent} lift={i === 3 ? 3 : 0} />)}
      <Piece d={SHELL.pearl} fill={C.paper} lift={1.5} />
    </>
  )
}

export function BigShell({ size, className, title }: ArtProps) {
  return (
    <ArtSvg name="BigShell" w={W} h={H} defaultSize={200} size={size} title={title} className={className}>
      <ShellBody />
    </ArtSvg>
  )
}

/* ── 2 글자 산(A·B 오린 글자) ── */
const MT = {
  back: cut([[10, 214], [70, 70], [104, 112], [150, 30], [232, 214]], 421, 1.4),
  snow: cut([[150, 30], [170, 70], [158, 64], [150, 74], [140, 62], [130, 68]], 422, 0.5),
  front: cut([[0, 214], [40, 150], [90, 170], [150, 140], [210, 160], [240, 214]], 423, 1.2),
  // A — 바깥 + 구멍(evenodd)
  A: 'M44 196 L70 110 L86 110 L112 196 L94 196 L88 174 L68 174 L62 196 Z M72 158 L84 158 L78 134 Z',
  B: 'M136 196 L136 104 L170 104 Q196 104 196 128 Q196 142 184 148 Q202 154 202 172 Q202 196 174 196 Z M154 120 L154 142 L168 142 Q178 142 178 131 Q178 120 168 120 Z M154 156 L154 180 L172 180 Q184 180 184 168 Q184 156 172 156 Z',
}

function LetterMountain() {
  return (
    <>
      <Contact cx={120} cy={214} rx={110} ry={5} />
      <Piece d={MT.back} fill={C.groundDeep} />
      <Piece d={MT.snow} fill={C.paper} edge={false} />
      <Piece d={MT.front} fill={C.ground} lift={2} />
      <g fillRule="evenodd"><Piece d={MT.A} fill={C.accent} lift={3} /></g>
      <g fillRule="evenodd"><Piece d={MT.B} fill={C.sky} lift={3} /></g>
    </>
  )
}

/* ── 3 소리 종(세 크기 — 낮은 소리·가운데·높은 소리) ── */
function bell(cx: number, top: number, w: number, h: number, seed: number) {
  const hw = w / 2
  return cut([
    [cx - hw * 0.3, top], [cx + hw * 0.3, top], [cx + hw * 0.62, top + h * 0.45], [cx + hw * 0.78, top + h * 0.82],
    [cx + hw, top + h], [cx - hw, top + h], [cx - hw * 0.78, top + h * 0.82], [cx - hw * 0.62, top + h * 0.45],
  ], seed, 0.7)
}
const BL = {
  postL: cut([[22, 214], [34, 214], [36, 52], [24, 52]], 431, 0.5),
  postR: cut([[206, 214], [218, 214], [216, 52], [204, 52]], 432, 0.5),
  beam: cut([[12, 44], [228, 40], [230, 58], [10, 60]], 433, 0.8),
  bells: [
    { d: bell(66, 74, 58, 64, 434), fill: C.accent, cx: 66, cl: 140 },
    { d: bell(120, 66, 70, 80, 435), fill: C.sun, cx: 120, cl: 148 },
    { d: bell(174, 74, 50, 56, 436), fill: C.sky, cx: 174, cl: 132 },
  ],
  mound: blob(120, 214, 116, 10, 437),
}

function SoundBells() {
  return (
    <>
      <Contact cx={120} cy={214} rx={110} ry={5} />
      <Piece d={BL.mound} fill={C.groundDeep} edge={false} />
      <Piece d={BL.postL} fill={C.bark} lift={2} />
      <Piece d={BL.postR} fill={C.bark} lift={2} />
      {BL.bells.map((b, i) => (
        <g key={i}>
          <path d={`M${b.cx} 58 L${b.cx} 70`} stroke={C.barkDeep} strokeWidth={3} />
          <Piece d={blob(b.cx, b.cl + 6, 7, 7, 440 + i)} fill={C.barkDeep} edge={false} />
          <Piece d={b.d} fill={b.fill} lift={2.5} />
        </g>
      ))}
      <Piece d={BL.beam} fill={C.barkDeep} lift={2} />
    </>
  )
}

/* ── 4 낱말 나무(잎 대신 꼬리표가 달렸다) ── */
const WT = {
  trunk: cut([[100, 214], [108, 150], [96, 110], [112, 108], [120, 136], [128, 104], [144, 106], [132, 150], [140, 214]], 451, 1),
  crown: blob(120, 92, 100, 66, 452, 0.06, 18),
  crown2: blob(78, 104, 46, 36, 453, 0.06),
  crown3: blob(166, 98, 48, 38, 454, 0.06),
  tags: [[54, 70, -12], [96, 50, 8], [146, 54, -6], [184, 82, 10], [70, 116, 6], [120, 96, -4], [168, 124, -8]] as const,
  roots: blob(120, 212, 40, 6, 455),
}

function WordTree() {
  return (
    <>
      <Contact cx={120} cy={214} rx={80} ry={5} />
      <Piece d={WT.roots} fill={C.barkDeep} edge={false} />
      <Piece d={WT.trunk} fill={C.bark} lift={2} />
      <Piece d={WT.crown} fill={C.groundDeep} />
      <Piece d={WT.crown2} fill={C.ground} lift={2} />
      <Piece d={WT.crown3} fill={C.ground} lift={2} />
      {WT.tags.map(([x, y, deg], i) => (
        <g key={i} transform={`translate(${x - 18} ${y - 9}) rotate(${deg} 18 9)`}>
          <path d={`M4 9 L-2 -4`} stroke={C.barkDeep} strokeWidth={1.6} />
          <Piece d={cutPath('tag', 36, 18, 460 + i)} fill={i % 3 === 0 ? C.accent : C.paper} lift={1.5} />
        </g>
      ))}
    </>
  )
}

/* ── 5 문장 다리(낱말 돌을 이어 놓은 아치) ── */
const BR = (() => {
  const blocks: string[] = []
  const n = 7
  for (let i = 0; i < n; i++) {
    const t0 = Math.PI * (1 + i / n), t1 = Math.PI * (1 + (i + 1) / n)
    const ro = 108, ri = 84, cx = 120, cy = 186
    const p: Pt[] = [
      [cx + Math.cos(t0) * ro, cy + Math.sin(t0) * ro * 0.62], [cx + Math.cos(t1) * ro, cy + Math.sin(t1) * ro * 0.62],
      [cx + Math.cos(t1) * ri, cy + Math.sin(t1) * ri * 0.62], [cx + Math.cos(t0) * ri, cy + Math.sin(t0) * ri * 0.62],
    ]
    blocks.push(cut(p, 471 + i, 0.6))
  }
  return {
    blocks,
    water: cut([[0, 214], [0, 184], [30, 178], [60, 186], [90, 178], [120, 186], [150, 178], [180, 186], [210, 178], [240, 184], [240, 214]], 480, 0.6),
    bankL: cut([[0, 214], [0, 170], [26, 166], [40, 214]], 481, 0.8),
    bankR: cut([[200, 214], [214, 166], [240, 170], [240, 214]], 482, 0.8),
    postL: capsule(40, 150, 40, 118, 3, 3, 483),
    postR: capsule(200, 150, 200, 118, 3, 3, 484),
  }
})()

function SentenceBridge() {
  return (
    <>
      <Piece d={BR.water} fill={C.sky} />
      <path d="M60 200 L84 198 M140 204 L170 202" stroke={C.paper} strokeWidth={3} strokeLinecap="round" opacity={0.6} />
      <Piece d={BR.bankL} fill={C.groundDeep} lift={1.5} />
      <Piece d={BR.bankR} fill={C.groundDeep} lift={1.5} />
      <path d="M40 120 Q120 46 200 120" fill="none" stroke={C.barkDeep} strokeWidth={2.5} />
      <Piece d={BR.postL} fill={C.barkDeep} edge={false} />
      <Piece d={BR.postR} fill={C.barkDeep} edge={false} />
      {BR.blocks.map((d, i) => <Piece key={i} d={d} fill={[C.accent, C.paper, C.sun, C.paper, C.accent, C.paper, C.sun][i]} lift={2} />)}
    </>
  )
}

/* ── 6 이야기 성과 달 ── */
const CS = {
  hill: blob(120, 214, 118, 18, 491, 0.04),
  towerL: cut([[30, 204], [30, 92], [36, 92], [36, 84], [44, 84], [44, 92], [52, 92], [52, 84], [60, 84], [60, 92], [66, 92], [66, 204]], 492, 0.5),
  towerR: cut([[170, 204], [170, 104], [176, 104], [176, 96], [184, 96], [184, 104], [192, 104], [192, 96], [200, 96], [200, 104], [206, 104], [206, 204]], 493, 0.5),
  keep: cut([[62, 204], [62, 120], [72, 120], [72, 110], [84, 110], [84, 120], [96, 120], [96, 110], [108, 110], [108, 120], [132, 120], [132, 110], [144, 110], [144, 120], [156, 120], [156, 110], [168, 110], [168, 120], [178, 120], [178, 204]], 494, 0.6),
  spire: cut([[96, 120], [120, 52], [144, 120]], 495, 0.6),
  roofL: cut([[26, 92], [48, 48], [70, 92]], 496, 0.5),
  roofR: cut([[166, 104], [188, 62], [210, 104]], 497, 0.5),
  gate: 'M104 204 L104 172 Q104 156 120 156 Q136 156 136 172 L136 204 Z',
  moon: 'M214 14 Q182 18 180 46 Q182 74 214 78 Q196 66 196 46 Q196 26 214 14 Z',
}

function StoryCastle() {
  const windows: [number, number][] = [[48, 120], [48, 152], [188, 132], [188, 162], [86, 140], [154, 140], [120, 96]]
  return (
    <>
      <Piece d={CS.moon} fill="#FFE7A0" lift={2} />
      <Piece d={cut(starPoints(30, 34, 8, 3.2, 4, -90), 498, 0.2)} fill={C.sun} edge={false} />
      <Piece d={cut(starPoints(156, 24, 6, 2.4, 4, -90), 499, 0.2)} fill={C.paper} edge={false} />
      <Contact cx={120} cy={214} rx={110} ry={5} />
      <Piece d={CS.hill} fill={C.groundDeep} edge={false} />
      <Piece d={CS.spire} fill={C.accentDeep} />
      <Piece d={CS.towerL} fill={C.stoneDeep} lift={2} />
      <Piece d={CS.towerR} fill={C.stoneDeep} lift={2} />
      <Piece d={CS.roofL} fill={C.plum} />
      <Piece d={CS.roofR} fill={C.plum} />
      <Piece d={CS.keep} fill={C.stone} lift={2.5} />
      <Piece d={CS.gate} fill={C.night} edge={false} />
      {windows.map(([x, y], i) => <Piece key={i} d={blob(x, y, 5, 7, 500 + i, 0.03, 10)} fill={C.sun} edge={false} />)}
      <Piece d={cut([[120, 52], [120, 34], [136, 40], [120, 46]], 510, 0.3)} fill={C.sun} edge={false} />
    </>
  )
}

export function IslandLandmark({ island, size, className, title, raster }: ArtProps & { island: IslandNo; /** 'none' = 그림 대신 임시 SVG(섬 안 지도의 꼭대기처럼 섬 전체 그림이 맞지 않는 곳) */ raster?: 'none' | 'open' }) {
  return (
    <ArtSvg name="IslandLandmark" w={W} h={H} defaultSize={200} size={size} title={title} className={className} extra={{ 'data-island': String(island) }} raster={raster ?? island}>
      {island === 1 ? <ShellBody /> : island === 2 ? <LetterMountain /> : island === 3 ? <SoundBells /> : island === 4 ? <WordTree /> : island === 5 ? <SentenceBridge /> : <StoryCastle />}
    </ArtSvg>
  )
}
