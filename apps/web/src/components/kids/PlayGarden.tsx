// apps/web/src/components/kids/PlayGarden.tsx
'use client'
// 정원 가꾸기: 금화로 씨앗을 사서 밭에 심는다. 심은 뒤 실제로 논 날만큼 4단계로 자란다(시들지 않는다).
// 밭은 영어로 논 날 이정표마다 늘어난다(6 → 9 → 12칸 · lib/play-content/garden.ts GARDEN_EXPANSIONS).
// 다 자라면 영어 꽃 이름을 듣고 그림 3개 중 골라(연습 — 성장·숙달에 산입하지 않는다) 거둔다. 별에 따라 금화를 받고
// 꽃병에 꽃을 모은다. 별 3 꽃(영어로 논 날 물 주기)만 씨앗값보다 확실히 이득이다.
// 색 교배(뽑기 아님): 별 3 꽃 두 송이가 이웃 밭에 다 피어 있고 규칙표의 짝이면, 다음 논 날 옆 빈 밭에 새 색 꽃 새싹이 돋는다.
// 새 색 꽃은 거두면 꽃 도감에 모이고, 도감 칸을 누르면 영어 이름(orange tulip 등)을 들려준다.
// 정원 꾸미기: 밭 양옆 둘레 칸 4개에 정원 아이템(place 'garden')을 들어서 칸에 놓는다. 빈칸은 은은한 풀 자리다.
// 식물 그림은 꽃마다 다른 SVG(씨앗·새싹·봉오리·꽃 4단계, 잎마다 따로 흔들린다) — 단계별 원화는 아직 없다.
// 기능별 꽃: 꽃마다 키우는 기능(듣기·말하기·읽기·쓰기)이 밭 위에 아이콘 + 짧은 글로 붙고, 그 기능 놀이를 한 논 날은 한 칸 더 자란다.
// 네 화단: 이번 주 네 기능 놀이 수가 화단 네 개의 꽃 높이로 보인다(실제 기록에서만).
// 날씨: 그날 날씨(일 번호로 정해짐)가 장면 분위기(비·눈·바람·햇살)가 되고, 날씨 영어 낱말을 듣고 그림을 맞히면 그날 물 주기가 저절로 된다.
// 첫 화면 = 밭: 상태 한 줄 → 안내 → 씨앗 가게(밭 바로 위 가로 한 줄 서랍 · 밭이 다 차면 접힘) → 밭. 날씨·화단·도감·꽃병은 밭 아래 —
// 패드 가로(1180×820)에서 밭 첫 줄이 스크롤 없이 보이고, 고르고 → 심는 순서도 위에서 아래로 이어진다.
// 낱말 팻말: 밭마다 이 아이가 기억한 낱말(growth.learnedWords · knownWords 중 그림이 있는 낱말) 팻말을 꽂는다. 물 주기를 누르면
// 그 낱말을 듣고 그림 3개 중 고른다 — 첫 응답으로 물을 주고(틀려도 물은 준다 · 잃는 것 없음), 맞히면 물이 흙에 스며드는 모션과 함께
// 그날을 밭에 적는다. 별 3 은 서로 다른 두 날 맞혀야 열린다. 첫 응답은 「다시 떠올리기」 입구(usePlayRecall)로 서버 증거에 남긴다.
// 아이의 낱말 목록이 없으면(체험·기록 없음) 그 밭 꽃의 영어 이름으로 묻는다(서버 증거로는 보내지 않는다).
// 물뿌리개: 씨앗 가게 머리 줄의 물뿌리개를 끌어 밭 위에 놓으면 그 밭에서 기울며 물 → 팻말 듣기. 끌면서 지나간 목마른 밭은
// 지나간 차례대로 하나씩 이어서 듣는다. 누르기(키보드 포함)는 목마른 밭을 화면 차례로. 밭마다 「물 주기」 단추도 그대로(대안 흐름).
// 살아 있는 정원: 핀 꽃 수 · 별 3 꽃 · 오늘 영어 놀이 · 날씨(gardenVisitors)가 부른 나비·벌·무당벌레가 핀 꽃 밭에 찾아와
// 날갯짓한다. 누르면 영어 이름(butterfly 등)을 들려준다 — 기록·성장·금화에는 넣지 않는다.
// 손님 단추는 밭 아래 띠(.play-garden-band)의 손님 줄에만 앉는다 — 밭 그림(거두기 단추) 위에 겹쳐 꽃 누르기를 가로채지 않는다.
// 아이 화면이라 보이는 글·화면 읽기 이름은 영어만 쓴다(R9) — 꽃·날씨·손님은 영어 이름과 그림으로, 팻말 낱말의 한국어 뜻은 내지 않는다.
import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react'
import { BookOpen, Check, ChevronDown, Droplets, Ear, Mic, PenLine, Plus, Star, Volume2, X } from 'lucide-react'
import {
  BASE_COLOR, bloomCounts, bookCounts, boostedToday, CHEAPEST_SEED, breedPairs, daysToNext, flowerOf, GARDEN_STAGES, GARDEN_VISITOR, gardenBag, gardenBeds, gardenColumns, gardenDecor, gardenVisitors, gardenWeather, harvest, harvestChoices, harvestCoins,
  HYBRIDS, hybridChoices, MAX_STARS, nextExpansion, openPlots, pickGardenDecor, placeGardenDecor, plant, plotOrder, plotProgress, plotSkill, plotStage, plotStars, PLOT_COUNT, RIPE_STAGE,
  SEEDS, seedOf, settleGarden, SIGN_DAYS_FOR_TOP, signChoices, signSuggestions, signWordForPlanting, signDayCount, signDayKey, signTriedToday, solveWeather, usesSignRule, vaseBestStars, vaseCounts, wateredCount, wateredToday, waterWithSign, WEATHER, weatherChoices, weatherSolved,
  type FlowerKey, type GardenState, type GardenVisitorKind, type Plot, type SeedId, type Weather,
} from '@/lib/play-content/garden'
import { PLAY_WORDS } from '@/lib/play-content/words'
import { dayNumber } from '@/lib/play-content/pet-care'
import { DECORATIONS, decorationsFor, type DecorationId } from '@/lib/play-content/decorations'
import { nextSkillToGrow, type PlayGrowth, type Skill } from '@/lib/play-content/growth'
import { sfx } from '@/lib/play-content/sfx'
import { PlayAmbience } from './PlayAmbience'
// 꽃 영어 이름 들려주기 — 브라우저 음성(en-US). 음성이 없는 기기에서는 글자로만 보인다.
import { speakEnglish } from '@/lib/play-content/speak'
import { CoinMark, DecorArt, useGarden, useGranted, useWallet } from './PlayCompanions'
import { useHubWallet } from './HubWalletContext'
import { KidsFigure } from './KidsFigure'
import { usePlayRecall } from './PlayRecall'
import './play-garden.css'

/** 꽃마다 씨앗·잎 색 */
const LOOK: Record<SeedId, { seed: string; line: string; leaf: string; leafDark: string }> = {
  daisy: { seed: '#d8c9a0', line: '#9c8a5c', leaf: '#6cae45', leafDark: '#5a9a39' },
  tulip: { seed: '#c9935c', line: '#8a5a2e', leaf: '#7fb862', leafDark: '#5f9a45' },
  sunflower: { seed: '#3d3a36', line: '#1f1d1b', leaf: '#5f9f3d', leafDark: '#4c8a30' },
  lavender: { seed: '#4b3b2a', line: '#2e2418', leaf: '#93b38c', leafDark: '#7a9c75' },
  rose: { seed: '#7a5532', line: '#4f3520', leaf: '#4f8a34', leafDark: '#3f7428' },
  starbell: { seed: '#5b6f86', line: '#3c4b5c', leaf: '#6fae5c', leafDark: '#5a9748' },
}

/** 새 색 꽃은 꽃잎 색만 바뀌므로 테두리·안쪽 빛은 색에 상관없는 어둠·밝음으로 그린다 */
const HUE_EDGE = 'rgba(60, 30, 20, .45)'
const HUE_LIGHT = 'rgba(255, 255, 255, .42)'

/** 핀 꽃(원점 중심, 반지름 약 10) — 꽃마다 모양이 다르다. hue 가 있으면 새 색 꽃 */
function Bloom({ seed, hue }: { seed: SeedId; hue?: string }) {
  const color = hue ?? seedOf(seed).color
  if (seed === 'daisy') return <g>
    {Array.from({ length: 12 }, (_, i) => <ellipse key={i} cx="0" cy="-5.4" rx="1.7" ry="4.6" fill={color} stroke={hue ? HUE_EDGE : '#bdb49c'} strokeWidth=".5" transform={`rotate(${i * 30})`} />)}
    <circle r="3.3" fill="#f6c638" stroke="#c99a1e" strokeWidth=".6" />
    <circle cx="-1" cy="-1" r="1" fill="#fbe08a" />
  </g>
  if (seed === 'sunflower') return <g>
    {Array.from({ length: 14 }, (_, i) => <path key={i} d="M0 -3.6 C2.1 -6 1.7 -9 0 -10.6 C-1.7 -9 -2.1 -6 0 -3.6Z" fill={i % 2 ? (hue ? color : '#f7c548') : color} opacity={hue && i % 2 ? 0.8 : 1} stroke={hue ? HUE_EDGE : '#c98612'} strokeWidth=".5" transform={`rotate(${(i * 360) / 14})`} />)}
    <circle r="4.8" fill="#6b4220" stroke="#4a2c14" strokeWidth=".6" />
    {[[-2, -1.5], [1.5, -2], [0, 0.5], [-1.8, 2], [2, 1.6]].map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r=".7" fill="#3a2210" />)}
  </g>
  if (seed === 'tulip') return <g>
    <path d="M-6 -3 C-7 -10 -3.5 -10.5 -1.2 -6.5 L0 -9.8 L1.2 -6.5 C3.5 -10.5 7 -10 6 -3 C5.5 3.2 -5.5 3.2 -6 -3Z" fill={color} stroke={hue ? HUE_EDGE : '#a3324a'} strokeWidth=".7" />
    <path d="M-2.6 -1 C-3 -6.5 0 -9 0 -9 C0 -9 3 -6.5 2.6 -1 C1.5 1.6 -1.5 1.6 -2.6 -1Z" fill={hue ? HUE_LIGHT : '#f08a9a'} opacity=".85" />
  </g>
  if (seed === 'rose') return <g>
    <circle r="7.4" fill={color} stroke={hue ? HUE_EDGE : '#8e1f33'} strokeWidth=".7" />
    <path d="M-5.6 1.2 C-6 -5 0 -7.6 4.2 -4.6" fill="none" stroke={hue ? HUE_EDGE : '#8e1f33'} strokeWidth=".9" strokeLinecap="round" />
    <path d="M0 0 m-1 0 a1 1 0 1 1 2 0 a2.4 2.4 0 1 1 -4.8 0 a3.8 3.8 0 1 1 7.6 0" fill="none" stroke={hue ? HUE_EDGE : '#7a1428'} strokeWidth=".9" strokeLinecap="round" />
    <path d="M-6 3.4 C-3 7.2 3 7.2 6 3.4" fill="none" stroke={hue ? HUE_LIGHT : '#e8798a'} strokeWidth="1" />
  </g>
  if (seed === 'lavender') return <g>
    <path d="M0 10 L0 -10" stroke="#5f8a4a" strokeWidth="1.2" strokeLinecap="round" />
    {[8, 5.8, 3.6, 1.4, -0.8, -3, -5.2, -7.4, -9.4].map((y, i) => <ellipse key={y} cx={i % 2 ? 1.6 : -1.6} cy={y} rx={2.5 - i * 0.12} ry="1.8" fill={i % 3 === 0 ? '#b49be0' : color} stroke="#6d55a8" strokeWidth=".4" />)}
  </g>
  // 별방울꽃(bluebell): 휘어진 꽃대에 종 세 개가 매달린다
  return <g>
    <path d="M-7 10 C-7 -2 -1 -9 7 -8.5" fill="none" stroke="#4f8a34" strokeWidth="1.3" strokeLinecap="round" />
    {[[-6.2, 1.5], [-3, -5.6], [3, -8.6]].map(([x, y]) => <g key={`${x}`} transform={`translate(${x} ${y})`}>
      <path d="M0 0 L0 1.4" stroke="#4f8a34" strokeWidth=".8" />
      <path d="M0 1.2 C-2.6 1.2 -3 3.6 -3 5.4 L-3.6 6.9 L-1.8 6.1 L0 7.1 L1.8 6.1 L3.6 6.9 L3 5.4 C3 3.6 2.6 1.2 0 1.2Z" fill={color} stroke="#3f7fae" strokeWidth=".6" />
    </g>)}
  </g>
}

