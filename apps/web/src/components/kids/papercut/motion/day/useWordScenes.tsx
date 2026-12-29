// apps/web/src/components/kids/papercut/motion/day/useWordScenes.tsx
// 활동을 마친 뒤, 방금 다룬 낱말의 뜻을 3~5초 보여 주는 층(계획은 word-scenes.ts).
// 활동 화면을 치우기 전에 그 위에 띄우고, 이어지는 톱니문이 다 덮였을 때 걷는다 — 앞 장면 붙잡기(hold)와 겹치지 않는다.
// 꺼짐 · 계획에 없음 · 그림이 늦음 · 못 그림 → 곧바로 다음으로 간다. 아이의 길을 막지 않는다.
// 계획에 있던 장면은 나왔는지 · 왜 건너뛰었는지(늦음 · 그림 못 받음 · 틀림 · 이야기 날)를 kids_action 하나로 남긴다(29차 · 닫힌 열거형만).
'use client'
import { restCraft, restFor } from '../craft/craft-state'
import dynamic from 'next/dynamic'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { KidsCourse } from '@/components/kids/contracts'
import { useKidsAudio } from '@/components/kids/useKidsAudio'
import { track } from '@/lib/analytics/client'
import { reducedMotion } from '../../PapercutRoot'
import { moveArt } from '../life/move-art'
import type { SlotScene } from '../thing/ThingMoment'
import type { BeastSpec, PuppetSpec, RideSpec, WearSpec } from '../thing/parts'
import { useArrival } from './passage'
import { benchUrl, gameUrl, groundUrl, inkedUrl, wordPic, wordUrl } from '../world/ground'
import { measureVoice, voiceWindowNow } from '../voice-window'
import { planScenes, type PlannedScene, type ScenePlan } from './word-scenes'

