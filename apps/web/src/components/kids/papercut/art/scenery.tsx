// apps/web/src/components/kids/papercut/art/scenery.tsx
// 장면을 이루는 오린 종이 소품 — 집·나무 책 집·연못 놀이터·종이배·구름·디딤돌·꽃·별·해·달·구름 문·그루터기·언덕·덤불.
// 정본 §5.1(장소는 장면 속 건물) §5.2(잠긴 섬은 구름) — 모두 같은 종이 재료(§4.2).
'use client'
import { cutPath } from '../cut-shapes'
import { ACCENTS, ArtSvg, C, Contact, FoldBase, Piece, blob, capsule, cut, jitterTransform, leaf, smoothPath, starPoints, type ArtProps, type Pt, type VariantProps } from './paper'

/* ── 핍의 집 ── */
const PH = {
  chimney: cut([[118, 30], [132, 30], [132, 62], [118, 62]], 201, 0.5),
  walls: cut([[38, 82], [142, 82], [140, 160], [40, 160]], 202, 0.9),
  roof: cut([[16, 92], [52, 54], [90, 20], [128, 54], [164, 92], [148, 88], [134, 96], [118, 88], [104, 96], [90, 88], [76, 96], [62, 88], [46, 96], [32, 88]], 203, 0.8),
  door: 'M74 160 L74 124 Q74 106 90 106 Q106 106 106 124 L106 160 Z',
  win: blob(124, 116, 11, 11, 204, 0.02),
  winL: blob(54, 116, 9, 9, 205, 0.02),
  step: blob(90, 162, 22, 5, 206),
  bush: blob(30, 156, 14, 10, 207),
  bush2: blob(150, 155, 16, 11, 208),
}

export function PipHouse({ size, className, title, base = true }: ArtProps & { base?: boolean }) {
  return (
    <ArtSvg name="PipHouse" w={180} h={170} defaultSize={150} size={size} title={title} className={className}>
      <Contact cx={90} cy={165} rx={72} ry={5} />
      {base && <FoldBase cx={90} y={156} w={128} h={9} />}
      <Piece d={PH.chimney} fill={C.barkDeep} />
      <Piece d={PH.walls} fill={C.aYellow} lift={2.5} />
      <Piece d={PH.roof} fill={C.aPink} lift={3} />
      <Piece d={PH.door} fill={C.aPinkDeep} />
      <circle cx={100} cy={136} r={2.6} fill={C.paper} />
      <Piece d={PH.win} fill={C.aBlue} />
      <path d="M124 105 L124 127 M113 116 L135 116" stroke={C.paper} strokeWidth={3} strokeLinecap="round" />
      <Piece d={PH.winL} fill={C.aBlue} />
      <path d="M54 107 L54 125 M45 116 L63 116" stroke={C.paper} strokeWidth={2.6} strokeLinecap="round" />
      <Piece d={PH.step} fill={C.stone} />
      <Piece d={PH.bush} fill={C.grass} />
      <Piece d={PH.bush2} fill={C.grass} />
    </ArtSvg>
  )
}

/* ── 나무 위 책 집 ── */
const TB = {
  trunk: cut([[80, 236], [90, 200], [92, 128], [108, 128], [110, 200], [122, 236], [104, 232], [100, 238], [94, 232]], 211, 0.9),
  canopyBack: blob(100, 96, 88, 62, 212, 0.06, 16),
  canopyL: blob(46, 110, 40, 32, 213, 0.06),
  canopyR: blob(156, 104, 40, 34, 214, 0.06),
  bookBack: cut([[64, 82], [138, 80], [138, 152], [64, 154]], 215, 0.6),
  book: cut([[60, 78], [132, 76], [132, 150], [60, 152]], 216, 0.7),
  pages: cut([[132, 80], [137, 82], [137, 148], [132, 150]], 217, 0.3),
  spine: cut([[60, 78], [70, 78], [70, 152], [60, 152]], 218, 0.3),
  roofL: cut([[52, 82], [96, 40], [98, 48], [60, 86]], 219, 0.5),
  roofR: cut([[96, 40], [142, 80], [134, 84], [98, 48]], 220, 0.5),
  roofCoverL: cut([[50, 84], [96, 38], [96, 42], [54, 86]], 221, 0.3),
  door: 'M88 150 L88 126 Q88 114 100 114 Q112 114 112 126 L112 150 Z',
  win: blob(100, 96, 9, 9, 222, 0.02),
  railL: cut([[150, 236], [154, 236], [142, 148], [138, 148]], 223, 0.3),
  railR: cut([[164, 236], [168, 236], [156, 148], [152, 148]], 224, 0.3),
}

