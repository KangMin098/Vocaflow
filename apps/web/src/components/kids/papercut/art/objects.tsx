// apps/web/src/components/kids/papercut/art/objects.tsx
// 뜻을 전하는 오린 종이 물건(정본 §4.6 — 선 아이콘 대신): 나팔새(듣기)·확성기(말하기)·색연필(쓰기)·펼친 책(읽기)·
// 종이 소라(첫소리)·덮인 책·깃발·발자국·도장. 네모는 책에게만 쓴다(§4.1).
// 만질 수 있는 물건은 강조색 묶음의 진한 색(보완 2) — 홈 길 위 물건끼리 색이 겹치지 않게 하나씩 정했다.
'use client'
import { useId } from 'react'
import { ACCENTS, ArtSvg, C, Contact, FoldBase, Piece, blob, capsule, cut, jitterTransform, leaf, smoothPath, starPoints, type ArtProps, type Pt, type VariantProps } from './paper'

/* ── 나팔새: 부리가 나팔인 종이 새. singing 이면 부리가 260ms 로 열렸다 닫히고 소리 물결이 퍼진다 ── */
const HB = {
  tail1: leaf(26, 52, 34, 13, -35, 101),
  tail2: leaf(24, 64, 34, 13, -8, 102),
  tail3: leaf(28, 76, 30, 12, 18, 103),
  legL: capsule(62, 94, 59, 110, 2.2, 2, 104),
  legR: capsule(76, 94, 78, 110, 2.2, 2, 105),
  footL: leaf(57, 111, 13, 5, 0, 106),
  footR: leaf(80, 111, 13, 5, 0, 107),
  body: blob(68, 64, 36, 33, 108, 0.03, 16),
  belly: blob(74, 78, 22, 15, 109),
  wing: leaf(58, 70, 38, 20, -20, 110),
  crest: cut([[58, 36], [60, 20], [66, 33], [70, 18], [74, 34], [80, 25], [80, 38]], 111, 0.5),
  horn: cut([[94, 52], [118, 46], [136, 36], [144, 34], [146, 80], [138, 78], [118, 68], [94, 63]], 112, 0.6),
  hornBand: cut([[104, 49.5], [111, 47.8], [111, 66], [104, 64.5]], 113, 0.3),
  bell: blob(144, 57, 5.5, 23, 114, 0.03, 12),
  mouth: blob(145, 57, 2.6, 17, 115, 0.03, 10),
}

export function HornBird({ singing = false, size, className, title }: ArtProps & { singing?: boolean }) {
  return (
    <ArtSvg name="HornBird" w={180} h={120} defaultSize={96} size={size} title={title} className={`${singing ? 'pc-horn-singing' : ''}${className ? ` ${className}` : ''}`.trim() || undefined} extra={{ 'data-singing': singing ? 'true' : 'false' }}>
      <Contact cx={70} cy={114} rx={30} ry={4} />
      <g className="pc-horn-arcs">
        <path className="pc-horn-arc" d="M152 44 Q159 57 152 70" fill="none" stroke={C.aOrange} strokeWidth={4} strokeLinecap="round" />
        <path className="pc-horn-arc" d="M160 36 Q171 57 160 78" fill="none" stroke={C.aOrange} strokeWidth={4} strokeLinecap="round" />
        <path className="pc-horn-arc" d="M168 28 Q182 57 168 86" fill="none" stroke={C.aOrange} strokeWidth={4} strokeLinecap="round" />
      </g>
      <g className="pc-horn-body" data-part="body">
        <Piece d={HB.tail1} fill={C.aOrangeDeep} />
        <Piece d={HB.tail2} fill={C.aYellow} />
        <Piece d={HB.tail3} fill={C.aPink} />
        <Piece d={HB.legL} fill={C.barkDeep} edge={false} />
        <Piece d={HB.legR} fill={C.barkDeep} edge={false} />
        <Piece d={HB.footL} fill={C.barkDeep} edge={false} />
        <Piece d={HB.footR} fill={C.barkDeep} edge={false} />
        <Piece d={HB.crest} fill={C.aPink} />
        <Piece d={HB.body} fill={C.aOrange} lift={2.5} />
        <Piece d={HB.belly} fill={C.paper} />
        <Piece d={HB.wing} fill={C.aOrangeDeep} lift={1.5} />
        <g className="pc-horn-beak" data-part="beak">
          <Piece d={HB.horn} fill={C.aYellow} lift={2} />
          <Piece d={HB.hornBand} fill={C.aYellowDeep} edge={false} />
          <Piece d={HB.bell} fill={C.aYellowDeep} />
          <Piece d={HB.mouth} fill={C.night} edge={false} opacity={0.85} />
        </g>
        <circle cx={84} cy={52} r={5.2} fill={C.ink} />
        <circle cx={85.8} cy={50.2} r={1.6} fill={C.paper} />
        <circle cx={80} cy={64} r={4} fill={C.aPink} opacity={0.5} />
      </g>
    </ArtSvg>
  )
}