/** 봉오리(원점 중심) */
function Bud({ seed, hue }: { seed: SeedId; hue?: string }) {
  const color = hue ?? seedOf(seed).color
  if (seed === 'lavender') return <g>
    {[4, 1.5, -1, -3.5, -6].map((y, i) => <ellipse key={y} cx={i % 2 ? 1 : -1} cy={y} rx="1.8" ry="1.5" fill={i < 2 ? '#8fae7c' : color} stroke="#5f7d55" strokeWidth=".4" />)}
  </g>
  if (seed === 'starbell') return <g>
    <path d="M0 6 C0 0 3 -4 6 -3" fill="none" stroke="#4f8a34" strokeWidth="1.2" strokeLinecap="round" />
    <ellipse cx="6" cy="0" rx="1.8" ry="2.6" fill="#a7cfe9" stroke="#4f8a34" strokeWidth=".7" />
    <ellipse cx="1.5" cy="1" rx="1.4" ry="2" fill="#9cc79a" stroke="#4f8a34" strokeWidth=".6" />
  </g>
  return <g>
    <ellipse cx="0" cy="-3" rx="4.6" ry="6.6" fill={color} stroke="#4f8a34" strokeWidth="1.2" />
    <path d="M-4.8 -1 Q-2.2 -7.4 0 -1 Q2.2 -7.4 4.8 -1 Q2.2 3.2 0 3.2 Q-2.2 3.2 -4.8 -1Z" fill="#5f9f3d" />
  </g>
}

/** 잎 하나(줄기 쪽 끝 = 흔들림 축). side −1 왼쪽 · 1 오른쪽 */
function Leaf({ y, side, size, fill, delay }: { y: number; side: -1 | 1; size: number; fill: string; delay: number }) {
  const s = size
  return <g className="play-garden-leaf" style={{ transformOrigin: `30px ${y}px`, animationDelay: `${delay}s` }}>
    <path d={`M30 ${y} q${side * 12 * s} ${-2 * s} ${side * 14 * s} ${-10 * s} q${-side * 10 * s} 0 ${-side * 14 * s} ${8 * s}z`} fill={fill} />
    <path d={`M30 ${y - s} l${side * 10 * s} ${-7 * s}`} stroke="rgba(255,255,255,.4)" strokeWidth=".8" strokeLinecap="round" />
  </g>
}

const LEAVES: readonly (readonly [number, -1 | 1, number])[][] = [
  [],
  [[64, -1, 0.75], [62, 1, 0.75]],
  [[66, -1, 1], [58, 1, 1], [48, -1, 0.8]],
  [[67, -1, 1], [59, 1, 1], [50, -1, 0.9], [43, 1, 0.75]],
]
const STEM_TOP = [72, 54, 38, 28]

/** 식물 그림(SVG) — 꽃마다 씨앗·잎·봉오리·꽃 모양이 다르고, 단계마다 줄기·잎이 더해진다. hue 는 새 색 꽃의 꽃잎 색 */
function PlantArt({ seed, stage, hue }: { seed: SeedId; stage: number; hue?: string }) {
  const look = LOOK[seed]
  const step = Math.max(0, Math.min(RIPE_STAGE, stage))
  const top = STEM_TOP[step]
  return <svg className="play-garden-plant" data-stage={step} data-seed={seed} viewBox="0 0 60 80" aria-hidden="true" focusable="false">
    <ellipse cx="30" cy="75" rx="20" ry="4" fill="rgba(60,40,20,.28)" />
    <path d="M11 75 Q30 63 49 75Z" fill="#6e4a2b" />
    <path d="M18 73 Q30 67 42 73" fill="none" stroke="#8a6440" strokeWidth="1.5" strokeLinecap="round" />
    {step === 0 && <g className="play-garden-seed">
      {seed === 'tulip'
        ? <path d="M30 61 C27 64 24.5 66 25 69 C25.5 71.5 34.5 71.5 35 69 C35.5 66 33 64 30 61Z" fill={look.seed} stroke={look.line} strokeWidth="1" />
        : <ellipse cx="30" cy="68.5" rx="5.6" ry="3.8" fill={look.seed} stroke={look.line} strokeWidth="1" />}
      {seed === 'sunflower' && <path d="M27 67.5 L33 67.5 M27.5 70 L32.5 70" stroke="#e8e2d0" strokeWidth=".9" strokeLinecap="round" />}
      <g className="play-garden-leaf" style={{ transformOrigin: '30px 65px' }}>
        <path d="M30 65 q1 -6 5.5 -7 q-1 5 -5.5 7z" fill={look.leaf} />
      </g>
    </g>}
    {step >= 1 && <g className="play-garden-sway">
      <path d={`M30 73 Q${seed === 'starbell' && step === RIPE_STAGE ? 27 : 31.5} ${(73 + top) / 2} 30 ${top}`} stroke="#4f8a34" strokeWidth={step >= 2 ? 3.2 : 2.6} fill="none" strokeLinecap="round" />
      {LEAVES[step].map(([y, side, size], i) => <Leaf key={i} y={y} side={side} size={seed === 'lavender' ? size * 0.85 : size} fill={i % 2 ? look.leafDark : look.leaf} delay={-i * 0.7} />)}
      {step === 2 && <g transform={`translate(30 ${top - 3})`}><Bud seed={seed} hue={hue} /></g>}
      {step === RIPE_STAGE && <g transform={`translate(30 ${top - 8}) scale(1.3)`}>
        <g className="play-garden-bloom"><Bloom seed={seed} hue={hue} /></g>
      </g>}
    </g>}
  </svg>
}

/** 정원 아이템 영어 이름(아이템 id 에서 — 'mic-flag' → 'mic flag') */
const decorName = (id: DecorationId) => DECORATIONS.some(item => item.id === id) ? id.replace(/-/g, ' ') : ''
/** 기능 이름(영어 · 성장 나무와 같은 말) */
const SKILL_WORD: Record<Skill, string> = { listen: 'Listen', speak: 'Speak', read: 'Read', write: 'Write' }
/** 자라는 단계 이름(영어 · GARDEN_STAGES 와 같은 차례) */
const STAGE_WORD: readonly string[] = ['Seed', 'Sprout', 'Bud', 'Flower']
/** 씨앗 이름(영어) */
const seedWord = (id: SeedId) => `${seedOf(id).english} seeds`
/** 빈 밭 안내(영어) — 남은 금화 수는 말하지 않는다(재촉 없음) */
function emptyHintText(balance: number, picked: SeedId | null): { ready: boolean; text: string } {
  if (picked && balance >= seedOf(picked).price) return { ready: true, text: 'Tap to plant' }
  if (balance >= CHEAPEST_SEED) return { ready: false, text: 'Pick seeds to plant' }
  return { ready: false, text: 'Play to earn coins' }
}
/** 새 색 꽃의 꽃잎 색(씨앗 꽃이면 없음) */
const hueOf = (key: FlowerKey): string | undefined => (SEEDS.some(seed => seed.id === key) ? undefined : flowerOf(key).color)

/** 꽃 그림 하나(씨앗 꽃 또는 새 색 꽃). size 는 기본 크기(px) — 자리마다 CSS 가 바꿀 수 있다 */
function FlowerMark({ flower, size = 28 }: { flower: FlowerKey; size?: number }) {
  return <svg className="play-garden-flower" width={size} height={size} viewBox="-12 -12 24 24" aria-hidden="true" focusable="false">
    <Bloom seed={flowerOf(flower).seed} hue={hueOf(flower)} />
  </svg>
}

/** 영어 이름 + 듣기 버튼(꽃과 영어 낱말을 잇는다) */
function FlowerWord({ flower }: { flower: FlowerKey }) {
  const info = flowerOf(flower)
  return <button type="button" className="play-garden-say" lang="en" onClick={() => { speakEnglish(info.english); sfx('tap') }} aria-label={`Hear ${info.english}`}>
    <Volume2 size={16} aria-hidden="true" /><span>{info.english}</span>
  </button>
}

/** 별 줄(색 + 개수 글자 — 색만으로 전하지 않는다) */
function Stars({ n }: { n: number }) {
  return <span className="play-garden-stars" aria-hidden="true">
    {Array.from({ length: MAX_STARS }, (_, index) => <Star key={index} size={11} data-on={index < n || undefined} />)}
  </span>
}

/** 물뿌리개(SVG) — 기울이며 물방울이 떨어진다 */
function CanArt() {
  return <svg className="play-garden-can" viewBox="0 0 48 32" aria-hidden="true" focusable="false">
    <path d="M10 10 h20 v16 a3 3 0 0 1 -3 3 h-14 a3 3 0 0 1 -3 -3z" fill="#5aa0d8" stroke="#2f6d9e" strokeWidth="1.5" />
    <path d="M30 14 L42 6 l3 3 -13 11z" fill="#5aa0d8" stroke="#2f6d9e" strokeWidth="1.5" />
    <path d="M14 10 q6 -8 12 0" fill="none" stroke="#2f6d9e" strokeWidth="2" />
  </svg>
}