export function TreeBookHouse({ size, className, title, base = true }: ArtProps & { base?: boolean }) {
  const rungs = [0, 1, 2, 3, 4].map((i) => {
    const y = 226 - i * 18
    const x = 152 - i * 2.4
    return <Piece key={i} d={cut([[x, y], [x + 14, y], [x + 14, y + 3.5], [x, y + 3.5]], 225 + i, 0.2)} fill={C.barkDeep} edge={false} />
  })
  return (
    <ArtSvg name="TreeBookHouse" w={200} h={240} defaultSize={200} size={size} title={title} className={className}>
      <Contact cx={100} cy={236} rx={50} ry={4} />
      {base && <FoldBase cx={101} y={229} w={74} h={9} />}
      <Piece d={TB.trunk} fill={C.bark} lift={2} />
      <Piece d={TB.canopyBack} fill={C.groundDeep} />
      <Piece d={TB.canopyL} fill={C.ground} lift={2} />
      <Piece d={TB.canopyR} fill={C.ground} lift={2} />
      <Piece d={TB.bookBack} fill={C.aBlueDeep} />
      <Piece d={TB.pages} fill={C.paper} edge={false} />
      <Piece d={TB.book} fill={C.aBlue} lift={2.5} />
      <Piece d={TB.spine} fill={C.aBlueDeep} edge={false} />
      <Piece d={TB.roofL} fill={C.paper} lift={1.5} />
      <Piece d={TB.roofR} fill={C.paper} lift={1.5} />
      <Piece d={TB.roofCoverL} fill={C.aOrange} edge={false} />
      <Piece d={TB.door} fill={C.night} edge={false} opacity={0.85} />
      <Piece d={TB.win} fill={C.aYellow} />
      <Piece d={TB.railL} fill={C.barkDeep} edge={false} />
      <Piece d={TB.railR} fill={C.barkDeep} edge={false} />
      {rungs}
    </ArtSvg>
  )
}

/* ── 연못과 놀이터 ── */
const PP = {
  bank: blob(92, 122, 86, 26, 231, 0.04, 16),
  pond: blob(92, 120, 76, 20, 232, 0.04, 16),
  ripple: blob(76, 116, 30, 6, 233, 0.06),
  pad: cut([[118, 124], [140, 118], [146, 128], [132, 132], [128, 125], [124, 133]], 234, 0.4),
  ladderL: cut([[214, 140], [218, 140], [214, 50], [210, 50]], 235, 0.3),
  ladderR: cut([[228, 140], [232, 140], [228, 50], [224, 50]], 236, 0.3),
  slide: cut([[208, 54], [222, 50], [186, 112], [166, 140], [150, 140], [154, 132], [176, 108]], 237, 0.7),
  slideEdge: cut([[210, 52], [222, 50], [188, 110], [168, 138], [162, 138], [182, 108]], 238, 0.5),
  deck: cut([[204, 46], [234, 46], [234, 54], [204, 54]], 239, 0.3),
}