/* ── 확성기 ── */
const MG = {
  handle: cut([[56, 66], [68, 66], [70, 100], [56, 100]], 121, 0.6),
  grip: cut([[55, 86], [71, 86], [71, 102], [55, 102]], 122, 0.5),
  cone: cut([[26, 46], [104, 16], [110, 92], [26, 62]], 123, 0.8),
  band: cut([[36, 42.5], [46, 38.8], [46, 69.8], [36, 66]], 124, 0.4),
  rim: blob(108, 54, 10, 38, 125, 0.025, 14),
  mouth: blob(109, 54, 5.5, 31, 126, 0.03, 12),
  cap: blob(22, 54, 7, 10, 127),
}

export function Megaphone({ size, className, title }: ArtProps) {
  return (
    <ArtSvg name="Megaphone" w={140} h={110} defaultSize={88} size={size} title={title} className={className}>
      <Contact cx={68} cy={104} rx={34} ry={4} />
      <Piece d={MG.handle} fill={C.barkDeep} />
      <Piece d={MG.grip} fill={C.night} />
      <Piece d={MG.cap} fill={C.aYellow} />
      <Piece d={MG.cone} fill={C.aBlue} lift={2.5} />
      <Piece d={MG.band} fill={C.paper} />
      <Piece d={MG.rim} fill={C.aBlueDeep} />
      <Piece d={MG.mouth} fill={C.night} edge={false} opacity={0.82} />
      <path d="M58 38 L92 26" stroke="var(--pc-edge-light, rgba(255,255,255,0.62))" strokeWidth={3} strokeLinecap="round" />
    </ArtSvg>
  )
}

/* ── 색연필(깎인 나무 + 심) ── */
const CR = {
  body: cut([[22, 44], [48, 44], [49, 148], [21, 148]], 131, 0.6),
  wood: cut([[22, 45], [26, 41], [30, 45], [35, 40], [40, 45], [44, 41], [48, 45], [37.5, 14], [32.5, 14]], 132, 0.4),
  lead: cut([[32.4, 15], [35, 4], [37.6, 15]], 133, 0.2),
  wrap: cut([[21, 74], [49, 72], [49, 128], [21, 130]], 134, 0.6),
  bandA: cut([[21, 78], [49, 76], [49, 81], [21, 83]], 135, 0.3),
  bandB: cut([[21, 121], [49, 119], [49, 124], [21, 126]], 136, 0.3),
  end: cut([[21, 146], [49, 146], [48, 158], [22, 158]], 137, 0.5),
}

export function Crayon({ size, className, title }: ArtProps) {
  return (
    <ArtSvg name="Crayon" w={70} h={170} defaultSize={110} size={size} title={title} className={className}>
      <Contact cx={35} cy={164} rx={20} ry={3.5} />
      <g transform="rotate(10 35 90)">
        <Piece d={CR.wood} fill={C.sandDeep} />
        <Piece d={CR.lead} fill={C.aPurpleDeep} edge={false} />
        <Piece d={CR.body} fill={C.aPurple} lift={2} />
        <Piece d={CR.wrap} fill={C.paper} />
        <Piece d={CR.bandA} fill={C.aPurpleDeep} edge={false} />
        <Piece d={CR.bandB} fill={C.aPurpleDeep} edge={false} />
        <Piece d={CR.end} fill={C.aPurpleDeep} />
        <path d="M27 50 L27 70" stroke="var(--pc-edge-light, rgba(255,255,255,0.62))" strokeWidth={3} strokeLinecap="round" />
      </g>
    </ArtSvg>
  )
}

