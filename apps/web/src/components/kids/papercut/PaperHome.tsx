// apps/web/src/components/kids/papercut/PaperHome.tsx
// 「펼치는 책 세상」 홈 — 현재 섬의 배경, 기본은 섬 1 새벽(정본 PLAY_ART_DIRECTION_DESIGN §5.1).
// 판·카드·타일 없이 먼 층(하늘·해·구름·바다)·가운데 층(겹친 풀밭 띠·건물·배)·앞 층(풀·길·핍)만 있다.
// 오늘 줄 = 왼쪽 아래에서 오른쪽 위로 굽은 길(디딤돌 + 언덕 위 책 한 권). 핍이나 빛나는 돌을 누르면 시작한다.
'use client'
import { useHeroName } from './motion/cast/hero-name'
import './paper-home.css'
import './home-island-layers.css'
import Image from 'next/image'
import { cellStyle, parseCell } from './PaperComplete'
import dynamic from 'next/dynamic'
import Link from 'next/link'
import { useCallback, useEffect, useId, useMemo, useRef, useState, type CSSProperties, type MouseEvent, type ReactNode, useSyncExternalStore } from 'react'
import type { KidsActivity } from '../contracts'
import type { PaperHomeProps } from './contracts'
import { CutPaper } from './CutPaper'
import { seedOf } from './cut-shapes'
import { reducedMotion, useFirstTimes } from './PapercutRoot'
import { WorldEvents } from './motion/WorldEvents'
import { activityWords } from '../contracts'
import { ArtScene, artSceneAttrs, useGameArtOn, useLayer } from './game-art/context'
import { homeLayerKeys } from './game-art/home-layers'
import { sfxDawnBird, sfxStep, type SfxName } from '@/lib/play-content/sfx'
import {
  Boat, Butterfly, CloudDoor, Conch, Crayon, Flower, HornBird, Megaphone,
  OpenBook, PaperStar, PaperSun, PipFigure, PipHouse, PondPlayground, Snail, Stepstone, Stump, TreeBookHouse,
  type PipState,
} from './art'
import { ArtSvg } from './art/paper'
import { WordToys, type WordToySpec } from './game-art/WordToys'
import { wordArt } from './game-art/word-art'
import { NewWordsSign } from './PaperDecodeCheck'
import { groupAt } from './motion/grow/growth'
import { wordClipSrc } from '@/lib/play-content/voice'
import { guideLineSrc } from '@/lib/play-content/guide-line'

/** 살아 있는 홈(게시판 §78 5) · §81). 무리 2 · 3 은 그 무리의 홈, 무리 1 은 people 을 켜면 지금 홈 그림 위에 주인공만 */
const HomeWorld = dynamic(() => import('./motion/world/HomeWorld').then(m => m.HomeWorld), { ssr: false })

type Kind = KidsActivity['kind']
type Thing = 'listen' | 'sound' | 'write' | 'speak' | 'read' | 'flower'

const LISTEN: ReadonlySet<Kind> = new Set<Kind>(['listen', 'listen-order', 'listen-color', 'listen-find', 'listen-move', 'listen-story'])
/** 첫소리·끝소리처럼 소리 하나에 귀를 대는 활동 = 종이 소라 */
const SOUND: ReadonlySet<Kind> = new Set<Kind>(['initial', 'final', 'sound-compare', 'rhyme-match'])
const WRITE: ReadonlySet<Kind> = new Set<Kind>(['trace', 'case-match', 'missing-letter', 'letter-tiles', 'spell-pick', 'word-change', 'write-picture', 'write-frame'])
const SPEAK: ReadonlySet<Kind> = new Set<Kind>(['repeat', 'chant', 'say-picture', 'say-frame'])
const READ: ReadonlySet<Kind> = new Set<Kind>(['book', 'read-alone', 'read-pick', 'read-match', 'sentence-picture', 'sentence-blank', 'sentence-build', 'sight-pop'])

/** 활동 종류 → 디딤돌 위에 서는 물건(나팔새·종이 소라·색연필·확성기·펼친 책, 나머지는 꽃) */
export function stoneThing(kind: Kind): Thing {
  if (LISTEN.has(kind)) return 'listen'
  if (SOUND.has(kind)) return 'sound'
  if (WRITE.has(kind)) return 'write'
  if (SPEAK.has(kind)) return 'speak'
  if (READ.has(kind)) return 'read'
  return 'flower'
}

/**
 * 길 위 물건 — 같은 물건이 두 번 서지 않는다(정본 보완 6). 이미 선 물건과 겹치면 꽃(변형 셋)으로 바꾼다.
 * 반환: 물건과 꽃 변형(0..2).
 */
export function pathThings(kinds: readonly Kind[]): { thing: Thing; variant: 0 | 1 | 2 }[] {
  const used = new Set<Thing>()
  let flowers = 0
  return kinds.map(kind => {
    const thing = stoneThing(kind)
    if (thing !== 'flower' && !used.has(thing)) { used.add(thing); return { thing, variant: 0 as const } }
    return { thing: 'flower' as const, variant: (flowers++ % 3) as 0 | 1 | 2 }
  })
}

/** 길 — 3차 곡선(왼쪽 아래 → 오른쪽 위 언덕의 책). x 는 왼쪽에서, y 는 바닥에서 잰 % */
const CURVE = [[8, 4], [34, -2], [52, 40], [84, 34]] as const
export function pathPoint(t: number): { x: number; y: number } {
  const u = 1 - t
  const w = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t]
  return {
    x: Math.round(w.reduce((sum, k, i) => sum + k * CURVE[i][0], 0) * 10) / 10,
    y: Math.round(w.reduce((sum, k, i) => sum + k * CURVE[i][1], 0) * 10) / 10,
  }
}

function at(x: number, y: number, h: string, extra?: CSSProperties): CSSProperties {
  return { ...extra, ['--x' as string]: `${x}%`, ['--y' as string]: `${y}%`, ['--h' as string]: h }
}

/** 지금 돌 — 왼쪽 3분의 1의 가운데 높이(정본 보완 5: 핍과 지금 돌이 가장 크다) */
const NOW = { x: 18, y: 30 }
/** 지금 돌에서 책으로 가는 길(아래로 휘었다가 언덕의 책으로 오른다) */
/** 지금 활동 물건이 서는 작은 돌 — 지금 돌에 맞닿아 핍 오른쪽 앞(가려지지 않는다) */
const CUE = { x: 33, y: 22 }
const AHEAD = [[CUE.x, CUE.y], [40, -8], [62, -2], [84, 34]] as const
function cubic(c: readonly (readonly [number, number])[], t: number): { x: number; y: number } {
  const u = 1 - t
  const w = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t]
  return { x: Math.round(w.reduce((sum, k, i) => sum + k * c[i][0], 0) * 10) / 10, y: Math.round(w.reduce((sum, k, i) => sum + k * c[i][1], 0) * 10) / 10 }
}
/**
 * 돌 자리. 지금 돌이 있으면 그 돌을 NOW 에 두고, 지난 돌은 왼쪽 아래로 작게 물러나며, 남은 돌은 AHEAD 위에 고르게 선다.
 * 지금 돌이 없으면(마침·책 차례·코스 없음) 처음 길 CURVE 위에 고르게.
 */