const P = '/kids/papercut'
const PIP = { pipSheet: `${P}/pip-sheet-walk.webp`, pipSit: `${P}/castle/pip-sit.webp`, pipCheer: `${P}/pip-pose-cheer.webp` }
const WEATHER = { atlas: `${P}/weather/weather-atlas.webp`, sky: `${P}/weather/sky-bg.webp`, field: `${P}/weather/field.webp`, snowField: `${P}/weather/field-snow.webp`, ...PIP }
const MARKET = { atlas: `${P}/market/market-atlas.webp`, kitchen: `${P}/market/kitchen-bg.webp`, market: `${P}/market/market-bg.webp`, ...PIP }
const MACHINE = { atlas: `${P}/machine/machine-atlas.webp`, bg: `${P}/machine/machine-bg.webp`, ...PIP }
const ANIMAL = { atlas: `${P}/animals/animals-atlas.webp`, sky: WEATHER.sky, field: WEATHER.field, ...PIP }
const BODY = { atlas: `${P}/body/body-atlas.webp`, sky: WEATHER.sky, field: WEATHER.field, butterfly: `${P}/prop-butterfly.webp`, footprint: `${P}/prop-footprint.webp` }
const COLOR = { atlas: `${P}/color/color-atlas.webp`, bg: `${P}/color/color-bg.webp`, pip: BODY.atlas }
const FEEL = { pip: BODY.atlas, things: COLOR.atlas, sky: WEATHER.sky, field: WEATHER.field }, SIZE = { pip: BODY.atlas, things: COLOR.atlas, bg: COLOR.bg }
const FOOD = { pip: BODY.atlas, food: `${P}/home/food-atlas.webp`, kitchen: MARKET.kitchen }, HOME = { pip: BODY.atlas, home: `${P}/home/home-atlas.webp`, room: COLOR.bg, sky: WEATHER.sky, field: WEATHER.field }
const LIFE = `${P}/life/life-atlas.webp`, DO = { pip: BODY.atlas, life: LIFE, home: HOME.home, room: COLOR.bg, sky: WEATHER.sky, field: WEATHER.field }
const MOVE = { ...DO, machine: MACHINE.atlas, weather: WEATHER.atlas, meal: `${P}/thing/meal-atlas.webp`, ball: '/kids/care-ball.webp' }
const T = (n: string) => `${P}/thing/${n}-atlas.webp`, TUNE = { pip: BODY.atlas, tune: T('tune'), room: COLOR.bg }, WEAR = { pip: BODY.atlas, wear: T('wear'), room: COLOR.bg }, RIDE = { pip: BODY.atlas, ride: T('ride'), home: HOME.home, sky: WEATHER.sky, field: WEATHER.field }, SNACK = { pip: BODY.atlas, snack: T('snack'), kitchen: MARKET.kitchen }, BEAST = { pip: BODY.atlas, beast: T('beast'), home: HOME.home, sky: WEATHER.sky, field: WEATHER.field }, DOOR = { pip: BODY.atlas, door: T('door'), room: COLOR.bg }
const DESK = { atlas: `${P}/letters/letters-atlas.webp`, bg: `${P}/letters/desk-bg.webp`, ...PIP }
const load = {
  weather: () => import('../weather/WeatherMoment'), market: () => import('../market/MarketMoment'), machine: () => import('../machine/MachineMoment'), letters: () => import('../letters/LetterMoment'), animals: () => import('../animals/AnimalMoment'), body: () => import('../body/BodyMoment'), color: () => import('../color/ColorMoment'), state: () => import('../state/StateMoment'), home: () => import('../home/HomeMoment'), life: () => import('../life/LifeMoment'), thing: () => import('../thing/ThingMoment'),
}
const WeatherWord = dynamic(() => load.weather().then(m => m.WeatherWord), { ssr: false })
const OvenBake = dynamic(() => load.market().then(m => m.OvenBake), { ssr: false }), CountScale = dynamic(() => load.market().then(m => m.CountScale), { ssr: false }), MoreScale = dynamic(() => load.market().then(m => m.MoreScale), { ssr: false }), GiveWord = dynamic(() => load.market().then(m => m.GiveWord), { ssr: false }), InBasket = dynamic(() => load.market().then(m => m.InBasket), { ssr: false })
const AnimalWord = dynamic(() => load.animals().then(m => m.AnimalWord), { ssr: false })
const BodyWordScene = dynamic(() => load.body().then(m => m.BodyWordScene), { ssr: false })
const ColorWordScene = dynamic(() => load.color().then(m => m.ColorWordScene), { ssr: false })
const FeelWordScene = dynamic(() => load.state().then(m => m.FeelWordScene), { ssr: false }), SizeWordScene = dynamic(() => load.state().then(m => m.SizeWordScene), { ssr: false })
const FoodWordScene = dynamic(() => load.home().then(m => m.FoodWordScene), { ssr: false }), HomeWordScene = dynamic(() => load.home().then(m => m.HomeWordScene), { ssr: false }), NumberWordScene = dynamic(() => load.home().then(m => m.NumberWordScene), { ssr: false })
const MoveWordScene = dynamic(() => load.life().then(m => m.MoveWordScene), { ssr: false })
const DoWordScene = dynamic(() => load.life().then(m => m.DoWordScene), { ssr: false }), FamilyWordScene = dynamic(() => load.life().then(m => m.FamilyWordScene), { ssr: false })
const MEAL = { pip: BODY.atlas, meal: T('meal'), kitchen: MARKET.kitchen }
const MealWordScene = dynamic(() => load.thing().then(m => m.MealWordScene), { ssr: false })
const TuneWordScene = dynamic(() => load.thing().then(m => m.TuneWordScene), { ssr: false }), WearWordScene = dynamic(() => load.thing().then(m => m.WearWordScene), { ssr: false })
const RideWordScene = dynamic(() => load.thing().then(m => m.RideWordScene), { ssr: false }), SnackWordScene = dynamic(() => load.thing().then(m => m.SnackWordScene), { ssr: false }), BeastWordScene = dynamic(() => load.thing().then(m => m.BeastWordScene), { ssr: false }), DoorWordScene = dynamic(() => load.thing().then(m => m.DoorWordScene), { ssr: false })
const CraneWord = dynamic(() => load.machine().then(m => m.CraneWord), { ssr: false }), ItemMachine = dynamic(() => load.machine().then(m => m.ItemMachine), { ssr: false })
const SlotWordScene = dynamic(() => load.thing().then(m => m.SlotWordScene), { ssr: false })
const WordBuild = dynamic(() => load.letters().then(m => m.WordBuild), { ssr: false }), WordSwap = dynamic(() => load.letters().then(m => m.WordSwap), { ssr: false })