/* ── 펼친 책 ── */
const OB = {
  cover: cut([[6, 30], [85, 40], [164, 30], [162, 100], [85, 108], [8, 100]], 141, 0.7),
  left: 'M12 24 Q48 18 84 34 L84 100 Q50 88 14 94 Z',
  right: 'M86 34 Q122 18 158 24 L156 94 Q120 88 86 100 Z',
}
function pageLines(x0: number, x1: number, y0: number, seed: number) {
  return [0, 1, 2, 3].map((i) => {
    const y = y0 + i * 13
    const w = (x1 - x0) * (i === 3 ? 0.55 : 0.9)
    return <Piece key={i} d={cut([[x0, y], [x0 + w, y - 1], [x0 + w, y + 4], [x0, y + 5]], seed + i, 0.4)} fill={C.retry} edge={false} />
  })
}

export function OpenBook({ size, className, title, base = true }: ArtProps & { base?: boolean }) {
  return (
    <ArtSvg name="OpenBook" w={170} h={110} defaultSize={80} size={size} title={title} className={className}>
      <Contact cx={85} cy={106} rx={70} ry={4} />
      {base && <FoldBase cx={85} y={101} w={96} h={7} />}
      <Piece d={OB.cover} fill={C.aGreen} lift={2.5} />
      <Piece d={OB.left} fill={C.paper} />
      <Piece d={OB.right} fill={C.paper} />
      {pageLines(22, 76, 42, 142)}
      {pageLines(94, 148, 42, 146)}
      <path d="M85 34 L85 100" stroke={C.aGreenDeep} strokeWidth={2.4} opacity={0.6} />
    </ArtSvg>
  )
}

/* ── 덮인 책 ── */
const CB = {
  back: cut([[18, 12], [98, 10], [100, 128], [18, 130]], 151, 0.6),
  pages: cut([[88, 14], [98, 14], [98, 124], [88, 126]], 152, 0.4),
  front: cut([[10, 8], [90, 8], [90, 126], [10, 128]], 153, 0.7),
  spine: cut([[10, 8], [22, 8], [22, 128], [10, 128]], 154, 0.4),
  label: cut([[32, 34], [80, 32], [80, 62], [32, 64]], 155, 0.5),
  ribbon: cut([[60, 126], [70, 126], [70, 140], [65, 134], [60, 140]], 156, 0.3),
}

export function ClosedBook({ size, className, title, base = true }: ArtProps & { base?: boolean }) {
  return (
    <ArtSvg name="ClosedBook" w={110} h={140} defaultSize={96} size={size} title={title} className={className}>
      <Contact cx={55} cy={134} rx={46} ry={4} />
      {base && <FoldBase cx={54} y={125} w={72} h={7} />}
      <Piece d={CB.ribbon} fill={C.aYellow} edge={false} />
      <Piece d={CB.back} fill={C.aPinkDeep} lift={2.5} />
      <Piece d={CB.pages} fill={C.paper} edge={false} />
      <Piece d={CB.front} fill={C.aPink} lift={1.5} />
      <Piece d={CB.spine} fill={C.aPinkDeep} edge={false} />
      <Piece d={CB.label} fill={C.paper} />
      <Piece d={cut(starPoints(56, 92, 12, 5.2), 157, 0.4)} fill={C.aYellow} />
    </ArtSvg>
  )
}

/* ── 깃발 — 변형 셋(제비꼬리 · 삼각 · 물결 끝 띠) · 씨앗으로 크기·기울기·좌우와 천 색 · 천에 낱말 그림 ── */
/** 낱말 그림 — 그림 주소 하나, 또는 묶음 그림(columns×rows 칸 중 x,y 칸 — today-books 의 sprite 모양 그대로). */
export type FlagPicture = string | { src: string; x: number; y: number; columns: number; rows: number }

const FL = {
  mound: blob(22, 124, 18, 6, 161),
  pole: cut([[19, 16], [24, 16], [25, 124], [18, 124]], 162, 0.3),
  knob: blob(21.5, 13, 5.5, 5.5, 163),
}
/** 천 모양과 그림 자리(가운데 x, y, 반지름). */
const FLAG_CLOTHS: readonly { cloth: string; pic: readonly [number, number, number] }[] = [
  { cloth: cut([[24, 16], [76, 22], [62, 36], [78, 52], [24, 56]], 164, 0.6), pic: [44, 36, 15] },
  { cloth: cut([[24, 14], [80, 35], [24, 58]], 165, 0.6), pic: [40, 36, 13] },
  { cloth: cut([[24, 16], [46, 13], [66, 18], [77, 15], [71, 26], [78, 36], [71, 46], [77, 57], [60, 54], [44, 58], [24, 56]], 166, 0.4), pic: [48, 36, 16] },
]