export function PondPlayground({ size, className, title, base = true }: ArtProps & { base?: boolean }) {
  const rungs = [0, 1, 2, 3].map((i) => {
    const y = 128 - i * 20
    return <Piece key={i} d={cut([[213, y], [229, y], [229, y + 3.5], [213, y + 3.5]], 240 + i, 0.2)} fill={C.barkDeep} edge={false} />
  })
  return (
    <ArtSvg name="PondPlayground" w={240} h={150} defaultSize={130} size={size} title={title} className={className}>
      <Contact cx={200} cy={145} rx={42} ry={4} />
      {base && <FoldBase cx={221} y={137} w={26} h={7} />}
      <Piece d={PP.bank} fill={C.groundDeep} />
      <Piece d={PP.pond} fill={C.aBlue} />
      <Piece d={PP.ripple} fill={C.paper} edge={false} opacity={0.45} />
      <Piece d={PP.pad} fill={C.aGreen} lift={1} />
      <Piece d={PP.ladderL} fill={C.barkDeep} edge={false} />
      <Piece d={PP.ladderR} fill={C.barkDeep} edge={false} />
      {rungs}
      <Piece d={PP.deck} fill={C.bark} />
      <Piece d={PP.slide} fill={C.aOrange} lift={2.5} />
      <Piece d={PP.slideEdge} fill={C.aOrangeDeep} edge={false} />
    </ArtSvg>
  )
}

/* ── 종이배 ── */
const BT = {
  waveBack: cut([[0, 106], [20, 100], [40, 106], [60, 100], [80, 106], [100, 100], [120, 106], [140, 100], [170, 106], [170, 130], [0, 130]], 251, 0.6),
  sail: cut([[52, 82], [86, 14], [120, 82]], 252, 0.8),
  sailShade: cut([[86, 14], [120, 82], [86, 82]], 253, 0.5),
  hull: cut([[8, 78], [162, 78], [134, 116], [36, 116]], 254, 1),
  fold: cut([[8, 78], [52, 78], [36, 116]], 255, 0.6),
  foldR: cut([[118, 78], [162, 78], [134, 116]], 256, 0.6),
  pennant: cut([[86, 14], [86, 4], [102, 9]], 257, 0.3),
  waveFront: cut([[0, 114], [24, 108], [48, 114], [72, 108], [96, 114], [120, 108], [144, 114], [170, 108], [170, 130], [0, 130]], 258, 0.6),
}

export function Boat({ size, className, title }: ArtProps) {
  return (
    <ArtSvg name="Boat" w={170} h={130} defaultSize={100} size={size} title={title} className={className}>
      <Piece d={BT.waveBack} fill={C.sky} opacity={0.75} edge={false} />
      <g className="pc-boat-rock">
        <Piece d={BT.sail} fill={C.paper} lift={2} />
        <Piece d={BT.sailShade} fill={C.stone} edge={false} />
        <Piece d={BT.pennant} fill={C.aYellow} edge={false} />
        <Piece d={BT.hull} fill={C.aPink} lift={2.5} />
        <Piece d={BT.fold} fill={C.aPinkDeep} edge={false} />
        <Piece d={BT.foldR} fill={C.aPinkDeep} edge={false} />
      </g>
      <Piece d={BT.waveFront} fill={C.sky} />
    </ArtSvg>
  )
}

