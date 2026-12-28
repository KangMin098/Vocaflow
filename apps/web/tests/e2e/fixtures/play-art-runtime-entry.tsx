// apps/web/tests/e2e/fixtures/play-art-runtime-entry.tsx
// Permanent read-only fixture: real client components, local accepted media, no server actions.
import { useCallback } from 'react'
import '../../../src/components/kids/papercut/paper-activity.css'
import '../../../src/components/kids/papercut/paper-today-flow.css'
import { createRoot } from 'react-dom/client'
import { BookActivity } from '../../../src/components/kids/activities/BookActivity'
import { PlayReadAloud } from '../../../src/components/kids/PlayReadAloud'
import type { KidsActivity, KidsWord } from '../../../src/components/kids/contracts'
import { KidsFigure } from '../../../src/components/kids/KidsFigure'
import { PapercutRoot } from '../../../src/components/kids/papercut/PapercutRoot'
import { PixiStage, type SceneContext } from '../../../src/components/kids/papercut/motion/PixiStage'
import { animalArt, animalRig, type ReviewedAnimal } from '../../../src/components/kids/papercut/motion/rig/animal-rig'
import { friendArt, friendOf, friendRig, type FriendName } from '../../../src/components/kids/papercut/motion/rig/friend-rig'
import { pipRig } from '../../../src/components/kids/papercut/motion/rig/pip-rig'
import { BODY_RIG, makeBodyKit } from '../../../src/components/kids/papercut/motion/body/parts'
import { AnimalWord } from '../../../src/components/kids/papercut/motion/animals/AnimalMoment'
import { RideWordScene, SnackWordScene, BeastWordScene } from '../../../src/components/kids/papercut/motion/thing/ThingMoment'
import type { RideWord, SnackWord, BeastWord } from '../../../src/components/kids/papercut/motion/thing/parts'
import { SymbolGrow } from '../../../src/components/kids/papercut/motion/symbol/SymbolMoment'
import { SYMBOLS, type SymbolIsland } from '../../../src/components/kids/papercut/motion/symbol/plan'
import { UnitFlag } from '../../../src/components/kids/papercut/motion/world/IslandOpening'
import reviewed from '../../../src/lib/play-content/reviewed-story-art.generated.json'
import { KIDS_COURSES, KIDS_UNITS } from '../../../src/app/kids/_data/catalog'
import { PaperHome } from '../../../src/components/kids/papercut/PaperHome'
import { PaperMap } from '../../../src/components/kids/papercut/PaperMap'
import { bookPageCovers, PaperComplete } from '../../../src/components/kids/papercut/PaperComplete'
import { PaperTodayReader } from '../../../src/components/kids/papercut/PaperTodayReader'
import { PaperTodayAsk, PaperTodayRetell } from '../../../src/components/kids/papercut/PaperTodayBookSteps'
import { PaperStoryMeet } from '../../../src/components/kids/papercut/PaperStoryMeet'
import { reviewedBookImage } from '../../../src/lib/play-content/reviewed-story-art'
import type { PlayIsland } from '../../../src/app/kids/_data/bundles'

declare global { interface Window { __playArtCheck: { ready: boolean; fallback: string | null; parts?: number }; __playArtCards: Record<string, {src:string;x:number;y:number;columns:number;rows:number}> } }
window.__playArtCheck = { ready: false, fallback: null }
const [kind, value = '', pageNo = '1'] = location.hash.slice(1).split('/')
const P = '/kids/papercut', noop = () => {}, ready = () => { window.__playArtCheck.ready = true }
const fallback = (reason: string) => { window.__playArtCheck.fallback = reason }
const pip = { pipSheet: `${P}/pip-sheet-walk.webp`, pipSit: `${P}/castle/pip-sit.webp`, pipCheer: `${P}/pip-pose-cheer.webp` }
const sky = `${P}/weather/sky-bg.webp`, field = `${P}/weather/field.webp`
const common = { reduced: true, onReady: ready, onEnd: noop }

