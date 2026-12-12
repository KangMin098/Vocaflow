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
import { eul, josa } from '@/lib/play-content/josa'
import { useEffect, useRef, useState } from 'react'
import { Check, Droplets, Plus, Star, Volume2, X } from 'lucide-react'
import {
  BASE_COLOR, bookCounts, CHEAPEST_SEED, breedPairs, daysToNext, emptyPlotHint, flowerOf, GARDEN_STAGES, gardenBag, gardenColumns, gardenDecor, harvest, harvestChoices, harvestCoins,
  HYBRIDS, hybridChoices, MAX_STARS, nextExpansion, openPlots, pickGardenDecor, placeGardenDecor, plant, plotOrder, plotStage, plotStars, PLOT_COUNT, RIPE_STAGE,
  SEEDS, seedOf, sproutHybrids, vaseBestStars, vaseCounts, water, wateredCount, wateredToday, type FlowerKey, type GardenState, type SeedId,
} from '@/lib/play-content/garden'
import { dayNumber } from '@/lib/play-content/pet-care'
import { DECORATIONS, decorationsFor, type DecorationId } from '@/lib/play-content/decorations'
import type { PlayGrowth } from '@/lib/play-content/growth'
import { sfx } from '@/lib/play-content/sfx'
// 꽃 영어 이름 들려주기 — 브라우저 음성(en-US). 음성이 없는 기기에서는 글자로만 보인다.
import { speakEnglish } from '@/lib/play-content/speak'
import { CoinMark, DecorArt, useGarden, useGranted, useWallet } from './PlayCompanions'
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

const decorName = (id: DecorationId) => DECORATIONS.find(item => item.id === id)?.name ?? ''
/** 낱말 + 과/와 */
const wa = (word: string) => word + josa(word, '과', '와')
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
  return <button type="button" className="play-garden-say" lang="en" onClick={() => { speakEnglish(info.english); sfx('tap') }} aria-label={`${info.flower} 영어로 ${info.english} 듣기`}>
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

/** 거둔 뒤 한 줄 — 별에 따라 이득을 알려 준다. 새 색 꽃은 도감으로 */
function harvestLine(flower: FlowerKey, stars: number): string {
  const info = flowerOf(flower)
  if (hueOf(flower)) return `${info.flower}(${info.english})${eul(info.flower).slice(info.flower.length)} 거둬 꽃 도감에 넣었어요. 도감에서 영어 이름을 들어 봐요`
  const seed = seedOf(flower as SeedId)
  const coins = harvestCoins(seed.id, stars)
  const head = `${eul(seed.flower)} 별 ${stars}개로 거뒀어요. 금화 ${coins}개를 받았어요`
  if (stars >= MAX_STARS) return `${head} — 씨앗값보다 ${coins - seed.price}개 더! 시장에서 팔면 더 벌어요`
  if (stars === 2) return `${head} — 시장에서 팔면 씨앗값보다 조금 더 받아요`
  return `${head} — 시장에서 팔면 본전이에요. 영어로 논 날 물을 주면 별 3 꽃은 이득이 커요`
}