/* ── 구름 — 둥근 혹이 겹친 뭉게구름(산맥처럼 뾰족하지 않게) · 변형 셋 · 하늘 먼 층이라 옅게 ── */
type Circle = readonly [number, number, number]
/** 원 여러 개를 합친 바깥선(아래는 평평) — 가운데에서 바깥으로 쏜 빛살마다 가장 먼 원 둘레를 잇는다. */
function puff(circles: readonly Circle[], base: number, seed: number): string {
  const ox = circles.reduce((n, c) => n + c[0], 0) / circles.length
  const oy = base - 10
  const pts: Pt[] = []
  const N = 96
  for (let i = 0; i < N; i++) {
    const t = (i / N) * Math.PI * 2
    const ux = Math.cos(t), uy = Math.sin(t)
    let best = 0
    for (const [cx, cy, r] of circles) {
      const dx = cx - ox, dy = cy - oy
      const b = ux * dx + uy * dy
      const disc = b * b - (dx * dx + dy * dy) + r * r
      if (disc >= 0) best = Math.max(best, b + Math.sqrt(disc))
    }
    let x = ox + ux * best, y = oy + uy * best
    if (y > base) { const k = (base - oy) / uy; x = ox + ux * k; y = base }
    pts.push([x, y])
  }
  // 바닥의 촘촘한 점은 솎아 내고 위 둘레만 살짝 흔든다(손으로 오린 선 — 씨앗 고정).
  const thin = pts.filter((p, i) => p[1] < base - 0.01 || i % 4 === 0)
  let h = seed
  return smoothPath(thin.map(([x, y]) => { h = (h * 9301 + 49297) % 233280; return [x + (h / 233280 - 0.5) * 0.8, y] as Pt }))
}
const CLOUDS: readonly { back: string; front: string }[] = [
  { front: puff([[42, 60, 18], [70, 46, 25], [100, 52, 21], [124, 64, 14]], 76, 261), back: puff([[56, 50, 18], [84, 38, 22], [112, 48, 18]], 70, 262) },
  { front: puff([[30, 64, 13], [52, 52, 19], [80, 44, 22], [108, 52, 19], [132, 64, 12]], 76, 263), back: puff([[44, 54, 15], [72, 42, 19], [102, 46, 17], [126, 56, 12]], 68, 264) },
  { front: puff([[50, 54, 24], [88, 46, 29], [120, 62, 16]], 78, 265), back: puff([[68, 40, 22], [102, 42, 20]], 66, 266) },
]

export function CloudPuff({ size, className, title, variant = 0, seed }: ArtProps & VariantProps) {
  const c = CLOUDS[variant] ?? CLOUDS[0]
  return (
    <ArtSvg name="CloudPuff" w={160} h={90} defaultSize={70} size={size} title={title} className={className} extra={{ 'data-variant': String(variant) }} raster={variant} anchor="center">
      <g transform={jitterTransform(seed, 80, 78)}>
        <Piece d={c.back} fill="#E4ECF4" edge={false} opacity={0.9} />
        <Piece d={c.front} fill={C.paper} lift={1.5} grain />
      </g>
    </ArtSvg>
  )
}

/* ── 디딤돌 ── */
const SS = { side: blob(60, 36, 54, 20, 271, 0.05), top: blob(60, 28, 52, 18, 272, 0.05), fleck: blob(44, 24, 10, 4, 273) }

export function Stepstone({ size, className, title, base = true, look = 'next' }: ArtProps & { base?: boolean; look?: 'next' | 'now' | 'done' | 'locked' }) {
  return (
    <ArtSvg name="Stepstone" w={120} h={60} defaultSize={44} size={size} title={title} className={className} raster={look}>
      <Contact cx={60} cy={53} rx={54} ry={4} />
      {base && <FoldBase cx={60} y={48} w={92} h={8} />}
      <Piece d={SS.side} fill={C.stoneDeep} edge={false} />
      <Piece d={SS.top} fill={C.stone} />
      <Piece d={SS.fleck} fill={C.paper} edge={false} opacity={0.7} />
    </ArtSvg>
  )
}

