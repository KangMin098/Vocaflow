// apps/web/src/components/kids/PlayGarden.tsx
'use client'
// 정원 가꾸기: 금화로 씨앗을 사서 밭 6칸에 심는다. 심은 뒤 실제로 논 날만큼 4단계로 자란다(시들지 않는다).
// 다 자라면 거둬서 금화 일부를 돌려받고 꽃병에 꽃을 모은다(lib/play-content/garden.ts). 성장에 산입하지 않는다.
// 정원 꾸미기: 밭 양옆 둘레 칸 4개에 정원 아이템(place 'garden' — 깃발·울타리·연·트리·호박등)을 들어서 칸에 놓는다(떨어져 통통 튀는 모션).
import { useState } from 'react'
import { Droplets, Star, Volume2, X } from 'lucide-react'
import { daysToNext, emptyPlotHint, GARDEN_STAGES, gardenBag, gardenDecor, harvest, MAX_STARS, pickGardenDecor, placeGardenDecor, plant, plotStage, plotStars, PLOT_COUNT, RIPE_STAGE, SEEDS, seedOf, vaseBestStars, vaseCounts, water, wateredCount, wateredToday, type SeedId } from '@/lib/play-content/garden'
import { dayNumber } from '@/lib/play-content/pet-care'
import { DECORATIONS, decorationsFor, type DecorationId } from '@/lib/play-content/decorations'
import type { PlayGrowth } from '@/lib/play-content/growth'
import { sfx } from '@/lib/play-content/sfx'
import { CoinMark, DecorArt, useGarden, useGranted, useWallet } from './PlayCompanions'
import './play-garden.css'

/** 식물 그림(SVG) — 단계마다 줄기·잎·봉오리·꽃이 더해진다 */
function PlantArt({ seed, stage }: { seed: SeedId; stage: number }) {
  const color = seedOf(seed).color
  return <svg className="play-garden-plant" data-stage={stage} viewBox="0 0 60 80" aria-hidden="true" focusable="false">
    <ellipse cx="30" cy="74" rx="18" ry="4" fill="rgba(60,40,20,.25)" />
    {stage === 0 && <g className="play-garden-seed"><ellipse cx="30" cy="70" rx="6" ry="4" fill="#7a5532" /><path d="M30 66 q2 -4 4 -3" stroke="#5c8f3a" strokeWidth="2" fill="none" strokeLinecap="round" /></g>}
    {stage >= 1 && <g className="play-garden-sway">
      <path d={`M30 72 L30 ${stage === 1 ? 54 : stage === 2 ? 36 : 28}`} stroke="#4f8a34" strokeWidth="3" strokeLinecap="round" />
      <path d="M30 62 q-12 -2 -14 -10 q10 0 14 8z" fill="#6cae45" />
      <path d="M30 58 q12 -2 14 -10 q-10 0 -14 8z" fill="#5f9f3d" />
      {stage >= 2 && <path d="M30 48 q-10 -2 -11 -9 q8 1 11 7z" fill="#6cae45" />}
      {stage === 2 && <ellipse className="play-garden-bud" cx="30" cy="32" rx="5" ry="7" fill={color} stroke="#4f8a34" strokeWidth="1.5" />}
      {stage >= RIPE_STAGE && <g className="play-garden-bloom" style={{ transformOrigin: '30px 22px' }}>
        {[0, 60, 120, 180, 240, 300].map(angle => <ellipse key={angle} cx="30" cy="12" rx="5.5" ry="9" fill={color} stroke="rgba(0,0,0,.15)" strokeWidth="1" transform={`rotate(${angle} 30 22)`} />)}
        <circle cx="30" cy="22" r="5" fill="#f6d04d" stroke="#c99a1e" strokeWidth="1" />
      </g>}
    </g>}
  </svg>
}

const decorName = (id: DecorationId) => DECORATIONS.find(item => item.id === id)?.name ?? ''

function FlowerMark({ seed }: { seed: SeedId }) {
  const color = seedOf(seed).color
  return <svg className="play-garden-flower" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
    {[0, 72, 144, 216, 288].map(angle => <ellipse key={angle} cx="12" cy="6" rx="3.5" ry="5" fill={color} stroke="rgba(0,0,0,.18)" strokeWidth=".8" transform={`rotate(${angle} 12 12)`} />)}
    <circle cx="12" cy="12" r="3" fill="#f6d04d" />
  </svg>
}