export function stoneSpots(count: number, current: number): { x: number; y: number; scale: number }[] {
  if (current < 0) return Array.from({ length: count }, (_, i) => ({ ...pathPoint(count ? i / count : 0), scale: 1 }))
  const ahead = count - current
  return Array.from({ length: count }, (_, i) => {
    if (i === current) return { ...NOW, scale: 1.3 }
    if (i < current) {
      const f = current === 1 ? 0.45 : 0.15 + (0.6 * i) / (current - 1)
      return { x: Math.round((3 + f * (NOW.x - 9)) * 10) / 10, y: Math.round((3 + f * (NOW.y - 16)) * 10) / 10, scale: 0.72 }
    }
    return { ...cubic(AHEAD, (i - current) / ahead), scale: 1 }
  })
}

function ThingArt({ thing, singing, variant }: { thing: Thing; singing: boolean; variant: 0 | 1 | 2 }) {
  if (thing === 'listen') return <HornBird singing={singing} />
  if (thing === 'sound') return <span className="ph-conch"><Conch /></span>
  if (thing === 'write') return <Crayon />
  if (thing === 'speak') return <Megaphone />
  if (thing === 'read') return <OpenBook base={false} />
  return <Flower variant={variant} seed={variant * 7 + 3} />
}

/** 빈 별 — 아직 못 딴 오늘 별은 오린 자리 윤곽만 */
function EmptyStar() {
  return (
    <ArtSvg name="EmptyStar" w={100} h={100} defaultSize={100} className="ph-star-empty" anchor="center">
      <path d="M50 7 L62 37 L94 39 L69 59 L78 91 L50 73 L22 91 L31 59 L6 39 L38 37 Z" fill="none" stroke="var(--pc-paper)" strokeWidth="5" strokeLinejoin="round" strokeDasharray="9 7" />
    </ArtSvg>
  )
}

/** 앞 풀 한 포기 — 오린 잎 여러 장 */
function GrassTuft() {
  return (
    <ArtSvg name="GrassTuft" w={120} h={90} defaultSize={90} className="ph-tuft">
      <g className="pc-art-shadow">
        <path d="M8 90 C 10 60 18 34 30 14 C 30 44 34 66 40 90 Z" fill="var(--ph-ground-front)" />
        <path d="M30 90 C 34 56 46 28 62 6 C 58 40 58 66 62 90 Z" fill="var(--pc-ground)" />
        <path d="M52 90 C 60 62 76 40 98 24 C 86 50 80 70 80 90 Z" fill="var(--ph-ground-front)" />
        <path d="M74 90 C 82 70 96 56 116 48 C 104 64 98 76 98 90 Z" fill="var(--pc-ground)" />
        <path d="M30 14 C 30 44 34 66 40 90 M62 6 C 58 40 58 66 62 90 M98 24 C 86 50 80 70 80 90" fill="none" stroke="var(--pc-edge-light)" strokeWidth="1.5" />
      </g>
    </ArtSvg>
  )
}

/** 먼 언덕 — 두 톤이 겹친 오린 종이 실루엣(들쭉날쭉한 윗선 · 안쪽 밝은 선) */
function FarHill({ flip }: { flip?: boolean }) {
  return (
    <svg className="pc-art ph-farhill" data-papercut-art="FarHill" data-style="papercut" viewBox="0 0 240 90" width="240" height="90" aria-hidden="true" focusable="false" style={flip ? { scale: '-1 1' } : undefined}>
      <g className="pc-art-shadow">
        <path d="M0 90 L4 62 C 18 48 30 30 46 26 C 58 23 66 34 76 30 C 92 22 104 6 122 8 C 136 10 142 26 154 30 C 166 34 172 26 184 30 C 200 36 214 52 226 64 L240 90 Z" fill="var(--ph-meadow)" />
        <path d="M4 62 C 18 48 30 30 46 26 C 58 23 66 34 76 30 C 92 22 104 6 122 8 C 136 10 142 26 154 30 C 166 34 172 26 184 30 C 200 36 214 52 226 64" fill="none" stroke="var(--pc-edge-light)" strokeWidth="2.5" />
        <path d="M30 90 C 40 70 58 56 78 52 C 92 49 100 58 114 54 C 132 48 146 38 162 42 C 178 46 188 60 198 72 L206 90 Z" fill="var(--pc-ground)" />
        <path d="M30 90 C 40 70 58 56 78 52 C 92 49 100 58 114 54 C 132 48 146 38 162 42 C 178 46 188 60 198 72" fill="none" stroke="var(--pc-edge-light)" strokeWidth="2" />
      </g>
    </svg>
  )
}

/** 물건마다의 답: [소리, 사다리 칸(없으면 누른 차례), 몸짓 클래스] — 움직임 줄이기에서는 몸짓이 옅어지기만 한다 */
const REACTIONS: Record<string, [SfxName, number | undefined, string]> = {
  sun: ['sun', 0, 'ph-r-sun'],
  snail: ['drop', 0, 'ph-r-snail'],
  butterfly: ['lift', 2, 'ph-r-fly'],
  house: ['open', 1, 'ph-r-door'],
  tree: ['rustle', 0, 'ph-r-rustle'],
  pond: ['water', 0, 'ph-r-ripple'],
  boat: ['swish', 0, 'ph-r-rock'],
  cloud: ['paper-swish', 1, 'ph-r-drift'],
  star: ['star', undefined, 'ph-r-twinkle'],
  grass: ['flip', 0, 'ph-r-bend'],
}

/** 연못의 물결 고리 — 누르면 퍼진다(그림 좌표 = PondPlayground 240×150) */
function PondRipples() {
  return (
    <svg className="ph-fx ph-ripples" viewBox="0 0 240 150" aria-hidden="true" focusable="false">
      <ellipse className="ph-ripple ph-ripple-1" cx="92" cy="120" rx="30" ry="8" fill="none" stroke="var(--pc-paper)" strokeWidth="3" />
      <ellipse className="ph-ripple ph-ripple-2" cx="92" cy="120" rx="30" ry="8" fill="none" stroke="var(--pc-paper)" strokeWidth="2.5" />
    </svg>
  )
}