/* ── 꽃 — 변형 셋(다섯 잎 · 튤립 · 들국화) · 씨앗으로 색·크기·기울기·좌우 ── */
const FW_STEM = { stem: capsule(30, 96, 31, 34, 2.4, 2, 281), leafL: leaf(20, 72, 22, 10, -30, 282), leafR: leaf(41, 62, 22, 10, 25, 283) }
const FLOWERS: readonly { petals: string[]; center: string | null }[] = [
  {
    petals: [0, 1, 2, 3, 4].map((i) => { const t = (-90 + i * 72) * (Math.PI / 180); return blob(30 + Math.cos(t) * 11, 30 + Math.sin(t) * 11, 9, 9, 284 + i, 0.06) }),
    center: blob(30, 30, 7, 7, 290),
  },
  {
    petals: [leaf(23, 27, 28, 13, -112, 291), leaf(37, 27, 28, 13, -68, 292), leaf(30, 25, 30, 15, -90, 293)],
    center: null,
  },
  {
    petals: Array.from({ length: 9 }, (_, i) => { const deg = -90 + i * 40; const t = (deg * Math.PI) / 180; return leaf(30 + Math.cos(t) * 11, 30 + Math.sin(t) * 11, 15, 6.4, deg, 294 + i) }),
    center: blob(30, 30, 6.4, 6.4, 305),
  },
]
const PETALS: readonly (readonly [string, string])[] = [ACCENTS[0], ACCENTS[1], ACCENTS[5], ACCENTS[4], ACCENTS[2]]
const pick = <T,>(list: readonly T[], n: number): T => list[((n % list.length) + list.length) % list.length]

export function Flower({ size, className, title, variant = 0, seed }: ArtProps & VariantProps) {
  const f = FLOWERS[variant] ?? FLOWERS[0]
  const [petal, petalDeep] = variant === 2 ? [C.paper, C.stoneDeep] : pick(PETALS, seed ?? variant)
  const middle = variant === 2 ? pick(PETALS, seed ?? 0)[0] : petal === C.aYellow ? C.aOrange : C.aYellow
  return (
    <ArtSvg name="Flower" w={60} h={100} defaultSize={60} size={size} title={title} className={className} extra={{ 'data-variant': String(variant) }}>
      <g transform={jitterTransform(seed, 30, 96)}>
        <Piece d={FW_STEM.stem} fill={C.aGreenDeep} edge={false} />
        <Piece d={FW_STEM.leafL} fill={C.aGreen} />
        <Piece d={FW_STEM.leafR} fill={C.aGreen} />
        {f.petals.map((d, i) => <Piece key={i} d={d} fill={variant === 1 && i < 2 ? petalDeep : petal} lift={i === f.petals.length - 1 ? 1.5 : 0} />)}
        {f.center && <Piece d={f.center} fill={middle} />}
      </g>
    </ArtSvg>
  )
}

/* ── 접은 종이 별(팔마다 밝은 면·어두운 면) ── */
// 납작한 오린 종이 별 — 두 톤(진한 바탕 한 장 + 밝은 별 한 장), 가장자리는 살짝 삐뚤게, 그림자는 lift 가 색을 띠고 깐다.
const SP = {
  outline: cut(starPoints(50, 52, 46, 19), 299, 0.9),
  inner: cut(starPoints(49, 51, 38, 15.5), 300, 0.8),
}

export function PaperStar({ size, className, title }: ArtProps) {
  return (
    <ArtSvg name="PaperStar" w={100} h={100} defaultSize={56} size={size} title={title} className={className}>
      <Piece d={SP.outline} fill={C.sunDeep} lift={2} edge={false} />
      <Piece d={SP.inner} fill={C.sun} edge />
    </ArtSvg>
  )
}

/* ── 해 ── */
const SU = {
  rays: Array.from({ length: 12 }, (_, i) => {
    const t = (i / 12) * Math.PI * 2
    const t1 = t - 0.13, t2 = t + 0.13
    const long = i % 2 ? 60 : 66
    const p: Pt[] = [[70 + Math.cos(t1) * 40, 70 + Math.sin(t1) * 40], [70 + Math.cos(t) * long, 70 + Math.sin(t) * long], [70 + Math.cos(t2) * 40, 70 + Math.sin(t2) * 40]]
    return cut(p, 310 + i, 0.4)
  }),
  disc: blob(70, 70, 42, 42, 330, 0.025, 18),
  inner: blob(66, 66, 30, 30, 331, 0.03, 16),
}