/** 짝 표시(SVG) — 두 꽃잎이 맞닿는다 */
function PairMark() {
  return <svg viewBox="0 0 20 14" width="20" height="14" aria-hidden="true" focusable="false">
    <ellipse cx="7" cy="7" rx="5.6" ry="4.4" fill="#f6a5c0" stroke="#a3324a" strokeWidth="1" />
    <ellipse cx="13" cy="7" rx="5.6" ry="4.4" fill="#f6d04d" stroke="#a67a10" strokeWidth="1" opacity=".9" />
  </svg>
}

/** 정원 손님 그림(SVG · 원점 = 몸 가운데) — 나비는 날개 두 쌍이, 벌은 투명 날개가 파닥인다. 무당벌레는 잎 위를 기어 다닌다 */
function VisitorArt({ kind }: { kind: GardenVisitorKind }) {
  if (kind === 'butterfly') {
    const wing = <>
      <path d="M-1 -1 C-5 -12 -15 -12 -14 -4 C-13.4 1 -6 2 -1 0Z" fill="#f5a03c" stroke="#7a3f10" strokeWidth=".9" />
      <path d="M-1 1 C-6 2.5 -12 7 -9.6 10.6 C-7 13 -2.4 7.6 -1 2Z" fill="#f0c24a" stroke="#7a3f10" strokeWidth=".9" />
      <circle cx="-9" cy="-5" r="1.8" fill="#fff6dc" />
      <circle cx="-6.2" cy="7" r="1.2" fill="#7a3f10" />
    </>
    return <svg className="play-garden-visitor-art" viewBox="-16 -15 32 30" aria-hidden="true" focusable="false">
      <g className="play-garden-wing">{wing}</g>
      <g className="play-garden-wing" data-side="right"><g transform="scale(-1 1)">{wing}</g></g>
      <ellipse rx="1.5" ry="7.4" fill="#3a2414" />
      <path d="M-.6 -6.8 Q-3 -12 -5 -13 M.6 -6.8 Q3 -12 5 -13" fill="none" stroke="#3a2414" strokeWidth=".9" strokeLinecap="round" />
    </svg>
  }
  if (kind === 'bee') return <svg className="play-garden-visitor-art" viewBox="-16 -15 32 30" aria-hidden="true" focusable="false">
    <g className="play-garden-wing"><ellipse cx="-4" cy="-7" rx="4.4" ry="6.4" transform="rotate(-24 -4 -7)" fill="rgba(226, 244, 255, .85)" stroke="#6b8aa3" strokeWidth=".8" /></g>
    <g className="play-garden-wing" data-side="right"><ellipse cx="4" cy="-7" rx="4.4" ry="6.4" transform="rotate(24 4 -7)" fill="rgba(226, 244, 255, .85)" stroke="#6b8aa3" strokeWidth=".8" /></g>
    <ellipse rx="10" ry="7" fill="#f6c638" stroke="#5a3b0a" strokeWidth="1" />
    <path d="M-3.4 -6.4 Q-2 0 -3.4 6.4 M2 -6.8 Q3.4 0 2 6.8" fill="none" stroke="#2e2210" strokeWidth="2.6" />
    <path d="M10 0 L13.6 1.2 L10 2.4Z" fill="#2e2210" />
    <circle cx="-7" cy="-1.6" r="1.1" fill="#2e2210" />
  </svg>
  return <svg className="play-garden-visitor-art" viewBox="-16 -15 32 30" aria-hidden="true" focusable="false">
    <path d="M-12 7 C-8 -2 6 -4 13 6 C6 9 -6 10 -12 7Z" fill="#7fb862" stroke="#4f8a34" strokeWidth=".9" />
    <g className="play-garden-crawl">
      <circle cx="-7.6" cy="0" r="3.4" fill="#2e2210" />
      <path d="M-5 0 A7.4 7.4 0 0 1 9.8 0 L9.6 2.4 L-5 2.4Z" fill="#d8342a" stroke="#6e1410" strokeWidth=".9" />
      <path d="M2.4 -7.2 L2.4 2.4" stroke="#2e2210" strokeWidth=".9" />
      {[[-1.4, -3.4], [6.2, -3.4], [-.6, .2], [5.4, .2], [2.4, -5]].map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r="1.1" fill="#2e2210" />)}
    </g>
  </svg>
}

/** 기능 아이콘(성장 나무의 기능 표시와 같은 그림) */
function SkillIcon({ skill, size = 14 }: { skill: Skill; size?: number }) {
  if (skill === 'listen') return <Ear size={size} aria-hidden="true" />
  if (skill === 'speak') return <Mic size={size} aria-hidden="true" />
  if (skill === 'read') return <BookOpen size={size} aria-hidden="true" />
  return <PenLine size={size} aria-hidden="true" />
}

/** 날씨 그림(SVG · 그림 고르기와 맞힌 뒤 표시) — 색만이 아니라 모양(해·빗방울·눈송이·바람 줄)으로 구별한다 */
function WeatherArt({ kind, size = 44 }: { kind: Weather; size?: number }) {
  const cloud = <path d="M10 26 a7 7 0 0 1 3 -13 a9 9 0 0 1 17 -2 a7 7 0 0 1 7 9 a6 6 0 0 1 -2 12 h-22 a6 6 0 0 1 -3 -6z" fill="#eef3f8" stroke="#7b8ea3" strokeWidth="1.6" />
  return <svg className="play-garden-weather-art" data-kind={kind} width={size} height={size} viewBox="0 0 44 44" aria-hidden="true" focusable="false">
    {kind === 'sunny' && <g>
      {Array.from({ length: 8 }, (_, i) => <path key={i} d="M22 3 L22 9" stroke="#e8a31a" strokeWidth="2.6" strokeLinecap="round" transform={`rotate(${i * 45} 22 22)`} />)}
      <circle cx="22" cy="22" r="9.5" fill="#f9c846" stroke="#d48a0f" strokeWidth="1.6" />
      <circle cx="19" cy="19" r="2.4" fill="#fde9a6" />
    </g>}
    {kind === 'rainy' && <g>
      {cloud}
      {[[14, 36], [22, 39], [30, 36]].map(([x, y]) => <path key={x} d={`M${x} ${y - 5} q-2.6 3.4 0 5 q2.6 -1.6 0 -5z`} fill="#4f9ad6" stroke="#2f6d9e" strokeWidth=".8" />)}
    </g>}
    {kind === 'snowy' && <g>
      {cloud}
      {[[14, 37], [24, 39], [33, 36]].map(([x, y]) => <g key={x} stroke="#7aa6cc" strokeWidth="1.4" strokeLinecap="round">
        <path d={`M${x - 3} ${y} h6`} /><path d={`M${x} ${y - 3} v6`} /><path d={`M${x - 2.1} ${y - 2.1} l4.2 4.2`} /><path d={`M${x - 2.1} ${y + 2.1} l4.2 -4.2`} />
      </g>)}
    </g>}
    {kind === 'windy' && <g fill="none" stroke="#5b7f99" strokeWidth="2.6" strokeLinecap="round">
      <path d="M5 15 h22 a5 5 0 1 0 -5 -5" />
      <path d="M5 23 h30 a5 5 0 1 1 -5 5" />
      <path d="M8 31 h14" />
      <path d="M33 12 c3 -1 5 1 4 4 c-3 1 -5 -1 -4 -4z" fill="#7fb862" stroke="#4f8a34" strokeWidth="1.2" />
    </g>}
  </svg>
}

/** 빈 밭 흙의 작은 것들(돌멩이·클로버·버섯·풀 한 줌·낙엽) — 칸마다 달라 빈 밭이 복사판처럼 보이지 않는다(장식 · 읽지 않는다) */
function GroundArt({ variant }: { variant: number }) {
  const v = ((variant % 5) + 5) % 5
  return <svg className="play-garden-ground" data-variant={v} viewBox="0 0 60 24" aria-hidden="true" focusable="false">
    {v === 0 && <g><ellipse cx="14" cy="17" rx="5" ry="3.4" fill="#a89a88" stroke="#6f6252" strokeWidth=".8" /><ellipse cx="22" cy="19" rx="3" ry="2.2" fill="#bcb0a0" stroke="#6f6252" strokeWidth=".7" /><ellipse cx="46" cy="16" rx="2.4" ry="1.8" fill="#9d907e" /></g>}
    {v === 1 && <g>{[[40, 14], [44, 16], [41, 18]].map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r="2.8" fill="#6cae45" stroke="#4f8a34" strokeWidth=".6" />)}<path d="M42 17 q1 4 -1 6" stroke="#4f8a34" strokeWidth="1" fill="none" /></g>}
    {v === 2 && <g><path d="M12 20 v-5" stroke="#efe4cf" strokeWidth="2.4" strokeLinecap="round" /><path d="M7 15 a5 4 0 0 1 10 0z" fill="#d9644f" stroke="#9a3a2a" strokeWidth=".7" /><circle cx="10" cy="13.4" r=".9" fill="#fff4e8" /><circle cx="13.6" cy="12.8" r=".7" fill="#fff4e8" /></g>}
    {v === 3 && <g fill="#5f9f3d">{[-6, -2, 2, 6].map(dx => <path key={dx} d={`M${30 + dx} 22 q${dx / 2} -6 ${dx} -9 q-${dx / 4} 5 -${dx} 9z`} />)}</g>}
    {v === 4 && <g><path d="M44 18 c4 -6 10 -4 10 -1 c-3 3 -7 4 -10 1z" fill="#d99a3c" stroke="#9a6420" strokeWidth=".7" /><path d="M44 18 l9 -2.5" stroke="#9a6420" strokeWidth=".6" /><ellipse cx="14" cy="19" rx="2.6" ry="1.8" fill="#a89a88" /></g>}
  </svg>
}

/** 네 화단에 그리는 대표 꽃(그 기능의 가장 싼 꽃 — SEEDS 는 값 순서) */
const bedSeed = (skill: Skill): SeedId => SEEDS.find(seed => seed.skill === skill)?.id ?? SEEDS[0].id

/** 팻말 보기를 채우는 그림 낱말 목록(내 낱말이 모자랄 때) */
const SIGN_CATALOG: readonly string[] = Object.keys(PLAY_WORDS)

/** 거둔 뒤 한 줄 — 별에 따라 이득을 알려 준다. 새 색 꽃은 도감으로 */
function harvestLine(flower: FlowerKey, stars: number): string {
  const info = flowerOf(flower)
  if (hueOf(flower)) return `You picked a ${info.english}! It is in your flower book now.`
  const seed = seedOf(flower as SeedId)
  const coins = harvestCoins(seed.id, stars)
  const head = `You picked a ${stars}-star ${seed.english}. +${coins} coins!`
  if (stars >= MAX_STARS) return `${head} That is more than the seeds cost.`
  if (stars === 2) return `${head} Sell it at the market for a bit more.`
  return `${head} Water it with sign words to grow more stars.`
}

