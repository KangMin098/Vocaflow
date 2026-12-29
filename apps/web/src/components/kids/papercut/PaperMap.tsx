// apps/web/src/components/kids/papercut/PaperMap.tsx
// 「펼치는 책 세상」 지도 — 정본 PLAY_ART_DIRECTION_DESIGN §5.2 「펼친 바다」.
// 펼친 책 위 바다에 섬 여섯. 하늘 띠가 섬마다 그 섬의 한때(§4.3)로 끊어 오려져 왼쪽 새벽 → 오른쪽 별밤으로 흐른다.
// 핍의 배와 지나온 뱃길 점선. 잠긴 섬은 구름에 덮인 윤곽뿐(글자 배지·자물쇠 없음), 누르면 구름이 걷혔다 닫힌다.
// 열린 섬을 누르면 섬 안: 산허리를 감아 오르는 종이 길(레벨 = 굽이, 굽이마다 그 레벨의 물건), 길 위 깃발 = 유닛.
// 자료 의미는 옛 지도(PlayExpansionHub)와 같다: 섬 n 이 열렸다 = islands[n-1] 에 유닛이 있다(발행 꾸러미의 섬 순서).
'use client'
import './paper-map.css'
import { startTransition, useEffect, useRef, useState, type CSSProperties, type MouseEvent, type ReactNode } from 'react'
import { flushSync } from 'react-dom'
import type { PaperMapProps } from './contracts'
import type { PlayLevel } from '@/app/kids/_data/bundles'
import { activityWords, type KidsCourse, type KidsUnit, type KidsWord } from '../contracts'
import { CutPaper } from './CutPaper'
import { seeded, seedOf } from './cut-shapes'
import { reducedMotion, wobble } from './PapercutRoot'
import { stoneThing } from './PaperHome'
import { useHeroName } from './motion/cast/hero-name'
import { Boat, Bush, CloudPuff, Conch, Crayon, Flag, Flower, HornBird, IslandLandmark, Megaphone, OpenBook, PaperMoon, PaperSun, PipFigure, PipHouse, Stepstone, Stump, type FlagPicture, type IslandNo } from './art'
import { PLAY_WORDS, withArt } from '@/lib/play-content/words'
import { flatArt } from '@/lib/play-content/flat-art'
import { sfx, sfxContext, sfxStep, warmPlaySounds } from '@/lib/play-content/sfx'
import { usePlayNav } from '@/lib/play-port/nav'
import { playTransition } from '../play-view-transition'
import { ArtOff, ArtScene, artSceneAttrs, gameAsset, useGameArtSwitch } from './game-art/context'
import { sceneReady } from './game-art/scenes'
import { GameIsland1, GameSea, ISLAND2_LAYOUT, ISLAND_LAYOUTS, fitsLayout, fitsIsland3Layout, type IslandNode } from './game-art/GameMap'
import { diveMs } from './motion/device-tier'
import { pauseStagesIn, redrawStagesIn } from './motion/PixiStage'
import { holdLeaving, releaseHold } from './game-art/hold'
import { SEA7_SLOTS } from './game-art/sea7-slots'
import { wordArt } from './game-art/word-art'

/** 화면 읽기 전용 이름(보이지 않는다) */
const ISLAND_NAMES = ['소리 섬', '글자 섬', '파닉스 섬', '낱말 섬', '문장 섬', '이야기 섬'] as const
/** 바다 위 섬 자리(가로 %, 세로 %) — 왼쪽 새벽에서 오른쪽 별밤으로 물결처럼 오르내린다 */
const SPOTS: readonly [number, number][] = [[14, 58], [29, 40], [43, 59], [58, 38], [72, 57], [86, 40]]
/** 지나온 뱃길의 시작 — 왼쪽 아래 핍의 집 물가 */
const HOME_SHORE: [number, number] = [9, 86]
const MAP_AUDIO = '/kids/media/expansion/map.wav'
const PEEK_MS = 1700

/** 섬 1 게임 그림 지도에 들어가는 크기(층 5 · 층마다 자리 6 이하) */
function fitsGameIsland1(island: PaperMapProps['islands'][number] | undefined): boolean {
  return !!island && island.levels.length <= 5 && island.levels.every(level => level.unitIds.length <= 6)
}
/** 섬 n 이 열렸다 = 발행 꾸러미에 그 순서의 섬이 있고 유닛이 하나라도 있다(옛 지도와 같은 순서 규칙). */
function isReady(islands: PaperMapProps['islands'], index: number): boolean {
  return !!islands[index]?.levels.some(level => level.unitIds.length > 0)
}

function islandOfUnit(islands: PaperMapProps['islands'], unitId: string | null): number {
  if (!unitId) return 0
  const index = islands.findIndex(island => island.levels.some(level => level.unitIds.includes(unitId)))
  return index < 0 ? 0 : index
}

/* ── 바다: 하늘 조각 + 물결 띠 ─────────────────────────────────────── */

const SKY_BOTTOM = 150
/** 하늘 — 찢은 종이 여섯 장을 왼쪽부터 겹쳐 붙인 한 장(새벽 → 별밤). 조각마다 그 섬 한때의 단색,
 * 왼쪽 가장자리는 비스듬히 찢겨 앞 조각 위에 얹히고, 위아래도 손으로 찢은 듯 들쭉날쭉하다. */