export function PlayGarden({ growth, childId }: { growth: PlayGrowth; childId?: string }) {
  const [garden, save] = useGarden(childId)
  const wallet = useWallet(growth, childId)
  const [picked, setPicked] = useState<SeedId | null>(null)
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
  const [day] = useState(() => dayNumber(new Date()))
  const listenRef = useRef<HTMLButtonElement>(null)
  const plotRefs = useRef<(HTMLButtonElement | null)[]>([])
  const checkPlot = check?.plot ?? null
  const playDays = growth.playDays ?? 0
  const open = openPlots(garden, playDays)
  useEffect(() => { if (checkPlot !== null) listenRef.current?.focus() }, [checkPlot])
  // 논 날이 지나 맺힌 새 색 꽃 새싹을 밭에 놓고, 늘어난 밭을 한 번 알려 준다(규칙표·논 날로만 정해진다)
  const settled = useRef<GardenState | null>(null)
  useEffect(() => {
    // 같은 저장값은 한 번만 본다(저장소가 막힌 기기에서 되풀이하지 않게)
    if (!childId || settled.current === garden) return
    settled.current = garden
    const next = sproutHybrids(garden, playDays)
    const seen = garden.seenPlots ?? PLOT_COUNT
    if (next === garden && seen >= open) return
    const fresh = next.plots.flatMap((plot, index) => (plot?.hue && !garden.plots[index] ? [index] : []))
    if (fresh.length) { setBorn(fresh); sfx('stamp') }
    if (open > seen) setGrew({ from: seen, to: open })
    save({ ...next, seenPlots: Math.max(seen, open) })
  }, [childId, garden, playDays, open, save])
  if (!childId) return null
  const playedToday = (growth.skills.listen.today + growth.skills.speak.today + growth.skills.read.today + growth.skills.write.today) > 0
  const tally = wateredCount(garden, day)
  const balance = wallet
  const counts = vaseCounts(garden)
  const best = vaseBestStars(garden)
  const book = bookCounts(garden)
  const found = HYBRIDS.filter(item => book[item.id] > 0).length
  const pairs = breedPairs(garden, playDays)
  const expansion = nextExpansion(playDays)
  const affordable = SEEDS.filter(seed => balance >= seed.price)
  const waterPlot = (index: number) => {
    const next = water(garden, index, day, playedToday, playDays)
    if (next === garden) return
    save(next); sfx('water'); setPopped(null); setBorn([]); setGrew(null)
    setWatering(prev => ({ plot: index, n: (prev?.n ?? 0) + 1, scored: playedToday }))
  }
  const focusPlot = (index: number) => { window.requestAnimationFrame(() => plotRefs.current[index]?.focus()) }
  const closeCheck = () => {
    if (!check) return
    const index = check.plot
    setCheck(null); focusPlot(index)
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
    save(harvest(garden, index, playDays)); setWatering(null); setCheck(null); setBorn([]); setGrew(null)
    setPopped(prev => ({ plot: index, n: (prev?.n ?? 0) + 1, flower: answer, stars: plotStars(plot) })); sfx('coin')
    focusPlot(index)
  }
  const tapPlot = (index: number) => {
    const plot = garden.plots[index]
    if (plot) {
      if (plotStage(plot, playDays) < RIPE_STAGE) { sfx('rustle'); return }
      setCheck({ plot: index, wrong: [] }); setPopped(null); setWatering(null)
      speakEnglish(flowerOf(plot.hue ?? plot.seed).english); sfx('tap')
      return
    }
    if (!picked || balance < seedOf(picked).price) return
    const next = plant(garden, index, picked, playDays, balance)
    if (next === garden) return
    save(next); setBorn([]); setGrew(null)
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
      data-filled={id ? true : undefined} aria-label={id ? `정원 꾸미기 ${slot + 1}번 칸 ${decorName(id)} — 눌러서 들기` : holding ? `정원 꾸미기 ${slot + 1}번 칸에 ${decorName(holding)} 놓기` : `정원 꾸미기 ${slot + 1}번 빈칸 — 풀밭이에요`}>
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
  const hint = watering
    ? (watering.scored ? '물을 줬어요. 오늘 영어로 놀아서 꽃 별 점수가 올랐어요' : '물을 줬어요. 영어로 논 날 주면 꽃 별 점수가 올라요')
    : popped ? harvestLine(popped.flower, popped.stars)
      : born.length ? `새 색 꽃 새싹이 돋았어요: ${born.flatMap(index => { const hue = garden.plots[index]?.hue; return hue ? [flowerOf(hue).english] : [] }).join(', ')}. 다 피면 거둬서 꽃 도감에 모아요`
        : grew ? `영어로 논 날이 쌓여 밭이 ${grew.to}칸으로 늘었어요`
          : picked ? `${eul(seedOf(picked).name)} 심을 빈 밭을 눌러요`
            : waiting.length ? '별 3 꽃 짝 옆에 빈 밭이 있어야 새 색 꽃 새싹이 돋아요'
              : '씨앗을 골라 심으면, 영어로 논 날마다 쑥쑥 자라요. 시들지 않아요'
  const visible = garden.plots.slice(0, open)
  // 화면 자리 순서(위 줄부터) · 열 수는 이웃 판정과 같은 함수에서 — 보이는 이웃 = 교배 이웃
  const order = plotOrder(open)
  const columns = gardenColumns(open)
  // 빈 밭 중 첫 칸만 표지판(심을 꽃·모자란 금화)을 세우고, 나머지 빈 밭은 맨흙 + 작은 「심기」로 조용히 둔다(새 색 꽃 자리는 늘 표지판)
  const leadEmpty = order.find(index => !garden.plots[index] && !pairs.some(pair => pair.target === index)) ?? -1
  const canPlant = picked ? balance >= seedOf(picked).price : affordable.length > 0
  return <section className="play-garden" aria-labelledby="play-garden-title">
    <h3 id="play-garden-title" className="break-keep">나의 정원 <span className="play-garden-coins"><CoinMark size={16} />{balance}</span></h3>
    <p className="play-garden-rhythm break-keep" data-done={(tally.planted > 0 && tally.watered === tally.planted) || undefined}>
      <Droplets size={16} aria-hidden="true" /> 오늘 물 준 밭 {tally.watered}/{tally.planted}
      <small>{tally.planted === 0 ? '씨앗을 심으면 물을 줄 수 있어요' : tally.watered === tally.planted ? '오늘 물은 넉넉해요. 내일 또 만나요' : playedToday ? '영어로 논 날 물을 주면 꽃 별이 늘어요' : '물은 언제 줘도 괜찮아요. 거른 날도 꽃은 그대로예요'}</small>
    </p>
    <p className="play-garden-grow break-keep">
      <b>밭 {open}칸</b>
      {expansion
        ? <span>영어로 논 날 {expansion.left}일 더 놀면 밭이 {expansion.plots}칸으로 늘어요 <span className="play-garden-grow-bar" aria-hidden="true"><i style={{ width: `${Math.round((Math.min(playDays, expansion.days) / expansion.days) * 100)}%` }} /></span></span>
        : <span>밭이 모두 열렸어요</span>}
    </p>
    <p className="play-garden-hint break-keep" role="status">{hint}</p>
    {visible.some(plot => !plot) && (() => {
      const empty = emptyPlotHint(balance, picked)
      return <p className="play-garden-field-hint break-keep" data-ready={empty.ready || undefined}>{empty.text}</p>
    })()}
    <div className="play-garden-scene" data-holding={holding || undefined}>
      {decorSlot(0)}{decorSlot(1)}
      <ol className="play-garden-plots" aria-label={`밭 ${open}칸`} data-count={open} data-cols={columns} style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>
        {order.map(index => {
          const plot = visible[index]
          const stage = plot ? plotStage(plot, playDays) : -1
          const ripe = stage >= RIPE_STAGE
          const stars = plot ? plotStars(plot) : 1
          const done = wateredToday(plot, day)
          const ready = !plot && !!picked && balance >= seedOf(picked).price
          const hybrid = plot?.hue ? flowerOf(plot.hue) : null
          const name = plot ? (hybrid ? `새 색 꽃 ${hybrid.flower}` : seedOf(plot.seed).flower) : ''
          const pair = plot ? pairs.find(item => item.a === index || item.b === index) : undefined
          const room = !plot ? pairs.find(item => item.target === index) : undefined
          const fresh = grew && index >= grew.from
          const quiet = !plot && !room && index !== leadEmpty
          const label = plot
            ? ripe
              ? `${index + 1}번 밭 ${name}${hybrid ? '' : ` 별 ${stars}개로`} 다 자랐어요${pair ? ` — 옆 ${wa(seedOf(garden.plots[pair.a === index ? pair.b : pair.a]!.seed).flower)} 짝이라 다음 논 날 새 색 꽃이 돋아요` : ''} — 눌러서 영어 이름 듣고 거두기`
              : `${index + 1}번 밭 ${name} ${GARDEN_STAGES[stage]}${hybrid ? '' : ` 별 ${stars}개`} — 논 날 ${daysToNext(plot, playDays)}일 더 지나면 자라요`
            : room ? `${index + 1}번 빈 밭 — 새 색 꽃 새싹이 돋을 자리예요${ready && picked ? `. ${seedOf(picked).name} 심기` : ''}`
              : ready && picked ? `${index + 1}번 빈 밭에 ${seedOf(picked).name} 심기` : `${index + 1}번 빈 밭 — ${emptyPlotHint(balance, picked).text}`
          return <li key={index} className="play-garden-plot" data-plot={index} data-watered={(plot && !ripe && done) || undefined} data-ripe={ripe || undefined} data-empty={!plot || undefined} data-ready={ready || undefined}
            data-quiet={quiet || undefined} data-hybrid={plot?.hue || undefined} data-pair={pair ? true : undefined} data-new={fresh || undefined}>
            <button type="button" className="play-garden-plot-art" ref={node => { plotRefs.current[index] = node }} onClick={() => tapPlot(index)} aria-label={label}
              data-sprout={(sprouted?.plot === index || born.includes(index)) || undefined} key={sprouted?.plot === index ? `s${sprouted.n}` : born.includes(index) ? 'b' : 's'}>
              <span className="play-garden-soil" aria-hidden="true"><i /><i /><i /></span>
              {!plot && !quiet && <span className="play-garden-sign" aria-hidden="true">
                <span className="play-garden-sign-board" data-room={room ? true : undefined}>
                  {room
                    ? <><FlowerMark flower={room.hybrid} size={30} /><b>?</b></>
                    : ready && picked
                      ? <FlowerMark flower={picked} size={32} />
                      : affordable.length
                        ? affordable.slice(-3).map(seed => <FlowerMark key={seed.id} flower={seed.id} size={24} />)
                        : <><CoinMark size={16} /><b>{Math.max(0, CHEAPEST_SEED - balance)}</b></>}
                </span>
              </span>}
              {plot && <PlantArt seed={plot.seed} stage={stage} hue={hybrid?.color} />}
              {plot && !ripe && <small className="play-garden-stage break-keep" aria-hidden="true">{GARDEN_STAGES[stage]}</small>}
              {plot && !hybrid && <span className="play-garden-plot-stars" aria-hidden="true"><Stars n={stars} /></span>}
              {hybrid && <span className="play-garden-hue break-keep" aria-hidden="true"><i style={{ background: hybrid.color }} />새 색</span>}
              {pair && <span className="play-garden-pair break-keep" aria-hidden="true"><PairMark />짝</span>}
              {plot && !ripe && done && <span className="play-garden-sparkle" aria-hidden="true"><i /><i /><i /><i /></span>}
              {watering?.plot === index && <span className="play-garden-watering" key={`w${watering.n}`} aria-hidden="true"><CanArt /><i /><i /><i /></span>}
              {popped?.plot === index && <span className="play-garden-pop" key={popped.n} aria-hidden="true"><FlowerMark flower={popped.flower} size={36} />
                <b>{hueOf(popped.flower) ? '도감 +1' : <><CoinMark size={14} />+{harvestCoins(popped.flower as SeedId, popped.stars)}</>}</b></span>}
            </button>
            {/* 아래 띠: 식물 그림 밖. 자라는 중이면 물 주기(아이콘 + 짧은 말 한 줄), 다 피면 거두기 안내, 빈 밭이면 심기 안내.
                조용한 빈 밭은 작은 「심기」 표시만(심을 수 있을 때) — 누르는 곳은 위 밭 그림 단추 하나다 */}
            <div className="play-garden-band">
              {plot && !ripe
                ? <button type="button" className="play-garden-water break-keep" onClick={() => waterPlot(index)} disabled={done}
                  aria-label={done ? `${index + 1}번 밭 오늘 물 줬어요` : `${index + 1}번 밭 ${name}에 물 주기`}>
                  {done ? <Check size={16} aria-hidden="true" /> : <Droplets size={16} aria-hidden="true" />}<span className="play-garden-water-label">{done ? '촉촉해요' : '물 주기'}</span>
                </button>
                : quiet
                  ? canPlant && <span className="play-garden-plant-cue" aria-hidden="true"><Plus size={14} />심기</span>
                  : <span className="play-garden-band-note break-keep" aria-hidden="true">{plot ? (pair ? '다음 논 날 새 색 꽃' : '눌러서 거두기') : room ? '새 색 꽃 자리' : ready ? '눌러서 심기' : '빈 밭'}</span>}
            </div>
          </li>
        })}
      </ol>
      {decorSlot(2)}{decorSlot(3)}
      {checking && <div className="play-garden-check" role="group" aria-labelledby="play-garden-check-title">
        <p id="play-garden-check-title" className="break-keep"><b>거두기 전에 들어 봐요</b> 이 꽃의 영어 이름을 듣고 맞는 그림을 골라요 <small>(연습이에요 — 틀려도 잃는 것 없어요)</small></p>
        <button ref={listenRef} type="button" className="play-garden-say play-garden-check-listen" lang="en" onClick={() => { speakEnglish(flowerOf(checking.answer).english); sfx('tap') }} aria-label={`영어 꽃 이름 ${flowerOf(checking.answer).english} 다시 듣기`}>
          <Volume2 size={20} aria-hidden="true" /><span>{flowerOf(checking.answer).english}</span>
        </button>
        <ul className="play-garden-check-choices">
          {checkChoices.map(id => {
            const wrong = checking.wrong.includes(id)
            return <li key={id}>
              <button type="button" onClick={() => choose(id)} aria-disabled={wrong || undefined} data-wrong={wrong || undefined} aria-label={wrong ? `${flowerOf(id).flower} 그림 — 다른 꽃이에요` : `${flowerOf(id).flower} 그림 고르기`}>
                <FlowerMark flower={id} size={64} />
                {wrong && <small className="break-keep" lang="en">{flowerOf(id).english}</small>}
              </button>
            </li>
          })}
        </ul>
        <p className="play-garden-check-note break-keep" role="status">{lastWrong ? `그건 ${flowerOf(lastWrong).flower}(${flowerOf(lastWrong).english})예요. 한 번 더 들어 봐요` : checkingPair ? '이 꽃은 옆 꽃과 짝이에요. 다음 논 날까지 두면 새 색 꽃이 돋아요' : ''}</p>
        <button type="button" className="play-garden-cancel" onClick={closeCheck}><X size={14} aria-hidden="true" /> 나중에 거두기</button>
      </div>}
    </div>
    {showDecor && (holding || decorBag.length > 0 || decorRow.some(Boolean)) && <div className="play-garden-decor">
      <p className="play-garden-hint break-keep" role="status">
        {holding ? <>{eul(decorName(holding))} 놓을 밭 둘레 칸을 눌러요 <button type="button" className="play-garden-cancel" onClick={() => setHolding(null)}><X size={14} aria-hidden="true" /> 그만 들기</button></> : decorBag.length > 0 ? '정원 꾸미기: 아이템을 골라 밭 둘레 풀밭에 놓아요' : '밭 둘레에 놓은 아이템을 누르면 다시 들어요'}
      </p>
      {decorBag.length > 0 && <ul className="play-garden-decor-bag" aria-label="정원 꾸미기 아이템">{decorBag.map(id => <li key={id}>
        <button type="button" aria-pressed={holding === id} onClick={() => { setHolding(holding === id ? null : id); sfx('tap') }} aria-label={`${decorName(id)} 들기`}><DecorArt id={id} /></button>
      </li>)}</ul>}
    </div>}
    <div className="play-garden-shop">
      <b className="break-keep">씨앗 가게</b>
      <p className="play-garden-shop-note break-keep">별 3 꽃(영어로 논 날 물 주기)은 씨앗값보다 더 벌어요. 별 1 꽃은 팔면 본전이에요.</p>
      <ul className="play-garden-seeds">{SEEDS.map(seed => {
        const canBuy = balance >= seed.price
        const days = seed.daysPerStage * RIPE_STAGE
        return <li key={seed.id} className="play-garden-seed-card" data-picked={picked === seed.id || undefined} data-poor={!canBuy || undefined}>
          <button type="button" className="play-garden-seed-pick" aria-pressed={picked === seed.id} disabled={!canBuy && picked !== seed.id} onClick={() => { setPicked(picked === seed.id ? null : seed.id); setPopped(null); sfx('tap') }}
            aria-label={canBuy ? `${seed.name} 금화 ${seed.price}개 — ${days}일 놀면 꽃이 펴요. 별 3 꽃이면 금화 ${seed.gain}개 이득` : `${seed.name} — 금화 ${seed.price - balance}개 더 모으면 살 수 있어요`}>
            <FlowerMark flower={seed.id} size={56} />
            <small className="break-keep">{seed.name}</small>
            <span className="play-garden-price"><CoinMark size={14} />{seed.price}</span>
            <span className="play-garden-seed-meta break-keep" aria-hidden="true"><b>{days}일</b><span><Star size={11} />3 +{seed.gain}</span></span>
          </button>
          <FlowerWord flower={seed.id} />
        </li>
      })}</ul>
    </div>
    <div className="play-garden-book">
      <b className="break-keep">꽃 도감 <em>{found}/{HYBRIDS.length}</em></b>
      <p className="play-garden-book-note break-keep">별 3 꽃 두 송이를 이웃 밭에 나란히 피우면, 다음 논 날 옆 빈 밭에 새 색 꽃 새싹이 돋아요. 짝마다 색이 정해져 있어요.</p>
      <ul className="play-garden-book-grid" aria-label="꽃 도감">
        {HYBRIDS.map(item => {
          const n = book[item.id]
          const [a, b] = item.parents
          if (n > 0) return <li key={item.id}>
            <button type="button" className="play-garden-book-cell" data-found="true" lang="en" onClick={() => { speakEnglish(item.english); sfx('tap') }} aria-label={`${item.flower} 영어로 ${item.english} 듣기 — ${n}송이 모았어요`}>
              <FlowerMark flower={item.id} size={56} />
              <span className="play-garden-book-en">{item.english}</span>
              <small className="break-keep" lang="ko">{item.flower} {n}송이</small>
              <Volume2 size={16} aria-hidden="true" />
            </button>
          </li>
          return <li key={item.id}>
            <div className="play-garden-book-cell" role="img" aria-label={`아직 못 만난 새 색 꽃 — ${wa(seedOf(a).flower)} ${seedOf(b).flower} 별 3 꽃을 이웃 밭에 피워요`}>
              <span className="play-garden-book-parents" aria-hidden="true"><FlowerMark flower={a} size={30} /><b>+</b><FlowerMark flower={b} size={30} /></span>
              <span className="play-garden-book-mix" lang="en" aria-hidden="true">{BASE_COLOR[a]} + {BASE_COLOR[b]} = ?</span>
              <small className="break-keep" aria-hidden="true">{seedOf(a).flower} + {seedOf(b).flower}</small>
            </div>
          </li>
        })}
      </ul>
    </div>
    <div className="play-garden-vase">
      <b className="break-keep">꽃병 <em>{garden.vase.length}송이</em></b>
      <div className="play-garden-vase-row">
        <div className="play-garden-jar" data-empty={garden.vase.length === 0 || undefined} aria-hidden="true">
          <span className="play-garden-bouquet">
            {garden.vase.slice(-9).map((id, index, list) => <span key={`${garden.vase.length - list.length + index}`} className="play-garden-stem"
              data-new={(popped && !hueOf(popped.flower) && index === list.length - 1) || undefined} style={{ ['--i' as string]: index - (list.length - 1) / 2 }}><FlowerMark flower={id} /></span>)}
          </span>
          <span className="play-garden-jar-body" />
        </div>
        {garden.vase.length === 0
          ? <p className="break-keep">아직 빈 꽃병이에요. 꽃이 다 피면 밭을 눌러 거두면 여기에 꽂혀요</p>
          : <ul>{SEEDS.filter(seed => counts[seed.id] > 0).map(seed => <li key={seed.id} className="break-keep"><FlowerMark flower={seed.id} /> {seed.flower} {counts[seed.id]} <Stars n={best[seed.id]} /><span className="sr-only">가장 좋은 꽃 별 {best[seed.id]}개</span><FlowerWord flower={seed.id} /></li>)}</ul>}
      </div>
    </div>
  </section>
}