/** 핍의 집 문 — 누르면 안쪽 그늘이 보이게 열렸다 닫힌다(그림 좌표 = PipHouse 180×170) */
function HouseDoor() {
  // 게임 그림 켬: 래스터 집 그림 위에 벡터 문을 얹지 않는다(평면 조각 — 3차 §2). 집은 누름 단위의 흔들림으로 반응한다
  const artOn = useGameArtOn()
  if (artOn) return null
  const door = 'M88 150 L88 126 Q88 114 100 114 Q112 114 112 126 L112 150 Z'
  return (
    <svg className="ph-fx ph-door-fx" viewBox="0 0 180 170" aria-hidden="true" focusable="false">
      <path className="ph-door-hole" d={door} fill="var(--pc-hole)" />
      <path className="ph-door-panel" d={door} fill="var(--pc-a-pink-deep, #D02F6B)" />
    </svg>
  )
}

/** 표지 그림 — 그림판 한 칸(섬 6 낱말 그림)은 종이 바탕 가운데 정사각 칸으로 오린다(마침 화면 표지와 같은 자르기) */
function BookFace({ src }: { src: string }) {
  const cell = parseCell(src)
  if (!cell) return <Image src={src} alt="" width={240} height={300} />
  return <span data-cover-cell="" aria-hidden="true" style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#fbf4e4' }}><span style={cellStyle(cell)} /></span>
}

/** 오늘의 책 — 표지가 25° 열린 오린 종이 책(뒤판 · 책장 가장자리 · 표지 그림) */
function TodayBook({ cover }: { cover: string | null }) {
  const blank = useLayer('prop-bookblank')
  if (blank) {
    // 게임 그림: 두꺼운 종이 공예 책(빈 앞면)이 서 있고, 진짜 표지는 앞면 자리(그림을 재서 정한 사각형)에 그대로 붙는다 — 표지 그림은 고치지 않는다(3차 §1)
    return (
      <span className="ph-tbook ph-tbook-art" data-papercut-book="today">
        <img className="ph-tbook-blank" src={blank.src} alt="" aria-hidden="true" data-game-layer={blank.key} draggable={false} />
        <span className="ph-tbook-art-front">
          {cover ? <BookFace src={cover} /> : null}
        </span>
      </span>
    )
  }
  return (
    <span className="ph-tbook" data-papercut-book="today">
      <span className="ph-tbook-back" />
      <span className="ph-tbook-page ph-tbook-page-3"><SpreadPicture side="right" /></span>
      <span className="ph-tbook-page ph-tbook-page-2" />
      <span className="ph-tbook-page ph-tbook-page-1" />
      <span className="ph-tbook-cover">
        <span className="ph-tbook-face ph-tbook-front">
          {cover ? <BookFace src={cover} /> : <span className="ph-tbook-plain" />}
          <span className="ph-tbook-spine" />
        </span>
        <span className="ph-tbook-face ph-tbook-inside"><SpreadPicture side="left" /></span>
      </span>
    </span>
  )
}

/** 펼친 첫 장 — 오린 종이 그림 조각(해·언덕·구름)과 글자 대신 둥근 줄무늬. 진짜 글자는 없다. */
function SpreadPicture({ side }: { side: 'left' | 'right' }) {
  const lines = side === 'left' ? [[14, 86, 70], [14, 96, 58], [14, 106, 66]] : [[16, 98, 68], [16, 108, 52]]
  return (
    <svg className="ph-spread" viewBox="0 0 100 128" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
      {side === 'right'
        ? <>
            <circle cx="72" cy="24" r="11" fill="var(--pc-a-yellow)" />
            <path d="M6 80 C 22 56 40 52 56 62 C 68 50 84 48 96 60 L96 84 L6 84 Z" fill="var(--pc-ground)" />
            <path d="M18 80 C 30 66 44 64 54 72 L54 84 L18 84 Z" fill="var(--pc-grass-front)" />
            <path d="M22 34 C 22 28 30 26 33 30 C 36 24 46 26 45 33 C 50 33 51 40 45 40 L24 40 C 18 40 17 34 22 34 Z" fill="var(--pc-sky-top)" />
          </>
        : <>
            <path d="M14 70 C 14 44 30 30 50 30 C 70 30 86 44 86 70 Z" fill="var(--pc-sky-top)" />
            <path d="M24 70 C 30 56 40 50 50 50 C 60 50 70 56 76 70 Z" fill="var(--pc-a-blue)" opacity="0.75" />
            <path d="M44 46 L50 34 L56 46 Z" fill="var(--pc-accent)" />
          </>}
      {lines.map(([x, y, w]) => <path key={y} d={`M${x} ${y} H${x + w}`} stroke="var(--pc-retry)" strokeWidth="4.5" strokeLinecap="round" strokeDasharray={`${Math.round(w * 0.42)} 5 ${Math.round(w * 0.3)} 5`} />)}
    </svg>
  )
}

/** 소리 물결 — 안내 소리가 나오는 동안 물건에서 퍼지는 종이 호 두 개 */
function SoundArcs() {
  return (
    <svg className="ph-arcs" viewBox="0 0 60 60" width="60" height="60" aria-hidden="true" focusable="false">
      <path className="ph-arc ph-arc-1" d="M14 18 Q 30 30 14 42" fill="none" stroke="var(--pc-paper)" strokeWidth="5" strokeLinecap="round" />
      <path className="ph-arc ph-arc-2" d="M30 8 Q 54 30 30 52" fill="none" stroke="var(--pc-paper)" strokeWidth="5" strokeLinecap="round" />
    </svg>
  )
}

/** 다음 섬의 윤곽 — 수평선 너머 옅은 실루엣(아직 갈 수 없는 섬 2) */
function NextIsland() {
  return (
    <svg className="pc-art ph-island-outline" data-papercut-art="NextIsland" data-style="papercut" viewBox="0 0 220 80" width="220" height="80" aria-hidden="true" focusable="false">
      <path d="M0 80 C 20 62 44 56 64 54 C 74 36 86 22 102 20 C 112 6 128 4 138 16 C 150 12 160 24 162 36 C 180 40 200 56 220 80 Z" fill="var(--ph-far-island)" />
      <path d="M0 80 C 20 62 44 56 64 54 C 74 36 86 22 102 20 C 112 6 128 4 138 16 C 150 12 160 24 162 36 C 180 40 200 56 220 80" fill="none" stroke="var(--pc-paper)" strokeWidth="2.5" strokeDasharray="6 5" strokeLinecap="round" />
    </svg>
  )
}

/** 「지금」 고리 조각 — 타원(가로 반지름 44% · 세로 34%) 위 열 자리, 꽃과 풀을 번갈아. 뒤쪽(위)은 작고 아래에 깔린다 */
const RING_BITS = Array.from({ length: 10 }, (_, k) => {
  const t = (k / 10) * Math.PI * 2 + Math.PI / 10
  const back = Math.sin(t) < 0
  return { x: +(50 + 44 * Math.cos(t)).toFixed(2), y: +(56 + 34 * Math.sin(t)).toFixed(2), w: back ? 13 : 17, z: back ? 0 : 2, flower: k % 2 === 0 }
})