const PLACE = { pip: BODY.atlas, home: HOME.home, sky: WEATHER.sky, field: WEATHER.field }
type Slot = Extract<PlannedScene, { scene: 'slot' }>
/** 끼우는 틀의 무대 그림과 몸짓 */
export function slotScene(s: Slot): SlotScene | null {
  if (s.template === 'ride') return { template: 'ride', assets: RIDE, spec: s.spec as RideSpec }
  if (s.template === 'beast') return { template: 'beast', assets: BEAST, spec: s.spec as BeastSpec }
  if (s.template === 'wear') return { template: 'wear', assets: WEAR, spec: s.spec as WearSpec }
  if (s.template === 'snack') return { template: 'snack', assets: SNACK }
  if (s.template === 'puppet') return { template: 'puppet', assets: PLACE, spec: s.spec as PuppetSpec }
  return s.template === 'place' ? { template: 'place', assets: PLACE } : null
}
/** 그 틀이 받는 무대 그림. 부품 시트는 낱말 그림이 대신하므로 받지 않는다 */
const SLOT_ART: Readonly<Record<Slot['template'], string[]>> = {
  ride: [RIDE.pip, RIDE.home, RIDE.sky, RIDE.field], beast: [BEAST.pip, BEAST.home, BEAST.sky, BEAST.field], wear: [WEAR.pip, WEAR.room], snack: [SNACK.pip, SNACK.kitchen], place: Object.values(PLACE), puppet: Object.values(PLACE), item: [MACHINE.atlas, MACHINE.bg, ...Object.values(PIP)],
}