export function PaperSun({ size, className, title }: ArtProps) {
  return (
    <ArtSvg name="PaperSun" w={140} h={140} defaultSize={90} size={size} title={title} className={className}>
      <g className="pc-sun-rays">{SU.rays.map((d, i) => <Piece key={i} d={d} fill={i % 2 ? C.sunDeep : C.sun} edge={false} />)}</g>
      <Piece d={SU.disc} fill={C.sun} lift={2.5} />
      <Piece d={SU.inner} fill="#FFE07A" edge={false} />
    </ArtSvg>
  )
}

/* ── 달 ── */
const MO = {
  crescent: 'M78 10 Q34 16 30 60 Q34 104 78 110 Q50 92 50 60 Q50 28 78 10 Z',
  c1: blob(42, 48, 4, 4, 341),
  c2: blob(40, 76, 5, 5, 342),
  sparkle: cut(starPoints(94, 40, 9, 3.5, 4, -90), 343, 0.2),
}

export function PaperMoon({ size, className, title }: ArtProps) {
  return (
    <ArtSvg name="PaperMoon" w={120} h={120} defaultSize={80} size={size} title={title} className={className}>
      <Piece d={MO.crescent} fill="#FFE7A0" lift={2.5} />
      <Piece d={MO.c1} fill={C.sunDeep} edge={false} opacity={0.4} />
      <Piece d={MO.c2} fill={C.sunDeep} edge={false} opacity={0.4} />
      <Piece d={MO.sparkle} fill={C.paper} edge={false} />
    </ArtSvg>
  )
}

/* ── 구름 문(지킴이 문) ── */
const CD = {
  cloudBack: cutPath('cloud', 196, 150, 351),
  cloudFront: cutPath('cloud', 170, 96, 352),
  frame: 'M62 186 L62 98 Q62 58 100 58 Q138 58 138 98 L138 186 Z',
  door: 'M70 186 L70 100 Q70 66 100 66 Q130 66 130 100 L130 186 Z',
  split: 'M99 68 L101 68 L101 186 L99 186 Z',
  sparkle: cut(starPoints(100, 40, 12, 4.5, 4, -90), 353, 0.2),
}

export function CloudDoor({ size, className, title }: ArtProps) {
  return (
    <ArtSvg name="CloudDoor" w={200} h={200} defaultSize={180} size={size} title={title} className={className}>
      <Contact cx={100} cy={192} rx={70} ry={5} />
      <g transform="translate(2 42)"><Piece d={CD.cloudBack} fill={C.stone} edge={false} /></g>
      <Piece d={CD.frame} fill={C.paper} lift={2.5} />
      <Piece d={CD.door} fill={C.plum} />
      <Piece d={CD.split} fill={C.night} edge={false} opacity={0.5} />
      <circle cx={92} cy={132} r={3.2} fill={C.sun} />
      <circle cx={108} cy={132} r={3.2} fill={C.sun} />
      <g transform="translate(15 104)"><Piece d={CD.cloudFront} fill={C.paper} lift={2} /></g>
      <Piece d={CD.sparkle} fill={C.sun} />
    </ArtSvg>
  )
}

/* ── 그루터기 ── */
const SM = {
  side: cut([[22, 40], [98, 40], [100, 76], [112, 86], [86, 84], [60, 88], [34, 84], [8, 86], [20, 76]], 361, 0.8),
  top: blob(60, 40, 38, 12, 362, 0.03),
  ring: blob(60, 40, 26, 8, 363, 0.04),
}

export function Stump({ size, className, title, base = true }: ArtProps & { base?: boolean }) {
  return (
    <ArtSvg name="Stump" w={120} h={90} defaultSize={70} size={size} title={title} className={className}>
      <Contact cx={60} cy={86} rx={54} ry={4} />
      {base && <FoldBase cx={60} y={79} w={96} h={9} />}
      <Piece d={SM.side} fill={C.bark} lift={1.5} />
      <Piece d={SM.top} fill={C.sandDeep} />
      <path d={SM.ring} fill="none" stroke={C.bark} strokeWidth={2} opacity={0.7} />
      <path d="M52 40 Q60 34 68 40 Q60 46 52 40 Z" fill="none" stroke={C.bark} strokeWidth={1.8} opacity={0.7} />
    </ArtSvg>
  )
}