/** 지금 돌의 빛 — 오린 종이 후광 두 겹이 숨쉬듯 밝아졌다 흐려진다(SVG, 점선 고리 아님) */
function NowRing() {
  // 게임 그림 켬: 종이 잎·꽃 고리 그림(3차 지시 §2 — CSS·벡터 후광 대신 같은 재료). 그림이 없으면 옛 후광.
  const art = useLayer('prop-ring')
  // 고리 그림이 판정을 끝내 통과하지 못하면(임시) 판정 통과한 종이 꽃·풀 그림을 타원으로 둘러 놓는다 — 평면 후광으로 돌아가지 않는다
  const flower = useLayer('prop-flower')
  const grass = useLayer('prop-grass')
  if (art) return <img className="ph-ring ph-ring-art" src={art.src} width={art.w} height={art.h} alt="" aria-hidden="true" data-game-layer={art.key} draggable={false} />
  if (flower && grass) return (
    <span className="ph-ring ph-ring-bits" aria-hidden="true">
      {RING_BITS.map((bit, i) => {
        const pic = bit.flower ? flower : grass
        return <img key={i} className="ph-ring-bit" src={pic.src} alt="" draggable={false} data-game-layer={pic.key} style={{ left: `${bit.x}%`, top: `${bit.y}%`, width: `${bit.w}%`, zIndex: bit.z }} />
      })}
    </span>
  )
  return (
    <svg className="ph-ring" viewBox="0 0 200 70" width="200" height="70" aria-hidden="true" focusable="false">
      <path className="ph-halo-outer" d="M8 37 C 10 18 52 6 100 7 C 150 6 192 17 193 35 C 195 54 152 65 101 64 C 48 66 6 56 8 37 Z" fill="var(--pc-paper)" />
      <path className="ph-halo-inner" d="M30 36 C 32 24 62 16 100 17 C 140 16 170 24 171 35 C 172 47 140 54 100 54 C 60 55 28 48 30 36 Z" fill="var(--pc-paper)" />
    </svg>
  )
}

/** 길 끝 책이 서는 작은 언덕 — 둥근 오린 둔덕 */
function BookMound() {
  return (
    <ArtSvg name="BookMound" w={200} h={70} defaultSize={70} className="ph-mound">
      <g className="pc-art-shadow">
        <path d="M4 70 C 18 34 60 8 104 8 C 148 8 184 36 196 70 Z" fill="var(--pc-ground)" />
        <path d="M4 70 C 18 34 60 8 104 8 C 148 8 184 36 196 70" fill="none" stroke="var(--pc-edge-light)" strokeWidth="2" />
      </g>
    </ArtSvg>
  )
}

/** 꼬리표 글 — 처음 세 번만 물건 아래에 */
/** 장소 이름표 색종이(r6 §3 — 누를 곳이 크림 종이로 바탕에 묻혀 「누름 채도 > 배경」 FAIL): 장소마다 옅은 색종이 한 장. 글이 장소를 말하므로 색만으로 알리지 않는다. */
const TAG_PAPER: Readonly<Record<string, string>> = { Books: '#FFE08A', Play: '#FFC6A6', Me: '#FFC8DA', Map: '#BFE4FF', Shop: '#CDEFB0' }
function Tag({ text, show }: { text: string; show: boolean }) {
  if (!show) return null
  return <CutPaper kind="tag" seed={seedOf(text)} fill={TAG_PAPER[text] ?? 'var(--pc-paper)'} aspect={2.6} lift={2} className="ph-tag"><span className="pc-label" lang="en">{text}</span></CutPaper>
}

/** 하늘 구름 — 둥근 오린 구름(누르면 흔들린다) */
function SkyCloud({ x, y, w, seed, className }: { x: number; y: number; w: string; seed: number; className?: string }) {
  return (
    <span className={`ph-at ph-cloud${className ? ` ${className}` : ''}`} data-react="cloud" style={at(x, y, w)}>
      <CutPaper kind="cloud" seed={seed} fill="var(--pc-paper)" aspect={2.2} lift={2} className="ph-cloud-paper" />
    </span>
  )
}

/** 큰 바탕 면(바다·땅) — 오린 종이 경로 + 공용 결 */
function Sheet({ d, fill, className, react, children }: { d: string; fill: string; className: string; react?: string; children?: ReactNode }) {
  const id = `ph${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`
  return (
    <svg className={`ph-sheet-art ${className}`} viewBox="0 0 1000 600" preserveAspectRatio="none" aria-hidden="true" focusable="false" data-papercut="shape" data-react={react}>
      <defs><clipPath id={id}><path d={d} /></clipPath></defs>
      <path d={d} fill={fill} />
      <rect width="1000" height="600" fill="url(#pc-grain)" clipPath={`url(#${id})`} className="pc-grain-fill" />
      <path d={d} fill="none" stroke="var(--pc-edge-light)" strokeWidth="2" vectorEffect="non-scaling-stroke" clipPath={`url(#${id})`} />
      {children}
    </svg>
  )
}

const SEA = 'M0 10 C 120 2 220 16 340 8 S 560 2 700 10 S 900 16 1000 6 L1000 600 L0 600 Z'
/** 섬 = 겹친 종이 띠 셋(밝은 풀밭 · 땅 · 앞 풀밭) + 바닷가 — 오른쪽·오른쪽 아래로 바다가 보인다 */
const SHORE = 'M0 28 C 150 8 300 36 460 24 S 690 12 772 24 C 836 58 878 168 898 300 C 912 420 930 520 944 600 L0 600 Z'
const MEADOW = 'M0 28 C 150 8 300 36 460 24 S 690 12 772 24 C 830 62 860 172 876 300 C 890 420 906 520 920 600 L0 600 Z'
const GROUND = 'M0 112 C 120 84 260 120 380 100 S 600 76 704 100 C 764 120 806 176 834 250 C 852 352 868 480 882 600 L0 600 Z'
/** 앞 풀 둔덕 — 아래 두 귀퉁이에만 겹친다 */
const FRONT = 'M0 500 C 50 474 130 478 180 516 C 204 536 214 572 220 600 L0 600 Z M680 600 C 712 566 772 552 830 562 C 852 570 866 586 872 600 Z'
/** 바다 물결 — 종이 띠의 흰 가장자리 */
const WAVES = ['M800 70 q 22 -12 44 0 t 44 0 t 44 0', 'M900 190 q 22 -12 44 0 t 44 0', 'M930 330 q 18 -10 36 0 t 36 0', 'M950 470 q 16 -9 32 0 t 32 0', 'M560 40 q 22 -12 44 0 t 44 0']