function Rig({ name, animal = false }: { name: string; animal?: boolean }) {
  const build = useCallback(async (ctx: SceneContext) => {
    const url = name === 'pip' ? `${P}/body/body-atlas.webp` : animal ? animalArt(name as ReviewedAnimal) : friendArt(name as FriendName)
    await ctx.PIXI.Assets.load(url)
    const texture = ctx.PIXI.Assets.get(url)
    const view = name === 'pip' ? pipRig(ctx.PIXI, BODY_RIG, makeBodyKit(ctx.PIXI, texture).sprite, 550).view : animal ? animalRig(ctx.PIXI, name as ReviewedAnimal, texture, 600).view : friendRig(ctx.PIXI, name as FriendName, texture, 550).view
    const size = ctx.size(); view.position.set(size.w / 2, size.h - 90); ctx.root.addChild(view)
    window.__playArtCheck.parts = view.children.length
    return { urls: [url], tick: noop }
  }, [name, animal])
  return <PixiStage name={`reviewed-${name}`} build={build} reduced onDrawn={ready} onFallback={fallback} style={{ position: 'absolute', inset: 0 }} />
}

function Book() {
  const id = value || Object.keys(reviewed)[0]
  const story = (reviewed as Record<string, { text: string; src: string }[]>)[id]
  if (!story) throw Error('Unknown reviewed book')
  const pageIndex = Number(pageNo) - 1
  const activity = { id: 'readonly-book', kind: 'book', instruction: '', instructionAudio: '', pages: story.map((p, i) => ({ image: `/own-stories/${id}/immutable-${i}.webp`, imageAlt: p.text, audio: '', wordArt: false, words: [], hotspots: [], line: { text: p.text, cues: [] } })) } as Extract<KidsActivity, { kind: 'book' }>
  if(kind==='readaloud') return <PlayReadAloud activity={activity} canRead play={noop} stop={noop} onClose={noop} />
  return <BookActivity activity={activity} play={noop} onComplete={noop} onBookBegin={async readId => ({ readId, pageIndex })} />
}

function FigureGrid() {
  const all = window.__playArtCards
  const list = value.split(',')
  return <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', alignContent: 'center', gap: 12, height: '100%', padding: 30 }}>{list.map(word => {
    const picture = kind === 'pics' ? { src: `/kids/media/phonics-island/pics/${word}.webp`, x: 0, y: 0, columns: 1, rows: 1 } : all[word]
    const w = { word, ko: word, kind: 'shape', value: 'box', audio: '', picture } as KidsWord
    return <div key={word} data-art-word={word} style={{ display: 'grid', justifyItems: 'center' }}><KidsFigure word={w} quiz size={170} /><span>{word}</span></div>
  })}</div>
}

function Unit() {
  const n = Number(value)
  const friend = friendOf(n), f = friend ? { name: friend, atlas: friendArt(friend) } : undefined
  if (n < 6) return <SymbolGrow {...common} length="short" n={30} island={n as SymbolIsland} assets={{ atlas: `${P}/symbol/${SYMBOLS[n as SymbolIsland].name}-atlas.webp`, pip: `${P}/body/body-atlas.webp`, machine: `${P}/machine/machine-atlas.webp`, sky, field, friend: f }} />
  return <UnitFlag {...common} length="short" island={`${P}/map-island-6.webp`} flag={{ islandNo: 6, unitInLevel: 1, flags: [`${P}/flag-a.webp`, `${P}/flag-b.webp`, `${P}/flag-c.webp`], friend: f }} assets={{ bg: `${P}/world/sea-bg.webp`, waves: [`${P}/world/sea-wave-1.webp`, `${P}/world/sea-wave-2.webp`], clouds: [`${P}/map-cloud-a.webp`, `${P}/map-cloud-b.webp`, `${P}/map-cloud-c.webp`], boat: `${P}/map-boat.webp`, ...pip }} />
}

