// apps/web/src/lib/play-content/island-one.ts
import { KIDS_COURSES, KIDS_UNITS } from '@/app/kids/_data/catalog'
import { KIDS_UNIT_QUIZZES } from '@/app/kids/_data/quiz-catalog'
import type { KidsActivity, KidsWord } from '@/components/kids/contracts'
import { activityWords } from '@/components/kids/contracts'
import { appendFactoryUnit, assemblePlayUnit, type FactoryManifest, type PlayUnitSpec } from '@/lib/play-factory/model'
import { EXPANSION_MEDIA as M, PLAY_WORDS, transferWord } from './words'

/** Deliberately authored contrasts; review units revisit the previous five themes. */
export const ISLAND_ONE_THEMES = [
  ['my-room','내 방에서','bag bed box door book cup'],['first-picnic','소풍 되짚기','moon red one dog bag cup'],
  ['body-friends','내 몸 친구','hand foot ear eye head mouth'],['my-family','우리 가족','mom dad brother sister baby family'],
  ['breakfast','아침 식탁','bread rice milk water egg cake'],['move-together','같이 움직여','run sit eat sleep up down'],
  ['big-small','크고 작은 세상','big small tree mouse horse car'],['everyday-review','하루 되짚기','hand mom bread run big small'],
  ['dress-up','외출 준비','hat shoe bag hair head foot'],['animal-homes','동물의 집','horse mouse cat dog cow bird'],
  ['warm-cold','따뜻하고 시원해','hot cold sun rain milk water'],['feelings','마음 날씨','happy sad family baby mom dad'],
  ['garden-trip','정원 산책','tree bird yellow sun rain car'],['outside-review','바깥 되짚기','hat shoe horse cold happy tree'],
  ['hands-help','손으로 함께','hand arm box book cup door'],['feet-go','발로 출발','foot leg run sit up down'],
  ['look-listen','보고 들어요','eye ear mouth head hair hand'],['night-day','낮에서 밤으로','sun moon star sleep bed baby'],
  ['snack-party','간식 잔치','cake bread milk water egg happy'],['together-review','함께 되짚기','arm leg eye moon cake happy'],
  ['color-room','알록달록 내 방','red blue green yellow bed box'],['count-picnic','소풍에서 세기','one two three four cup bread'],
  ['family-trip','가족 나들이','family mom dad baby car tree'],['animal-sounds','동물 다시 듣기','bear bird horse mouse fish cow'],
  ['opposite-play','반대말 놀이','up down big small hot cold'],['island-review','소리 섬 되짚기','red two family horse cold happy'],
] as const