/** 홈 풀밭의 낱말 놀잇감 — 게임 그림이 켜져 있고 판정 통과 낱말 그림이 둘 다 있을 때만(하나라도 없으면 놓지 않는다) */
function homeToysOf(artOn: boolean): WordToySpec[] | null {
  if (!artOn) return null
  const cat = wordArt('cat', true)
  const dog = wordArt('dog', true)
  if (!cat || !dog) return null
  return [
    { word: 'cat', art: cat, layer: 'word-cat', audio: '/kids/media/expansion/cat.wav', x: 60, y: 66, h: '10vmin', tag: 'right' },
    { word: 'dog', art: dog, layer: 'word-dog', audio: '/kids/media/expansion/dog.wav', x: 87, y: 77, h: '11vmin', tag: 'left' },
  ]
}

const noWatch = () => () => undefined
function PaperHomeScene({ islandId, heroGrowth, homeWords, wordAudio, covered = false, course, cursor, complete, stars, startHref, onBlocked, todayBookCover, onTodayBook, onBooks, onPlay, onMe, onMap, onAdult, shopOpen, onShop, play, playingAudio, onNewWords }: PaperHomeProps) {
  const heroName = useHeroName()
  const artOn = useGameArtOn()
  // 세계 이벤트(날씨·깜짝 손님) — 오늘 날짜는 여기서 한 번 읽어 넘긴다(이벤트 계산은 날짜를 받는다)
  const [today] = useState(() => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` })
  const reducedNow = useSyncExternalStore(noWatch, reducedMotion, () => false) // 서버가 그린 첫 화면과 같게 시작한다(움직임 줄이기에서 화면이 통째로 다시 그려지던 것)
  const guestWord = (course?.activities ?? []).slice(0, Math.max(1, cursor)).flatMap(activity => activityWords(activity)).find(word => !!word.audio) ?? null
  const labels = useFirstTimes('home-places')
  // 게임 그림 층(켜져 있고 그림이 있을 때만) — 없으면 아래 2차 종이 면 그대로
  const [failedIsland, setFailedIsland] = useState<string | null>(null)
  const layers = homeLayerKeys(failedIsland === islandId ? null : islandId)
  const farArt = useLayer(layers.far)
  const midArt = useLayer(layers.mid)
  const frontArt = useLayer(layers.front)
  const layerFailed = () => { if (layers.far === 'home2-far') setFailedIsland(islandId ?? null) }
  // 살아 있는 홈(§81): 자란 만큼이 있으면 늘 켠다(people · known · onWord). 무리 2 · 3 은 맨 뒤 세 장(먼 · 가운데 · 앞 그림과 종이 면) 대신
  // 그 무리의 홈을 깔고, 무리 1 은 지금 홈 그림 위(앞 층 그림 바로 위)에 놓인다. 단추 · 돌 · 책은 그대로 위에.
  // 주인공(ph-pip)은 지금 돌을 따라 옮겨 다니므로 늘 돌 위에 선다 — 장면 안에 두면 돌이 얼굴을 가린다(게시판 §86). 장면에는 곁 친구만(people='friends')
  const [worldFailed, setWorldFailed] = useState(false)
  const [worldReady, setWorldReady] = useState(false)
  const living = !!heroGrowth && !worldFailed
  const world = living && !!heroGrowth && groupAt(heroGrowth.islandsDone) > 1
  const heroLive = living && worldReady
  const homeToys = homeToysOf(artOn)
  const steps = useRef(0)
  const activities = course?.activities ?? []
  // 누르면 답할 낱말: 마친 유닛의 낱말 + 오늘 마친 활동의 낱말. 녹음(낱말 클립 → 원래 녹음)이 있는 것만
  const wordClips = useMemo(() => {
    const clips = new Map<string, string>()
    const add = (raw: string, audio?: string) => {
      const word = raw.trim().toLowerCase()
      if (!word || clips.has(word)) return
      const src = wordClipSrc(`word/${word}`) ?? wordAudio?.(word) ?? audio
      if (src) clips.set(word, src)
    }
    for (const word of homeWords ?? []) add(word)
    for (const activity of (course?.activities ?? []).slice(0, Math.max(0, cursor))) for (const word of activityWords(activity)) add(word.word, word.audio)
    return clips
  }, [homeWords, wordAudio, course, cursor])
  const known = useMemo(() => [...wordClips.keys()], [wordClips])
  const sayWord = useCallback((word: string) => { const src = wordClips.get(word); if (src) play(src) }, [wordClips, play])
  const stones = activities.map((activity, index) => ({ activity, index })).filter(entry => entry.activity.kind !== 'book')
  const bookIndex = activities.findIndex(activity => activity.kind === 'book')
  const finished = complete || (activities.length > 0 && cursor >= activities.length)
  const currentIndex = !course || finished ? -1 : cursor
  const bookIsCurrent = currentIndex >= 0 && currentIndex === bookIndex
  // 돌과 책을 같은 길 위에 고르게 놓는다: 돌 n개 → t = i/n, 책 → t = 1
  const slots = stones.length
  const bookAt = pathPoint(1)
  const currentStone = stones.findIndex(entry => entry.index === currentIndex)
  const spots = stoneSpots(slots, currentStone)
  const things = pathThings(stones.map(entry => entry.activity.kind))
  const pathD = currentStone < 0
    ? `M${CURVE[0][0]} ${100 - CURVE[0][1]} C ${CURVE[1][0]} ${100 - CURVE[1][1]} ${CURVE[2][0]} ${100 - CURVE[2][1]} ${CURVE[3][0]} ${100 - CURVE[3][1]}`
    : `M3 ${100 - 3} L${NOW.x} ${100 - NOW.y} L${CUE.x} ${100 - CUE.y} C ${AHEAD[1][0]} ${100 - AHEAD[1][1]} ${AHEAD[2][0]} ${100 - AHEAD[2][1]} ${AHEAD[3][0]} ${100 - AHEAD[3][1]}`
  // 핍의 연기: 들어서면 손짓/기뻐하기 → 숨쉬며 서 있기, 5초마다 지금 돌의 물건을 가리키며 부르기, 소리가 나오면 귀 기울이기
  const [pose, setPose] = useState<PipState>(finished ? 'cheer' : 'point')
  const [hop, setHop] = useState(false)
  useEffect(() => {
    const timers: number[] = []
    timers.push(window.setTimeout(() => setPose('idle'), 1800))
    const loop = window.setInterval(() => {
      setPose(finished ? 'cheer' : 'point')
      timers.push(window.setTimeout(() => setPose('idle'), 1800))
    }, 5000)
    return () => { timers.forEach(t => window.clearTimeout(t)); window.clearInterval(loop) }
  }, [finished])
  // 섬의 새벽 새: 들어서면 한두 번, 그 뒤 20~28초마다 작게(효과음 설정·한도를 따른다)
  useEffect(() => {
    const timers: number[] = []
    let n = 0
    const sing = () => { if (!document.hidden) sfxDawnBird(n++) }
    const next = () => { timers.push(window.setTimeout(() => { sing(); next() }, 20000 + (n % 3) * 4000)) }
    timers.push(window.setTimeout(sing, 1200), window.setTimeout(sing, 1750))
    next()
    return () => timers.forEach(t => window.clearTimeout(t))
  }, [])
  const listening = playingAudio !== null
  // 소리를 듣는 동안 살아 있는 홈의 배경 움직임이 준다 — 장면이 부를 때 지금 값을 읽는다
  const listenNow = useRef(listening)
  listenNow.current = listening
  const hearing = useCallback(() => listenNow.current, [])
  // 지금 돌을 누르면: 핍이 물건을 집고(0.3초) 카메라가 그 돌로 당겨 들어간다(0.52초) — 다음 화면이 뜨는 동안. 움직임 줄이기면 없음.
  const [dive, setDive] = useState<{ x: number; y: number } | null>(null)
  useEffect(() => { if (!dive) return; const t = window.setTimeout(() => setDive(null), 1400); return () => window.clearTimeout(t) }, [dive])
  const pipState: PipState = listening ? 'listen' : pose
  function hopThen(next?: () => void) {
    if (!reducedMotion()) { setHop(false); requestAnimationFrame(() => setHop(true)) }
    sfxStep('paper-flap', 3)
    if (next) window.setTimeout(next, reducedMotion() ? 0 : 260)
  }

  /** 장면의 그림이 답한다 — 물건마다 제 몸짓과 제 소리(REACTIONS), 나머지는 흔들림 + 5음 사다리를 오르는 종이 소리 */
  function answer(el: Element | null, sound: SfxName = 'paper-tick', motion: 'wobble' | 'squash' = 'wobble', kind?: string) {
    const step = steps.current++ % 5
    const own = kind ? REACTIONS[kind] : undefined
    sfxStep(own ? own[0] : sound, own ? own[1] ?? step : step)
    if (!el) return
    const cls = own ? own[2] : motion === 'squash' ? 'ph-squash' : 'pc-wobble'
    el.classList.remove(cls)
    void (el as HTMLElement).offsetWidth
    el.classList.add(cls)
  }
  /** 누르면 반응만 하는 그림(해·구름·나무·바다·꽃…)은 장면 한 곳에서 받는다 — 탭 순서에 끼지 않는다 */
  function sceneTap(event: MouseEvent<HTMLDivElement>) {
    const target = (event.target as Element).closest<HTMLElement>('[data-react]')
    if (!target || !event.currentTarget.contains(target)) return
    const kind = target.dataset.react
    if (kind === 'stone') {
      const audio = target.dataset.audio
      if (audio) play(audio)
      answer(target, 'paper-tick')
    } else answer(target, kind === 'sea' || kind === 'ground' ? 'paper-swish' : 'paper-tick', kind === 'sea' || kind === 'ground' ? 'squash' : 'wobble', kind)
  }
  /** 장소를 누르면 그곳이 답하며(문이 열리고·잎이 바스락…) 바로 들어간다 — 다음 화면이 뜨는 동안 몸짓이 보인다 */
  function place(event: MouseEvent<HTMLButtonElement>, go: () => void, kind?: string) {
    answer(event.currentTarget.querySelector('.ph-art'), 'paper-flap', 'wobble', kind)
    go()
  }

  const pip = <span className={`ph-art ph-pip${hop ? ' ph-hop' : ''}`} data-pip-pose={pipState} onAnimationEnd={() => setHop(false)} style={{ ['--h' as string]: '45vmin' }}><PipFigure state={pipState} base={currentStone < 0} /></span>
  const startLabel = cursor > 0 ? 'Keep going' : 'Start'
  const blockedLabel = finished ? 'All done! Read again' : course ? 'Ask a grown-up' : 'Getting ready. Ask a grown-up'
  const go = (children: ReactNode, className: string, label: string) => startHref
    ? <Link href={startHref} className={`ph-btn pc-touch ${className}`} aria-label={label} data-destination="start" onPointerDown={() => { hopThen(); if (!reducedMotion()) setDive(currentStone >= 0 ? spots[currentStone] : bookAt) }} onClick={() => sfxStep('paper-swish', 2)}>{children}</Link>
    : <button type="button" className={`ph-btn pc-touch ${className}`} aria-label={blockedLabel} data-destination="start" onClick={() => hopThen(onBlocked)}>{children}</button>

  const livingHome = living && heroGrowth
    ? <div className="ph-world" data-living-home={heroLive ? 'ready' : 'loading'} aria-hidden="true" style={{ position: 'absolute', inset: 0, ...(world ? { zIndex: 0 } : {}), pointerEvents: 'none' }}>
        <HomeWorld growth={heroGrowth} weather="clear" people="friends" known={known} onWord={sayWord} listening={hearing} reduced={reducedNow} paused={covered}
          onReady={() => setWorldReady(true)} onFallback={() => { setWorldReady(false); setWorldFailed(true) }} />
      </div>
    : null

  const bookArt = <TodayBook cover={todayBookCover} />
  // 책을 누르면 표지가 젖혀지고 책장이 넘어가는 것을 보여 준 뒤(약 700ms) 들어간다
  const [opening, setOpening] = useState(false)
  const bookLink = useRef<HTMLAnchorElement>(null)
  const bookPass = useRef(false)
  function openBook(then: () => void) {
    if (opening) return
    sfxStep('paper-swish', 4)
    setOpening(true)
    window.setTimeout(then, reducedMotion() ? 260 : 700)
    window.setTimeout(() => setOpening(false), 1600)
  }
  const openToday = () => openBook(onTodayBook)
  function openCurrentBook(event: MouseEvent<HTMLAnchorElement>) {
    if (bookPass.current) { bookPass.current = false; return }
    event.preventDefault()
    openBook(() => { bookPass.current = true; bookLink.current?.click() })
  }

  return (
    <div className="ph-scene" onClick={sceneTap} data-home-background={layers.far} data-home-terrain={layers.mid} data-complete={finished || undefined} data-diving={dive ? true : undefined} style={dive ? { transformOrigin: `${dive.x}% ${100 - dive.y}%` } : undefined} {...artSceneAttrs('home', artOn)}>
      {world && livingHome}
      <h1 className="pc-sr">{islandId === 'phonics-island' ? "Phonics island — today's path" : islandId === 'letter-island' ? "Letter island — today's path" : "Sound island — today's path"}</h1>

      {/* ── 먼 층: 하늘·해·구름·오늘 별·바다·먼 섬·보호자 문 ── */}
      <div className="pc-layer pc-layer-far">
        <div className="ph-sheet pc-stand" style={{ ['--pc-stand-i' as string]: 0 }}>
          {world ? null : farArt
            ? <img className="ph-game-far" src={farArt.src} width={farArt.w} height={farArt.h} alt="" draggable={false} onError={layerFailed} data-game-layer={layers.far} />
            : <div className="ph-sea-wrap">
                <Sheet d={SEA} fill="var(--ph-sea)" className="ph-sea" react="sea">
                  {WAVES.map(w => <path key={w} d={w} fill="none" stroke="var(--pc-paper)" strokeWidth="4" strokeLinecap="round" vectorEffect="non-scaling-stroke" opacity="0.85" />)}
                </Sheet>
              </div>}
          {!world && <span className="ph-at ph-art" data-react="sun" style={at(91, 76, '14vmin')}><PaperSun /></span>}
          {!world && <SkyCloud x={31} y={80} w="17vmin" seed={seedOf('cloud-a')} />}
          {!world && <SkyCloud x={64} y={84} w="12vmin" seed={seedOf('cloud-b')} />}
          <span className="ph-stars" role="img" aria-label={`Stars today: ${Math.max(0, Math.min(3, stars))}`}>
            {[0, 1, 2].map(i => <span key={i} className="ph-art ph-star" data-react="star" data-earned={i < stars || undefined} style={{ ['--h' as string]: '6.4vmin', ['--i' as string]: i }}>{i < stars ? <PaperStar /> : <EmptyStar />}</span>)}
          </span>
          {!farArt && !world && <span className="ph-at ph-art" data-react="hill" style={at(41, 58.5, '9vmin')}><FarHill /></span>}
          {!farArt && !world && <span className="ph-at ph-art ph-next-island" data-react="island" style={at(90, 58.5, '9vmin')}><NextIsland /></span>}
          <span className="ph-at ph-door" style={at(11, 82, '11vmin')}>
            <button type="button" className="ph-btn pc-touch" aria-label="Grown-ups" data-destination="adult" onClick={event => place(event, onAdult)}>
              <span className="ph-art" style={{ ['--h' as string]: '11vmin' }}><CloudDoor /></span>
            </button>
          </span>
          <SkyCloud x={5} y={84} w="14vmin" seed={seedOf('cloud-door')} className="ph-door-cloud" />
        </div>
      </div>

      {/* ── 가운데 층: 겹친 풀밭 띠·바닷가·나무 위 책 집·연못 놀이터·핍의 집·배 ── */}
      <div className="pc-layer pc-layer-mid">
        <div className="ph-sheet pc-stand" style={{ ['--pc-stand-i' as string]: 1 }}>
          {world ? null : midArt
            ? <img className="ph-game-mid" src={midArt.src} width={midArt.w} height={midArt.h} alt="" draggable={false} onError={layerFailed} data-react="ground" data-game-layer={layers.mid} />
            : <div className="ph-ground-wrap">
                <Sheet d={SHORE} fill="var(--pc-paper)" className="ph-shore" />
                <Sheet d={MEADOW} fill="var(--ph-meadow)" className="ph-ground" react="ground" />
                <Sheet d={GROUND} fill="var(--pc-ground)" className="ph-ground" react="ground" />
                <Sheet d={FRONT} fill="var(--ph-ground-front)" className="ph-ground" react="ground" />
              </div>}
          <span className="ph-at ph-place" style={at(43, 45, '28vmin')}>
            <button type="button" className="ph-btn pc-touch" aria-label="Tree book house" data-destination="books" onClick={event => place(event, onBooks, 'tree')}>
              <span className="ph-art"><TreeBookHouse /></span>
              <Tag text="Books" show={labels} />
            </button>
          </span>
          {onPlay
            ? <span className="ph-at ph-place" style={at(57, 47, '12vmin')}>
                <button type="button" className="ph-btn pc-touch" aria-label="Pond playground" data-destination="play" onClick={event => place(event, onPlay, 'pond')}>
                  <span className="ph-art"><PondPlayground /><PondRipples /></span>
                  <Tag text="Play" show={labels} />
                </button>
              </span>
            : <span className="ph-at ph-place" data-react="pond" style={at(57, 47, '12vmin')}><span className="ph-btn ph-still"><span className="ph-art"><PondPlayground /><PondRipples /></span><Tag text="Play" show={labels} /></span></span>}
          <span className="ph-at ph-place" style={at(70, 52, '20vmin')}>
            <button type="button" className="ph-btn pc-touch" aria-label={`${heroName}'s house`} data-destination="me" onClick={event => place(event, onMe, 'house')}>
              <span className="ph-art"><PipHouse /><HouseDoor /></span>
              <Tag text="Me" show={labels} />
            </button>
          </span>
          {onMap
            ? <span className="ph-at ph-place ph-boat" style={at(artOn ? 90 : 94, 56, '12vmin')}>
                <button type="button" className="ph-btn pc-touch" aria-label="Boat map" data-destination="map" onClick={event => place(event, onMap, 'boat')}>
                  <span className="ph-art"><Boat /></span>
                  <Tag text="Map" show={labels} />
                </button>
              </span>
            : <span className="ph-at ph-art ph-boat" data-react="boat" style={at(artOn ? 90 : 94, 56, '12vmin')}><Boat /></span>}
        </div>
      </div>

      {/* ── 앞 층: 풀·길·디딤돌·언덕 위 책·핍·금화 쓰는 곳 ── */}
      <div className="pc-layer pc-layer-near">
        <div className="ph-sheet pc-stand" style={{ ['--pc-stand-i' as string]: 2 }}>
          {frontArt && !world && <img className="ph-game-front" src={frontArt.src} width={frontArt.w} height={frontArt.h} alt="" draggable={false} data-game-layer="home1-front" />}
          {/* 무리 1 의 살아 있는 홈: 지금 홈 그림(먼 · 가운데 · 앞) 위, 길 · 돌 · 책 · 단추 아래 */}
          {living && !world && livingHome}
          <svg className="ph-path" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" focusable="false">
            <path d={pathD} fill="none" stroke="var(--pc-paper)" strokeWidth="16" strokeLinecap="round" strokeDasharray="1 30" vectorEffect="non-scaling-stroke" />
          </svg>
          <span className="ph-at ph-art ph-grass" data-react="grass" style={at(4, -1, '13vmin')}><GrassTuft /></span>
          <span className="ph-at ph-art" data-react="flower" style={at(47, 21, '6vmin')}><Flower variant={1} seed={21} /></span>
          <span className="ph-at ph-art ph-grass" data-react="grass" style={at(84, -1, '11vmin')}><GrassTuft /></span>
          {/* 작은 생명 — 누르면 반응만, 어디로도 가지 않는다 */}
          <span className="ph-at ph-art ph-critter" data-react="snail" style={at(40, 26, '6vmin')}><Snail /></span>
          <span className="ph-at ph-art ph-critter ph-flutter" data-react="butterfly" style={at(50, 33, '6vmin')}><Butterfly /></span>
          {/* 낱말 놀잇감(r6 §3): 풀밭의 고양이·강아지 — 영어 꼬리표가 달려 있고 누르면 그 낱말을 들려준다(앱 목소리 · 핍이 귀 기울인다) */}
          {homeToys && <WordToys toys={homeToys} onSay={play} />}

          <ol className="ph-stones" aria-label="Today's path">
            {stones.map((entry, i) => {
              const p = spots[i]
              const done = entry.index < cursor || finished
              const current = entry.index === currentIndex
              const { thing, variant } = things[i]
              const line = guideLineSrc(entry.activity.instructionAudio)
              const singing = !!line && playingAudio === line
              const body = <>
                {current && <NowRing />}
                <span className="ph-art ph-stone-base" style={{ ['--h' as string]: `${(9.5 * p.scale).toFixed(1)}vmin` }}><Stepstone /></span>
                {current
                  ? <span className="ph-now-thing">
                      <span className="ph-art ph-mini-stone" style={{ ['--h' as string]: '8vmin' }}><Stepstone /></span>
                      <span className="ph-art ph-stone-thing" data-thing={thing} data-singing={singing || undefined} style={{ ['--h' as string]: '19vmin' }}><ThingArt thing={thing} singing={singing} variant={variant} /></span>
                      <span className="ph-art ph-stone-grass" aria-hidden="true" style={{ ['--h' as string]: '5vmin' }}><GrassTuft /></span>
                      {(singing || listening) && <SoundArcs />}
                    </span>
                  : <span className="ph-art ph-stone-thing" data-thing={thing} data-singing={singing || undefined} style={{ ['--h' as string]: `${(19 * p.scale).toFixed(1)}vmin` }}><ThingArt thing={thing} singing={singing} variant={variant} /></span>}
                {done && <span className="ph-art ph-stone-flower" style={{ ['--h' as string]: `${(7 * p.scale).toFixed(1)}vmin` }}><Flower variant={(i % 3) as 0 | 1 | 2} seed={i * 11 + 5} /></span>}
                <span className="ph-art ph-stone-grass" aria-hidden="true" style={{ ['--h' as string]: `${(5.5 * p.scale).toFixed(1)}vmin` }}><GrassTuft /></span>
                {!current && singing && <SoundArcs />}
              </>
              return (
                <li key={entry.activity.id} className="ph-at ph-stone pc-stand" style={at(p.x, p.y, '13vmin', { ['--pc-stand-i' as string]: 3 + i, zIndex: current ? 5 : 2 })} data-kind={entry.activity.kind} data-done={done || undefined} data-current={current || undefined} aria-current={current ? 'step' : undefined}>
                  {current
                    ? go(<><span className="ph-stone-glow pc-glint">{body}</span>{pip}</>, 'ph-start', startLabel)
                    : <span className="ph-stone-tap" data-react="stone" data-audio={line ?? undefined}>{body}</span>}
                </li>
              )
            })}
          </ol>

          <span className="ph-at ph-art ph-book-hill" data-react="hill" style={at(bookAt.x, bookAt.y - 5, '10vmin')}><BookMound /></span>
          <span className="ph-at ph-bookspot" style={at(bookAt.x, bookAt.y + (artOn ? 0 : 2), artOn ? '23vmin' : '37vmin')}>
            {bookIsCurrent && startHref
              ? <Link ref={bookLink} href={startHref} className="ph-btn pc-touch ph-book-btn" aria-label={startLabel} data-destination="start" onClick={openCurrentBook}><span className="ph-book ph-book-glint" data-open={opening || undefined}>{bookArt}</span></Link>
              : bookIsCurrent ? go(<span className="ph-book ph-book-glint">{bookArt}</span>, 'ph-book-btn', startLabel)
              : <button type="button" className="ph-btn pc-touch ph-book-btn" aria-label="Today's book" data-destination="today-book-scene" onClick={openToday}><span className="ph-book ph-book-glint" data-open={opening || undefined}>{bookArt}</span></button>}
          </span>
          {currentStone < 0 && pip && (
            <span className="ph-at ph-pip-spot" style={at(bookAt.x - 19, bookAt.y - 8, '45vmin')}>
              {bookIsCurrent ? go(pip, 'ph-pip-btn', startLabel) : <button type="button" className="ph-btn pc-touch ph-pip-btn" aria-label={blockedLabel} data-destination="start" onClick={event => { answer(event.currentTarget.querySelector('.ph-pip'), 'paper-tick'); onBlocked() }}>{pip}</button>}
            </span>
          )}

          {/* 보완 10.4: 섬 3 끝(또는 유닛 넷 뒤 다시) 「New words!」 표지 — 권할 때만 서고, 길·책·코스는 그대로 열려 있다 */}
          {/* 지금 돌이 있으면 주인공(45vmin · 18%)이 (27, 50) 을 덮는다(게시판 §82) — 그때는 주인공 오른쪽 아래 풀밭(지난 돌 ≤ 11% · 앞 돌 ≥ 37% 사이)에 선다 */}
          {onNewWords && <span className="ph-at ph-place ph-newwords" style={currentStone >= 0 ? at(24, 7, '10vmin') : at(27, 50, '10vmin')}><NewWordsSign onOpen={() => { hopThen(); onNewWords() }} /></span>}
          {shopOpen && onShop && (
            <span className="ph-at ph-place ph-shop" style={at(64, 1, '15vmin')}>
              <button type="button" className="ph-btn pc-touch" aria-label="Shop" data-destination="shop" onClick={event => place(event, onShop)}>
                <span className="ph-art ph-stall">
                  <CutPaper kind="strip" seed={seedOf('shop-awning')} fill="var(--pc-accent)" aspect={3} lift={2} className="ph-awning" />
                  <Stump />
                </span>
                <Tag text="Shop" show={labels} />
              </button>
            </span>
          )}
        </div>
      </div>
      <WorldEvents today={today} word={guestWord} play={play} reduced={reducedNow} />
    </div>
  )
}

/** 화면 단위 그림 스위치 — home 화면의 그림이 다 모였을 때만 새 그림, 아니면 임시 SVG 전부 */
export function PaperHome(props: PaperHomeProps) {
  return <ArtScene name="home"><PaperHomeScene {...props} /></ArtScene>
}