type Art = Readonly<Record<string, string>>
/** 부모가 준 낱말 그림을 새 그림체로(있는 낱말만) */
const newArt = (art: Art): Art => Object.fromEntries(Object.entries(art).map(([w, u]) => [w, wordUrl(w) ?? u]))
const kinArt = (art: Art) => ({ mom: art.mom, dad: art.dad, baby: art.baby, brother: art.brother, sister: art.sister })
/** 섬 2 의 글자 활동에는 그 섬의 친구(연필 고슴도치)가 곁에서 본다. 섬 1 에서는 아직 만나지 않았다 */
export const deskFor = (course: Pick<KidsCourse, 'unitId'>) => { const n = course.unitId?.startsWith('i2-') ? 'hedgehog' as const : course.unitId?.startsWith('i3-') ? 'frog' as const : null; return n ? { ...DESK, friend: { name: n, atlas: `${P}/friends/${n}-atlas.webp` } } : DESK }
/** 그 장면이 쓰는 코드 묶음과 그림(미리 받기) */
export function sceneAssets(s: PlannedScene, art: Art): { code: keyof typeof load; images: string[] } {
  const { code, images } = plainAssets(s.scene === 'slot' ? { ...s, picture: wordPic(s.word, s.picture) } as typeof s : s, newArt(art))
  // 뒤는 지금 걷는 섬의 것으로 바뀐다(world/ground). 데울 때도 같은 것을 데운다
  const fresh = (u: string) => gameUrl(inkedUrl(u))
  const room = s.scene !== 'color' && s.scene !== 'size'
  return { code, images: images.map(u => fresh(benchUrl(groundUrl(groundUrl(room ? groundUrl(u, 'room') : u, 'sky'), 'field')))) }
}
function plainAssets(s: PlannedScene, art: Art): { code: keyof typeof load; images: string[] } {
  const pip = Object.values(PIP), pic = (...w: string[]) => w.flatMap(x => (art[x] ? [art[x]] : []))
  if (s.scene === 'slot') return { code: s.template === 'item' ? 'machine' : 'thing', images: [...SLOT_ART[s.template], s.picture.src] }
  if (s.scene === 'weather') return { code: 'weather', images: [WEATHER.atlas, WEATHER.sky, WEATHER.field, ...(s.word === 'snow' ? [WEATHER.snowField] : []), ...pip, ...(['rain', 'snow', 'wind'].includes(s.word) ? [] : pic(s.word))] }
  if (s.scene === 'animal') return { code: 'animals', images: [ANIMAL.atlas, ANIMAL.sky, ANIMAL.field, ...pip, ...pic(s.word)] }
  if (s.scene === 'body') return { code: 'body', images: [BODY.atlas, BODY.sky, BODY.field, ...(s.word === 'eye' || s.word === 'head' ? [BODY.butterfly] : s.word === 'foot' ? [BODY.footprint] : []), ...(s.word === 'ear' ? pic('mouse') : [])] }
  if (s.scene === 'color') return { code: 'color', images: Object.values(COLOR) }
  if (s.scene === 'feel') return { code: 'state', images: Object.values(FEEL) }
  if (s.scene === 'size') return { code: 'state', images: Object.values(SIZE) }
  if (s.scene === 'food' || s.scene === 'number') return { code: 'home', images: Object.values(FOOD) }
  if (s.scene === 'home') return { code: 'home', images: [HOME.pip, HOME.home, ...(s.word !== 'tree' ? [HOME.room] : [HOME.sky, HOME.field])] }
  if (s.scene === 'do') return { code: 'life', images: [DO.pip, DO.life, ...(s.word === 'run' ? [DO.home, DO.sky, DO.field] : [DO.room])] }
  if (s.scene === 'move') return { code: 'life', images: moveArt(MOVE, s.word) }
  if (s.scene === 'family') return { code: 'life', images: [DO.pip, DO.life, DO.room, ...pic('mom', 'dad', 'baby', 'brother', ...(s.word === 'sister' ? ['sister'] : []))] }
  if (s.scene === 'ride') return { code: 'thing', images: Object.values(RIDE) }
  if (s.scene === 'snack') return { code: 'thing', images: Object.values(SNACK) }
  if (s.scene === 'beast') return { code: 'thing', images: Object.values(BEAST) }
  if (s.scene === 'meal') return { code: 'thing', images: Object.values(MEAL) }
  if (s.scene === 'tune') return { code: 'thing', images: Object.values(TUNE) }
  if (s.scene === 'wear') return { code: 'thing', images: Object.values(WEAR) }
  if (s.scene === 'door') return { code: 'thing', images: Object.values(DOOR) }
  if (s.scene === 'crane' || s.scene === 'item') return { code: 'machine', images: [MACHINE.atlas, MACHINE.bg, ...pip, ...(s.scene === 'item' ? pic(s.word) : [])] }
  if (s.scene === 'build' || s.scene === 'swap') return { code: 'letters', images: [DESK.atlas, DESK.bg, ...pip, ...(s.picture ? [s.picture.src] : pic(s.word)), ...(s.scene === 'swap' ? (s.from.picture ? [s.from.picture.src] : pic(s.from.word)) : [])] }
  return { code: 'market', images: [MARKET.atlas, s.scene === 'oven' ? MARKET.kitchen : MARKET.market, ...pip, ...(s.scene === 'oven' ? pic(s.word) : s.scene === 'count' ? pic('cup') : s.scene === 'give' ? pic('bread', 'cat') : pic('bread'))] }
}