/** 꽃 영어 이름 들려주기 — 브라우저 음성(en-US). 음성이 없는 기기에서는 글자로만 보인다. */
function speakEnglish(word: string) {
  try {
    const synth = window.speechSynthesis
    if (!synth) return
    synth.cancel()
    const say = new SpeechSynthesisUtterance(word)
    say.lang = 'en-US'; say.rate = 0.85
    synth.speak(say)
  } catch { /* 음성을 못 쓰는 기기는 조용히 넘어간다 */ }
}

/** 영어 이름 + 듣기 버튼(꽃과 영어 낱말을 잇는다) */
function FlowerWord({ seed }: { seed: SeedId }) {
  const info = seedOf(seed)
  return <button type="button" className="play-garden-say" lang="en" onClick={() => { speakEnglish(info.english); sfx('tap') }} aria-label={`${info.flower} 영어로 ${info.english} 듣기`}>
    <Volume2 size={14} aria-hidden="true" />{info.english}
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

export function PlayGarden({ growth, childId }: { growth: PlayGrowth; childId?: string }) {
  const [garden, save] = useGarden(childId)
  const wallet = useWallet(growth, childId)
  const [picked, setPicked] = useState<SeedId | null>(null)
  const [popped, setPopped] = useState<{ plot: number; n: number; seed: SeedId; stars: number } | null>(null)
  const [sprouted, setSprouted] = useState<{ plot: number; n: number } | null>(null)
  const [gifts] = useGranted(childId)
  const [events] = useGranted(childId, 'events')
  const [bought] = useGranted(childId, 'bought')
  const owned = decorationsFor('garden', growth, [...gifts, ...events, ...bought])
  const [holding, setHolding] = useState<DecorationId | null>(null)
  const [dropped, setDropped] = useState<{ slot: number; n: number } | null>(null)
  const [watering, setWatering] = useState<{ plot: number; n: number; scored: boolean } | null>(null)
  const [day] = useState(() => dayNumber(new Date()))
  if (!childId) return null
  const playedToday = (growth.skills.listen.today + growth.skills.speak.today + growth.skills.read.today + growth.skills.write.today) > 0
  const tally = wateredCount(garden, day)
  const playDays = growth.playDays ?? 0
  // 지갑이 아직 정원 지출을 빼지 않는다면 여기서 뺀다(중복 차감 방지는 지갑 연결 때 정리)
  const balance = wallet
  const counts = vaseCounts(garden)
  const best = vaseBestStars(garden)
  const waterPlot = (index: number) => {
    const next = water(garden, index, day, playedToday, playDays)
    if (next === garden) return
    save(next); sfx('water'); setPopped(null)
    setWatering(prev => ({ plot: index, n: (prev?.n ?? 0) + 1, scored: playedToday }))
  }
  const tapPlot = (index: number) => {
    const plot = garden.plots[index]
    if (plot) {
      if (plotStage(plot, playDays) < RIPE_STAGE) { sfx('rustle'); return }
      save(harvest(garden, index, playDays)); setWatering(null)
      setPopped(prev => ({ plot: index, n: (prev?.n ?? 0) + 1, seed: plot.seed, stars: plotStars(plot) })); sfx('coin')
      return
    }
    if (!picked || balance < seedOf(picked).price) return
    save(plant(garden, index, picked, playDays, balance))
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
    return <button type="button" className="play-garden-decor-slot" data-side={slot < 2 ? 'left' : 'right'} onClick={() => tapDecor(slot)} data-dropped={(dropped?.slot === slot) || undefined} key={`d${slot}-${dropped?.slot === slot ? dropped.n : 0}`}
      data-filled={id ? true : undefined} aria-label={id ? `정원 꾸미기 ${slot + 1}번 칸 ${decorName(id)} — 눌러서 들기` : holding ? `정원 꾸미기 ${slot + 1}번 칸에 ${decorName(holding)} 놓기` : `정원 꾸미기 ${slot + 1}번 빈칸`}>
      {id && <DecorArt id={id} />}
    </button>
  }
  return <section className="play-garden" aria-labelledby="play-garden-title">
    <h3 id="play-garden-title" className="break-keep">나의 정원 <span className="play-garden-coins"><CoinMark size={16} />{balance}</span></h3>
    <p className="play-garden-rhythm break-keep" data-done={(tally.planted > 0 && tally.watered === tally.planted) || undefined}>
      <Droplets size={16} aria-hidden="true" /> 오늘 물 준 밭 {tally.watered}/{PLOT_COUNT}
      <small>{tally.planted === 0 ? '씨앗을 심으면 물을 줄 수 있어요' : tally.watered === tally.planted ? '오늘 물은 넉넉해요. 내일 또 만나요' : playedToday ? '영어로 논 날 물을 주면 꽃 별이 늘어요' : '물은 언제 줘도 괜찮아요. 거른 날도 꽃은 그대로예요'}</small>
    </p>
    <p className="play-garden-hint break-keep" role="status">
      {watering ? (watering.scored ? '물을 줬어요. 오늘 영어로 놀아서 꽃 별 점수가 올랐어요' : '물을 줬어요. 영어로 논 날 주면 꽃 별 점수가 올라요') : popped ? `${seedOf(popped.seed).flower}을(를) 별 ${popped.stars}개로 거뒀어요. 금화 ${seedOf(popped.seed).refund}개를 돌려받았어요` : picked ? `${seedOf(picked).name}을(를) 심을 빈 밭을 눌러요` : '씨앗을 골라 심으면, 영어로 논 날마다 쑥쑥 자라요. 시들지 않아요'}
    </p>
    {garden.plots.some(plot => !plot) && (() => {
      const hint = emptyPlotHint(balance, picked)
      return <p className="play-garden-field-hint break-keep" data-ready={hint.ready || undefined}>{hint.text}</p>
    })()}
    <div className="play-garden-scene" data-holding={holding || undefined}>
      {decorSlot(0)}{decorSlot(1)}
      <ol className="play-garden-plots" aria-label="밭 6칸">
        {garden.plots.map((plot, index) => {
          const stage = plot ? plotStage(plot, playDays) : -1
          const ripe = stage >= RIPE_STAGE
          const stars = plot ? plotStars(plot) : 1
          const done = wateredToday(plot, day)
          const ready = !plot && !!picked && balance >= seedOf(picked).price
          const label = plot
            ? ripe ? `${index + 1}번 밭 ${seedOf(plot.seed).flower} 별 ${stars}개로 다 자랐어요 — 눌러서 거두기` : `${index + 1}번 밭 ${seedOf(plot.seed).flower} ${GARDEN_STAGES[stage]} 별 ${stars}개 — 논 날 ${daysToNext(plot, playDays)}일 더 지나면 자라요`
            : ready && picked ? `${index + 1}번 빈 밭에 ${seedOf(picked).name} 심기` : `${index + 1}번 빈 밭 — ${emptyPlotHint(balance, picked).text}`
          return <li key={index} className="play-garden-plot" data-watered={(plot && !ripe && done) || undefined}>
            <button type="button" onClick={() => tapPlot(index)} aria-label={label} data-ripe={ripe || undefined} data-empty={!plot || undefined} data-ready={ready || undefined}
              data-sprout={(sprouted?.plot === index) || undefined} key={sprouted?.plot === index ? `s${sprouted.n}` : 's'}>
              <span className="play-garden-soil" aria-hidden="true"><i /><i /><i /></span>
              {plot && <PlantArt seed={plot.seed} stage={stage} />}
              {plot && !ripe && <small className="play-garden-stage break-keep" aria-hidden="true">{GARDEN_STAGES[stage]}</small>}
              {plot && <span className="play-garden-plot-stars" aria-hidden="true"><Stars n={stars} /></span>}
              {plot && !ripe && done && <span className="play-garden-sparkle" aria-hidden="true"><i /><i /><i /><i /></span>}
              {watering?.plot === index && <span className="play-garden-watering" key={`w${watering.n}`} aria-hidden="true"><CanArt /><i /><i /><i /></span>}
              {popped?.plot === index && <span className="play-garden-pop" key={popped.n} aria-hidden="true"><FlowerMark seed={popped.seed} /><b><CoinMark size={14} />+{seedOf(popped.seed).refund}</b></span>}
            </button>
            {plot && !ripe && <button type="button" className="play-garden-water break-keep" onClick={() => waterPlot(index)} disabled={done}
              aria-label={done ? `${index + 1}번 밭 오늘 물 줬어요` : `${index + 1}번 밭 ${seedOf(plot.seed).flower}에 물 주기`}>
              <Droplets size={16} aria-hidden="true" />{done ? '촉촉해요' : '물 주기'}
            </button>}
          </li>
        })}
      </ol>
      {decorSlot(2)}{decorSlot(3)}
    </div>
    {showDecor && (holding || decorBag.length > 0 || decorRow.some(Boolean)) && <div className="play-garden-decor">
      <p className="play-garden-hint break-keep" role="status">
        {holding ? <>{decorName(holding)}을(를) 놓을 밭 둘레 칸을 눌러요 <button type="button" className="play-garden-cancel" onClick={() => setHolding(null)}><X size={14} aria-hidden="true" /> 그만 들기</button></> : decorBag.length > 0 ? '정원 꾸미기: 아이템을 골라 밭 둘레 칸에 놓아요' : '밭 둘레에 놓은 아이템을 누르면 다시 들어요'}
      </p>
      {decorBag.length > 0 && <ul className="play-garden-decor-bag" aria-label="정원 꾸미기 아이템">{decorBag.map(id => <li key={id}>
        <button type="button" aria-pressed={holding === id} onClick={() => { setHolding(holding === id ? null : id); sfx('tap') }} aria-label={`${decorName(id)} 들기`}><DecorArt id={id} /></button>
      </li>)}</ul>}
    </div>}
    <div className="play-garden-shop">
      <b className="break-keep">씨앗 가게</b>
      <ul className="play-garden-seeds">{SEEDS.map(seed => {
        const affordable = balance >= seed.price
        return <li key={seed.id} className="play-garden-seed-card" data-picked={picked === seed.id || undefined} data-poor={!affordable || undefined}>
          <button type="button" className="play-garden-seed-pick" aria-pressed={picked === seed.id} disabled={!affordable && picked !== seed.id} onClick={() => { setPicked(picked === seed.id ? null : seed.id); setPopped(null); sfx('tap') }}
            aria-label={affordable ? `${seed.name} 금화 ${seed.price}개 — ${seed.daysPerStage * RIPE_STAGE}일 놀면 꽃이 펴요` : `${seed.name} — 금화 ${seed.price - balance}개 더 모으면 살 수 있어요`}>
            <FlowerMark seed={seed.id} />
            <small className="break-keep">{seed.name}</small>
            <span className="play-garden-price"><CoinMark size={14} />{seed.price}</span>
          </button>
          <FlowerWord seed={seed.id} />
        </li>
      })}</ul>
    </div>
    <div className="play-garden-vase">
      <b className="break-keep">꽃병 <em>{garden.vase.length}송이</em></b>
      <div className="play-garden-vase-row">
        <div className="play-garden-jar" data-empty={garden.vase.length === 0 || undefined} aria-hidden="true">
          <span className="play-garden-bouquet">
            {garden.vase.slice(-9).map((id, index, list) => <span key={`${garden.vase.length - list.length + index}`} className="play-garden-stem"
              data-new={(popped && index === list.length - 1) || undefined} style={{ ['--i' as string]: index - (list.length - 1) / 2 }}><FlowerMark seed={id} /></span>)}
          </span>
          <span className="play-garden-jar-body" />
        </div>
        {garden.vase.length === 0
          ? <p className="break-keep">아직 빈 꽃병이에요. 꽃이 다 피면 밭을 눌러 거두면 여기에 꽂혀요</p>
          : <ul>{SEEDS.filter(seed => counts[seed.id] > 0).map(seed => <li key={seed.id} className="break-keep"><FlowerMark seed={seed.id} /> {seed.flower} {counts[seed.id]} <Stars n={best[seed.id]} /><span className="sr-only">가장 좋은 꽃 별 {best[seed.id]}개</span><FlowerWord seed={seed.id} /></li>)}</ul>}
      </div>
    </div>
  </section>
}