function tornLine(x0: number, y0: number, x1: number, y1: number, steps: number, amp: number, rand: () => number): string[] {
  return Array.from({ length: steps + 1 }, (_, k) => {
    const t = k / steps
    const j = k === 0 || k === steps ? 0 : (rand() - 0.5) * amp
    return `${(x0 + (x1 - x0) * t + (x1 === x0 || y1 !== y0 ? j : 0)).toFixed(1)} ${(y0 + (y1 - y0) * t + (y1 === y0 ? j : 0)).toFixed(1)}`
  })
}
const SKY_STRIPS = [
  { from: -20, to: 230, top: -6, bottom: SKY_BOTTOM + 14 },
  { from: 190, to: 395, top: 6, bottom: SKY_BOTTOM + 6 },
  { from: 350, to: 545, top: -4, bottom: SKY_BOTTOM + 12 },
  { from: 500, to: 690, top: 8, bottom: SKY_BOTTOM + 4 },
  { from: 645, to: 830, top: -2, bottom: SKY_BOTTOM + 10 },
  { from: 785, to: 1020, top: 4, bottom: SKY_BOTTOM + 8 },
] as const
function SkySheet() {
  return (
    <g className="pm-sky-sheet">
      <rect width="1000" height={SKY_BOTTOM} fill="var(--pc-i1-sky)" />
      {SKY_STRIPS.map((strip, i) => {
        const rand = seeded(401 + i * 13)
        const lean = i === 0 ? 0 : 34 + rand() * 20
        const left = i === 0 ? [`${strip.from} ${strip.bottom}`, `${strip.from} ${strip.top}`] : tornLine(strip.from - lean / 2, strip.bottom, strip.from + lean / 2, strip.top, 8, 10, rand)
        const top = tornLine(strip.from + lean / 2, strip.top, strip.to, strip.top, 10, 6, rand)
        const bottom = tornLine(strip.to, strip.bottom, strip.from - lean / 2, strip.bottom, 10, 8, rand)
        const d = `M${[...left, ...top, `${strip.to} ${strip.bottom}`, ...bottom].join(' L')} Z`
        return (
          <g key={i} data-sky={i + 1}>
            {i > 0 && <path d={d} fill="var(--pc-ink)" fillOpacity="0.12" transform="translate(-3 2)" />}
            <path d={d} fill={`var(--pc-i${i + 1}-sky)`} />
            {i > 0 && <polyline points={left.join(' ')} fill="none" stroke="var(--pc-edge-light)" strokeWidth="2" vectorEffect="non-scaling-stroke" />}
          </g>
        )
      })}
    </g>
  )
}
function waveEdge(y: number, amp: number, seed: number): string {
  const rand = seeded(seed)
  const pts: string[] = [`M0 ${y}`]
  for (let x = 0; x < 1000; x += 125) {
    const a = amp * (0.7 + rand() * 0.6)
    pts.push(`Q${x + 31} ${(y - a).toFixed(1)} ${x + 62.5} ${y + (rand() - 0.5) * 3}`, `Q${x + 94} ${(y + a * 0.8).toFixed(1)} ${x + 125} ${y + (rand() - 0.5) * 3}`)
  }
  return `${pts.join(' ')} L1000 600 L0 600 Z`
}
const BANDS = [
  { y: 135, amp: 9, fill: 'var(--pm-band-1)', seed: 11 },
  { y: 300, amp: 11, fill: 'var(--pm-band-2)', seed: 23 },
  { y: 450, amp: 13, fill: 'var(--pm-band-3)', seed: 37 },
] as const
/** 손으로 오린 둥근 조각 — 가장자리가 씨앗대로 울퉁불퉁 */
function blobPath(cx: number, cy: number, rx: number, ry: number, seed: number, rough = 0.12): string {
  const rand = seeded(seed)
  const n = 22
  const pts = Array.from({ length: n }, (_, k) => {
    const t = (k / n) * Math.PI * 2
    const r = 1 + (rand() - 0.5) * rough * 2
    return { x: cx + Math.cos(t) * rx * r, y: cy + Math.sin(t) * ry * r }
  })
  // 점 사이 가운데를 지나는 부드러운 곡선 — 가위로 둥글게 오린 가장자리
  const mid = (i: number) => { const p = pts[i % n], q = pts[(i + 1) % n]; return `${((p.x + q.x) / 2).toFixed(1)} ${((p.y + q.y) / 2).toFixed(1)}` }
  return `M${mid(0)} ${pts.map((_, i) => `Q${pts[(i + 1) % n].x.toFixed(1)} ${pts[(i + 1) % n].y.toFixed(1)} ${mid(i + 1)}`).join(' ')} Z`
}
/** 섬 둘레의 한때 빛 — 그 섬 하늘빛 오린 고리 셋이 바다로 옅어진다 */
const HALO_RINGS = [{ k: 1, o: 0.22 }, { k: 0.74, o: 0.3 }, { k: 0.5, o: 0.42 }] as const
function IslandHalos() {
  return (
    <g className="pm-halos">
      {SPOTS.map(([x, y], i) => {
        const cx = x * 10, cy = y * 6 + 34
        return (
          <g key={i} data-halo={i + 1}>
            {HALO_RINGS.map(({ k, o }, r) => {
              const d = blobPath(cx, cy, 150 * k, 78 * k, 300 + i * 7 + r, 0.1)
              return (
                <g key={r}>
                  <path d={d} fill={`var(--pc-i${i + 1}-sky)`} fillOpacity={o} />
                  <path d={d} fill="none" stroke="var(--pc-edge-light)" strokeOpacity="0.5" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
                </g>
              )
            })}
          </g>
        )
      })}
    </g>
  )
}
/** 섬 위의 작은 하늘 조각 — 새벽 반쪽 해 · 아침 구름 · 한낮 구름 · 오후 해 · 노을 반쪽 해 · 밤 초승달(그림일 뿐, 바다 종이에 붙어 있다) */
function SkyScraps() {
  const sun = (cx: number, cy: number, r: number, half: boolean, key: number) => (
    <g key={key}>
      <path d={half ? `M${cx - r} ${cy} A${r} ${r * 0.86} 0 0 1 ${cx + r} ${cy} Z` : blobPath(cx, cy, r, r * 0.86, 500 + key, 0.04)} fill={`var(--pc-i${key}-sky)`} />
      <path d={half ? `M${cx - r} ${cy} A${r} ${r * 0.86} 0 0 1 ${cx + r} ${cy}` : blobPath(cx, cy, r, r * 0.86, 500 + key, 0.04)} fill="none" stroke="var(--pc-edge-light)" strokeWidth="2" vectorEffect="non-scaling-stroke" />
      <path d={`M${cx - r - 8} ${cy + 1} L${cx + r + 8} ${cy + 1}`} stroke={`var(--pc-i${key}-sky)`} strokeOpacity={half ? 1 : 0} strokeWidth="3" vectorEffect="non-scaling-stroke" />
    </g>
  )
  const cloud = (cx: number, cy: number, key: number) => {
    const d = `${blobPath(cx - 16, cy, 20, 14, 600 + key, 0.08)} ${blobPath(cx + 6, cy - 8, 24, 17, 610 + key, 0.08)} ${blobPath(cx + 26, cy + 2, 17, 12, 620 + key, 0.08)}`
    return (
      <g key={key}>
        <path d={d} fill={`color-mix(in srgb, var(--pc-i${key}-sky), var(--pc-paper) 40%)`} />
        <path d={d} fill="none" stroke="var(--pc-edge-light)" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
      </g>
    )
  }
  const moon = (cx: number, cy: number, key: number) => (
    <g key={key}>
      <path d={`M${cx} ${cy - 22} A22 19 0 1 0 ${cx} ${cy + 22} A16 15 0 1 1 ${cx} ${cy - 22} Z`} fill={`color-mix(in srgb, var(--pc-i${key}-sky), var(--pc-paper) 30%)`} />
      <path d={`M${cx} ${cy - 22} A22 19 0 1 0 ${cx} ${cy + 22} A16 15 0 1 1 ${cx} ${cy - 22} Z`} fill="none" stroke="var(--pc-edge-light)" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
    </g>
  )
  return (
    <g className="pm-sky-scraps">
      {SPOTS.map(([x, y], i) => {
        const cx = x * 10 + 48, cy = y * 6 - 128
        const no = i + 1
        if (no === 1 || no === 5) return sun(cx, cy + 8, 24, true, no)
        if (no === 4) return sun(cx, cy, 20, false, no)
        if (no === 6) return moon(cx, cy, no)
        return cloud(cx, cy, no)
      })}
    </g>
  )
}
/** 오른쪽 아래 열린 바다의 낌새 — 먼 수평선의 옅은 오로라 띠(그림일 뿐 누르지 않는다) */
function Aurora() {
  const streak = (y: number, amp: number, seed: number) => {
    const rand = seeded(seed)
    const pts = [`M600 ${y}`]
    for (let x = 600; x < 1000; x += 50) pts.push(`Q${x + 25} ${(y - amp * (0.6 + rand() * 0.8)).toFixed(1)} ${x + 50} ${(y + (rand() - 0.5) * 4).toFixed(1)}`)
    return `${pts.join(' ')} L1000 ${y + 14} L600 ${y + 10} Z`
  }
  return (
    <g className="pm-aurora" data-open-sea="aurora">
      <defs>
        <linearGradient id="pm-aurora-a" x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" stopColor="var(--pc-i3-sky)" stopOpacity="0" />
          <stop offset="0.5" stopColor="var(--pc-i3-sky)" stopOpacity="0.45" />
          <stop offset="1" stopColor="var(--pc-i6-sky)" stopOpacity="0.6" />
        </linearGradient>
        <linearGradient id="pm-aurora-b" x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" stopColor="var(--pc-i5-sky)" stopOpacity="0" />
          <stop offset="1" stopColor="var(--pc-i5-sky)" stopOpacity="0.5" />
        </linearGradient>
      </defs>
      <path d={streak(512, 10, 71)} fill="url(#pm-aurora-a)" />
      <path d={streak(530, 7, 83)} fill="url(#pm-aurora-b)" />
      <path d={streak(546, 5, 97)} fill="url(#pm-aurora-a)" opacity="0.7" />
    </g>
  )
}
function SeaBands() {
  return (
    <svg className="pm-bands" viewBox="0 0 1000 600" preserveAspectRatio="none" aria-hidden="true" focusable="false">
      <SkySheet />
      {BANDS.map(band => (
        <g key={band.seed}>
          <path d={waveEdge(band.y, band.amp, band.seed)} fill={band.fill} className="pm-band" />
          <path d={waveEdge(band.y, band.amp, band.seed).split(' L1000')[0]} fill="none" stroke="var(--pc-edge-light)" strokeWidth="2" vectorEffect="non-scaling-stroke" />
        </g>
      ))}
      <defs>
        {SPOTS.map((_, i) => (
          <filter key={i} id={`pm-sil-${i + 1}`} colorInterpolationFilters="sRGB">
            <feFlood style={{ floodColor: `color-mix(in srgb, var(--pc-i${i + 1}-sky) 40%, var(--pc-ink))` }} />
            <feComposite in2="SourceAlpha" operator="in" />
          </filter>
        ))}
      </defs>
      <IslandHalos />
      <SkyScraps />
      <Aurora />
      <rect width="1000" height="600" fill="url(#pc-grain)" className="pc-grain-fill" />
      {/* 책 가운데 접힌 곳 */}
      <defs>
        <linearGradient id="pm-gutter-shade" x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" stopColor="var(--pc-sea-top)" stopOpacity="0" />
          <stop offset="0.45" stopColor="var(--pc-sea-top)" stopOpacity="0.18" />
          <stop offset="0.5" stopColor="var(--pc-sea-top)" stopOpacity="0.32" />
          <stop offset="0.55" stopColor="var(--pc-paper)" stopOpacity="0.2" />
          <stop offset="1" stopColor="var(--pc-paper)" stopOpacity="0" />
        </linearGradient>
      </defs>
      <rect x="462" width="76" height="600" fill="url(#pm-gutter-shade)" className="pm-gutter" />
    </svg>
  )
}