/** 이보다 오래 준비가 안 되면 보여 주지 않고 넘어간다 */
export const SCENE_WAIT_MS = 2000
/** 코드와 그림이 다 준비돼 무대만 세우면 되는데 기기가 느린 때에는 이만큼 더 기다린다(길어야 3.5초. 그래도 안 되면 건너뛴다) */
export const SCENE_GRACE_MS = 1500
/** 앞 장면의 늦은 정리(PixiStage: 0.9초 뒤 · 늦어도 4초 안)가 같은 그림을 내릴 수 있어, 그 뒤에 한 번 더 데운다(남아 있으면 아무 일도 없다) */
const REWARM_MS = 5200
/** 지금 활동부터 가장 가까운 장면 자리 */
export const nextSceneAt = (plan: ScenePlan, from: number): number | null => { const at = [...plan.keys()].filter(i => i >= from); return at.length ? Math.min(...at) : null }
/** 무슨 일이 있어도 이만큼이면 넘어간다 */
export const SCENE_LIMIT_MS = 12_000
const SAY_LIMIT_MS = 4000
const REST_MS = 500, VOICE_REST_MS = 120

/** 데워진 뒤 이만큼 지나, 활동하는 동안 한가한 틈에 다음 장면을 세워 멈춰 둔다(앞 화면이 넘어가는 움직임과 겹치지 않게) */
export const SCENE_BUILD_AFTER_MS = 900
/** live = 거짓이면 보이지 않게 세워 둔 다음 장면 */
type Showing = { key: number; plan: PlannedScene; reduced: boolean; index: number; live: boolean }
/** 계획된 장면 하나의 결과. shown 말고는 건너뛴 까닭 */
export type SceneOutcome = 'shown' | 'late' | 'art' | 'wrong' | 'story'
export const SCENE_ACTION = { shown: 'scene_shown', late: 'scene_late', art: 'scene_art', wrong: 'scene_wrong', story: 'scene_story' } as const satisfies Record<SceneOutcome, string>
export type WordScenesHandle = {
  /** 이 활동 뒤의 장면을 띄우고, 다 보면(또는 띄울 것이 없으면) 풀린다. 장면은 clear 까지 화면에 남아 있다 */
  show: (activityIndex: number) => Promise<void>
  /** 첫 응답이 틀려 띄우지 않을 때 — 계획에 있었으면 「틀림」으로 남긴다 */
  skip: (activityIndex: number) => void
  /** 다음 화면이 덮였을 때 걷는다 */
  clear: () => void
  layer: ReactNode
}