function FlagPictureImage({ picture, cx, cy, r }: { picture: FlagPicture; cx: number; cy: number; r: number }) {
  const size = r * 2
  if (typeof picture === 'string') {
    return <image href={picture} x={cx - r} y={cy - r} width={size} height={size} preserveAspectRatio="xMidYMid meet" />
  }
  const { src, x, y, columns, rows } = picture
  return (
    <svg x={cx - r} y={cy - r} width={size} height={size} viewBox={`${x} ${y} 1 1`} preserveAspectRatio="xMidYMid meet" overflow="hidden">
      <image href={src} x={0} y={0} width={columns} height={rows} preserveAspectRatio="none" />
    </svg>
  )
}

export function Flag({ size, className, title, variant = 0, seed, picture, muted = false, base = true, pictureSpot }: ArtProps & VariantProps & { picture?: FlagPicture; muted?: boolean; base?: boolean; /** 게임 그림 깃발에서 천 가운데(viewBox 80×130) — 낱말 그림을 얹는 곳 */ pictureSpot?: { x: number; y: number; r: number } }) {
  const clip = 'pcf' + useId().replace(/[^a-zA-Z0-9_-]/g, '')
  const shape = FLAG_CLOTHS[variant] ?? FLAG_CLOTHS[0]
  const [fill, deep] = muted ? [C.retry, C.stoneDeep] : ACCENTS[((seed ?? variant * 2) % ACCENTS.length + ACCENTS.length) % ACCENTS.length]
  const [px, py, pr] = shape.pic
  const spot = pictureSpot ?? { x: px, y: py, r: pr }
  // 게임 그림일 때: 그림 깃발 위 천 가운데에 낱말 그림을 둥근 종이 딱지로 얹는다
  const overlay = picture !== undefined ? (
    <g className="pc-flag-picture" data-part="picture">
      <circle cx={spot.x} cy={spot.y} r={spot.r + 1.8} fill={C.paper} stroke={deep} strokeWidth={1.4} />
      <FlagPictureImage picture={picture} cx={spot.x} cy={spot.y} r={spot.r} />
    </g>
  ) : undefined
  return (
    <ArtSvg name="Flag" w={80} h={130} defaultSize={90} size={size} title={title} className={`${muted ? 'pc-flag-muted' : ''}${className ? ` ${className}` : ''}`.trim() || undefined} extra={{ 'data-variant': String(variant), 'data-muted': muted ? 'true' : undefined }} raster={variant} overlay={overlay}>
      <g transform={jitterTransform(seed, 22, 126)}>
        <Contact cx={22} cy={126} rx={18} ry={3} />
        {base ? <FoldBase cx={22} y={121} w={16} h={7} /> : <Piece d={FL.mound} fill={C.groundDeep} />}
        <Piece d={FL.pole} fill={C.barkDeep} lift={1.5} />
        <Piece d={FL.knob} fill={muted ? C.stoneDeep : C.aYellow} />
        <g className="pc-flag-cloth" data-part="cloth">
          <Piece d={shape.cloth} fill={fill} lift={2} />
          {picture !== undefined && (
            <>
              <clipPath id={clip}><path d={shape.cloth} /></clipPath>
              <g clipPath={`url(#${clip})`} className="pc-flag-picture" data-part="picture">
                <circle cx={px} cy={py} r={pr + 1.5} fill={C.paper} stroke={deep} strokeWidth={1.4} />
                <FlagPictureImage picture={picture} cx={px} cy={py} r={pr} />
              </g>
            </>
          )}
        </g>
      </g>
    </ArtSvg>
  )
}

/* ── 발자국 ── */
const FP = {
  sole: blob(22, 40, 12, 18, 171, 0.05),
  toes: [blob(12, 17, 4, 4.5, 172), blob(20, 12, 4.2, 4.8, 173), blob(28.5, 13, 3.8, 4.4, 174), blob(35, 19, 3.4, 4, 175)],
}

export function Footprint({ size, className, title }: ArtProps) {
  return (
    <ArtSvg name="Footprint" w={44} h={64} defaultSize={36} size={size} title={title} className={className}>
      <Piece d={FP.sole} fill={C.groundDeep} edge={false} opacity={0.8} />
      {FP.toes.map((d, i) => <Piece key={i} d={d} fill={C.groundDeep} edge={false} opacity={0.8} />)}
    </ArtSvg>
  )
}