/** day: 일 번호(테스트·미리보기에서 주입 · 없으면 이 기기의 오늘) */
export function PlayGarden({ growth, childId, day: dayProp }: { growth: PlayGrowth; childId?: string; day?: number }) {
  const [garden, save] = useGarden(childId)
  const wallet = useWallet(growth, childId)
  // 성장 허브 안이면 머리 지갑이 잔액을 보인다 — 제목 옆 잔액 칩은 그리지 않는다(씨앗값·부족 안내·거둔 금화 +N 은 그대로)
  const hubWallet = useHubWallet()
  const [picked, setPicked] = useState<SeedId | null>(null)
  /** 씨앗 가게 서랍을 아이가 직접 열고 닫았나(null = 빈 밭이 있으면 열림) */
  const [shopOpen, setShopOpen] = useState<boolean | null>(null)
  const [popped, setPopped] = useState<{ plot: number; n: number; flower: FlowerKey; stars: number } | null>(null)
  const [sprouted, setSprouted] = useState<{ plot: number; n: number } | null>(null)
  const [gifts] = useGranted(childId)
  const [events] = useGranted(childId, 'events')
  const [bought] = useGranted(childId, 'bought')
  const owned = decorationsFor('garden', growth, [...gifts, ...events, ...bought])
  const [holding, setHolding] = useState<DecorationId | null>(null)
  const [dropped, setDropped] = useState<{ slot: number; n: number } | null>(null)
  const [watering, setWatering] = useState<{ plot: number; n: number; scored: boolean } | null>(null)
  /** 거두기 전 듣고 고르기(연습): 어느 밭 · 이미 틀린 그림 */
  const [check, setCheck] = useState<{ plot: number; wrong: FlowerKey[] } | null>(null)
  /** 이번에 새로 돋은 새 색 꽃 밭 · 이번에 늘어난 밭(처음 칸 번호) */
  const [born, setBorn] = useState<number[]>([])
  const [grew, setGrew] = useState<{ from: number; to: number } | null>(null)
  const [day] = useState(() => dayProp ?? dayNumber(new Date()))
  /** 이번에 기능 놀이로 한 칸 더 자란 밭 · 날씨 고르기에서 틀린 그림 · 날씨를 맞힌 횟수(물방울 연출 다시 그리기) */
  const [boosted, setBoosted] = useState<number[]>([])
  const [weatherWrong, setWeatherWrong] = useState<Weather[]>([])
  const [rained, setRained] = useState(0)
  /** 팻말 듣고 고르기: 어느 밭 · 정답(내 낱말 또는 꽃 열쇠) · 들려줄 영어 · 내 낱말인가 · 처음 고른 그림(고르면 더 받지 않는다) */
  const [signQuiz, setSignQuiz] = useState<{ plot: number; answer: string; speak: string; mine: boolean; picked: string | null } | null>(null)
  /** 방금 답한 팻말(스며들기 모션·안내 한 줄) · 서버 증거로 기록된 낱말 */
  const [signed, setSigned] = useState<{ plot: number; n: number; speak: string; correct: boolean } | null>(null)
  const [recorded, setRecorded] = useState<string | null>(null)
  /** 물뿌리개 끌기: 끄는 중(손끝 이동 · 지금 아래 밭 · 지나간 목마른 밭 차례) · 놓은 밭(기울며 물) · 남은 듣기 차례 */
  const [drag, setDrag] = useState<{ dx: number; dy: number; over: number | null; path: number[] } | null>(null)
  const [pour, setPour] = useState<{ plot: number; n: number } | null>(null)
  const [canQueue, setCanQueue] = useState<number[]>([])
  const canStart = useRef<{ x: number; y: number; id: number } | null>(null)
  const canMoved = useRef(false)
  const canPath = useRef<number[]>([])
  const plotBoxRefs = useRef<(HTMLLIElement | null)[]>([])
  /** 정원 손님을 눌러 영어 이름을 들은 순간(말풍선 · 기록하지 않는다) */
  const [heard, setHeard] = useState<{ i: number; n: number } | null>(null)
  const recall = usePlayRecall()
  const listenRef = useRef<HTMLButtonElement>(null)
  const signRef = useRef<HTMLButtonElement>(null)
  const plotRefs = useRef<(HTMLButtonElement | null)[]>([])
  const checkPlot = check?.plot ?? null
  const signPlot = signQuiz?.plot ?? null
  const playDays = growth.playDays ?? 0
  const open = openPlots(garden, playDays)
  const today = { listen: growth.skills.listen.today, speak: growth.skills.speak.today, read: growth.skills.read.today, write: growth.skills.write.today }
  const playedToday = (today.listen + today.speak + today.read + today.write) > 0
  const todayKey = `${playDays}|${day}|${today.listen},${today.speak},${today.read},${today.write}`
  useEffect(() => { if (checkPlot !== null) listenRef.current?.focus() }, [checkPlot])
  useEffect(() => { if (signPlot !== null) signRef.current?.focus() }, [signPlot])
  // 정원 정리(규칙·기록으로만 정해진다): 오늘 한 기능 놀이 칸 · 다다른 단계 · 새 색 꽃 새싹 · 맞힌 날씨의 물 주기 — 늘어난 밭은 한 번 알려 준다
  const settled = useRef<{ garden: GardenState; key: string } | null>(null)
  useEffect(() => {
    // 같은 저장값·같은 기록은 한 번만 본다(저장소가 막힌 기기에서 되풀이하지 않게)
    if (!childId || (settled.current?.garden === garden && settled.current.key === todayKey)) return
    settled.current = { garden, key: todayKey }
    const [listen, speak, read, write] = todayKey.split('|')[2].split(',').map(Number)
    const next = settleGarden(garden, playDays, day, { listen, speak, read, write }, listen + speak + read + write > 0)
    const seen = garden.seenPlots ?? PLOT_COUNT
    if (next === garden && seen >= open) return
    const fresh = next.plots.flatMap((plot, index) => (plot?.hue && !garden.plots[index] ? [index] : []))
    if (fresh.length) { setBorn(fresh); sfx('stamp') }
    const grown = next.plots.flatMap((plot, index) => (plot && boostedToday(plot, day) && !boostedToday(garden.plots[index] ?? null, day) ? [index] : []))
    if (grown.length) { setBoosted(grown); if (!fresh.length) sfx('rustle') }
    if (open > seen) setGrew({ from: seen, to: open })
    save({ ...next, seenPlots: Math.max(seen, open) })
  }, [childId, garden, playDays, day, todayKey, open, save])
  if (!childId) return null
  const tally = wateredCount(garden, day)
  const balance = wallet
  const counts = vaseCounts(garden)
  const best = vaseBestStars(garden)
  const book = bookCounts(garden)
  const found = HYBRIDS.filter(item => book[item.id] > 0).length
  const pairs = breedPairs(garden, playDays)
  const expansion = nextExpansion(playDays)
  const affordable = SEEDS.filter(seed => balance >= seed.price)
  // 팻말 낱말 후보: 한 번 기억한 낱말 중 그림이 있는 것. 지금 흐려진 낱말(learned 인데 known 아님)을 먼저 꽂는다(다시 만날 낱말)
  const knownNow = growth.knownWords ?? []
  const signPool = [...new Set([...(growth.learnedWords ?? []), ...knownNow])].filter(word => !!PLAY_WORDS[word]).sort()
  const fadingWords = signPool.filter(word => !knownNow.includes(word))
  // 밭마다 팻말 낱말(꽂힌 것 · 없으면 오늘 꽂을 제안) — 밭 순서대로 정해 꽂지 않은 밭끼리 같은 낱말이 겹치지 않는다(낱말이 모자랄 때만 겹침)
  const signPlan = { prefer: fadingWords, valid: (word: string) => !!PLAY_WORDS[word], active: (plot: Plot) => plotStage(plot, playDays) < RIPE_STAGE }
  const signWords = signSuggestions(garden.plots, signPool, signPlan)
  /** 밭의 팻말 낱말. 그림이 있는 내 낱말이 없으면 null */
  const signWordOf = (index: number): string | null => signWords[index] ?? null
  const clearMoments = () => { setPopped(null); setBorn([]); setGrew(null); setBoosted([]); setRained(0); setSigned(null) }
  /** 물 주기 = 팻말 듣고 고르기 열기 — 오늘 이미 팻말에 답한 밭은 열지 않는다.
   *  keep: 앞 밭의 물·스며들기 연출을 남긴다(물뿌리개로 지나간 밭을 차례로 이어 갈 때) */
  const askSign = (index: number, keep: boolean): boolean => {
    const plot = garden.plots[index]
    if (!plot || plotStage(plot, playDays) >= RIPE_STAGE || signTriedToday(plot, day)) return false
    const word = signWordOf(index)
    const flower: FlowerKey = plot.hue ?? plot.seed
    const speak = word ?? flowerOf(flower).english
    setSignQuiz({ plot: index, answer: word ?? flower, speak, mine: !!word, picked: null }); setCheck(null)
    if (!keep) { setWatering(null); clearMoments() }
    speakEnglish(speak); sfx('tap')
    return true
  }
  /** 밭 띠의 「물 주기」 단추(탭 · 키보드 대안) — 그 밭 하나만 */
  const openSign = (index: number) => { setCanQueue([]); setPour(null); askSign(index, false) }
  /** 오늘 물뿌리개로 팻말 듣기를 할 수 있는 밭(자라는 중 · 오늘 아직 팻말에 답하지 않음) */
  const thirstyIn = (state: GardenState) => (index: number): boolean => {
    const plot = state.plots[index]
    return !!plot && plotStage(plot, playDays) < RIPE_STAGE && !signTriedToday(plot, day)
  }
  /** 물뿌리개를 놓았다(또는 눌렀다): 첫 밭에서 기울며 물 → 그 밭 팻말 듣기. 나머지 밭은 차례로 이어 간다 */
  const startWatering = (queue: readonly number[]) => {
    const [first, ...rest] = queue
    if (first === undefined) return
    setCanQueue(rest); setPour(prev => ({ plot: first, n: (prev?.n ?? 0) + 1 }))
    askSign(first, false)
  }
  /** 다음 차례 밭(state 기준으로 아직 목마른 밭만). 없으면 false */
  const continueQueue = (state: GardenState): boolean => {
    const [first, ...more] = canQueue.filter(thirstyIn(state))
    setCanQueue(more)
    if (first === undefined) return false
    setPour(prev => ({ plot: first, n: (prev?.n ?? 0) + 1 }))
    return askSign(first, true)
  }
  const signTarget = signQuiz ? garden.plots[signQuiz.plot] : null
  const signChoiceList: string[] = !signQuiz || !signTarget ? []
    : signQuiz.mine ? signChoices(signQuiz.answer, signPool, SIGN_CATALOG, signQuiz.plot + day)
      : signTarget.hue ? hybridChoices(signTarget.hue, signQuiz.plot + day) : harvestChoices(signTarget.seed, signQuiz.plot + day)
  const weather = gardenWeather(day)
  const weatherInfo = WEATHER[weather]
  const weatherDone = weatherSolved(garden, day)
  /** 날씨 그림 고르기 — 맞으면 오늘 자라는 밭에 물이 저절로, 틀리면 그 그림만 흐려지고 낱말을 다시 들려준다(잃는 것 없음) */
  const pickWeather = (pick: Weather) => {
    if (weatherDone || weatherWrong.includes(pick)) return
    if (pick !== weather) {
      setWeatherWrong([...weatherWrong, pick]); sfx('retry'); speakEnglish(weatherInfo.english)
      return
    }
    save(solveWeather(garden, day, pick, playedToday, playDays)); setWeatherWrong([])
    setRained(n => n + 1); setPopped(null); setWatering(null); setBorn([]); setGrew(null); setBoosted([]); setSigned(null); sfx('water')
  }
  const focusPlot =(index: number) => { window.requestAnimationFrame(() => plotRefs.current[index]?.focus()) }
  const closeCheck = () => {
    if (!check) return
    const index = check.plot
    setCheck(null); focusPlot(index)
  }
  /** 팻말 듣기 닫기 — 답한 뒤(「알겠어요」)면 물뿌리개 차례의 다음 밭으로, 답하기 전(「나중에 주기」)이면 차례를 멈춘다 */
  const closeSign = () => {
    if (!signQuiz) return
    const index = signQuiz.plot
    const answered = signQuiz.picked !== null
    setSignQuiz(null)
    if (answered && continueQueue(garden)) return
    setCanQueue([]); focusPlot(index)
  }
  /** 팻말 그림을 골랐다 — 첫 응답으로 물을 준다(맞히면 그날을 적고 물이 스며든다 · 틀리면 정답 그림을 보여 준다 · 잃는 것 없음) */
  const chooseSign = (choice: string) => {
    if (!signQuiz || signQuiz.picked !== null) return
    const index = signQuiz.plot
    const plot = garden.plots[index]
    if (!plot || plotStage(plot, playDays) >= RIPE_STAGE || signTriedToday(plot, day)) { setSignQuiz(null); return }
    const correct = choice === signQuiz.answer
    const next = waterWithSign(garden, index, day, playedToday, playDays, correct, signQuiz.mine ? signQuiz.answer : null)
    if (next === garden) { setSignQuiz(null); return }
    save(next); clearMoments(); setRecorded(null)
    // 첫 응답만 서버 증거로(내 낱말일 때만 · 결과 null 이면 「기록됨」을 보이지 않는다)
    if (signQuiz.mine && recall) {
      const word = signQuiz.answer
      void recall(word, choice, signChoiceList).then(result => { if (result !== null) setRecorded(word) })
    }
    setSigned(prev => ({ plot: index, n: (prev?.n ?? 0) + 1, speak: signQuiz.speak, correct }))
    if (!wateredToday(plot, day)) setWatering(prev => ({ plot: index, n: (prev?.n ?? 0) + 1, scored: correct && playedToday }))
    // 맞히면 닫고, 물뿌리개로 지나간 밭이 남았으면 다음 밭 팻말 듣기로 이어 간다(앞 밭 스며들기 연출은 남긴다)
    if (correct) { setSignQuiz(null); sfx('water'); if (!continueQueue(next)) focusPlot(index); return }
    setSignQuiz({ ...signQuiz, picked: choice }); sfx('retry'); speakEnglish(signQuiz.speak)
  }
  /** 듣고 고르기에서 그림을 골랐다 — 맞으면 거두고, 틀리면 그 그림만 흐려지고 다시 듣는다(잃는 것 없음) */
  const choose = (id: FlowerKey) => {
    if (!check) return
    const plot = garden.plots[check.plot]
    if (!plot || plotStage(plot, playDays) < RIPE_STAGE) { setCheck(null); return }
    if (check.wrong.includes(id)) return
    const answer: FlowerKey = plot.hue ?? plot.seed
    if (id !== answer) {
      setCheck({ plot: check.plot, wrong: [...check.wrong, id] }); sfx('retry')
      speakEnglish(flowerOf(answer).english)
      return
    }
    const index = check.plot
    save(harvest(garden, index, playDays)); setWatering(null); setCheck(null); setBorn([]); setGrew(null); setBoosted([]); setRained(0); setSigned(null)
    setPopped(prev => ({ plot: index, n: (prev?.n ?? 0) + 1, flower: answer, stars: plotStars(plot) })); sfx('coin')
    focusPlot(index)
  }
  const tapPlot = (index: number) => {
    const plot = garden.plots[index]
    if (plot) {
      if (plotStage(plot, playDays) < RIPE_STAGE) { sfx('rustle'); return }
      setCheck({ plot: index, wrong: [] }); setSignQuiz(null); setCanQueue([]); setPopped(null); setWatering(null); setSigned(null)
      speakEnglish(flowerOf(plot.hue ?? plot.seed).english); sfx('tap')
      return
    }
    // 씨앗을 안 고르고 빈 밭을 누르면 접어 둔 씨앗 가게 서랍을 연다
    if (!picked || balance < seedOf(picked).price) { if (!picked) setShopOpen(true); return }
    // 심을 때 팻말 낱말을 꽂는다(그림 있는 내 낱말이 없으면 null — 물 줄 때 꽃 이름으로 묻는다)
    const next = plant(garden, index, picked, playDays, balance, signWordForPlanting(garden.plots, index, playDays, signPool, signPlan))
    if (next === garden) return
    save(next); setBorn([]); setGrew(null); setBoosted([]); setRained(0); setSigned(null)
    setSprouted(prev => ({ plot: index, n: (prev?.n ?? 0) + 1 })); sfx('water'); speakEnglish(seedOf(picked).english)
    if (balance - seedOf(picked).price < seedOf(picked).price) setPicked(null)
  }
  const decorRow = gardenDecor(garden)
  const decorBag = gardenBag(garden, owned)
  const tapDecor = (slot: number) => {
    if (holding) {
      save(placeGardenDecor(garden, slot, holding, owned)); setHolding(null)
      setDropped(prev => ({ slot, n: (prev?.n ?? 0) + 1 })); sfx('stamp')
    } else if (decorRow[slot]) {
      setHolding(decorRow[slot]); save(pickGardenDecor(garden, slot)); sfx('tap')
    }
  }
  const showDecor = owned.length > 0 || decorRow.some(Boolean)
  const decorSlot = (slot: number) => {
    if (!showDecor) return null
    const id = decorRow[slot]
    return <button type="button" className="play-garden-decor-slot" data-side={slot < 2 ? 'left' : 'right'} data-slot={slot} onClick={() => tapDecor(slot)} data-dropped={(dropped?.slot === slot) || undefined} key={`d${slot}-${dropped?.slot === slot ? dropped.n : 0}`}
      data-filled={id ? true : undefined} aria-label={id ? `Garden spot ${slot + 1}: ${decorName(id)}. Tap to pick it up` : holding ? `Put the ${decorName(holding)} in garden spot ${slot + 1}` : `Garden spot ${slot + 1}: grass`}>
      {id && <DecorArt id={id} />}
    </button>
  }
  const checkTarget = check ? garden.plots[check.plot] : null
  const checking = check && checkTarget ? { ...check, answer: (checkTarget.hue ?? checkTarget.seed) as FlowerKey } : null
  const checkChoices: FlowerKey[] = check && checkTarget
    ? (checkTarget.hue ? hybridChoices(checkTarget.hue, check.plot + day) : harvestChoices(checkTarget.seed, check.plot + day))
    : []
  const checkingPair = checking ? pairs.find(pair => pair.a === checking.plot || pair.b === checking.plot) : undefined
  const lastWrong = checking?.wrong[checking.wrong.length - 1] ?? null
  const waiting = pairs.filter(pair => pair.target === null)
  const boostLine = () => {
    const first = garden.plots[boosted[0]]
    if (boosted.length === 1 && first) {
      const flower = first.hue ? flowerOf(first.hue).english : seedOf(first.seed).english
      return `You played ${SKILL_WORD[plotSkill(first)]} today, so your ${flower} grew a step!`
    }
    return 'You played in English today, so your flowers grew a step!'
  }
  const signLine = (moment: NonNullable<typeof signed>) => {
    const plot = garden.plots[moment.plot]
    if (!moment.correct) return `Watered! The sign word was ${moment.speak}. Try it again another day.`
    const head = `${moment.speak} — yes! The water soaked in.`
    if (!plot || plot.hue || !usesSignRule(plot)) return head
    if (plotStars(plot) >= MAX_STARS) return `${head} Right on two days: a 3-star flower!`
    if (signDayCount(plot) >= SIGN_DAYS_FOR_TOP) return `${head} The 3rd star is open. Keep watering on English days.`
    return `${head} Get it right on another day to open the 3rd star.`
  }
  const hint = signed ? signLine(signed)
    : watering
    ? (watering.scored ? 'Watered! You played in English today, so the flower got a star.' : 'Watered! Water on an English day to grow stars.')
    : rained > 0 && weatherDone ? `${weatherInfo.english} — yes! The rain watered your growing flowers.`
      : popped ? harvestLine(popped.flower, popped.stars)
        : born.length ? `New color sprouts: ${born.flatMap(index => { const hue = garden.plots[index]?.hue; return hue ? [flowerOf(hue).english] : [] }).join(', ')}. Pick them for your flower book.`
          : boosted.length ? boostLine()
            : grew ? `Your English days made the garden bigger: ${grew.to} plots!`
              : picked ? `Tap an empty plot to plant ${seedWord(picked)}. ${SKILL_WORD[seedOf(picked).skill]} play makes it grow faster.`
                : waiting.length ? 'A new color sprouts next to a 3-star pair. Keep an empty plot there.'
                  : 'Plant seeds. They grow on every English day and never wilt.'
  const visible = garden.plots.slice(0, open)
  // 화면 자리 순서(위 줄부터) · 열 수는 이웃 판정과 같은 함수에서 — 보이는 이웃 = 교배 이웃
  const order = plotOrder(open)
  const columns = gardenColumns(open)
  // 빈 밭 중 첫 칸만 표지판(심을 꽃·모자란 금화)을 세우고, 나머지 빈 밭은 맨흙 + 작은 「심기」로 조용히 둔다(새 색 꽃 자리는 늘 표지판)
  const leadEmpty = order.find(index => !garden.plots[index] && !pairs.some(pair => pair.target === index)) ?? -1
  const canPlant = picked ? balance >= seedOf(picked).price : affordable.length > 0
  const weatherOptions = weatherChoices(day)
  const lastWeatherWrong = weatherWrong[weatherWrong.length - 1] ?? null
  const beds = gardenBeds(garden, growth.skills)
  const weakBed = nextSkillToGrow(growth)
  // 씨앗 가게 = 밭 바로 위 가로 한 줄 서랍. 빈 밭이 있으면 열려 있고, 밭이 다 찼으면 접혀 밭이 더 위로 올라온다(눌러서 열고 닫기)
  const hasEmpty = visible.some(plot => !plot)
  const shopShown = shopOpen ?? false // G8: 밭이 주인공 — 씨앗 가게는 빈 밭을 누르거나 가게 단추를 누를 때만 펼친다
  const emptyHint = emptyHintText(balance, picked)
  // 물뿌리개: 끌어서 밭 위에 놓으면 기울며 물 → 그 밭 팻말 듣기. 끌면서 지나간 목마른 밭은 지나간 차례대로 이어서 듣는다.
  // 누르기(키보드 Enter·Space 포함)는 목마른 밭을 화면 차례대로. 밭마다 「물 주기」 단추도 그대로 남는다(대안 흐름)
  const growingCount = visible.filter(plot => !!plot && plotStage(plot, playDays) < RIPE_STAGE).length
  const thirsty = order.filter(thirstyIn(garden))
  const busy = !!signQuiz || !!check
  /** 손끝 아래 밭(밭 칸 상자로 판정 — 끄는 동안 손끝 바로 아래에는 물뿌리개가 있다) */
  const plotAt = (x: number, y: number): number | null => {
    for (const index of order) {
      const rect = plotBoxRefs.current[index]?.getBoundingClientRect()
      if (rect && x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom) return index
    }
    return null
  }
  const canDown = (event: ReactPointerEvent<HTMLButtonElement>) => {
    if (!thirsty.length || busy || event.button > 0) return
    canStart.current = { x: event.clientX, y: event.clientY, id: event.pointerId }
    canMoved.current = false; canPath.current = []
    try { event.currentTarget.setPointerCapture?.(event.pointerId) } catch { /* 포인터 잡기를 못 하는 기기 — 단추 위 움직임만 받는다 */ }
  }
  const canMove = (event: ReactPointerEvent<HTMLButtonElement>) => {
    const start = canStart.current
    if (!start || event.pointerId !== start.id) return
    const dx = event.clientX - start.x
    const dy = event.clientY - start.y
    if (!canMoved.current && Math.hypot(dx, dy) < 8) return
    if (!canMoved.current) sfx('lift')
    canMoved.current = true
    const over = plotAt(event.clientX, event.clientY)
    if (over !== null && thirsty.includes(over) && !canPath.current.includes(over)) { canPath.current = [...canPath.current, over]; sfx('rustle') }
    setDrag({ dx, dy, over, path: canPath.current })
  }
  const canUp = (event: ReactPointerEvent<HTMLButtonElement>) => {
    const start = canStart.current
    if (!start || event.pointerId !== start.id) return
    canStart.current = null
    if (!canMoved.current) { setDrag(null); return }
    const over = plotAt(event.clientX, event.clientY)
    if (over !== null && thirsty.includes(over) && !canPath.current.includes(over)) canPath.current = [...canPath.current, over]
    const path = canPath.current
    canPath.current = []; setDrag(null)
    if (path.length) startWatering(path); else sfx('back')
  }
  const canCancel = () => { canStart.current = null; canPath.current = []; canMoved.current = false; setDrag(null) }
  const canClick = (event: { detail: number }) => {
    // 끌기 뒤에 따라오는 클릭은 무시(키보드 클릭은 detail 0 — 늘 받는다)
    if (canMoved.current && event.detail !== 0) { canMoved.current = false; return }
    canMoved.current = false
    if (thirsty.length && !busy) startWatering(thirsty)
  }
  const can: ReactNode = growingCount > 0 && <button type="button" className="play-garden-can-tool break-keep" data-dragging={drag ? true : undefined} data-over={(drag && drag.over !== null && thirsty.includes(drag.over)) || undefined}
    disabled={!thirsty.length} style={drag ? { transform: `translate(${drag.dx}px, ${drag.dy}px)` } : undefined}
    onPointerDown={canDown} onPointerMove={canMove} onPointerUp={canUp} onPointerCancel={canCancel} onClick={canClick}
    aria-label={thirsty.length ? `Watering can — ${thirsty.length} thirsty plots. Drag it over a plot, or tap to visit them in order` : 'Watering can — all watered today'}>
    <CanArt /><span className="play-garden-can-label" lang="en">Water</span>{thirsty.length > 0 && <b className="play-garden-can-count" aria-hidden="true">{thirsty.length}</b>}
  </button>
  // 살아 있는 정원: 핀 꽃 수 · 별 3 꽃 · 오늘 놀이 · 날씨가 부른 손님이 핀 꽃 밭에 찾아온다(누르면 영어 이름 · 기록·금화 없음)
  const blooms = bloomCounts(garden, playDays)
  const visitors = gardenVisitors(blooms.bloomed, weather, { topStars: blooms.topStars, playedToday })
  const ripeOrder = order.filter(index => { const plot = visible[index]; return !!plot && plotStage(plot, playDays) >= RIPE_STAGE })
  const visitorReason = (kind: GardenVisitorKind) => kind === 'bee' ? 'came for honey because you played in English today'
    : kind === 'butterfly' ? (blooms.topStars > 0 ? 'came to see your 3-star flowers' : 'came to see your flowers')
      : weather === 'rainy' ? 'is hiding from the rain' : 'came to play in your flowers'
  const hearVisitor = (kind: GardenVisitorKind, i: number) => { speakEnglish(GARDEN_VISITOR[kind].english); sfx('chirp'); setHeard(prev => ({ i, n: (prev?.n ?? 0) + 1 })) }
  const visitorsAt = (index: number): ReactNode => {
    const here = ripeOrder.length ? visitors.flatMap((kind, i) => (ripeOrder[i % ripeOrder.length] === index ? [{ kind, i, slot: Math.floor(i / ripeOrder.length) }] : [])) : []
    if (!here.length) return null
    return <span className="play-garden-visitors">{here.map(({ kind, i, slot }) => <button key={i} type="button" className="play-garden-visitor" data-kind={kind} data-slot={slot} data-weather={weather} onClick={() => hearVisitor(kind, i)}
      aria-label={`A ${GARDEN_VISITOR[kind].english} ${visitorReason(kind)}. Tap to hear its name`}>
      <VisitorArt kind={kind} />
      {heard?.i === i && <b className="play-garden-visitor-word" key={heard.n} lang="en" aria-hidden="true">{GARDEN_VISITOR[kind].english}</b>}
    </button>)}</span>
  }
  const shop: ReactNode = <div className="play-garden-shop" data-open={shopShown || undefined}>
    <div className="play-garden-shop-head">
      <button type="button" className="play-garden-shop-toggle break-keep" aria-expanded={shopShown} aria-controls="play-garden-seeds" onClick={() => { setShopOpen(!shopShown); sfx('tap') }}>
        <b lang="en">Seed shop</b><ChevronDown size={16} aria-hidden="true" />
      </button>
      {hasEmpty && <p className="play-garden-field-hint break-keep" lang="en" data-ready={emptyHint.ready || undefined}>{emptyHint.text}</p>}
      {can}
    </div>
    <ul id="play-garden-seeds" className="play-garden-seeds" hidden={!shopShown}>{SEEDS.map(seed => {
      const canBuy = balance >= seed.price
      const days = seed.daysPerStage * RIPE_STAGE
      const skillName = SKILL_WORD[seed.skill]
      return <li key={seed.id} className="play-garden-seed-card" data-picked={picked === seed.id || undefined} data-poor={!canBuy || undefined} data-skill={seed.skill}>
        <button type="button" className="play-garden-seed-pick" aria-pressed={picked === seed.id} disabled={!canBuy && picked !== seed.id} onClick={() => { setPicked(picked === seed.id ? null : seed.id); setPopped(null); sfx('tap') }}
          aria-label={canBuy ? `${seedWord(seed.id)}, ${seed.price} coins. ${skillName} play grows it. Blooms in ${days} days. A 3-star flower gives ${seed.gain} coins` : `${seedWord(seed.id)}, ${seed.price} coins. ${skillName} play grows it. Play to earn coins`}>
          <FlowerMark flower={seed.id} size={56} />
          <span className="play-garden-seed-text">
            <small className="break-keep" lang="en">{seedWord(seed.id)}</small>
            <span className="play-garden-price"><CoinMark size={14} />{seed.price}</span>
            <span className="play-garden-seed-meta break-keep" aria-hidden="true" lang="en"><b>{days} {days === 1 ? 'day' : 'days'}</b><span><Star size={11} />3 +{seed.gain}</span></span>
            <span className="play-garden-seed-skill break-keep" data-skill={seed.skill} aria-hidden="true" lang="en"><SkillIcon skill={seed.skill} size={13} />{skillName}</span>
          </span>
        </button>
        <FlowerWord flower={seed.id} />
      </li>
    })}</ul>
  </div>
  return <section className="play-garden" aria-labelledby="play-garden-title" lang="en">
    <PlayAmbience kind="meadow" />
    <h3 id="play-garden-title" className="break-keep">My garden{!hubWallet && <> <span className="play-garden-coins" data-wallet-chip=""><CoinMark size={16} />{balance}</span></>}</h3>
    <div className="play-garden-status">
      <p className="play-garden-rhythm break-keep" data-done={(tally.planted > 0 && tally.watered === tally.planted) || undefined}>
        <Droplets size={16} aria-hidden="true" /> Watered today {tally.watered}/{tally.planted}
        <small>{tally.planted === 0 ? 'Plant something first' : tally.watered === tally.planted ? 'See you tomorrow!' : playedToday ? 'Water now for a star' : 'Water any time'}</small>
      </p>
      <p className="play-garden-grow break-keep">
        <b>{open} plots</b>
        {expansion
          ? <span>More English days make {expansion.plots} plots <span className="play-garden-grow-bar" aria-hidden="true"><i style={{ width: `${Math.round((Math.min(playDays, expansion.days) / expansion.days) * 100)}%` }} /></span></span>
          : <span>Every plot is open</span>}
      </p>
    </div>
    <p className="play-garden-hint break-keep" role="status">{hint}{signed && recorded && recorded === signed.speak && <small className="play-garden-recorded"><Check size={12} aria-hidden="true" />Saved</small>}</p>
    {shop}
    <div className="play-garden-scene" data-holding={holding || undefined} data-weather={weather}>
      {/* 날씨 분위기(장식): 비 줄기·눈송이·바람 줄·햇살 — 움직임 줄이기에서는 제자리 페이드 */}
      <span className="play-garden-sky" data-weather={weather} aria-hidden="true">
        {Array.from({ length: 12 }, (_, i) => <i key={i} />)}
      </span>
      {decorSlot(0)}{decorSlot(1)}
      <ol className="play-garden-plots" aria-label={`${open} plots`} data-count={open} data-cols={columns} style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>
        {order.map(index => {
          const plot = visible[index]
          const stage = plot ? plotStage(plot, playDays) : -1
          const ripe = stage >= RIPE_STAGE
          const stars = plot ? plotStars(plot) : 1
          const done = wateredToday(plot, day)
          const ready = !plot && !!picked && balance >= seedOf(picked).price
          const hybrid = plot?.hue ? flowerOf(plot.hue) : null
          const name = plot ? (hybrid ? hybrid.english : seedOf(plot.seed).english) : ''
          const pair = plot ? pairs.find(item => item.a === index || item.b === index) : undefined
          const room = !plot ? pairs.find(item => item.target === index) : undefined
          const fresh = grew && index >= grew.from
          const quiet = !plot && !room && index !== leadEmpty
          const skill = plot ? plotSkill(plot) : null
          const skillName = skill ? SKILL_WORD[skill] : ''
          const boostToday = boostedToday(plot, day)
          const sign = plot && !ripe ? signWordOf(index) : null
          const signRule = !!plot && !plot.hue && usesSignRule(plot)
          const signDays = plot ? Math.min(SIGN_DAYS_FOR_TOP, signDayCount(plot)) : 0
          const tried = signTriedToday(plot, day)
          const signedToday = !!plot?.signDays?.includes(signDayKey(day))
          const signNote = sign ? ` — sign word ${sign}${signRule ? `, right on ${signDays} of ${SIGN_DAYS_FOR_TOP} days` : ''}` : ''
          const soak = signed?.plot === index && signed.correct
          const label = plot
            ? ripe
              ? `Plot ${index + 1}: ${name}${hybrid ? '' : `, ${stars} stars`}, all grown${pair ? ` — it pairs with the ${seedOf(garden.plots[pair.a === index ? pair.b : pair.a]!.seed).english} next to it, so a new color sprouts on the next English day` : ''}. Tap to hear its name and pick it`
              : `Plot ${index + 1}: ${name}, ${STAGE_WORD[stage].toLowerCase()}${hybrid ? '' : `, ${stars} stars`}. ${skillName} play grows it${boostToday ? ' (it grew today)' : ''}. Next step within ${daysToNext(plot, playDays)} English ${daysToNext(plot, playDays) === 1 ? 'day' : 'days'}${signNote}`
            : room ? `Empty plot ${index + 1}: a new color can sprout here${ready && picked ? `. Plant ${seedWord(picked)}` : ''}`
              : ready && picked ? `Plant ${seedWord(picked)} in empty plot ${index + 1}` : `Empty plot ${index + 1}: ${emptyHintText(balance, picked).text}`
          // 빈 밭 표지판 글: 무엇을 뜻하는지 짧게(그림만으로 두지 않는다)
          const signText = room ? 'New color' : ready ? 'Plant here' : affordable.length ? 'Seeds to buy' : 'Earn coins'
          const canStep = drag ? drag.path.indexOf(index) + 1 : 0
          return <li key={index} ref={node => { plotBoxRefs.current[index] = node }} className="play-garden-plot" data-plot={index} data-can-over={(drag?.over === index && thirsty.includes(index)) || undefined} data-can-step={canStep || undefined} data-watered={(plot && !ripe && done) || undefined} data-ripe={ripe || undefined} data-empty={!plot || undefined} data-ready={ready || undefined}
            data-quiet={quiet || undefined} data-hybrid={plot?.hue || undefined} data-pair={pair ? true : undefined} data-new={fresh || undefined}
            data-stage={plot ? stage : undefined} data-skill={skill ?? undefined} data-boosted={(plot && !ripe && boostToday) || undefined} data-sign={sign ?? undefined}>
            <button type="button" className="play-garden-plot-art" ref={node => { plotRefs.current[index] = node }} onClick={() => tapPlot(index)} aria-label={label}
              data-sprout={(sprouted?.plot === index || born.includes(index)) || undefined} data-grew={boosted.includes(index) || undefined} data-soak={soak || undefined}
              key={sprouted?.plot === index ? `s${sprouted.n}` : born.includes(index) ? 'b' : boosted.includes(index) ? 'g' : 's'}>
              <span className="play-garden-soil" aria-hidden="true"><i /><i /><i /></span>
              {quiet && <GroundArt variant={index * 3 + 1} />}
              {!plot && !quiet && <span className="play-garden-sign" aria-hidden="true">
                <span className="play-garden-sign-board" data-room={room ? true : undefined}>
                  <span className="play-garden-sign-art">
                    {room
                      ? <><FlowerMark flower={room.hybrid} size={30} /><b>?</b></>
                      : ready && picked
                        ? <FlowerMark flower={picked} size={32} />
                        : affordable.length
                          ? affordable.slice(-3).map(seed => <FlowerMark key={seed.id} flower={seed.id} size={24} />)
                          : <><CoinMark size={16} /><b>{Math.max(0, CHEAPEST_SEED - balance)}</b></>}
                  </span>
                  <small className="play-garden-sign-text break-keep" lang="en">{signText}</small>
                </span>
              </span>}
              {plot && <PlantArt seed={plot.seed} stage={stage} hue={hybrid?.color} />}
              {plot && !ripe && <small className="play-garden-stage break-keep" aria-hidden="true" lang="en">{STAGE_WORD[stage]}
                <span className="play-garden-pips">{GARDEN_STAGES.map((_, step) => <i key={step} data-on={step <= stage || undefined} />)}</span>
              </small>}
              {plot && !ripe && skill && <span className="play-garden-skill break-keep" data-skill={skill} data-boosted={boostToday || undefined} aria-hidden="true">
                <SkillIcon skill={skill} size={14} /><span className="play-garden-skill-name" lang="en">{skillName}</span><span className="play-garden-skill-more">{boostToday ? ' +1' : ''}</span>
              </span>}
              {plot && !ripe && <span className="play-garden-progress" aria-hidden="true"><i style={{ width: `${Math.round(plotProgress(plot, playDays) * 100)}%` }} /></span>}
              {plot && !hybrid && <span className="play-garden-plot-stars" aria-hidden="true"><Stars n={stars} /></span>}
              {hybrid && <span className="play-garden-hue break-keep" aria-hidden="true"><i style={{ background: hybrid.color }} />New</span>}
              {pair && <span className="play-garden-pair break-keep" aria-hidden="true"><PairMark />Pair</span>}
              {plot && !ripe && done && <span className="play-garden-sparkle" aria-hidden="true"><i /><i /><i /><i /></span>}
              {sign && <span className="play-garden-word-sign" data-today={signedToday || undefined} data-fresh={soak || undefined} key={soak ? `t${signed?.n}` : 't'} aria-hidden="true">
                <span className="play-garden-word-sign-board" lang="en">{sign}</span>
                {signRule && <span className="play-garden-word-sign-days">{Array.from({ length: SIGN_DAYS_FOR_TOP }, (_, step) => <i key={step} data-on={step < signDays || undefined} />)}</span>}
              </span>}
              {pour?.plot === index && <span className="play-garden-watering play-garden-pour" key={`p${pour.n}`} aria-hidden="true"><CanArt /><i /><i /><i /></span>}
              {watering?.plot === index && <span className="play-garden-watering" key={`w${watering.n}`} aria-hidden="true"><CanArt /><i /><i /><i /></span>}
              {soak && <span className="play-garden-soak" key={`k${signed?.n}`} aria-hidden="true"><i /><i /><i /><b /></span>}
              {popped?.plot === index && <span className="play-garden-pop" key={popped.n} aria-hidden="true"><FlowerMark flower={popped.flower} size={36} />
                <b>{hueOf(popped.flower) ? 'Book +1' : <><CoinMark size={14} />+{harvestCoins(popped.flower as SeedId, popped.stars)}</>}</b></span>}
            </button>
            {canStep > 0 && <span className="play-garden-can-step" aria-hidden="true"><Droplets size={14} />{canStep}</span>}
            {/* 아래 띠: 식물 그림 밖. 자라는 중이면 물 주기(아이콘 + 짧은 말 한 줄), 다 피면 거두기 안내, 빈 밭이면 심기 안내.
                조용한 빈 밭은 작은 「심기」 표시만(심을 수 있을 때) — 누르는 곳은 위 밭 그림 단추 하나다 */}
            <div className="play-garden-band">
              {plot && !ripe
                ? <button type="button" className="play-garden-water break-keep" onClick={() => openSign(index)} disabled={tried} data-sign-only={(done && !tried) || undefined}
                  aria-label={tried ? `Plot ${index + 1} is watered today` : done ? `Plot ${index + 1}, ${name}: hear the sign word and pick (already watered)` : `Water plot ${index + 1}, ${name}: hear the sign word and pick the picture`}>
                  {tried ? <Check size={16} aria-hidden="true" /> : done ? <Ear size={16} aria-hidden="true" /> : <Droplets size={16} aria-hidden="true" />}<span className="play-garden-water-label" lang="en">{tried ? 'Wet' : done ? 'Sign' : 'Water'}</span>
                </button>
                : quiet
                  ? canPlant && <span className="play-garden-plant-cue" aria-hidden="true" lang="en"><Plus size={14} />Plant</span>
                  : <span className="play-garden-band-note break-keep" aria-hidden="true" lang="en">{plot ? (pair ? 'New color soon' : 'Tap to pick') : room ? 'New color' : ready ? 'Tap to plant' : 'Empty'}</span>}
              {ripe && visitorsAt(index)}
            </div>
          </li>
        })}
      </ol>
      {decorSlot(2)}{decorSlot(3)}
      {checking && <div className="play-garden-check" role="group" aria-labelledby="play-garden-check-title">
        <p id="play-garden-check-title" className="break-keep"><b>Listen before you pick</b> Hear the flower name and pick its picture. <small>(Just practice — you lose nothing)</small></p>
        <button ref={listenRef} type="button" className="play-garden-say play-garden-check-listen" lang="en" onClick={() => { speakEnglish(flowerOf(checking.answer).english); sfx('tap') }} aria-label={`Hear ${flowerOf(checking.answer).english} again`}>
          <Volume2 size={20} aria-hidden="true" /><span>{flowerOf(checking.answer).english}</span>
        </button>
        <ul className="play-garden-check-choices">
          {checkChoices.map(id => {
            const wrong = checking.wrong.includes(id)
            return <li key={id}>
              <button type="button" onClick={() => choose(id)} aria-disabled={wrong || undefined} data-wrong={wrong || undefined} data-choice={id} aria-label={wrong ? `${flowerOf(id).english} — not this one` : `Pick flower picture ${checkChoices.indexOf(id) + 1}`}>
                <FlowerMark flower={id} size={64} />
                {wrong && <small className="break-keep" lang="en">{flowerOf(id).english}</small>}
              </button>
            </li>
          })}
        </ul>
        <p className="play-garden-check-note break-keep" role="status">{lastWrong ? `That is a ${flowerOf(lastWrong).english}. Listen once more.` : checkingPair ? 'This flower has a pair. Leave it for a new color on the next English day.' : ''}</p>
        <button type="button" className="play-garden-cancel" onClick={closeCheck}><X size={14} aria-hidden="true" /> Later</button>
      </div>}
      {signQuiz && signTarget && <div className="play-garden-check play-garden-signquiz" role="group" aria-labelledby="play-garden-sign-title" data-mine={signQuiz.mine || undefined}>
        <p id="play-garden-sign-title" className="break-keep"><b>Listen and water</b> {signQuiz.mine ? 'Hear the sign word and pick its picture.' : 'Hear the flower name and pick its picture.'} <small>(Your first pick waters the plot — even if it is not right)</small></p>
        <button ref={signRef} type="button" className="play-garden-say play-garden-check-listen" lang="en" onClick={() => { speakEnglish(signQuiz.speak); sfx('tap') }} aria-label={`Hear ${signQuiz.speak} again`}>
          <Volume2 size={20} aria-hidden="true" /><span>{signQuiz.speak}</span>
        </button>
        <ul className="play-garden-check-choices">
          {signChoiceList.map(id => {
            const reveal = signQuiz.picked !== null
            const answer = id === signQuiz.answer
            const wrong = reveal && signQuiz.picked === id && !answer
            const english = signQuiz.mine ? id : flowerOf(id as FlowerKey).english
            return <li key={id}>
              <button type="button" onClick={() => chooseSign(id)} aria-disabled={reveal || undefined} data-wrong={wrong || undefined} data-answer={(reveal && answer) || undefined} data-choice={id}
                aria-label={reveal ? `${answer || wrong ? english : `Picture ${signChoiceList.indexOf(id) + 1}`} — ${answer ? 'the sign word' : wrong ? 'your pick' : 'another picture'}` : `Pick picture ${signChoiceList.indexOf(id) + 1}`}>
                {signQuiz.mine ? <KidsFigure word={PLAY_WORDS[id]} size={64} /> : <FlowerMark flower={id as FlowerKey} size={64} />}
                {reveal && (answer || wrong) && <small className="break-keep" lang="en">{english}</small>}
              </button>
            </li>
          })}
        </ul>
        <p className="play-garden-check-note break-keep" role="status">{signQuiz.picked !== null ? `Watered! The sign word was ${signQuiz.speak}. Try it again another day.` : ''}</p>
        <button type="button" className="play-garden-cancel" onClick={closeSign}>
          {signQuiz.picked !== null ? <><Check size={14} aria-hidden="true" /> OK</> : <><X size={14} aria-hidden="true" /> Later</>}
        </button>
      </div>}
    </div>
    {/* 오늘 날씨(밭 아래 — 패드 가로 첫 화면에 밭이 먼저 보이게): 영어 낱말을 듣고 그림 4개 중 고른다. 맞히면 그날 자라는 밭에 물이 저절로(기기 저장 · 뽑기 아님) */}
    <div className="play-garden-weather" data-weather={weather} data-solved={weatherDone || undefined} role="group" aria-labelledby="play-garden-weather-title">
      <p id="play-garden-weather-title" className="play-garden-weather-title break-keep">
        <b>Today&apos;s weather</b>
        <span>{weatherDone ? `${weatherInfo.english} — the weather waters your growing flowers today` : 'Hear the weather word and pick its picture. Then the weather waters for you.'}</span>
      </p>
      <div className="play-garden-weather-row">
        <button type="button" className="play-garden-say play-garden-weather-listen" lang="en" onClick={() => { speakEnglish(weatherInfo.english); sfx('tap') }} aria-label={`Hear today's weather: ${weatherInfo.english}`}>
          <Volume2 size={18} aria-hidden="true" /><span>{weatherInfo.english}</span>
        </button>
        {weatherDone
          ? <span className="play-garden-weather-done" key={`r${rained}`} data-fresh={rained > 0 || undefined}><WeatherArt kind={weather} size={40} /><Check size={16} aria-hidden="true" /><span className="break-keep">Auto water</span></span>
          : <ul className="play-garden-weather-choices" aria-label="Weather pictures">
            {weatherOptions.map(kind => {
              const wrong = weatherWrong.includes(kind)
              return <li key={kind}>
                <button type="button" onClick={() => pickWeather(kind)} aria-disabled={wrong || undefined} data-wrong={wrong || undefined} data-choice={kind} aria-label={wrong ? `${WEATHER[kind].english} — not this one` : `Pick weather picture ${weatherOptions.indexOf(kind) + 1}`}>
                  <WeatherArt kind={kind} />
                  {wrong && <small lang="en">{WEATHER[kind].english}</small>}
                </button>
              </li>
            })}
          </ul>}
      </div>
      <p className="play-garden-weather-note break-keep" role="status">{lastWeatherWrong && !weatherDone ? `That is ${WEATHER[lastWeatherWrong].english}. Listen once more.` : ''}</p>
    </div>
    {/* 네 화단: 이번 주 네 기능 놀이 수(실제 기록)가 화단 꽃 높이 — 고르게 놀면 정원이 고르게 자란 모양이 된다 */}
    <div className="play-garden-beds">
      <b className="break-keep">Four beds <em>English play this week</em></b>
      <ul aria-label="Skill beds">
        {beds.map(bed => {
          const label = SKILL_WORD[bed.skill]
          const weak = weakBed === bed.skill
          return <li key={bed.skill} className="play-garden-bed" data-skill={bed.skill} data-level={bed.level} data-weak={weak || undefined} data-today={bed.today > 0 || undefined}
            aria-label={`${label} bed: ${bed.week} this week${bed.today > 0 ? `, ${bed.today} today` : ''}. ${bed.planted} ${label} flowers growing${weak ? '. Grow this one this week' : ''}`}>
            <span className="play-garden-bed-art" aria-hidden="true">
              {bed.level > 0 ? <PlantArt seed={bedSeed(bed.skill)} stage={bed.level} /> : <span className="play-garden-bed-empty" />}
            </span>
            <span className="play-garden-bed-name break-keep" aria-hidden="true"><SkillIcon skill={bed.skill} size={15} />{label}</span>
            <span className="play-garden-bed-count break-keep" aria-hidden="true">{bed.week}{bed.today > 0 && <em> Today +{bed.today}</em>}</span>
            <small className="play-garden-bed-note break-keep" aria-hidden="true">{weak ? 'Grow me!' : `${bed.planted} ${bed.planted === 1 ? 'flower' : 'flowers'}`}</small>
          </li>
        })}
      </ul>
    </div>
    {showDecor && (holding || decorBag.length > 0 || decorRow.some(Boolean)) && <div className="play-garden-decor">
      <p className="play-garden-hint break-keep" role="status">
        {holding ? <>Tap a garden spot for the {decorName(holding)}. <button type="button" className="play-garden-cancel" onClick={() => setHolding(null)}><X size={14} aria-hidden="true" /> Put back</button></> : decorBag.length > 0 ? 'Decorate: pick an item and put it on the grass.' : 'Tap an item on the grass to pick it up again.'}
      </p>
      {decorBag.length > 0 && <ul className="play-garden-decor-bag" aria-label="Garden items">{decorBag.map(id => <li key={id}>
        <button type="button" aria-pressed={holding === id} onClick={() => { setHolding(holding === id ? null : id); sfx('tap') }} aria-label={`Pick up the ${decorName(id)}`}><DecorArt id={id} /></button>
      </li>)}</ul>}
    </div>}
    <div className="play-garden-book">
      <b className="break-keep">Flower book <em>{found}/{HYBRIDS.length}</em></b>
      <p className="play-garden-book-note break-keep">Grow two 3-star flowers side by side. On the next English day, a new color sprouts next to them.</p>
      <ul className="play-garden-book-grid" aria-label="Flower book">
        {HYBRIDS.map(item => {
          const n = book[item.id]
          const [a, b] = item.parents
          if (n > 0) return <li key={item.id}>
            <button type="button" className="play-garden-book-cell" data-found="true" lang="en" onClick={() => { speakEnglish(item.english); sfx('tap') }} aria-label={`Hear ${item.english} — you have ${n}`}>
              <FlowerMark flower={item.id} size={56} />
              <span className="play-garden-book-en">{item.english}</span>
              <small className="break-keep">× {n}</small>
              <Volume2 size={16} aria-hidden="true" />
            </button>
          </li>
          return <li key={item.id}>
            <div className="play-garden-book-cell" role="img" aria-label={`A new color to find: grow a 3-star ${seedOf(a).english} next to a 3-star ${seedOf(b).english}`}>
              <span className="play-garden-book-parents" aria-hidden="true"><FlowerMark flower={a} size={30} /><b>+</b><FlowerMark flower={b} size={30} /></span>
              <span className="play-garden-book-mix" lang="en" aria-hidden="true">{BASE_COLOR[a]} + {BASE_COLOR[b]} = ?</span>
              <small className="break-keep" aria-hidden="true">{seedOf(a).english} + {seedOf(b).english}</small>
            </div>
          </li>
        })}
      </ul>
    </div>
    <div className="play-garden-vase">
      <b className="break-keep">Vase <em>{garden.vase.length}</em></b>
      <div className="play-garden-vase-row">
        <div className="play-garden-jar" data-empty={garden.vase.length === 0 || undefined} aria-hidden="true">
          <span className="play-garden-bouquet">
            {garden.vase.slice(-9).map((id, index, list) => <span key={`${garden.vase.length - list.length + index}`} className="play-garden-stem"
              data-new={(popped && !hueOf(popped.flower) && index === list.length - 1) || undefined} style={{ ['--i' as string]: index - (list.length - 1) / 2 }}><FlowerMark flower={id} /></span>)}
          </span>
          <span className="play-garden-jar-body" />
        </div>
        {garden.vase.length === 0
          ? <p className="break-keep">The vase is empty. Pick a grown flower and it goes here.</p>
          : <ul>{SEEDS.filter(seed => counts[seed.id] > 0).map(seed => <li key={seed.id} className="break-keep"><FlowerMark flower={seed.id} /> × {counts[seed.id]} <Stars n={best[seed.id]} /><span className="sr-only">best: {best[seed.id]} stars</span><FlowerWord flower={seed.id} /></li>)}</ul>}
      </div>
    </div>
  </section>
}
