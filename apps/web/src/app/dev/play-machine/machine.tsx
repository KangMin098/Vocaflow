// apps/web/src/app/dev/play-machine/machine.tsx
'use client'
import { useEffect, useRef, useState } from 'react'

import { RoomGame } from '@/components/kids/papercut/motion/room/RoomGame'
import type { SpokenLine } from '@/components/kids/papercut/motion/castle/PaperMoment'
import { AnimalWord } from '@/components/kids/papercut/motion/animals/AnimalMoment'
import { ANIMALS, type AnimalName } from '@/components/kids/papercut/motion/animals/animals-scene'
import { BodyWordScene } from '@/components/kids/papercut/motion/body/BodyMoment'
import { BODY_WORDS, type BodyWord } from '@/components/kids/papercut/motion/body/body-scene'
import { ColorWordScene } from '@/components/kids/papercut/motion/color/ColorMoment'
import { MealWordScene, BeastWordScene, DoorWordScene, RideWordScene, SnackWordScene, TuneWordScene, WearWordScene } from '@/components/kids/papercut/motion/thing/ThingMoment'
import { MEALS, type MealWord, BEASTS, RIDES, TUNES, WEARS, isSnack, type BeastWord, type RideWord, type SnackWord, type TuneWord, type WearWord } from '@/components/kids/papercut/motion/thing/parts'
import { DoWordScene, FamilyWordScene } from '@/components/kids/papercut/motion/life/LifeMoment'
import { FoodWordScene, HomeWordScene, NumberWordScene } from '@/components/kids/papercut/motion/home/HomeMoment'
import { FeelWordScene, SizeWordScene } from '@/components/kids/papercut/motion/state/StateMoment'
import { COLOR_WORDS, type ColorWord } from '@/components/kids/papercut/motion/color/parts'
import { friendArt, friendOf } from '@/components/kids/papercut/motion/rig/friend-rig'
import { WordBuild, WordSwap } from '@/components/kids/papercut/motion/letters/LetterMoment'
import { CraneWord, GearTransition, ItemMachine, type GearTransitionRef } from '@/components/kids/papercut/motion/machine/MachineMoment'
import { CountScale, GiveWord, InBasket, MoreScale, OvenBake, type CountTo } from '@/components/kids/papercut/motion/market/MarketMoment'
import type { CoverKind } from '@/components/kids/papercut/motion/stage/covers'
import { BookPopup, SentenceTrain, WorldTransition, type WorldTransitionRef } from '@/components/kids/papercut/motion/stage/StageMoments'
import { SYMBOLS, type SymbolIsland } from '@/components/kids/papercut/motion/symbol/plan'
import { SymbolGrow } from '@/components/kids/papercut/motion/symbol/SymbolMoment'
import { WeatherWord } from '@/components/kids/papercut/motion/weather/WeatherMoment'
import { IslandOpening } from '@/components/kids/papercut/motion/world/IslandOpening'
import '@/components/kids/papercut/fonts/play-fonts.css'
import { voiceSrc } from '@/lib/play-content/voice'