/* ── 섬 안: 산허리를 감아 오르는 길 ────────────────────────────────── */

/** 산 두 겹(좌표 0..100 %) */
const HILL_BACK = 'M0 100 L0 50 Q12 40 22 36 Q34 16 50 6 Q64 14 77 30 Q89 38 100 44 L100 100 Z'
const HILL_FRONT = 'M0 100 L0 74 Q6 62 16 56 Q28 36 40 24 Q50 14 60 22 Q74 34 86 54 Q94 64 100 70 L100 100 Z'
type Pt = { x: number; y: number }
type Bend = { a: Pt; c1: Pt; c2: Pt; b: Pt; side: 1 | -1 }
/** 굽이 — 아래 왼쪽에서 시작해 오른쪽·왼쪽 산허리를 번갈아 돌며 꼭대기로. 위로 갈수록 산이 좁다. */
function hillBends(count: number): Bend[] {
  const start: Pt = { x: 12, y: 95 }, top = 27
  const step = (start.y - top) / Math.max(count, 1)
  const out: Bend[] = []
  let a = start
  for (let i = 0; i < count; i++) {
    const y = start.y - (i + 1) * step
    const half = 9 + ((y - top) / (start.y - top)) * 32
    const side: 1 | -1 = i % 2 === 0 ? 1 : -1
    const b = { x: 50 + side * half, y }
    // 산허리를 돌아 나가듯 바깥으로 부풀었다 위로 꺾인다
    const c1 = { x: a.x + (b.x - a.x) * 0.5, y: a.y + 2.5 }
    const c2 = { x: b.x + side * 7, y: b.y + (a.y - b.y) * 0.85 }
    out.push({ a, c1, c2, b, side })
    a = b
  }
  return out
}
function bezier({ a, c1, c2, b }: Bend, t: number): Pt {
  const u = 1 - t
  return {
    x: u * u * u * a.x + 3 * u * u * t * c1.x + 3 * u * t * t * c2.x + t * t * t * b.x,
    y: u * u * u * a.y + 3 * u * u * t * c1.y + 3 * u * t * t * c2.y + t * t * t * b.y,
  }
}
/** 길이 비율 → 곡선 매개변수(깃발이 굽은 곳에 몰리지 않게 길이로 고르게 편다). 가로는 화면 비(약 1.4)를 곱해 잰다. */
function atLength(bend: Bend, fraction: number): Pt {
  const N = 48
  const pts = Array.from({ length: N + 1 }, (_, i) => bezier(bend, i / N))
  const acc = [0]
  for (let i = 1; i <= N; i++) acc.push(acc[i - 1] + Math.hypot((pts[i].x - pts[i - 1].x) * 1.4, pts[i].y - pts[i - 1].y))
  const want = fraction * acc[N]
  const i = Math.max(1, acc.findIndex(v => v >= want))
  const k = (want - acc[i - 1]) / Math.max(acc[i] - acc[i - 1], 1e-6)
  return { x: pts[i - 1].x + (pts[i].x - pts[i - 1].x) * k, y: pts[i - 1].y + (pts[i].y - pts[i - 1].y) * k }
}
/** 깃발 자리 — 길을 따라 고르지 않게(씨앗으로) 놓는다. 굽이 끝은 물건 자리라 비운다. */
function flagTs(n: number, seed: number): number[] {
  const rand = seeded(seed)
  return Array.from({ length: n }, (_, k) => 0.06 + 0.76 * ((k + 0.5) / n) + (rand() - 0.5) * (0.28 / n))
}

type Thing = ReturnType<typeof stoneThing>
/** 레벨의 주된 활동 → 굽이에 서는 물건(모르면 꽃·덤불) */
function levelThing(level: PlayLevel, courses: readonly KidsCourse[] | undefined): Thing | null {
  if (!courses?.length) return null
  const count = new Map<Thing, number>()
  for (const course of courses) {
    if (!level.unitIds.includes(course.unitId ?? '')) continue
    for (const activity of course.activities) {
      const thing = stoneThing(activity.kind)
      if (thing !== 'flower') count.set(thing, (count.get(thing) ?? 0) + 1)
    }
  }
  let best: Thing | null = null, most = 0
  for (const [thing, n] of count) if (n > most) { best = thing; most = n }
  return best
}
type Mark = { key: string; label: string; art: (size: number) => ReactNode }
/** 굽이 표지물 — 활동 물건(한 섬 안에서 같은 물건은 한 번만), 나머지 굽이는 서로 다른 풍경 조각 */
const ACTIVITY_MARKS: Partial<Record<Thing, Mark>> = {
  listen: { key: 'listen', label: '나팔새', art: size => <HornBird size={size} /> },
  write: { key: 'write', label: '색연필', art: size => <Crayon size={size} /> },
  sound: { key: 'sound', label: '종이 소라', art: size => <Conch size={size} /> },
  speak: { key: 'speak', label: '확성기', art: size => <Megaphone size={size} /> },
  read: { key: 'read', label: '펼친 책', art: size => <OpenBook size={size} base={false} /> },
}
const SCENERY_MARKS: readonly Mark[] = [
  { key: 'stump', label: '그루터기', art: size => <Stump size={size} /> },
  { key: 'flower', label: '꽃', art: size => <Flower size={size} variant={2} seed={41} /> },
  { key: 'bush', label: '덤불', art: size => <Bush size={size} variant={1} seed={42} /> },
  { key: 'stone', label: '디딤돌', art: size => <Stepstone size={Math.round(size * 0.8)} /> },
  { key: 'flower', label: '꽃', art: size => <Flower size={size} variant={0} seed={43} /> },
]
function bendMarks(levels: readonly PlayLevel[], courses: readonly KidsCourse[] | undefined): Mark[] {
  const used = new Set<Thing>()
  let scenery = 0
  return levels.map(level => {
    const thing = levelThing(level, courses)
    const mark = thing ? ACTIVITY_MARKS[thing] : undefined
    if (thing && mark && !used.has(thing)) { used.add(thing); return mark }
    return SCENERY_MARKS[scenery++ % SCENERY_MARKS.length]
  })
}

/** 잠긴 섬마다 다른 구름 무리 — 장수 2~4 · 변형 섞기 · 크기 · 자리 · 한 장은 기울이거나 뒤집는다.
 * side 는 걷힐 때 벌어지는 쪽(l 왼쪽 · m 아래 · r 오른쪽), x·y 는 섬 상자 안 자리(%), z 는 120 기준 크기 비율. */