/* ── 도장(톱니 동그라미 + 별) ── */
function scallop(cx: number, cy: number, r: number, n: number): string {
  const pts: Pt[] = []
  for (let i = 0; i < n * 2; i++) {
    const t = (i / (n * 2)) * Math.PI * 2
    const rad = i % 2 ? r : r * 0.9
    pts.push([cx + Math.cos(t) * rad, cy + Math.sin(t) * rad])
  }
  return smoothPath(pts)
}
const ST = {
  outer: scallop(60, 60, 54, 16),
  ring: blob(60, 60, 42, 42, 181, 0.02, 18),
  inner: blob(60, 60, 37, 37, 182, 0.02, 18),
  star: cut(starPoints(60, 61, 26, 11), 183, 0.6),
}

export function Stamp({ size, className, title }: ArtProps) {
  return (
    <ArtSvg name="Stamp" w={120} h={120} defaultSize={80} size={size} title={title} className={className}>
      <g transform="rotate(-8 60 60)">
        <Piece d={ST.outer} fill={C.accent} lift={2} />
        <Piece d={ST.ring} fill={C.paper} edge={false} />
        <Piece d={ST.inner} fill={C.accent} />
        <Piece d={ST.star} fill={C.paper} lift={1.5} />
      </g>
    </ArtSvg>
  )
}

/* ── 종이 소라(첫소리 — 귀에 대면 바닷소리) ── */
const CO = {
  // 왼쪽 위로 감겨 오르는 뾰족한 나선 탑(층 셋) + 오른쪽 아래로 벌어진 분홍 입(귀에 대는 쪽)
  spire3: cut([[30, 38], [14, 22], [6, 10], [20, 16], [36, 26]], 194, 0.4),
  spire2: cut([[24, 56], [10, 44], [12, 34], [30, 32], [44, 40]], 198, 0.5),
  body: cut([[20, 66], [32, 40], [54, 26], [82, 20], [106, 26], [124, 42], [130, 62], [118, 86], [92, 98], [58, 98], [30, 88]], 191, 0.9),
  bands: [cut([[44, 34], [54, 28], [48, 94], [38, 90]], 195, 0.4), cut([[66, 23], [76, 21], [72, 98], [62, 98]], 196, 0.4)],
  knobs: [[52, 30], [74, 22], [96, 22]].map(([x, y], i) => cut([[x - 6, y + 4], [x, y - 8], [x + 6, y + 4]], 199 + i, 0.3)),
  lip: cut([[92, 36], [114, 30], [132, 46], [134, 72], [120, 94], [98, 98], [88, 80], [96, 62]], 192, 0.7),
  mouth: cut([[100, 44], [116, 40], [126, 54], [126, 74], [116, 88], [102, 90], [98, 76], [104, 62]], 193, 0.5),
}

export function Conch({ singing = false, size, className, title }: ArtProps & { singing?: boolean }) {
  return (
    <ArtSvg name="Conch" w={140} h={110} defaultSize={84} size={size} title={title} className={`${singing ? 'pc-horn-singing' : ''}${className ? ` ${className}` : ''}`.trim() || undefined} extra={{ 'data-singing': singing ? 'true' : 'false' }}>
      <Contact cx={70} cy={104} rx={52} ry={4} />
      <g className="pc-conch" data-part="shell">
        {CO.knobs.map((d, i) => <Piece key={i} d={d} fill={C.aOrangeDeep} edge={false} />)}
        <Piece d={CO.spire3} fill={C.aOrange} lift={1} />
        <Piece d={CO.spire2} fill={C.aOrangeDeep} lift={1} />
        <Piece d={CO.body} fill={C.aOrange} lift={2.5} />
        {CO.bands.map((d, i) => <Piece key={i} d={d} fill={C.aYellow} edge={false} opacity={0.9} />)}
        <Piece d={CO.lip} fill={C.aPink} lift={1.5} />
        <Piece d={CO.mouth} fill="#FFD3E1" edge={false} />
        <path d="M108 52 Q118 62 114 80" fill="none" stroke={C.aPinkDeep} strokeWidth={2.2} strokeLinecap="round" opacity={0.6} />
      </g>
      <g className="pc-conch-sound" data-part="sound">
        <path className="pc-horn-arc" d="M128 36 Q134 50 128 64" fill="none" stroke={C.aOrange} strokeWidth={3.4} strokeLinecap="round" />
        <path className="pc-horn-arc" d="M134 28 Q143 50 134 72" fill="none" stroke={C.aOrange} strokeWidth={3.4} strokeLinecap="round" />
      </g>
    </ArtSvg>
  )
}