const P = '/kids/papercut'
const PIP = { pipSheet: `${P}/pip-sheet-walk.webp`, pipSit: `${P}/castle/pip-sit.webp`, pipCheer: `${P}/pip-pose-cheer.webp` }
const MACHINE = { atlas: `${P}/machine/machine-atlas.webp`, bg: `${P}/machine/machine-bg.webp`, ...PIP }
const MARKET = { atlas: `${P}/market/market-atlas.webp`, kitchen: `${P}/market/kitchen-bg.webp`, market: `${P}/market/market-bg.webp`, ...PIP }
const WEATHER = { atlas: `${P}/weather/weather-atlas.webp`, sky: `${P}/weather/sky-bg.webp`, field: `${P}/weather/field.webp`, snowField: `${P}/weather/field-snow.webp`, ...PIP }
const ANIMAL = { atlas: `${P}/animals/animals-atlas.webp`, sky: WEATHER.sky, field: WEATHER.field, ...PIP }
const BODY = { atlas: `${P}/body/body-atlas.webp`, sky: WEATHER.sky, field: WEATHER.field, butterfly: `${P}/prop-butterfly.webp` }
const symbolArt = (i: SymbolIsland) => ({ atlas: `${P}/symbol/${SYMBOLS[i].name}-atlas.webp`, pip: BODY.atlas, machine: MACHINE.atlas, sky: WEATHER.sky, field: WEATHER.field, ...((name = friendOf(i)) => (name ? { friend: { name, atlas: friendArt(name) } } : {}))() })
const COLOR = { atlas: `${P}/color/color-atlas.webp`, bg: `${P}/color/color-bg.webp`, pip: BODY.atlas }
const FOOD = { pip: BODY.atlas, food: `${P}/home/food-atlas.webp`, kitchen: `${P}/market/kitchen-bg.webp` }, HOME = { pip: BODY.atlas, home: `${P}/home/home-atlas.webp`, room: COLOR.bg, sky: BODY.sky, field: BODY.field }
const DO = { pip: BODY.atlas, life: `${P}/life/life-atlas.webp`, home: HOME.home, room: COLOR.bg, sky: BODY.sky, field: BODY.field }, KIN = { pip: BODY.atlas, life: `${P}/life/life-atlas.webp`, room: COLOR.bg, kin: { mom: `${P}/words/mom.webp`, dad: `${P}/words/dad.webp`, baby: `${P}/words/baby.webp`, brother: `${P}/words/brother.webp`, sister: `${P}/words/sister.webp` } }
const TH = (n: string) => `${P}/thing/${n}-atlas.webp`, RIDE = { pip: BODY.atlas, ride: TH('ride'), home: HOME.home, sky: BODY.sky, field: BODY.field }, SNACK = { pip: BODY.atlas, snack: TH('snack'), kitchen: FOOD.kitchen }, BEAST = { pip: BODY.atlas, beast: TH('beast'), home: HOME.home, sky: BODY.sky, field: BODY.field }, DOOR = { pip: BODY.atlas, door: TH('door'), room: COLOR.bg }
const FEEL = { pip: BODY.atlas, things: COLOR.atlas, sky: BODY.sky, field: BODY.field }, SIZE = { pip: BODY.atlas, things: COLOR.atlas, bg: COLOR.bg }
const DESK = { atlas: `${P}/letters/letters-atlas.webp`, bg: `${P}/letters/desk-bg.webp`, ...PIP }
const COUNT = ['one', 'two', 'three', 'four', 'five'] as const
const SEA = { bg: `${P}/world/sea-bg.webp`, waves: [`${P}/world/sea-wave-1.webp`, `${P}/world/sea-wave-2.webp`] as const, clouds: [`${P}/map-cloud-a.webp`, `${P}/map-cloud-b.webp`, `${P}/map-cloud-c.webp`] as const, boat: `${P}/map-boat.webp`, ...PIP }
const STAGE = { atlas: `${P}/stage/stage-atlas.webp`, paper: `${P}/stage/paper.webp`, bg: `${P}/castle/castle-bg.webp`, ...PIP }
/** 검증된 녹음만 튼다. 파일이 없으면 소리 없이 글자만 남는다(합성하지 않는다) */
const clip = (text: string, src: string): SpokenLine => ({ text, play: () => new Promise<void>((done, fail) => { const a = new Audio(src); a.onended = () => done(); a.onerror = () => fail(new Error(text)); a.play().catch(fail) }) })
const word = (w: string) => clip(w, voiceSrc(`/kids/media/expansion/${w}.wav`))
const isl2 = (w: string) => clip(w, voiceSrc(`/kids/media/letter-island/words/${w}.wav`))
/** 그 낱말의 조각(한 글자가 한 소리인 낱말만)과 그림 */
const spell = (w: string) => ({ units: w.split(''), picture: w === 'map' ? '/kids/icons/map.webp' : `${P}/words/${w}.webp` })
const letterWord = (w: string) => clip(w, voiceSrc(`/kids/media/letter-island/words/${w}.wav`))
const HORSE = clip('I see a big horse.', '/kids/media/narr/b5f483d0-292d-4297-be6d-2c16bd661f02/p01s1-clear.wav')
type Kind = { id: 'meal'; word: MealWord } | { id: 'room' } | { id: 'tune'; word: TuneWord } | { id: 'wear'; word: WearWord } | { id: 'item'; word: string } | { id: 'crane'; word: 'up' | 'down' } | { id: 'island'; n: number } | { id: 'bake'; word: 'bread' | 'cake' } | { id: 'count'; n: CountTo } | { id: 'more' } | { id: 'give' } | { id: 'in' } | { id: 'sky'; word: 'sun' | 'moon' | 'star' | 'hot' | 'cold' } | { id: 'air'; word: 'rain' | 'snow' | 'wind' } | { id: 'build'; word: string } | { id: 'swap'; a: string; b: string } | { id: 'animal'; word: AnimalName } | { id: 'body'; word: BodyWord } | { id: 'symbol'; island: SymbolIsland; n: number } | { id: 'color'; word: ColorWord } | { id: 'feel'; word: 'happy' | 'sad' } | { id: 'size'; word: 'big' | 'small' } | { id: 'food'; word: 'egg' | 'milk' | 'water' | 'rice' } | { id: 'home'; word: 'bed' | 'tree' | 'sleep' } | { id: 'ride'; word: RideWord } | { id: 'snack'; word: SnackWord } | { id: 'beast'; word: BeastWord } | { id: 'door' } | { id: 'number'; word: 'six' | 'seven' | 'eight' | 'nine' | 'ten' } | { id: 'do'; word: 'run' | 'sit' | 'eat' } | { id: 'kin'; word: 'mom' | 'dad' | 'baby' | 'brother' | 'sister' | 'family' } | { id: 'train' } | { id: 'book'; way: 'open' | 'close' }