type CloudBit = { side: 'l' | 'm' | 'r'; variant: 0 | 1 | 2; z: number; x: number; y: number; tilt?: number; flip?: boolean }
const CLOUD_SETS: readonly (readonly CloudBit[])[] = [
  [{ side: 'l', variant: 0, z: 1.1, x: -8, y: 34 }, { side: 'r', variant: 1, z: 1, x: 40, y: 40, flip: true }],
  [{ side: 'l', variant: 2, z: 0.9, x: -14, y: 30, tilt: -8 }, { side: 'm', variant: 0, z: 1.15, x: 16, y: 48 }, { side: 'r', variant: 1, z: 0.8, x: 58, y: 26 }],
  [{ side: 'l', variant: 1, z: 1.25, x: -6, y: 40 }, { side: 'r', variant: 2, z: 1.05, x: 38, y: 30, flip: true, tilt: 6 }],
  [{ side: 'l', variant: 0, z: 0.75, x: -16, y: 26 }, { side: 'l', variant: 2, z: 0.95, x: 4, y: 52, flip: true }, { side: 'm', variant: 1, z: 1.1, x: 26, y: 36 }, { side: 'r', variant: 0, z: 0.8, x: 62, y: 46, tilt: 10 }],
  [{ side: 'm', variant: 2, z: 1.3, x: 6, y: 42 }, { side: 'r', variant: 0, z: 0.85, x: 54, y: 24, tilt: -6 }, { side: 'l', variant: 1, z: 0.7, x: -18, y: 30, flip: true }],
  [{ side: 'l', variant: 1, z: 1, x: -10, y: 36, tilt: 7 }, { side: 'm', variant: 2, z: 0.9, x: 22, y: 52 }, { side: 'r', variant: 0, z: 1.05, x: 46, y: 30, flip: true }],
]
function cloudStyle(bit: CloudBit): CSSProperties {
  return { left: `${bit.x}%`, top: `${bit.y}%`, right: 'auto', ['--pm-cz' as string]: bit.z, ['--pm-ct' as string]: `${bit.tilt ?? 0}deg`, ['--pm-cm' as string]: bit.flip ? -1 : 1 }
}

/** 그림 찾기용 낱말 — 모양이 덜 찬 활동은 건너뛴다(지도 그림이 학습 흐름을 막지 않게) */
function safeWords(activity: KidsCourse['activities'][number]): KidsWord[] {
  try { return activityWords(activity).filter(word => !!word?.word) } catch { return [] }
}
/** 유닛의 낱말 그림 — 유닛 낱말(없으면 그 유닛 코스의 낱말) 가운데 검토된 그림이 있는 첫 낱말 */
function unitPictures(units: readonly KidsUnit[] | undefined, courses: readonly KidsCourse[] | undefined, gameArt = false): Map<string, FlagPicture> {
  const out = new Map<string, FlagPicture>()
  for (const unit of units ?? []) {
    const words: KidsWord[] = [
      ...unit.wordIds.flatMap(id => PLAY_WORDS[id] ?? []),
      ...(courses ?? []).filter(course => course.unitId === unit.id).flatMap(course => course.activities.flatMap(safeWords)),
    ]
    // 게임 그림 켬 + 낱말 그림 표 완성: 깃발에도 같은 재료의 낱말 그림(3차 §1). 아니면 옛 그림.
    const game = gameArt ? words.map(word => wordArt(word.word, true)).find(Boolean) : null
    if (game) { out.set(unit.id, game); continue }
    const art = words.map(withArt).find(word => word.picture)?.picture
    if (art) out.set(unit.id, { ...art, src: flatArt(art.src) })
  }
  return out
}

/** 손으로 오린 길 한 장 — 곡선 양옆으로 폭을 두고 가장자리를 씨앗으로 조금씩 흔든다(가로는 화면 비를 곱해 잰다) */
const HILL_ASPECT = 1.6
function ribbonPath(bend: Bend, hw0: number, hw1: number, seed: number, wobbleBy = 0.22): { fill: string; edge: string } {
  const rand = seeded(seed)
  const N = 36
  const left: Pt[] = [], right: Pt[] = []
  for (let i = 0; i <= N; i++) {
    const t = i / N
    const p = bezier(bend, t), q = bezier(bend, Math.min(1, t + 0.01)), o = bezier(bend, Math.max(0, t - 0.01))
    const tx = (q.x - o.x) * HILL_ASPECT, ty = q.y - o.y
    const len = Math.hypot(tx, ty) || 1
    const nx = -ty / len, ny = tx / len
    const h = hw0 + (hw1 - hw0) * t
    const j1 = h * (1 + (rand() - 0.5) * wobbleBy), j2 = h * (1 + (rand() - 0.5) * wobbleBy)
    left.push({ x: p.x + (nx * j1) / HILL_ASPECT, y: p.y + ny * j1 })
    right.push({ x: p.x - (nx * j2) / HILL_ASPECT, y: p.y - ny * j2 })
  }
  const mid = Math.floor(N / 2)
  const upper = left[mid].y < right[mid].y ? left : right
  const f = (pts: Pt[]) => pts.map(pt => `${pt.x.toFixed(2)} ${pt.y.toFixed(2)}`)
  return { fill: `M${[...f(left), ...f(right.slice().reverse())].join(' L')} Z`, edge: `M${f(upper).join(' L')}` }
}
/** 굽이마다 조금씩 다른 땅빛(섬 땅빛에 섞는 것) */
const TERRACE_MIX = ['var(--pc-paper) 16%', 'var(--pm-accent) 12%', 'var(--pc-ink) 10%', 'var(--pc-paper) 30%', 'var(--pc-ink) 4%'] as const

type Poked = MouseEvent<HTMLElement>
/** 누르면 흔들리기만 하는 장면 그림(해·구름·별…) — 키보드 순서에는 넣지 않는다 */
function Poke({ className, style, label, children, sound = 'paper-tick' }: { className?: string; style?: CSSProperties; label: string; children: ReactNode; sound?: Parameters<typeof sfx>[0] }) {
  return (
    <button type="button" tabIndex={-1} aria-label={label} className={`pm-poke pc-touch${className ? ` ${className}` : ''}`} style={style}
      onClick={(e: Poked) => wobble(e.currentTarget.firstElementChild ?? e.currentTarget, sound)} data-reacts="wobble">
      {children}
    </button>
  )
}
const standI = (i: number, extra?: CSSProperties): CSSProperties => ({ ...extra, ['--pc-stand-i' as string]: i })
const atPt = (p: Pt, extra?: CSSProperties): CSSProperties => ({ ...extra, left: `${p.x}%`, top: `${p.y}%` })