const base = (kind: KidsActivity['kind'], day: number, index: number) => ({ id: `draft-${day}-${index}`, instruction: '핍의 소리를 듣고 그림으로 함께해요.', instructionAudio: `${M}/guide-${kind}.wav` })
function dayPlan(words: KidsWord[], day: number): { objective: string; activities: KidsActivity[] } {
  const a = words[day % words.length], b = words[(day + 1) % words.length], c = words[(day + 2) % words.length]
  const choices = day % 2 ? [c,a,b] : [b,c,a]
  const book: KidsActivity = { ...base('book',day,6), kind:'book', ageBand:'kids', pages:[0,1,2].map(p => ({
    image: `${M}/book-stage.webp`, imageAlt: `${words[p*2].ko}와 ${words[p*2+1].ko} 그림 낱말`, wordArt:true,
    audio: `${M}/pair-${words[p*2].word}-${words[p*2+1].word}.wav`, words: words.slice(p*2,p*2+2),
    hotspots:[{wordIndex:0,x:25,y:50},{wordIndex:1,x:75,y:50}],
  })) }
  const listen: KidsActivity = { ...base('listen',day,2),kind:'listen',target:a,choices }
  const repeat: KidsActivity = { ...base('repeat',day,4),kind:'repeat',target:b }
  const chant: KidsActivity = { ...base('chant',day,5),kind:'chant',words:[a,b,c] }
  let activities: KidsActivity[]
  if (day === 0) activities = [{...base('picture-card',day,1),kind:'picture-card',words:[a,b,c]},listen,{...base('listen-find',day,3),kind:'listen-find',target:b,choices},repeat,chant,book]
  else if (day === 1) activities = [{...base('sound-compare',day,1),kind:'sound-compare',pair:[a,a]}, {...base('listen-move',day,2),kind:'listen-move',target:b,choices}, {...base('listen-order',day,3),kind:'listen-order',sequence:[b,a],choices},repeat,chant,book]
  else if (day === 2) activities = [{...base('picture-match',day,1),kind:'picture-match',sequence:[a,b,c],choices},{...base('word-find',day,2),kind:'word-find',target:c,choices},{...base('word-bingo',day,3),kind:'word-bingo',sequence:[b,a,c],choices},repeat,chant,book]
  else if (day === 3) activities = [{...base('listen-find',day,1),kind:'listen-find',target:c,choices},{...base('listen-order',day,2),kind:'listen-order',sequence:[c,b],choices},{...base('sound-compare',day,3),kind:'sound-compare',pair:[a,b]},repeat,{...base('picture-card',day,5),kind:'picture-card',words:[a,b,c]},book]
  else activities = [listen,{...base('word-bingo',day,2),kind:'word-bingo',sequence:[c,b,a],choices},{...base('picture-match',day,3),kind:'picture-match',sequence:[b,c,a],choices},repeat,chant,book]
  if (words.some(w=>w.word==='red') && day===3) activities[2] = {...base('listen-color',day,3),kind:'listen-color',instruction:'그림을 빨강으로 칠해요.',instructionAudio:`${M}/guide-color-red.wav`,target:words.find(w=>w.kind==='shape')!,palette:['red','blue','green'].map(id=>({id,color:String(PLAY_WORDS[id].value),audio:PLAY_WORDS[id].audio,ko:PLAY_WORDS[id].ko})),answer:'red'}
  return {objective:['그림과 소리 만나기','소리를 비교하고 순서대로 듣기','그림을 연결하고 소리 찾기','다른 장면에서 다시 듣기','함께 말하고 되짚기'][day],activities}
}
export function islandOneSpecs(): PlayUnitSpec[] {
  return ISLAND_ONE_THEMES.map(([id,title,line], index) => {
    const names = line.split(' ')
    const words = names.map(word => PLAY_WORDS[word])
    const dayPlans = Array.from({length:5},(_,day)=>dayPlan(words,day))
    const quizQuestions = Array.from({length:5},(_,q)=>{
      const choices=[words[(q+1)%6],words[(q+2)%6]]
      choices.splice((index+q)%3,0,words[q])
      return {id:`${id}-q-${q+1}`,answer:names[q],promptAudio:`${M}/check-${id}-${q+1}.wav`,choices:choices.map(transferWord)}
    })
    const used = [...new Set([...dayPlans.flatMap(d=>d.activities.flatMap(activityWords).map(w=>w.word)),...quizQuestions.flatMap(q=>q.choices.map(w=>w.word))])]
    return {id,title,islandId:'sound-island',levelId:`sound-level-${Math.floor((index+4)/6)+1}`,levelOrder:Math.floor((index+4)/6)+1,vLevel:0,sourceUnitId:'sky-things',words:used,dayPlans,quizQuestions}
  })
}
export function buildIslandOne(): FactoryManifest {
  let manifest: FactoryManifest = {schemaVersion:1,id:'sound-island-launch',revision:'1',islands:[{id:'sound-island',title:'소리 섬',vLevel:0,levels:[{id:'sound-level-1',title:'첫 소리 산책',order:1,vLevel:0,unitIds:KIDS_UNITS.map(u=>u.id)}]}],units:structuredClone([...KIDS_UNITS]),courses:structuredClone([...KIDS_COURSES]),quizzes:structuredClone([...KIDS_UNIT_QUIZZES])}
  const source = {units:KIDS_UNITS,courses:KIDS_COURSES,quizzes:KIDS_UNIT_QUIZZES}
  for (const spec of islandOneSpecs()) manifest=appendFactoryUnit(manifest,assemblePlayUnit(spec,source))
  manifest.id='sound-island-launch'
  manifest.islands[0].levels.forEach((level,index)=>{level.title=['첫 소리 산책','우리의 하루','바깥 세상','함께 해요','소리 섬 한 바퀴'][index]})
  return manifest
}