/* ── 언덕 ── */
const HL = {
  back: cut([[0, 120], [0, 70], [40, 44], [90, 30], [140, 38], [190, 58], [230, 50], [270, 40], [300, 54], [300, 120]], 371, 1.2),
  front: cut([[0, 120], [0, 92], [50, 70], [110, 60], [170, 68], [230, 78], [300, 86], [300, 120]], 372, 1.2),
  tufts: [[60, 70], [150, 64], [240, 80]].map(([x, y], i) => cut([[x - 9, y + 4], [x - 5, y - 8], [x - 1, y + 1], [x + 3, y - 11], [x + 6, y + 1], [x + 10, y - 6], [x + 11, y + 5]], 373 + i, 0.3)),
}

export function Hill({ size, className, title }: ArtProps) {
  return (
    <ArtSvg name="Hill" w={300} h={120} defaultSize={120} size={size} title={title} className={className}>
      <Piece d={HL.back} fill={C.groundDeep} />
      <Piece d={HL.front} fill={C.ground} lift={2} />
      {HL.tufts.map((d, i) => <Piece key={i} d={d} fill={C.groundDeep} edge={false} />)}
    </ArtSvg>
  )
}

/* ── 덤불 — 변형 셋(세 덩이 · 낮고 넓은 두 덩이 · 높은 둥근 덩이와 잎끝) · 앞층 풀색 · 씨앗으로 열매 색·크기·기울기·좌우 ── */
const BUSHES: readonly { back: string[]; front: string[]; berries: Pt[] }[] = [
  { back: [blob(68, 40, 34, 30, 383, 0.06)], front: [blob(40, 56, 32, 26, 381, 0.06), blob(96, 54, 34, 28, 382, 0.06)], berries: [[50, 44], [82, 32], [104, 50], [64, 60]] },
  { back: [blob(70, 56, 54, 20, 386, 0.06)], front: [blob(42, 64, 34, 18, 387, 0.07), blob(100, 64, 34, 17, 388, 0.07)], berries: [[34, 58], [72, 50], [110, 58]] },
  { back: [blob(70, 44, 30, 36, 389, 0.06), leaf(58, 12, 20, 9, -110, 390), leaf(82, 12, 20, 9, -70, 391)], front: [blob(70, 56, 40, 28, 392, 0.06)], berries: [[58, 46], [84, 40], [70, 64]] },
]
const BERRY_SHAPES: readonly string[] = Array.from({ length: 4 }, (_, i) => blob(0, 0, 4.6, 4.6, 395 + i, 0.03, 8))
const BERRIES: readonly string[] = [C.aPink, C.aOrange, C.aPurple, C.aYellow]

export function Bush({ size, className, title, variant = 0, seed }: ArtProps & VariantProps) {
  const b = BUSHES[variant] ?? BUSHES[0]
  const berry = seed === undefined ? C.accent : pick(BERRIES, seed)
  return (
    <ArtSvg name="Bush" w={140} h={90} defaultSize={60} size={size} title={title} className={className} extra={{ 'data-variant': String(variant) }}>
      <g transform={jitterTransform(seed, 70, 84)}>
        <Contact cx={70} cy={84} rx={60} ry={4} />
        {b.back.map((d, i) => <Piece key={i} d={d} fill={C.groundDeep} />)}
        {b.front.map((d, i) => <Piece key={i} d={d} fill={C.grass} lift={1.5} />)}
        {b.berries.map(([x, y], i) => <g key={i} transform={`translate(${x} ${y})`}><Piece d={BERRY_SHAPES[i % BERRY_SHAPES.length]} fill={berry} edge={false} /></g>)}
      </g>
    </ArtSvg>
  )
}