export function PaperMap({ islands, units, courses, currentUnitId, completedUnitIds, openSeaBooks, openSeaOpen = false, onOpenSea, play, startHref, onClose }: PaperMapProps) {
  const heroName = useHeroName()
  const nav = usePlayNav()
  const [inside, setInside] = useState<number | null>(null)
  const [peek, setPeek] = useState<number | null>(null)
  // 같은 잠긴 섬을 거듭 눌러도 매번 구름이 다시 걷힌다(번호가 바뀌면 구름 무리를 새로 그려 움직임을 처음부터)
  const [peekN, setPeekN] = useState(0)
  const peekTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const here = islandOfUnit(islands, currentUnitId)
  const seaRef = useRef<HTMLDivElement>(null)
  // 게임 그림(바다·섬 1 안 지도 배경)이 켜져 있고 그림이 있으면 그림 지도로 그린다 — 없으면 2차 임시 SVG 지도
  // 화면 단위 — 그 화면의 그림이 다 모였을 때만(그림 보완 §1). 모자라면 임시 SVG 지도 전부.
  const artSwitch = useGameArtSwitch()
  const seaArt = artSwitch && sceneReady('sea') ? gameAsset('map-sea-bg7') : null
  const island1Art = artSwitch && sceneReady('island') ? gameAsset('island1-path-map') : null
  // 섬 2 길 그림 — 섬 안 화면의 다른 그림(자리·깃발·핍·배)은 섬 1 과 같으므로 같은 화면 판정에 그 바탕 하나만 더 본다
  const island2Art = island1Art ? gameAsset('island2-level-map') : null
  const island3Art = island1Art ? gameAsset('island3-level-map') : null

  // 옛 지도와 같이 열 때 지도 안내 소리를 한 번 낸다.
  useEffect(() => { play(MAP_AUDIO) }, [play])
  useEffect(() => () => { if (peekTimer.current) clearTimeout(peekTimer.current) }, [])
  // 섬 안으로 들어가면 지금 깃발(없으면 바다로 배)에 초점을 옮긴다.
  useEffect(() => {
    if (inside === null) return
    const view = document.querySelector<HTMLElement>('[data-map-view="island"]')
    view?.querySelector<HTMLElement>('[aria-current="step"], [data-control="to-sea"]')?.focus({ preventScroll: true })
  }, [inside])
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || diving.current) return
      e.preventDefault()
      if (inside !== null) back()
      else onClose()
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  })

  // 바다 → 섬(게임 그림): 바다 카메라가 섬으로 당긴 그 배율에서 섬 화면이 이어 커진다 — 화면 넘김 없음
  const [dive, setDive] = useState<number | null>(null)
  const diveTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  useEffect(() => () => { if (diveTimer.current) clearTimeout(diveTimer.current) }, [])
  // r5 §5 — 섬 1 화면 미리 데우기: 바다가 멈춰 있을 때(한가할 때) 섬 화면을 숨긴 채 미리 세우고 장면 층(WebGL·텍스처)을 한 번 그려 둔다.
  // 당길 때는 같은 것(key="island")의 숨김만 풀린다 — 당기기 끝 무렵의 큰 그리기(측정 ×4: 타이머 50~138ms + 렌더 180~264ms)가 사라진다.
  const canWarm = !!(seaArt && island1Art && isReady(islands, 0) && fitsGameIsland1(islands[0]))
  const [warm, setWarm] = useState(false)
  // r10 — 누른 뒤에야 데우는 섬(차가운 길): 장면 층(WebGL 준비·장면 짓기·텍스처)을 당기기 뒤로 미룬다. 당기는 동안 그 일이 메인 스레드를
  //   0.75초 붙잡아 둥근 가림(mask-size)이 넓어지지 못했고, 섬 안으로 넘길 때 흐린 둥근 판이 완성 판으로 한 프레임에 바뀌었다(r9 모션 채점 「툭」 3/3).
  //   섬 판은 DOM 그림(바탕·자리·깃발·핍)으로 완성된 모습이라 당기기·자리 잡기 내내 그대로 보이고, 장면 층은 들어온 뒤 한가할 때 세워 겹쳐 나타난다.
  const [warmCold, setWarmCold] = useState(false)
  // r7 — 바다에 들어오면 섬 1 길 그림을 바로 풀어 둔다(데우기 전에 눌러도 섬 판 첫 그림이 기다리지 않게 · r6 모션 채점 상위 1)
  useEffect(() => {
    if (!canWarm || inside !== null) return
    const bg = gameAsset('island1-path-map')
    if (!bg || typeof Image === 'undefined') return
    const img = new Image()
    img.src = bg.src
    img.decode?.().catch(() => undefined)
  }, [canWarm, inside])
  useEffect(() => {
    if (warm || inside !== null || !canWarm || reducedMotion()) return
    const w = window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number; cancelIdleCallback?: (id: number) => void }
    let idle = 0
    // 바다 장면 층이 먼저 서고 첫 움직임이 지난 뒤(0.6초) 한가한 틈에
    const lead = window.setTimeout(() => {
      // 소리 장치도 함께 만들어 둔다(깨우지는 않는다) — 당기기 끝 첫 효과음에서 장치를 만드는 한 작업(측정 ×4: 107ms)이 사라진다
      const go = () => { sfxContext(); warmPlaySounds(); setWarm(true) }
      idle = w.requestIdleCallback ? w.requestIdleCallback(go, { timeout: 1500 }) : window.setTimeout(go, 200)
    }, 600)
    return () => {
      window.clearTimeout(lead)
      if (idle) { if (w.cancelIdleCallback) w.cancelIdleCallback(idle); else window.clearTimeout(idle) }
    }
  }, [warm, inside, canWarm])
  // r8 — 차가운 길: 데우기 전에 섬 1 을 누르면 배가 당겨 가는 0.48초 동안 섬 화면을 데우기 시작한다(누른 프레임 다음 프레임에).
  //   예전(r7)에는 배가 도착한 뒤에야 데우기를 시작해 「세우기 → 그림 풀기 → 당기기」가 한 줄로 이어졌다(측정 ×1 가장 긴 프레임 267ms · ×4 평균 32).
  //   섬 화면 그리기는 전환(startTransition)으로 나눠 그려 배가 가는 프레임을 막지 않는다. 배가 도착할 때 이미 데워졌으면 데운 길 그대로 당긴다.
  const warmAsked = useRef(false)
  const warmSoon = (index: number) => {
    if (index !== 0 || warm || !canWarm || inside !== null || reducedMotion()) return
    warmAsked.current = true
    requestAnimationFrame(() => window.setTimeout(() => { sfxContext(); warmPlaySounds(); startTransition(() => { setWarmCold(true); setWarm(true) }) }, 0))
  }
  // 데워 둔 섬으로 당기는 중(React 는 아직 바다) — 누름·Esc 를 받지 않는다
  const diving = useRef(false)
  function enter(index: number, warmed = false) {
    if (!isReady(islands, index) || diving.current) return
    if (seaArt && island1Art && index === 0 && !reducedMotion()) {
      // 배가 당기는 동안 섬이 데워졌을 수 있다(이 함수는 누른 순간의 값으로 불린다) — 지금 화면에서 찾는다
      const warmEl = document.querySelector<HTMLElement>('[data-map-view="island-warm"]')
      const sea = seaRef.current
      if (diveTimer.current) clearTimeout(diveTimer.current)
      // 배가 당기는 동안 데운 섬이면 그 그림이 다 풀렸는지 본다 — 덜 풀렸으면(최대 0.4초) 기다렸다가 당긴다(당기는 섬 판이 크림으로 비지 않게)
      const unready = warmEl && !warmed ? [...warmEl.querySelectorAll('img')].filter(i => !i.complete) : []
      if (warmEl && sea && unready.length) {
        diving.current = true
        void Promise.race([Promise.all(unready.map(i => i.decode().catch(() => undefined))), new Promise(r => setTimeout(r, 400))]).then(() => requestAnimationFrame(() => {
          diving.current = false
          enter(index, true)
        }))
        return
      }
      if (warmEl && sea) {
        // 데워 둔 섬 화면: 이 프레임에는 줄(class)만 바꿔 당기기를 바로 시작한다. 당기는 0.72초 동안 React 는 그리지 않고
        // (측정 ×4: 당기는 중 React 조각·바다 장면 층이 프레임마다 33ms), 끝난 뒤 한 번에 섬 안 화면으로 넘긴다.
        // 소리는 누른 섬의 흔들림(wobble)이 이미 냈다 — 같은 소리를 겹쳐 내지 않는다.
        pauseStagesIn(sea)
        redrawStagesIn(warmEl)
        // 바다 소품 움직임은 배가 떠날 때(GameSea) 이미 멈췄다 — 보이는 채로 카메라와 함께 커지며 옅어진다
        // 누름은 .gm-diving 의 pointer-events 가 막고 Esc 는 diving 이 막는다 — inert 는 붙이지 않는다(바다 전체 스타일을 다시 계산했다 · 측정 ×4 23ms)
        sea.classList.add('gm-diving')
        warmEl.classList.remove('gm-warm')
        warmEl.classList.add('gm-zoom-in')
        diving.current = true
        diveTimer.current = setTimeout(() => {
          diving.current = false
          // 멈춰 둔 섬 안 움직임(깃발 흔들림 등)은 섬 판이 다 커진 뒤 다시 튼다
          for (const a of warmEl.getAnimations?.({ subtree: true }) ?? []) if (a.playState === 'paused') a.play()
          setInside(index)
        }, diveMs() + 80)
        return
      }
      // 아직 데우지 못한 섬(바다에 오자마자 누름) — r7: 데운 길과 같은 길로 합친다.
      // 예전에는 바다를 붙잡고(hold) 당기는 섬 화면을 새로 붙였다: 붙잡은 바다가 0.7~1초 멈춘 채 서 있다가 섬 판이 이미 반쯤 커진 채
      // 나타났고(r6 모션 채점 「차가운 길 정지」), 새로 붙은 화면의 가장자리 가림이 늦게 걸려 네모 판이 보였다(r6 그림 채점).
      // 이제는 누른 섬의 흔들림이 한 프레임 그려진 뒤 섬 화면을 바다 뒤에 숨긴 채 세우고(데우기와 같은 것), 그 그림이 풀리면
      // 데운 길의 당기기를 그대로 돈다 — 당기는 동안 React 는 그리지 않고 둥근 가림이 처음부터 걸린다.
      // 배가 떠날 때 시작한 데우기(전환)가 아직 끝나지 않았다 — 같은 그리기를 처음부터 다시 하지 않도록(flushSync 는 나눠 그리던 것을 버리고
      // 한 번에 다시 그린다 · ×4 에서 누름→섬 2초) 섬 화면이 설 때까지(최대 1.5초) 프레임마다 보고 이어 간다
      if (canWarm && sea && !warmed && warmAsked.current) {
        diving.current = true
        const t0 = performance.now()
        const wait = () => {
          const ready = !!document.querySelector('[data-map-view="island-warm"]')
          if (!ready && performance.now() - t0 < 1500) { requestAnimationFrame(wait); return }
          diving.current = false
          warmAsked.current = false
          enter(index)
        }
        requestAnimationFrame(wait)
        return
      }
      if (canWarm && sea && !warmed) {
        diving.current = true
        const start = () => {
          sfxContext(); warmPlaySounds()
          flushSync(() => { setWarmCold(true); setWarm(true) })
          const el = document.querySelector<HTMLElement>('[data-map-view="island-warm"]')
          const imgs = el ? [...el.querySelectorAll('img')] : []
          const decoded = Promise.all(imgs.map(i => (i.decode ? i.decode().catch(() => undefined) : undefined)))
          void Promise.race([decoded, new Promise(r => setTimeout(r, 700))]).then(() => requestAnimationFrame(() => {
            diving.current = false
            enter(index, true)
          }))
        }
        requestAnimationFrame(() => { window.setTimeout(start, 0) })
        return
      }
      // 섬 화면을 데울 수 없는 경우(그림 판정이 다른 섬 모양): 바다를 붙잡고 새 섬 화면을 붙인다
      sfx('paper-swish')
      diving.current = true
      const go = () => {
        if (!diving.current) return
        diving.current = false
        if (sea) holdLeaving(sea)
        flushSync(() => { setInside(index); setDive(index) })
        releaseHold(document.querySelector<HTMLElement>('[data-map-view="island"]'))
        diveTimer.current = setTimeout(() => setDive(null), diveMs() + 80)
      }
      const bg = gameAsset('island1-path-map')
      if (bg && typeof Image !== 'undefined') {
        const img = new Image()
        img.src = bg.src
        void Promise.race([img.decode().catch(() => undefined), new Promise(r => setTimeout(r, 700))]).then(go)
      } else go()
      return
    }
    sfx('paper-swish')
    // 움직임 줄이기(당기기 없음)의 게임 그림 섬 1: 바다를 섬 그림이 풀릴 때까지 붙잡아 둔다(r5 후속 녹화 — 새로 붙은 섬 바탕이
    // 0.1초 남짓 늦게 읽혀 크림 바탕에 빈 자리 고리만 보였다). 붙잡기는 바다가 떨어지는 같은 커밋에 걸고, 섬이 선 직후 풀기를 건다.
    const sea = seaRef.current
    if (seaArt && island1Art && index === 0 && sea) {
      holdLeaving(sea)
      flushSync(() => setInside(index))
      releaseHold(document.querySelector<HTMLElement>('[data-map-view="island"]'))
      return
    }
    playTransition(() => setInside(index))
  }
  function back() {
    sfx('paper-swish')
    playTransition(() => setInside(null))
    requestAnimationFrame(() => seaRef.current?.querySelector<HTMLElement>('[data-here="true"]')?.focus())
  }
  function locked(index: number, el: HTMLElement) {
    sfx('paper-flap')
    wobble(el.querySelector('.pm-island-shape'), 'paper-flap')
    if (peekTimer.current) clearTimeout(peekTimer.current)
    setPeek(index)
    setPeekN(n => n + 1)
    peekTimer.current = setTimeout(() => setPeek(null), PEEK_MS)
  }

  // 게임 그림 바다 — 바다 화면 그대로와, 섬으로 당겨 들어가는 동안 섬 화면 뒤에 남는 같은 바다(key 로 같은 것이 이어진다: 다시 붙지 않아 카메라·장면 층이 2.6배 그대로)
  // 당기는 동안 뒤에 남은 바다는 누를 수도 초점이 갈 수도 없다(inert — React 18 속성 목록에 없어 직접 붙인다)
  const markInert = (el: HTMLDivElement | null) => { el?.setAttribute('inert', '') }
  function seaView(diving: boolean) {
    return (
      <div key="sea" ref={diving ? markInert : seaRef} className={`pm-root pm-sea pm-game${diving ? ' gm-diving' : ''}`} data-map-view={diving ? 'sea-dive' : 'sea'} data-game-art="on" {...(diving ? { 'aria-hidden': true } : { ...artSceneAttrs('sea', true), role: 'region', 'aria-label': '바다 지도' })}>
        <GameSea
          paused={diving}
          islands={ISLAND_NAMES.map((name, index) => ({ name, ready: isReady(islands, index), here: index === here, peek: peek === index, peekN }))}
          openSea={openSeaBooks > 0 || openSeaOpen}
          {...(onOpenSea ? { onOpenSea: (el: HTMLElement) => { wobble(el, 'paper-swish'); onOpenSea() } } : {})}
          pipState={peek !== null ? 'shake' : 'idle'}
          // 배 출발 소리는 녹음 파일이 있는 swish — 합성 paper-swish 는 소리 마디를 그 자리에서 만들어 누른 프레임이 무거웠다(측정 ×4: 30ms)
          onSailStart={(index, el) => { wobble(el.querySelector('.pm-island-shape'), 'swish', true); warmSoon(index) }}
          onIsland={(index, el, sailed) => { if (isReady(islands, index)) { if (!sailed) wobble(el.querySelector('.pm-island-shape'), 'paper-swish'); enter(index) } else locked(index, el) }}
          onBoat={el => { wobble(el, 'paper-swish'); if (isReady(islands, here)) enter(here) }}
          onHome={el => { wobble(el, 'paper-swish'); onClose() }}
          onPoke={el => wobble(el, 'paper-flap')}
        />
      </div>
    )
  }

  // 섬 1 게임 그림 화면 — 'live' 섬 안 · 'dive' 바다에서 당겨 커지는 중 · 'warm' 바다 화면 뒤에 숨겨 미리 세운 것(누름·읽기·초점 없음)
  // 15회차: 섬 2(글자 섬)도 같은 화면 — 길 그림 island2-level-map 과 그 그림에서 잰 자리(ISLAND2_LAYOUT). 섬 2 는 당기기·데우기 없이 'live' 만.
  function island1Game(mode: 'live' | 'dive' | 'warm', index = 0) {
    const island = islands[index]
    const unitTitle = new Map((units ?? []).map(unit => [unit.id, unit.title]))
    const pictures = unitPictures(units, courses, !!island1Art)
    const currentLevel = island.levels.findIndex(level => level.unitIds.includes(currentUnitId ?? ''))
    const nodes: IslandNode[] = island.levels.flatMap((level, li) => level.unitIds.map((id, ui) => {
      const done = completedUnitIds.includes(id)
      const current = id === currentUnitId
      const state: IslandNode['state'] = current ? 'now' : done ? 'done' : currentLevel < 0 || li <= currentLevel ? 'next' : 'locked'
      return { id, name: unitTitle.get(id) ?? id, level: li, index: ui, state, picture: pictures.get(id), seed: seedOf(id) }
    }))
    const live = mode !== 'warm'
    const attrs = live
      ? { 'data-map-view': 'island', ...artSceneAttrs('island', true), role: 'dialog', 'aria-label': `${ISLAND_NAMES[index]} 길` }
      : { 'data-map-view': 'island-warm', 'aria-hidden': true }
    return (
      <div key="island" ref={el => {
        if (!el) return
        if (live) { el.removeAttribute('inert'); return }
        el.setAttribute('inert', '')
        // 숨긴 동안 섬 안 움직임(깃발 흔들림 등)을 멈춘다 — 보이지 않는 요소의 움직임은 합성되지 않아 바다 화면의 매 프레임 스타일 계산에 들어간다(측정 ×4).
        // 줄(CSS)로 멈추면 풀 때 섬 안 전체 스타일을 다시 계산하므로 움직임 객체만 멈추고, 당길 때 다시 튼다.
        requestAnimationFrame(() => { if (el.classList.contains('gm-warm')) for (const a of el.getAnimations?.({ subtree: true }) ?? []) a.pause() })
      }} className={`pm-root pm-inside pm-game pm-tone-${index + 1}${mode === 'dive' ? ' gm-zoom-in' : ''}${live ? '' : ' gm-warm'}`} style={{ transformOrigin: `${SEA7_SLOTS[index]?.x ?? 50}% ${SEA7_SLOTS[index]?.y ?? 50}%` }} data-island-no={index + 1} data-game-art="on" {...attrs}>
        <GameIsland1
          layout={ISLAND_LAYOUTS[index]}
          active={live}
          paused={mode !== 'live'}
          deferCanvas={mode === 'dive' || (mode === 'warm' && warmCold)}
          nodes={nodes}
          currentHref={startHref ?? undefined}
          onBack={back}
          onPoke={el => wobble(el, 'paper-swish')}
          onNode={(node, el) => {
            if (node.state === 'now' && startHref) { sfx('paper-swish'); nav.push(startHref); return }
            wobble(el, node.state === 'locked' ? 'paper-flap' : 'paper-tick')
            sfxStep('paper-tick', node.index % 5)
          }}
        />
      </div>
    )
  }

  if (inside !== null && isReady(islands, inside)) {
    const island = islands[inside]
    const no = (inside + 1) as IslandNo
    const unitTitle = new Map((units ?? []).map(unit => [unit.id, unit.title]))
    // 게임 그림 섬 1 은 아래 종이 지도 계산(길 띠·표식·그림 짝)이 필요 없다 — 먼저 돌려준다(당기기 끝 렌더를 가볍게)
    if (no === 1 && island1Art && fitsGameIsland1(island)) {
      return (
        <ArtScene name="island">{dive !== null && seaArt && seaView(true)}{island1Game(dive !== null ? 'dive' : 'live')}</ArtScene>
      )
    }
    if (no === 2 && island2Art && fitsLayout(island.levels, ISLAND2_LAYOUT)) {
      return <ArtScene name="island">{island1Game('live', 1)}</ArtScene>
    }
    if (no === 3 && island3Art && fitsIsland3Layout(island.levels)) {
      return <ArtScene name="island">{island1Game('live', 2)}</ArtScene>
    }
    const late = no >= 4 ? ISLAND_LAYOUTS[inside] : undefined // 섬 4 · 5 · 6: 같은 화면, 제 길 그림(게시판 §86)
    if (late && island1Art && gameAsset(late.bg) && fitsLayout(island.levels, late)) return <ArtScene name="island">{island1Game('live', inside)}</ArtScene>
    const bends = hillBends(island.levels.length)
    const n = Math.max(bends.length - 1, 1)
    const halfW = (i: number) => 3.8 - (i * 1.8) / n
    const marks = bendMarks(island.levels, courses)
    const pictures = unitPictures(units, courses, !!island1Art)
    const ribbons = bends.map((bend, i) => ribbonPath(bend, halfW(i), halfW(i + 1), seedOf(island.levels[i].id)))
    const terraces = bends.map((bend, i) => ribbonPath(bend, 11 - i * 1.2, 10 - i * 1.2, seedOf(`${island.levels[i].id}:t`), 0.5))
    return (
      <ArtOff><div className={`pm-root pm-inside pm-tone-${no} pc-page-turn`} data-map-view="island" data-island-no={no} role="dialog" aria-label={`${ISLAND_NAMES[inside]} 길`}>
        <div className="pc-layer pc-layer-far">
          <Poke className="pm-sky-thing pc-stand" style={standI(0)} label={no === 6 ? '달' : '해'}>
            {no === 6 ? <PaperMoon size={96} /> : <PaperSun size={110} />}
          </Poke>
          <Poke className="pm-cloud pm-cloud-a pc-stand" style={standI(1)} label="구름" sound="paper-flap"><CloudPuff size={76} variant={0} seed={81} /></Poke>
          <Poke className="pm-cloud pm-cloud-c pc-stand" style={standI(1)} label="구름" sound="paper-flap"><CloudPuff size={54} variant={2} seed={82} /></Poke>
        </div>
        <div className="pm-hill pc-stand" style={standI(2)}>
          <Poke className="pm-hill-shape" label="언덕" sound="paper-swish">
            <svg className="pm-hill-art" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" focusable="false">
              <defs>
                {terraces.map((_, i) => {
                  const tint = `color-mix(in srgb, var(--pc-ground), ${TERRACE_MIX[i % TERRACE_MIX.length]})`
                  return (
                    <radialGradient key={i} id={`pm-terrace-${no}-${i}`}>
                      <stop offset="0" stopColor={tint} stopOpacity="0.95" />
                      <stop offset="0.7" stopColor={tint} stopOpacity="0.6" />
                      <stop offset="1" stopColor={tint} stopOpacity="0" />
                    </radialGradient>
                  )
                })}
              </defs>
              <path d={HILL_BACK} fill="var(--pm-hill-back)" />
              <path d={HILL_FRONT} fill="var(--pc-ground)" />
              {/* 굽이마다 조금씩 다른 땅빛 */}
              {terraces.map((t, i) => <path key={`t${i}`} d={t.fill} fill={`url(#pm-terrace-${no}-${i})`} data-terrace={i + 1} />)}
              <rect width="100" height="100" fill="url(#pc-grain)" className="pc-grain-fill" />
              <path d={HILL_FRONT} fill="none" stroke="var(--pc-edge-light)" strokeWidth="2" vectorEffect="non-scaling-stroke" />
              {/* 손으로 오린 종이 길 — 아래 어두운 두께 · 종이 · 위 밝은 오린 선. 위로 갈수록 좁다(원근) */}
              {ribbons.map((r, i) => <path key={`d${i}`} d={r.fill} fill="var(--pm-path-edge)" transform="translate(0 1)" />)}
              {ribbons.map((r, i) => <path key={`p${i}`} d={r.fill} fill="var(--pm-path)" className="pm-ribbon" data-ribbon={i + 1} />)}
              {ribbons.map((r, i) => <path key={`g${i}`} d={r.fill} fill="url(#pc-grain)" className="pc-grain-fill" />)}
              {ribbons.map((r, i) => <path key={`l${i}`} d={r.edge} fill="none" stroke="var(--pm-path-light)" strokeWidth="2" vectorEffect="non-scaling-stroke" />)}
            </svg>
          </Poke>
          <Poke className="pm-summit pc-stand" style={standI(3 + bends.length)} label="섬의 큰 것"><IslandLandmark island={no} size={112} /></Poke>
          <Poke className="pm-scenery pc-stand" style={standI(3, atPt({ x: 5, y: 82 }))} label="덤불"><Bush size={66} variant={0} seed={91} /></Poke>
          <Poke className="pm-scenery pc-stand" style={standI(3, atPt({ x: 95, y: 90 }))} label="꽃"><Flower size={70} variant={1} seed={92} /></Poke>
          <Poke className="pm-scenery pc-stand" style={standI(4, atPt({ x: 93, y: 60 }))} label="덤불"><Bush size={58} variant={2} seed={93} /></Poke>
          <ol className="pm-path" aria-label="산길">
            {island.levels.map((level, li) => {
              const bend = bends[li]
              const mark = marks[li]
              const ts = flagTs(level.unitIds.length, seedOf(level.id))
              return (
                <li key={level.id} className="pm-bend pc-stand" data-bend={bend.side > 0 ? 'right' : 'left'} data-thing={mark.key} style={standI(3 + li)} aria-label={level.title}>
                  <ul className="pm-flags">
                    {level.unitIds.map((id, ui) => {
                      const done = completedUnitIds.includes(id)
                      const current = id === currentUnitId
                      const name = unitTitle.get(id) ?? id
                      const spot = atPt(atLength(bend, ts[ui]))
                      const seed = seedOf(id)
                      const picture = pictures.get(id)
                      const flag = <Flag size={84} className="pm-flag-art" variant={(seed % 3) as 0 | 1 | 2} seed={seed} picture={picture} muted={!done && !current} />
                      if (current && startHref) {
                        return (
                          <li key={id} className="pm-flag-spot" data-current="true" style={spot}>
                            <a href={startHref} className="pm-flag pc-touch pc-glint" data-flag="current" data-done={done} data-picture={!!picture} aria-current="step" aria-label={`${name} 지금 시작`}
                              onClick={e => { e.preventDefault(); sfx('paper-swish'); nav.push(startHref) }}>
                              {flag}
                              <PipFigure state="point" size={86} className="pm-flag-pip" />
                            </a>
                          </li>
                        )
                      }
                      return (
                        <li key={id} className="pm-flag-spot" data-current={current || undefined} style={spot}>
                          <button type="button" className="pm-flag pc-touch" data-flag={current ? 'current' : done ? 'done' : 'ahead'} data-done={done} data-picture={!!picture}
                            aria-current={current ? 'step' : undefined} aria-label={done ? `${name} 마친 깃발` : `${name} 깃발`}
                            onClick={e => { wobble(e.currentTarget, 'paper-tick'); sfxStep('paper-tick', ui % 5) }}>
                            {flag}
                            {done && <span className="pm-flag-flower"><Flower size={36} variant={((seed >> 2) % 3) as 0 | 1 | 2} seed={seed + 1} /></span>}
                            {current && <PipFigure state="look" size={86} className="pm-flag-pip" />}
                          </button>
                        </li>
                      )
                    })}
                  </ul>
                  <Poke className="pm-bend-thing" style={atPt({ x: bend.b.x + bend.side * 5, y: bend.b.y + 1 })} label={mark.label}>
                    {mark.art(78)}
                  </Poke>
                </li>
              )
            })}
          </ol>
        </div>
        <button type="button" className="pm-back pc-touch pc-stand" style={standI(1)} aria-label="바다 지도로" data-control="to-sea" onClick={back}>
          <span className="pm-back-water" aria-hidden="true" />
          <span className="pm-back-boat"><Boat size={88} /></span>
        </button>
      </div></ArtOff>
    )
  }

  if (seaArt) {
    return (
      <ArtScene name="sea">{seaView(false)}{warm && canWarm && island1Game('warm')}</ArtScene>
    )
  }
  const boatAt: [number, number] = [SPOTS[here][0] + 9, SPOTS[here][1] + 24]
  const wake: [number, number][] = [HOME_SHORE, ...SPOTS.slice(0, here + 1).map(([x, y]) => [x - 2, y + 13] as [number, number]), boatAt]
  return (
    <ArtOff><div ref={seaRef} className="pm-root pm-sea" data-map-view="sea" role="region" aria-label="바다 지도">
      <div className="pm-spread" aria-hidden="true" data-open-sea={openSeaBooks > 0 || openSeaOpen}>
        <SeaBands />
      </div>
      <div className="pc-layer pc-layer-far">
        <Poke className="pm-sea-sun pc-stand" style={standI(0)} label="해"><PaperSun size={74} /></Poke>
        <Poke className="pm-cloud pm-cloud-a pc-stand" style={standI(0)} label="구름" sound="paper-flap"><CloudPuff size={66} variant={1} seed={71} /></Poke>
        <Poke className="pm-cloud pm-cloud-b pc-stand" style={standI(0)} label="구름" sound="paper-flap"><CloudPuff size={50} variant={2} seed={72} /></Poke>
        <Poke className="pm-sea-moon pc-stand" style={standI(0)} label="달"><PaperMoon size={70} /></Poke>
      </div>
      <svg className="pm-wake" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" focusable="false" data-wake-to={here + 1}>
        <polyline points={wake.map(([x, y]) => `${x},${y}`).join(' ')} fill="none" stroke="var(--pm-wake)" strokeWidth="10" strokeLinecap="round" strokeLinejoin="round" strokeDasharray="0.1 24" vectorEffect="non-scaling-stroke" />
      </svg>
      <ol className="pm-islands" aria-label="섬 여섯">
        {ISLAND_NAMES.map((name, index) => {
          const ready = isReady(islands, index)
          const no = (index + 1) as IslandNo
          const [x, y] = SPOTS[index]
          const isHere = index === here
          return (
            <li key={name} className={`pm-island-spot pm-tone-${no} pc-stand`} style={standI(1 + index, { left: `${x}%`, top: `${y}%` })}>
              <button type="button" className="pm-island pc-touch" data-ready={ready} data-here={isHere && ready ? 'true' : undefined} data-peek={peek === index || undefined} data-peek-n={peek === index ? peekN : undefined} data-island-no={no}
                aria-label={ready ? `${name} 길 보기` : `${name} 구름 속`}
                onClick={e => { if (ready) { wobble(e.currentTarget.querySelector('.pm-island-shape'), 'paper-swish'); enter(index) } else locked(index, e.currentTarget) }}>
                <span className="pm-island-shape" aria-hidden="true">
                  <svg className="pm-island-shadow" viewBox="0 0 100 20" preserveAspectRatio="none" aria-hidden="true" focusable="false"><ellipse cx="50" cy="10" rx="49" ry="9" /></svg>
                  <CutPaper kind="pebble" seed={seedOf(name)} fill="var(--pm-island-ground)" aspect={1.7} lift={ready ? 2 : 1} className="pm-island-land" />
                  <span className="pm-island-landmark"><IslandLandmark island={no} size={120} /></span>
                </span>
                {!ready && (
                  <span key={peek === index ? peekN : 0} className="pm-clouds" aria-hidden="true">
                    {CLOUD_SETS[index % CLOUD_SETS.length].map((bit, k) => (
                      <span key={k} className={`pm-cloud-${bit.side}`} data-cloud-variant={bit.variant} style={cloudStyle(bit)}><CloudPuff size={Math.round(120 * bit.z)} variant={bit.variant} seed={700 + index * 10 + k} /></span>
                    ))}
                  </span>
                )}
              </button>
            </li>
          )
        })}
      </ol>
      <button type="button" tabIndex={-1} className="pm-boat pc-touch" data-boat="here" aria-label={`${heroName}의 배`} style={{ left: `${boatAt[0]}%`, top: `${boatAt[1]}%` }}
        onClick={e => { wobble(e.currentTarget.querySelector('.pm-boat-ride'), 'paper-swish'); if (isReady(islands, here)) enter(here) }}>
        <span className="pm-boat-ride">
          <PipFigure state={peek !== null ? 'shake' : 'idle'} size={116} base={false} className="pm-boat-pip" />
          <Boat size={144} />
        </span>
      </button>
      <button type="button" className="pm-home pc-touch pc-stand" style={standI(0)} aria-label="홈으로" data-control="close" onClick={e => { wobble(e.currentTarget.querySelector('.pm-home-house'), 'paper-swish'); onClose() }}>
        <CutPaper kind="pebble" seed={seedOf('home-shore')} fill="var(--pc-i1-ground)" aspect={2.2} lift={2} className="pm-home-shore" aria-hidden="true" />
        <span className="pm-home-house"><PipHouse size={96} /></span>
      </button>
    </div></ArtOff>
  )
}
