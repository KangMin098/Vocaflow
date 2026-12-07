// apps/web/tests/e2e/fixtures/kids-rewards-entry.tsx
// UI FIXTURE ONLY: fixed raw records, pure production projection, no account or DB writes.
import { useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { KidsGuardian } from '../../../src/components/kids/KidsGuardian'
import { KidsRoom } from '../../../src/components/kids/KidsRoom'
import { KidsHome } from '../../../src/components/kids/KidsApp'
import { KidsBookReplay } from '../../../src/components/kids/KidsJourney'
import { useKidsAudio } from '../../../src/components/kids/useKidsAudio'
import { KIDS_COURSES, KIDS_UNITS } from '../../../src/app/kids/_data/catalog'
import { projectCurriculum } from '../../../src/app/kids/_data/curriculum'
import { projectKidsRewards, ROOM_ITEMS, type KidsRewardInput, type KidsRewardsState, type KidsUsageReceipt } from '../../../src/app/kids/_data/rewards'

type Scene = 'room' | 'guardian' | 'time-blocked' | 'book-resume'
interface FixtureState { mount:(scene:Scene)=>void; state:KidsRewardsState; events:string[]; audioPlayed:string[]; audioFailed:string[]; book:{readId:string;pageIndex:number;receipts:{readId:string;pageIndex:number}[];opens:number[]} }
declare global { interface Window { kidsRewardsFixture:FixtureState } }
const fixture = window.kidsRewardsFixture
// Models a confirmed remote position, but remains entirely in fixture memory.
fixture.book={readId:'fixture-confirmed-colors-read',pageIndex:2,receipts:[],opens:[]}
const now = new Date('2026-12-07T03:00:00Z')
const today = '2026-12-07T02:00:00Z'
const nativePlay = HTMLMediaElement.prototype.play
HTMLMediaElement.prototype.play = function () {
  const pathname = new URL(this.currentSrc || this.src, location.href).pathname
  return nativePlay.call(this).then(() => { fixture.audioPlayed.push(pathname) }, error => { fixture.audioFailed.push(pathname); throw error })
}
const audio = { intro:'/kids/media/curriculum/room-intro.wav', buy:'/kids/media/curriculum/room-buy.wav', equipped:'/kids/media/curriculum/room-equipped.wav', error:'/kids/media/curriculum/room-error.wav', shortStars:'/kids/media/curriculum/room-short-stars.wav' }
function intervals(start:string, count:number):KidsUsageReceipt[] {
  return Array.from({length:count}, (_, index) => {
    const a = new Date(Date.parse(start) + index * 30000).toISOString(), b = new Date(Date.parse(start) + (index + 1) * 30000).toISOString()
    return {session_id:`fixture-${start}`,sequence:index + 1,active:true,received_at:b,interval_start:a,interval_end:b}
  })
}
function inputFor(scene:Scene):KidsRewardInput {
  const progress = scene === 'time-blocked' ? [] : KIDS_COURSES.slice(0,5).map((course, ordinal) => ({course_id:course.id,revision:course.revision,ordinal,activity_index:5,completed_at:ordinal === 4 ? today : `2026-12-0${ordinal + 1}T02:00:00Z`}))
  // Deliberately fixture-only question IDs: no server answer catalog enters this bundle.
  const questions = ['sun','moon','star','rain','book'].map((answer,index)=>({id:`fixture-${index}`,answer}))
  const quizzes = scene === 'time-blocked' ? [] : [{id:'fixture-attempt',unit_id:'sky-things',revision:'1',attempt_no:1,answers:questions.map((question,index)=>({questionId:question.id,choiceWord:index === 4 ? 'cup' : question.answer})),score:4,assisted:false,submitted_at:today,support_answers:[],support_completed_at:null}]
  return { courses:KIDS_COURSES,progress,quizzes,starts:[],
    books:scene === 'time-blocked' ? [] : [{read_id:'fixture-read',course_id:KIDS_COURSES[0].id,revision:KIDS_COURSES[0].revision,book_id:'sun-moon',page_count:1,page_receipts:[{page:0,at:today}],opened_at:today,completed_at:today}],
    purchases:[],usage:[...intervals(today,scene === 'time-blocked' ? 30 : 7),...intervals('2026-12-02T02:00:00Z',12)],
    settings:{daily_limit:scene === 'time-blocked' ? 15 : 30,equipped:{}},
    curriculum:projectCurriculum(KIDS_UNITS,progress,quizzes,now),quizKeys:[{unitId:'sky-things',questions}] }
}
function GuardianFrame({children}:{children:React.ReactNode}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(()=>{ const element=ref.current; element?.showModal(); return ()=>element?.close() },[])
  return <dialog ref={ref} className="kids-adult-dialog" aria-label="보호자 UI 검증"><h2>보호자 안내</h2>{children}</dialog>
}
function BookResume() {
  const [open,setOpen]=useState(true)
  const {play,stop}=useKidsAudio()
  const book=KIDS_COURSES.find(course=>course.id==='colors-v0-01')!.activities.find(activity=>activity.kind==='book')!
  if(!open) return <main className="kids-world" aria-label="그림책 UI 검증 종료"/>
  return <KidsBookReplay activity={book} play={src=>void play(src)} onClose={()=>{stop();setOpen(false);fixture.events.push('book-close')}} onBookBegin={async()=>{
    fixture.book.opens.push(fixture.book.pageIndex)
    return {readId:fixture.book.readId,pageIndex:fixture.book.pageIndex}
  }} onBookPage={async(readId,pageIndex)=>{
    if(readId!==fixture.book.readId||pageIndex!==fixture.book.pageIndex) throw new Error('Fixture book cursor mismatch')
    fixture.book.receipts.push({readId,pageIndex});fixture.book.pageIndex=pageIndex+1
  }}/>
}
function Surface({scene}:{scene:Scene}) {
  const input = useRef(inputFor(scene))
  const [state,setState] = useState(()=>projectKidsRewards(input.current,now))
  const {play} = useKidsAudio()
  fixture.state=state
  function receipt() { const next=projectKidsRewards(input.current,now); setState(next); return next }
  const bindings = {state,onReload:async()=>receipt(),onPurchase:async(itemId:string)=>{
    const item=ROOM_ITEMS.find(value=>value.id===itemId)
    if(!item || state.balance<item.price) throw new Error('Fixture purchase unavailable')
    if(!input.current.purchases.some(value=>value.item_id===itemId)) input.current.purchases=[...input.current.purchases,{item_id:itemId,price:item.price,purchased_at:today}]
    fixture.events.push('purchase');return receipt()
  },onEquip:async(itemId:string|null,slot:typeof ROOM_ITEMS[number]['slot'])=>{
    const equipped={...input.current.settings!.equipped}
    if(itemId) equipped[slot]=itemId;else delete equipped[slot]
    input.current.settings={...input.current.settings!,equipped};fixture.events.push('equip');return receipt()
  },onSetLimit:async(limit:15|30|45)=>{input.current.settings={...input.current.settings!,daily_limit:limit};fixture.events.push('limit');return receipt()}}
  if(scene==='book-resume') return <BookResume/>
  if(scene==='guardian') return <GuardianFrame><KidsGuardian profileId="ui-fixture" profileName="검증 아이" {...bindings} onChange={setState}/></GuardianFrame>
  if(scene==='room') return <KidsRoom profileId="ui-fixture" {...bindings} onChange={setState} onClose={()=>fixture.events.push('close')} play={src=>void play(src)} audio={audio}/>
  return <KidsHome availability={{course:KIDS_COURSES[0],reason:'ready'}} curriculum={input.current.curriculum} profiles={[{id:'ui-fixture',name:'검증 아이',avatar:'seed'}]} selectedProfileId="ui-fixture" initialProgress={0} rewards={bindings}/>
}
function Fixture() {
  const [scene,setScene]=useState<Scene>('room'),[version,setVersion]=useState(0)
  fixture.mount=next=>{fixture.events=[];fixture.audioPlayed=[];fixture.audioFailed=[];setScene(next);setVersion(value=>value+1)}
  return <div className="kids-root" data-fixture-only="no-db" data-fixture-scene={scene}><Surface key={version} scene={scene}/></div>
}
createRoot(document.getElementById('root')!).render(<Fixture/>)
