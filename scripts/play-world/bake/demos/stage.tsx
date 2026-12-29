import React from 'react'
import { createRoot } from 'react-dom/client'
import * as L from '@/components/kids/papercut/motion/life/LifeMoment'
import * as T from '@/components/kids/papercut/motion/thing/ThingMoment'
import * as S from '@/components/kids/papercut/motion/state/StateMoment'
import * as H from '@/components/kids/papercut/motion/home/HomeMoment'
import * as W from '@/components/kids/papercut/motion/weather/WeatherMoment'
import * as K from '@/components/kids/papercut/motion/market/MarketMoment'
import * as M from '@/components/kids/papercut/motion/machine/MachineMoment'
import * as An from '@/components/kids/papercut/motion/animals/AnimalMoment'
import * as Le from '@/components/kids/papercut/motion/letters/LetterMoment'
import * as B from '@/components/kids/papercut/motion/body/BodyMoment'
import { setGrowth } from '@/components/kids/papercut/motion/grow/growth'
import { groupOf } from '@/components/kids/papercut/motion/grow/cast'
import reg from '@/components/kids/papercut/motion/registry.json'
import { slotScene } from '@/components/kids/papercut/motion/day/useWordScenes'
import { wordPic, wordUrl } from '@/components/kids/papercut/motion/world/ground'
import '@/components/kids/papercut/motion/castle/gate-bridge.css'
const q = new URLSearchParams(location.search), w = q.get('w')!, k = q.get('k')!, P = '/kids/papercut', g = +(q.get('g') ?? 4); { const who = q.get('who') as any; setGrowth({ islandsDone: g, levelsDone: g * 5, picks: who ? { [groupOf(who)]: who } : {} }) }
(window as any).__pics = {}
const at = (n: string) => `${P}/${n}/${n}-atlas.webp`, th = (n: string) => `${P}/thing/${n}-atlas.webp`
const A: any = { atlas: k === 'weather' ? at('weather') : k === 'crane' ? at('machine') : k === 'give' ? at('market') : k === 'animal' ? at('animals') : k === 'build' ? at('letters') : at('body'), bg: k === 'build' ? `${P}/letters/desk-bg.webp` : k === 'crane' ? `${P}/machine/machine-bg.webp` : `${P}/color/color-bg.webp`, pip: at('body'), life: at('life'), home: at('home'), room: `${P}/color/color-bg.webp`, sky: `${P}/weather/sky-bg.webp`, field: `${P}/weather/field.webp`, snowField: `${P}/weather/field-snow.webp`, kitchen: `${P}/market/kitchen-bg.webp`, market: `${P}/market/market-bg.webp`, machine: at('machine'), weather: at('weather'), meal: th('meal'), ball: '/kids/care-ball.webp', tune: th('tune'), wear: th('wear'), ride: th('ride'), snack: th('snack'), beast: th('beast'), food: `${P}/home/food-atlas.webp`, things: at('color'), butterfly: `${P}/prop-butterfly.webp`, footprint: `${P}/prop-footprint.webp`, pipSheet: `${P}/pip-sheet-walk.webp`, pipSit: `${P}/castle/pip-sit.webp`, pipCheer: `${P}/pip-pose-cheer.webp` }
const C: any = { animal: An.AnimalWord, build: Le.WordBuild, do: L.DoWordScene, move: L.MoveWordScene, wear: T.WearWordScene, tune: T.TuneWordScene, ride: T.RideWordScene, snack: T.SnackWordScene, beast: T.BeastWordScene, meal: T.MealWordScene, feel: S.FeelWordScene, size: S.SizeWordScene, food: H.FoodWordScene, homeword: H.HomeWordScene, weather: W.WeatherWord, give: K.GiveWord, crane: M.CraneWord, body: B.BodyWordScene, slot: T.SlotWordScene }[k]
const E: any = k === 'slot' ? (reg as any).entries.find((e: any) => e.scene === 'slot' && e.word === w) : null, X = E ? { slot: slotScene({ scene: 'slot', template: E.template, spec: E.spec, word: w } as any), picture: typeof E.picture === 'string' ? (E.picture === 'word' ? { src: (window as any).__pics[w] ?? `${P}/words/sun.webp` } : { src: E.picture }) : E.picture } : {}
;(window as any).__pics ??= {}
createRoot(document.getElementById('root')!).render(<div style={{ position: 'fixed', inset: 0 }}><C assets={A} word={w} picture={wordUrl(w) ?? `${P}/words/sun.webp`} item={wordUrl(w) ?? wordUrl('bread')!} animal={w} units={[...w]} guest={wordUrl('cat')!} {...(X.picture ? { ...X, picture: wordPic(w, X.picture) } : X)} line={{ text: w, play: () => Promise.resolve() }} onReady={() => { (window as any).__ready = 1 }} onEnd={() => { (window as any).__end = 1 }} /></div>)