export function PlayMachineDev() {
  const [view, setView] = useState<{ key: number; kind: Kind }>({ key: 0, kind: { id: 'item', word: 'hat' } })
  const [hold, setHold] = useState(false), [busy, setBusy] = useState(false), [reduced, setReduced] = useState(false)
  const gears = useRef<GearTransitionRef>(null), world = useRef<WorldTransitionRef>(null), ready = useRef<() => void>(() => undefined)
  useEffect(() => { setReduced(new URLSearchParams(window.location.search).has('reduced') || window.matchMedia('(prefers-reduced-motion: reduce)').matches) }, [])
  const show = async (kind: Kind, via?: CoverKind) => {
    setBusy(true)
    const swap = async () => {
      const r = new Promise<void>(res => { ready.current = res })
      setHold(true); setView(v => ({ key: v.key + 1, kind }))
      await Promise.race([r, new Promise(res => setTimeout(res, 4000))])
    }
    await (via ? world.current?.run(via, swap) : gears.current?.run(swap))
    setHold(false); setBusy(false)
  }
  const k = view.kind, common = { reduced, hold, onReady: () => ready.current(), onEnd: () => undefined }
  const button = (label: string, kind: Kind, via?: CoverKind) => <button key={label} type="button" disabled={busy} onClick={() => void show(kind, via)}>{label}</button>
  return (
    <main style={{ position: 'fixed', inset: 0, display: 'flex', flexDirection: 'column', background: '#21364a' }}>
      <div style={{ position: 'relative', flex: 1, minHeight: 0 }}>
        {k.id === 'room' && <RoomGame key={view.key} seed={view.key} reduced={reduced} onReady={common.onReady} />}
        {k.id === 'item' && <ItemMachine key={view.key} assets={MACHINE} item={`${P}/words/${k.word}.webp`} line={word(k.word)} {...common} />}
        {k.id === 'crane' && <CraneWord key={view.key} assets={MACHINE} word={k.word} line={word(k.word)} {...common} />}
        {k.id === 'bake' && <OvenBake key={view.key} assets={MARKET} item={`${P}/words/${k.word}.webp`} line={word(k.word)} {...common} />}
        {k.id === 'count' && <CountScale key={view.key} assets={MARKET} item={`${P}/words/bread.webp`} count={k.n} line={word(COUNT[k.n - 1])} {...common} />}
        {/* more · give · in 은 아직 녹음이 없다 → 말 없이 그림만 */}
        {k.id === 'more' && <MoreScale key={view.key} assets={MARKET} item={`${P}/words/bread.webp`} {...common} />}
        {k.id === 'give' && <GiveWord key={view.key} assets={MARKET} item={`${P}/words/bread.webp`} guest={`${P}/words/cat.webp`} {...common} />}
        {k.id === 'in' && <InBasket key={view.key} assets={MARKET} item={`${P}/words/bread.webp`} {...common} />}
        {k.id === 'sky' && <WeatherWord key={view.key} assets={WEATHER} word={k.word} picture={`${P}/words/${k.word}.webp`} line={word(k.word)} {...common} />}
        {k.id === 'air' && <WeatherWord key={view.key} assets={WEATHER} word={k.word} line={k.word === 'rain' ? word('rain') : letterWord(k.word)} {...common} />}
        {k.id === 'build' && <WordBuild key={view.key} assets={DESK} {...spell(k.word)} line={k.word === 'map' ? letterWord('map') : word(k.word)} {...common} />}
        {k.id === 'swap' && <WordSwap key={view.key} assets={DESK} from={spell(k.a)} to={spell(k.b)} line={word(k.b)} {...common} />}
        {k.id === 'animal' && <AnimalWord key={view.key} assets={ANIMAL} animal={k.word} picture={`${P}/words/${k.word}.webp`} line={word(k.word)} {...common} />}
        {k.id === 'body' && <BodyWordScene key={view.key} assets={BODY} word={k.word} mouse={`${P}/words/mouse.webp`} line={word(k.word)} {...common} />}
        {k.id === 'symbol' && <SymbolGrow key={view.key} assets={symbolArt(k.island)} island={k.island} n={k.n} picture={`${P}/words/hat.webp`} line={word('hat')} {...common} />}
        {k.id === 'do' && <DoWordScene key={view.key} assets={DO} word={k.word} line={word(k.word)} {...common} />}
        {k.id === 'kin' && <FamilyWordScene key={view.key} assets={KIN} word={k.word} line={word(k.word)} {...common} />}
        {k.id === 'ride' && <RideWordScene key={view.key} assets={RIDE} word={k.word} line={isl2(k.word)} {...common} />}
        {k.id === 'snack' && <SnackWordScene key={view.key} assets={SNACK} word={k.word} line={isl2(k.word)} {...common} />}
        {k.id === 'beast' && <BeastWordScene key={view.key} assets={BEAST} word={k.word} line={isl2(k.word)} {...common} />}
        {k.id === 'meal' && <MealWordScene key={view.key} assets={{ pip: BODY.atlas, meal: TH('meal'), kitchen: MARKET.kitchen }} word={k.word} line={isl2(k.word)} {...common} />}
        {k.id === 'tune' && <TuneWordScene key={view.key} assets={{ pip: BODY.atlas, tune: TH('tune'), room: COLOR.bg }} word={k.word} line={isl2(k.word)} {...common} />}
        {k.id === 'wear' && <WearWordScene key={view.key} assets={{ pip: BODY.atlas, wear: TH('wear'), room: COLOR.bg }} word={k.word} line={isl2(k.word)} {...common} />}
        {k.id === 'door' && <DoorWordScene key={view.key} assets={DOOR} line={word('door')} {...common} />}
        {k.id === 'food' && <FoodWordScene key={view.key} assets={FOOD} word={k.word} line={word(k.word)} {...common} />}
        {k.id === 'number' && <NumberWordScene key={view.key} assets={FOOD} word={k.word} line={word(k.word)} {...common} />}
        {k.id === 'home' && <HomeWordScene key={view.key} assets={HOME} word={k.word} line={word(k.word)} {...common} />}
        {k.id === 'feel' && <FeelWordScene key={view.key} assets={FEEL} word={k.word} line={word(k.word)} {...common} />}
        {k.id === 'size' && <SizeWordScene key={view.key} assets={SIZE} word={k.word} line={word(k.word)} {...common} />}
        {k.id === 'color' && <ColorWordScene key={view.key} assets={COLOR} word={k.word} line={word(k.word)} {...common} />}
        {k.id === 'island' && <IslandOpening key={view.key} assets={SEA} island={`${P}/map-island-${k.n}.webp`} {...common} />}
        {k.id === 'train' && <SentenceTrain key={view.key} assets={STAGE} words={HORSE.text.split(' ')} line={HORSE} {...common} />}
        {k.id === 'book' && <BookPopup key={view.key} assets={STAGE} picture={`${P}/story/unit-fit-big-small/p1.webp`} way={k.way} {...common} />}
        <WorldTransition ref={world} art={STAGE} reduced={reduced} />
        <GearTransition ref={gears} atlas={MACHINE.atlas} reduced={reduced} />
      </div>
      <nav style={{ display: 'flex', gap: 8, padding: 8, justifyContent: 'center', flexWrap: 'wrap', font: '15px system-ui' }}>
        {['hat', 'cup', 'bag', 'cake'].map(w => button(w, { id: 'item', word: w }))}
        {button('up', { id: 'crane', word: 'up' })}{button('down', { id: 'crane', word: 'down' })}
        {(['bread', 'cake'] as const).map(w => button(`굽기 ${w}`, { id: 'bake', word: w }))}{([1, 2, 3, 4, 5] as const).map(n => button(COUNT[n - 1], { id: 'count', n }))}
        {button('more', { id: 'more' })}{button('give', { id: 'give' })}{button('in', { id: 'in' })}
        {(['sun', 'moon', 'star', 'hot', 'cold'] as const).map(w => button(w, { id: 'sky', word: w }))}{(['rain', 'snow', 'wind'] as const).map(w => button(w, { id: 'air', word: w }))}
        {['cat', 'map', 'dog', 'sun', 'bed'].map(w => button(w.split('').join('·'), { id: 'build', word: w }))}{button('cat → hat', { id: 'swap', a: 'cat', b: 'hat' })}
        {ANIMALS.map(w => button(`동물 ${w}`, { id: 'animal', word: w }))}
        {BODY_WORDS.map(w => button(`몸 ${w}`, { id: 'body', word: w }))}
        {([[1, 3], [1, 30], [2, 9], [2, 30], [3, 24], [4, 18], [4, 30], [5, 18], [5, 30]] as const).map(([i, n]) => button(`상징물 ${i}섬 ${n}조각`, { id: 'symbol', island: i, n }))}
        {(['run', 'sit', 'eat'] as const).map(w => button(`동작 ${w}`, { id: 'do', word: w }))}
        {(['mom', 'dad', 'baby', 'brother', 'sister', 'family'] as const).map(w => button(`가족 ${w}`, { id: 'kin', word: w }))}
        {(Object.keys(RIDES) as RideWord[]).map(w => button(`탈것 ${w}`, { id: 'ride', word: w }))}
        {['banana', 'carrot', 'apple', 'pizza', 'cookie', 'candy', 'meat', 'hamburger', 'grape', 'potato', 'doughnut'].filter(isSnack).map(w => button(`먹기 ${w}`, { id: 'snack', word: w }))}
        {(Object.keys(BEASTS) as BeastWord[]).map(w => button(`동물 ${w}`, { id: 'beast', word: w }))}
        {(Object.keys(MEALS) as MealWord[]).map(w => button(`담긴 것 ${w}`, { id: 'meal', word: w }))}
        {(Object.keys(TUNES) as TuneWord[]).map(w => button(`소리 ${w}`, { id: 'tune', word: w }))}
        {(Object.keys(WEARS) as WearWord[]).map(w => button(`입기 ${w}`, { id: 'wear', word: w }))}
        {button('방 꾸미기', { id: 'room' })}
        {button('문 door', { id: 'door' })}
        {(['egg', 'milk', 'water', 'rice'] as const).map(w => button(`먹을 것 ${w}`, { id: 'food', word: w }))}
        {(['six', 'seven', 'eight', 'nine', 'ten'] as const).map(w => button(`큰 수 ${w}`, { id: 'number', word: w }))}
        {(['bed', 'tree', 'sleep'] as const).map(w => button(`집·정원 ${w}`, { id: 'home', word: w }))}
        {(['happy', 'sad'] as const).map(w => button(`기분 ${w}`, { id: 'feel', word: w }))}
        {(['big', 'small'] as const).map(w => button(`크기 ${w}`, { id: 'size', word: w }))}
        {COLOR_WORDS.map(w => button(`색 ${w}`, { id: 'color', word: w }))}
        {[2, 3, 4, 5, 6].map(n => button(`섬 ${n}`, { id: 'island', n }))}
        {button('기차(굴림길)', { id: 'train' }, 'roll')}{button('책 펼침(접힘)', { id: 'book', way: 'open' }, 'fold')}{button('책 덮음(책장)', { id: 'book', way: 'close' }, 'page')}
      </nav>
    </main>
  )
}