/** enabled = 움직임이 켜짐. quiet = 이야기가 나오는 날(M5) — 계획은 세되 띄우지 않고 「이야기 날」로 남긴다 */
export function useWordScenes(course: KidsCourse, enabled: boolean, activityIndex: number, quiet = false): WordScenesHandle {
  const [art, setArt] = useState<Art | null>(null), [now, setNow] = useState<Showing | null>(null), [ready, setReady] = useState(false)
  const { play, stop } = useKidsAudio(SAY_LIMIT_MS)
  const built = useRef(-1), tried = useRef(new Set<number>()), [hot, setHot] = useState<number | null>(null)
  const done = useRef<(() => void) | null>(null), timers = useRef<ReturnType<typeof setTimeout>[]>([]), shown = useRef(false), key = useRef(0), failed = useRef(new Set<number>())
  useEffect(() => { if (!enabled) return; let live = true; void import('../../game-art/word-art.generated').then(m => { if (live) setArt(m.WORD_ART) }, () => undefined); return () => { live = false } }, [enabled])
  const plan = useMemo<ScenePlan>(() => (enabled && art ? planScenes(course, art) : new Map()), [art, course, enabled])
  // 다음 장면의 코드와 그림을 앞선 활동에서부터 데운다: 받아 두기만 하지 않고 바로 그릴 수 있게 풀어 둔다(Assets). 띄울 때 남는 일은 무대를 세우는 것뿐이다
  const at = nextSceneAt(plan, activityIndex), warm = useRef<number | null>(null)
  useEffect(() => {
    const next = at === null ? undefined : plan.get(at)
    if (at === null || !next || !art || quiet) return
    let live = true
    const { code, images } = sceneAssets(next, art)
    if (code === 'letters') { const desk = deskFor(course); if ('friend' in desk) images.push(desk.friend.atlas) }
    void measureVoice(next.audio) // 말이 나는 때를 미리 잰다
    const heat = () => Promise.all([load[code](), import('pixi.js').then(PIXI => PIXI.Assets.load(images))]).then(() => { failed.current.delete(at); if (live) { warm.current = at; setHot(at) } }, () => { failed.current.add(at) })
    void heat()
    const again = setTimeout(() => void heat(), REWARM_MS)
    return () => { live = false; clearTimeout(again) }
  }, [activityIndex, at, art, course, plan, quiet])
  // 그날의 뒤 장면도 이어서 받아 둔다(내려받기만 — 풀기와 세우기는 차례가 왔을 때)
  useEffect(() => {
    if (!art || quiet || hot === null) return
    for (const [i, s] of plan) if (i > hot) { const { code, images } = sceneAssets(s, art); void load[code]().catch(() => undefined); for (const src of images) { const img = new Image(); img.src = src } }
  }, [art, hot, plan, quiet])
  // 다음 장면을 미리 세운다. 느린 기기에서 늦던 것은 그림이 아니라 무대 세우기였다(×4 느리게: 2초를 넘겨 건너뛰었다). 한 장면에 한 번만
  useEffect(() => {
    const next = hot === null || hot !== at ? undefined : plan.get(hot)
    if (hot === null || !next || quiet || now || tried.current.has(hot)) return
    const t = setTimeout(() => { tried.current.add(hot); setNow(n => n ?? { key: ++key.current, plan: next, reduced: reducedMotion(), index: hot, live: false }) }, SCENE_BUILD_AFTER_MS)
    return () => clearTimeout(t)
  }, [at, hot, now, plan, quiet])
  const note = useCallback((index: number, outcome: SceneOutcome) => {
    const kind = course.activities[index]?.kind
    if (kind) track({ name: 'kids_action', props: { action: SCENE_ACTION[outcome], activity: kind } })
  }, [course])
  const settle = useCallback(() => { timers.current.forEach(clearTimeout); timers.current = []; const f = done.current; done.current = null; f?.() }, [])
  useEffect(() => () => settle(), [settle])
  const clear = useCallback(() => { stop(); built.current = -1; setNow(null); setReady(false); shown.current = false }, [stop])
  const show = useCallback((index: number) => new Promise<void>(res => {
    const next = plan.get(index)
    if (!next || done.current) { res(); return }
    if (quiet) { note(index, 'story'); res(); return }
    done.current = res; shown.current = false; setReady(false); tried.current.add(index)
    setNow(n => (n && n.index === index ? { ...n, live: true } : { key: ++key.current, plan: next, reduced: reducedMotion(), index, live: true }))
    if (built.current === index) { note(index, 'shown'); shown.current = true; setReady(true) }
    const giveUp = () => { if (!shown.current) { note(index, failed.current.has(index) ? 'art' : 'late'); setNow(null); settle() } }
    timers.current.push(setTimeout(() => { if (shown.current) return; if (warm.current === index) timers.current.push(setTimeout(giveUp, SCENE_GRACE_MS)); else giveUp() }, SCENE_WAIT_MS), setTimeout(settle, SCENE_LIMIT_MS))
  }), [note, plan, quiet, settle])
  const skip = useCallback((index: number) => { setNow(n => (n && !n.live && n.index === index ? null : n)); if (plan.has(index)) note(index, quiet ? 'story' : 'wrong') }, [note, plan, quiet])
  // 새 섬의 첫 수업이면 그 앞에 섬이 열리는 장면(day/passage.tsx)
  const arrival = useArrival(course, enabled, activityIndex, quiet)
  // 앱 틀 안의 fixed 는 화면이 아니라 그 틀에 붙을 수 있다(아이가 화면을 밀면 어긋난다). 보이는 화면에 맞춰 놓는다
  const frame = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const el = frame.current
    if (!now || !el) return
    const fit = () => { el.style.transform = ''; el.style.width = `${window.innerWidth}px`; el.style.height = `${window.innerHeight}px`; const r = el.getBoundingClientRect(); if (r.left || r.top) el.style.transform = `translate(${-r.left}px, ${-r.top}px)` }
    fit(); window.addEventListener('resize', fit); window.addEventListener('scroll', fit, true)
    return () => { window.removeEventListener('resize', fit); window.removeEventListener('scroll', fit, true) }
  }, [now])
  // 지은 모습이 뜻을 가리지 않게: 이 낱말의 장면 동안 든 것 · 겹치는 것을 내려놓는다
  useLayoutEffect(() => { const q = now?.plan; if (!enabled || !q) return; restCraft(restFor(q.scene, q.word, q.scene === 'slot' ? q.template : undefined)); return () => restCraft([]) }, [enabled, now])
  const p = now && art ? {
    reduced: now.reduced, hold: !now.live,
    onReady: () => { built.current = now.index; if (!now.live) return; if (!shown.current) note(now.index, 'shown'); shown.current = true; setReady(true) },
    // 미리 세우다 못 그렸으면 조용히 걷는다. 차례가 오면 처음부터 다시 한다
    onEnd: () => { if (now.live) timers.current.push(setTimeout(settle, REST_MS)); else { built.current = -1; setNow(null) } },
    // 뒤에 붙은 빈 소리는 기다리지 않는다. 소리가 없는 낱말은 글자와 몸짓만으로 곧바로 간다
    line: { text: now.plan.word, voice: () => voiceWindowNow(now.plan.audio), play: () => new Promise<void>(r => {
      const v = voiceWindowNow(now.plan.audio); if (v?.missing) { r(); return }
      setTimeout(r, SAY_LIMIT_MS); void play(v?.clip ?? now.plan.audio, { rate: 1, onEnd: () => r() }).then(() => { if (v) setTimeout(r, v.end * 1000 + VOICE_REST_MS) })
    }) },
  } : null
  const s = now?.plan, a = useMemo(() => newArt(art ?? {}), [art]), desk = useMemo(() => deskFor(course), [course]), family = useMemo(() => ({ pip: BODY.atlas, life: LIFE, room: COLOR.bg, kin: kinArt(a) }), [a])
  const slot = useMemo(() => (s?.scene === 'slot' ? slotScene(s) : null), [s])
  const layer = enabled && now && s && p ? (
    <div ref={frame} data-word-scene={now.live ? s.scene : undefined} data-word-next={now.live ? undefined : s.word} data-word={s.word} data-ready={ready ? '' : undefined} aria-hidden={now.live ? undefined : true} style={{ visibility: now.live ? undefined : 'hidden', position: 'fixed', left: 0, top: 0, width: '100%', height: '100%', zIndex: 55, opacity: ready ? 1 : 0, transition: now.reduced ? 'none' : 'opacity .2s', pointerEvents: ready ? 'auto' : 'none' }}>
      {/* .kids-course > div 를 가운데 모음 격자로 바꾸는 앱 규칙(play-screens.css)이 있어, 안쪽 틀을 자리로 못 박는다 — 안 그러면 장면 크기가 0 이 된다 */}
      <div style={{ position: 'absolute', inset: 0 }}>
      {s.scene === 'weather' && (s.word === 'rain' || s.word === 'snow' || s.word === 'wind' ? <WeatherWord key={now.key} assets={WEATHER} word={s.word} {...p} /> : <WeatherWord key={now.key} assets={WEATHER} word={s.word} picture={a[s.word]} {...p} />)}
      {s.scene === 'animal' && <AnimalWord key={now.key} assets={ANIMAL} animal={s.word} picture={a[s.word]} {...p} />}
      {s.scene === 'body' && <BodyWordScene key={now.key} assets={BODY} word={s.word} mouse={s.word === 'ear' ? a.mouse : undefined} {...p} />}
      {s.scene === 'color' && <ColorWordScene key={now.key} assets={COLOR} word={s.word} {...p} />}
      {s.scene === 'feel' && <FeelWordScene key={now.key} assets={FEEL} word={s.word} {...p} />}
      {s.scene === 'size' && <SizeWordScene key={now.key} assets={SIZE} word={s.word} {...p} />}
      {s.scene === 'food' && <FoodWordScene key={now.key} assets={FOOD} word={s.word} {...p} />}
      {s.scene === 'number' && <NumberWordScene key={now.key} assets={FOOD} word={s.word} {...p} />}
      {s.scene === 'home' && <HomeWordScene key={now.key} assets={HOME} word={s.word} {...p} />}
      {s.scene === 'do' && <DoWordScene key={now.key} assets={DO} word={s.word} {...p} />}
      {s.scene === 'move' && <MoveWordScene key={now.key} assets={MOVE} word={s.word} {...p} />}
      {s.scene === 'family' && <FamilyWordScene key={now.key} assets={family} word={s.word} {...p} />}
      {s.scene === 'ride' && <RideWordScene key={now.key} assets={RIDE} word={s.word} {...p} />}
      {s.scene === 'snack' && <SnackWordScene key={now.key} assets={SNACK} word={s.word} {...p} />}
      {s.scene === 'beast' && <BeastWordScene key={now.key} assets={BEAST} word={s.word} {...p} />}
      {s.scene === 'meal' && <MealWordScene key={now.key} assets={MEAL} word={s.word} {...p} />}
      {s.scene === 'tune' && <TuneWordScene key={now.key} assets={TUNE} word={s.word} {...p} />}
      {s.scene === 'wear' && <WearWordScene key={now.key} assets={WEAR} word={s.word} {...p} />}
      {s.scene === 'door' && <DoorWordScene key={now.key} assets={DOOR} {...p} />}
      {s.scene === 'slot' && (slot ? <SlotWordScene key={now.key} slot={slot} word={s.word} picture={wordPic(s.word, s.picture)} {...p} /> : <ItemMachine key={now.key} assets={MACHINE} item={wordPic(s.word, s.picture)} auto {...p} />)}
      {s.scene === 'crane' && <CraneWord key={now.key} assets={MACHINE} word={s.word} {...p} />}
      {s.scene === 'item' && <ItemMachine key={now.key} assets={MACHINE} item={a[s.word]} auto {...p} />}
      {s.scene === 'oven' && <OvenBake key={now.key} assets={MARKET} item={a[s.word]} auto {...p} />}
      {s.scene === 'count' && <CountScale key={now.key} assets={MARKET} item={a.cup} count={s.count} {...p} />}
      {s.scene === 'more' && <MoreScale key={now.key} assets={MARKET} item={a.bread} {...p} />}
      {s.scene === 'give' && <GiveWord key={now.key} assets={MARKET} item={a.bread} guest={a.cat} {...p} />}
      {s.scene === 'in' && <InBasket key={now.key} assets={MARKET} item={a.bread} {...p} />}
      {s.scene === 'build' && <WordBuild key={now.key} assets={desk} units={s.units} picture={s.picture ? wordPic(s.word, s.picture) : a[s.word]} {...p} />}
      {s.scene === 'swap' && <WordSwap key={now.key} assets={desk} from={{ units: s.from.units, picture: s.from.picture ? wordPic(s.from.word, s.from.picture) : a[s.from.word] }} to={{ units: s.units, picture: s.picture ? wordPic(s.word, s.picture) : a[s.word] }} {...p} />}
      </div>
    </div>
  ) : null
  return { show, skip, clear, layer: <>{arrival}{layer}</> }
}