function App() {
  let content
  const first = Object.entries(reviewed)[0], cover = bookPageCovers(first[1].map((p,i)=>({image:`/own-stories/${first[0]}/immutable-${i}.webp`,line:{text:p.text}})),src=>src)[0]
  if (kind === 'book' || kind === 'readaloud') content = <Book />
  else if (kind === 'cards' || kind === 'pics') content = <FigureGrid />
  else if (kind === 'rig') content = <Rig name={value} />
  else if (kind === 'animal-rig') content = <Rig name={value} animal />
  else if (kind === 'animal') content = <AnimalWord {...common} animal={value as ReviewedAnimal} picture={`${P}/words/${value}.webp`} assets={{ atlas: `${P}/animals/animals-atlas.webp`, sky, field, ...pip }} />
  else if (kind === 'ride') content = <RideWordScene {...common} word={value as RideWord} assets={{ pip: `${P}/body/body-atlas.webp`, ride: `${P}/thing/ride-atlas.webp`, home: `${P}/home/home-atlas.webp`, sky, field }} />
  else if (kind === 'snack') content = <SnackWordScene {...common} word={value as SnackWord} assets={{ pip: `${P}/body/body-atlas.webp`, snack: `${P}/thing/snack-atlas.webp`, kitchen: `${P}/market/kitchen-bg.webp` }} />
  else if (kind === 'beast') content = <BeastWordScene {...common} word={value as BeastWord} assets={{ pip: `${P}/body/body-atlas.webp`, beast: `${P}/thing/beast-atlas.webp`, home: `${P}/home/home-atlas.webp`, sky, field }} />
  else if (kind === 'unit') content = <Unit />
  else if (kind === 'home') content = <PaperHome course={KIDS_COURSES[0]} cursor={1} complete={false} stars={1} startHref="#readonly" onBlocked={noop} todayBookCover={cover} onTodayBook={noop} onBooks={noop} onPlay={noop} onMe={noop} onMap={noop} onAdult={noop} shopOpen={false} onShop={null} play={noop} playingAudio={null} />
  else if (kind === 'map') {
    const islands = ['Sound','Letter','Phonics','Word','Sentence','Story'].map((title,i)=>({id:`island-${i+1}`,title,vLevel:0,levels:i===0?[{id:'level-1',title:'Sound',order:1,vLevel:0,unitIds:KIDS_UNITS.slice(0,3).map(u=>u.id)}]:[]})) as PlayIsland[]
    content = <PaperMap islands={islands} units={KIDS_UNITS} currentUnitId={KIDS_UNITS[1]?.id??null} completedUnitIds={[KIDS_UNITS[0].id]} openSeaBooks={0} courses={KIDS_COURSES} play={noop} startHref="#readonly" onClose={noop} />
  }
  else if (kind === 'complete') content = <PaperComplete course={KIDS_COURSES[0]} wordsToday={2} wordsNew={null} bookCover={cover} onHello={noop} onBook={noop} homeHref="#readonly" />
  else if (['today','choices','meet','retell'].includes(kind)) {
    const id=value||first[0], story=(reviewed as Record<string,{text:string;src:string}[]>)[id]
    const pages=story.map((p,i)=>({image:`/own-stories/${id}/immutable-${i}.webp`,imageAlt:p.text,text:p.text,audio:''}))
    if(kind==='today') content=<PaperTodayReader childId={null} book={{id,title:id,level:1,cover:pages[0].image,pages}} onFinish={noop} />
    else if(kind==='choices') content=<PaperTodayAsk question={{prompt:'Which scene?',promptAudio:'',answer:'',choices:pages.slice(0,3).map(p=>({image:p.image,imageAlt:p.imageAlt}))}} displayImage={image=>reviewedBookImage(pages,image)} index={0} total={1} picked={null} shown={null} speaking={false} onReplay={noop} onChoose={noop} />
    else if(kind==='meet') content=<PaperStoryMeet words={[{word:'picnic',gatePassed:true,abstract:true,bookCount:1,sound:null,picture:null,scenePage:0}]} pages={pages.map(p=>({...p,image:reviewedBookImage(pages,p.image)}))} play={noop} onDone={noop} />
    else content=<PaperTodayRetell book={{id,pages,retell:pages.slice(0,3).map(p=>({image:p.image,imageAlt:p.imageAlt,keywords:['picnic']}))}} steps={['order','say']} paper play={noop} onFinish={noop} />
  }
  else throw Error('Unknown runtime location')
  if(kind==='book') content=<main className="kids-world kids-course pc-course"><section className="kids-activity-stage">{content}</section></main>
  const stage = <PapercutRoot className={['today','choices','meet','retell'].includes(kind)?'pt-root':undefined} screen={kind==='home'?'home':kind==='map'?'map':kind==='complete'?'complete':'activity'}>{content}</PapercutRoot>
  return <div className="kids-root" data-fixture-only="no-db" data-art-location={kind}>{['today','choices','meet','retell'].includes(kind)?<section className="kids-today-book pt-flow">{stage}</section>:stage}</div>
}
createRoot(document.getElementById('root')!).render(<App />)
