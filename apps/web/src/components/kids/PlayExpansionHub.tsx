// apps/web/src/components/kids/PlayExpansionHub.tsx
'use client'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { usePlayNav } from '@/lib/play-port/nav'
import { PLAY_APP_PATH } from '@/lib/brand'
import { LayoutGrid, ArrowRight, BookOpen, BookOpenText, Ear, Fish, Heart, Home, Images, Lock, Map as MapIcon, Music2, Play, Settings2, Sun, Waves } from 'lucide-react'
import { openSeaState } from '@/lib/play-content/scope'
import { activityWords, type KidsCourse, type KidsUnit, type KidsWord } from './contracts'
import { PLAY_WORDS } from '@/lib/play-content/words'
import { PlayFreeChoice } from './PlayFreeChoice'
import type { PlayIsland } from '@/app/kids/_data/bundles'
import type { PlayAssessment, PlayExpansionState } from '@/app/kids/_data/expansion'
import type { QuizAnswer } from '@/app/kids/_data/curriculum'
import type { PlayLibraryBook } from './PlayLibrary'
import { KidsFigure } from './KidsFigure'
import type { Skill } from '@/lib/play-content/growth'
import { PlaySpaces, type PlaySpaceKind } from './PlaySpaces'
import { track } from '@/lib/analytics/client'
import './PlayExpansionHub.css'
import { useMotionCover } from './papercut/motion/day/useMotionCover'
import { promotionPassed } from '@/lib/play-content/motion-places'
import type { PlayGuardianPreview } from '@/lib/play-content/guardian-preview'
import type { PlayLearningSchedule, PlayLearningScheduleState } from '@/app/kids/_data/learning-schedule'
import type { PlayWorksheetState } from '@/app/kids/_data/worksheets-server'
import type { PlayMagazine as Magazine } from '@/app/kids/_data/magazine'
import { PlayMagazine } from './PlayMagazine'
import { PlayFriendsBook } from './PlayFriendsBook'
import type { PlayStory } from '@/lib/play-content/stories'
import { playTransition } from './play-view-transition'
import { autoCueSrc } from '@/lib/play-content/guide-cue'
import type { WordFriendsView } from '@/lib/play-world/friends/friends'
import type { CompletedCourseKey } from '@/lib/play-content/island2-speech-practice'

export interface PlayExpansionBindings {
  childId: string
  state: PlayExpansionState
  /** 열린 바다(섬 6 너머, PLAY_SCOPE_KR_DESIGN §4)에 쓸 책 수 — 없거나 0이면 닫힌 표시(「곧 열려요」). 섬 1~6 진행·보상과 무관하다. */
  openSeaBooks?: number
  /** 섬 6 을 다 마친 아이 — 책이 아직 없어도 열린 바다 들머리(빈 책장)를 연다. */
  openSeaOpen?: boolean
  islands: PlayIsland[]
  units?: KidsUnit[]
  practiceCourses?: readonly KidsCourse[]
  /** 서버에서 확인한 섬 2 완료 코스와 개정 — 말하기 연습만 제공한다. */
  speechPracticeCourses?: readonly CompletedCourseKey[]
  words: KidsWord[]
  reviewWeek?: { word: string; ko: string; correct: boolean; at: string }[]
  completedUnitIds: string[]
  currentUnitId: string | null
  /** 보호자가 넣은 학년(kids_child_profiles.school_grade · 0 = 취학 전). 주인공을 고르는 화면의 차례와 짓기 자판에만 쓴다. 없으면 null */
  schoolGrade?: number | null
  /** 57차: 서버 칸의 고른 주인공 · 지은 말(kids_child_profiles.hero_picks). 없거나 못 읽으면 null */
  heroServer?: unknown
  /** 61차 말벗 — PLAY_FRIENDS === '1' 일 때만 온다. 없으면 주인공 · 말벗 · 등대지기 장면이 지금과 같다 */
  friends?: WordFriendsView
  curriculumPreview?: PlayGuardianPreview[]
  learningSchedule?: PlayLearningScheduleState
  onSaveSchedule?: (input: PlayLearningSchedule) => Promise<PlayLearningScheduleState>
  worksheets?: PlayWorksheetState
  stories?: readonly PlayStory[]
  magazine?: Magazine
  onReloadWorksheets?: () => Promise<PlayWorksheetState>
  onFavorite: (id: string, favorite: boolean) => Promise<PlayExpansionState>
  onPraise: (kind: 'sun'|'heart'|'hug', requestId: string) => Promise<PlayExpansionState>
  onOpenPraise: (id: string) => Promise<PlayExpansionState>
  onLoadAssessment: (kind: 'placement'|'promotion', levelId?: string) => Promise<PlayAssessment|null>
  onSubmitAssessment: (id: string, answers: QuizAnswer[]) => Promise<PlayExpansionState>
  onLevel: (id: string, requestId: string) => Promise<PlayExpansionState>
}
const audio = (name: string) => `/kids/media/expansion/${name}.wav`
const visit = (action: 'space_open'|'map_open'|'assessment_open'|'friends_open') => track({name:'kids_action',props:{action,activity:'none'}})
// Landscape pads only: the visible sheet title is English; the dialog keeps the Korean name for screen readers.
const SHEET_TITLE:Record<string,string>={'세계와 섬 지도':'World map','섬 친구 도감':'Island friends','처음 소리 여행':'First sound trip','레벨 소리 찾기':'Level check'}
function Sheet({label,onClose,children}: {label:string;onClose:()=>void;children:ReactNode}) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(()=>{const node=dialog.current;node?.showModal();return()=>node?.close()},[])
  return <dialog ref={dialog} className="play-map-dialog" aria-label={label} onCancel={onClose}><header className="play-map-head"><button className="kids-button play-map-close" aria-label="홈으로" onClick={onClose}><Home size={34}/></button><h2 className="play-map-title break-keep" aria-hidden="true" lang="en">{SHEET_TITLE[label]??label}</h2></header>{children}</dialog>
}
export function PlayExpansionHub({bindings,books,play,stop,onBook,onRoom,onAdult,canFree,audioRecovery,playingAudio,audioPosition,focusSkill}: {focusSkill?:Skill|null;bindings:PlayExpansionBindings;books:PlayLibraryBook[];play:(src:string)=>void;stop:()=>void;onBook:()=>void;onRoom:()=>void;onAdult:()=>void;canFree:boolean;audioRecovery?:ReactNode;playingAudio?:string|null;audioPosition?:()=>number}) {
  const [moreTools, setMoreTools] = useState(false)
  // 처음 시작 정하기는 보호자 고르기부터 하는 독립 경로(/assessment?kind=placement · M7 17)로 간다.
  const nav = usePlayNav()
  const [space,setSpace]=useState<PlaySpaceKind|null>(null), [map,setMap]=useState(false), [island,setIsland]=useState<string|null>(null)
  const [assessment,setAssessment]=useState<PlayAssessment|null>(null), [busy,setBusy]=useState(false), [error,setError]=useState(false)
  const [praise,setPraise]=useState(bindings.state.praise)
  const previewRef = useRef<HTMLElement>(null)
  const [unitPreview,setUnitPreview]=useState<string|null>(null)
  useEffect(() => {
    if (unitPreview) previewRef.current?.scrollIntoView?.({ block: 'nearest' })
  }, [unitPreview])
  const [artFailed,setArtFailed]=useState(false)
  const [magazine,setMagazine]=useState(false)
  const [friends,setFriends]=useState(false)
  const [practice,setPractice]=useState<'free'|'challenge'|null>(null)
  const practiceReturn=useRef<HTMLButtonElement|null>(null)
  const pending=useRef(false), mounted=useRef(true), epoch=useRef(0)
  useEffect(()=>{mounted.current=true;return()=>{mounted.current=false}},[])
  useEffect(()=>setPraise(bindings.state.praise),[bindings.state.praise])
  function open(kind:PlaySpaceKind){if(!canFree)return;epoch.current++;stop();setSpace(kind);visit('space_open')}
  function close(){epoch.current++;stop();setSpace(null);setMap(false);setAssessment(null);setError(false);setUnitPreview(null);setMagazine(false);setFriends(false)}
  async function assess(kind:'placement'|'promotion',levelId?:string){
    if(pending.current)return;const generation=epoch.current;pending.current=true;setBusy(true);setError(false)
    try {const next=await bindings.onLoadAssessment(kind,levelId);if(!mounted.current||generation!==epoch.current)return;if(!next)throw new Error('Assessment unavailable');stop();setAssessment(next);setMap(false);{const cue=autoCueSrc('listen-tap');if(cue)play(cue)};visit('assessment_open')}
    catch{if(mounted.current&&generation===epoch.current)setError(true)}finally{pending.current=false;if(mounted.current)setBusy(false)}
  }
  const current=bindings.islands.flatMap(i=>i.levels).find(l=>l.unitIds.includes(bindings.currentUnitId??''))
  const mapWords = new Map<string, KidsWord[]>()
  if (map && island) {
    const byWord = new Map(Object.entries(PLAY_WORDS))
    for (const course of bindings.practiceCourses ?? []) {
      for (const word of course.activities.flatMap(activityWords)) byWord.set(word.word, word)
    }
    for (const word of bindings.words) byWord.set(word.word, word)
    for (const unit of bindings.units ?? []) {
      mapWords.set(unit.id, unit.wordIds.flatMap(id => byWord.get(id) ?? []))
    }
  }
  const icons=[Sun,BookOpen,Music2,Heart,Images,BookOpenText]
  function openPractice(mode:'free'|'challenge',button:HTMLButtonElement){if(!canFree)return;stop();practiceReturn.current=button;setPractice(mode);track({name:'kids_action',props:{action:mode==='free'?'free_choice_open':'challenge_open',activity:'none'}})}
  function closePractice(){stop();setPractice(null);requestAnimationFrame(()=>practiceReturn.current?.focus())}
  return <>
    <nav className="play-practice-launchers" aria-label="내가 고르는 연습"><button className="kids-button play-launcher-named" aria-label="자유 활동 고르기" disabled={!canFree} onClick={event=>openPractice('free',event.currentTarget)}><img className="play-art-icon" src="/kids/icons/free-play.webp" alt="" width={44} height={44} draggable={false}/><span aria-hidden="true" lang="en">Free play</span></button><button className="kids-button play-launcher-named" aria-label="세 걸음 소리 도전" disabled={!canFree} onClick={event=>openPractice('challenge',event.currentTarget)}><img className="play-art-icon" src="/kids/icons/sound-challenge.webp" alt="" width={44} height={44} draggable={false}/><span aria-hidden="true" lang="en">Challenge</span></button></nav>
    <nav className="play-expansion-dock" aria-label="섬에서 더 놀기" data-art-failed={artFailed}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/kids/media/expansion/destinations.webp" alt="" style={{display:'none'}} onError={()=>setArtFailed(true)}/>
      {[{Icon:BookOpen,name:'그림책',sub:'Books',label:'그림책 도서관 열기',click:onBook},{Icon:Images,name:'이야기 극장',sub:'Theatre',label:'그림 이야기 극장',click:()=>open('theater')},{Icon:BookOpen,name:'그림 사전',sub:'Words',label:'내 단어 그림 사전',click:()=>open('words')},{Icon:Fish,name:'놀이터',sub:'Games',label:'놀이터 열기',click:()=>open('games')},{Icon:Home,name:'나의 방',sub:'My Room',label:'나의 방',click:onRoom},{Icon:Settings2,name:'보호자',sub:'Parents',label:'보호자 안내',click:onAdult}].map(({Icon,sub,label,click},index)=><span className="play-dock-slot" key={label}><button className="kids-button play-dock-place" data-place={index} aria-label={label} disabled={index<5&&!canFree} onClick={click}><span className="play-tile-title" aria-hidden="true"><small lang="en">{index === 0 ? 'Stories' : sub}</small></span><Icon className="play-tile-mark" size={42}/><span aria-hidden="true" className="play-place-ground"/></button><span className="play-place-name" aria-hidden="true" lang="en">{index === 0 ? 'Stories' : sub}</span></span>)}
    </nav>
    <nav className="play-world-tools" aria-label="내 여행과 소식" data-more={moreTools || undefined}>
      <button type="button" className="kids-button world-more" aria-expanded={moreTools}
        onClick={() => setMoreTools(value => !value)}><LayoutGrid aria-hidden size={30} />{moreTools ? 'Less' : 'More'}</button>
      <button className="kids-button" aria-label="세계 지도 열기" onClick={()=>{stop();setMap(true);visit('map_open')}}><img className="play-art-icon" src="/kids/icons/map.webp" alt="" width={36} height={36} draggable={false}/><span className="play-tool-name" aria-hidden="true" data-title="Map" lang="en">Map</span></button><button className="kids-button" aria-label="낱말 챈트 열기" disabled={!canFree} onClick={()=>open('chant')}><img className="play-art-icon" src="/kids/icons/chant.webp" alt="" width={36} height={36} draggable={false}/><span className="play-tool-name" aria-hidden="true" data-title="Chants" lang="en">Chants</span></button><button className="kids-button" aria-label="스티커북 열기" onClick={()=>open('stickers')}><img className="play-art-icon" src="/kids/icons/stickers.webp" alt="" width={36} height={36} draggable={false}/><span className="play-tool-name" aria-hidden="true" data-title="Stickers" lang="en">Stickers</span></button><button className="kids-button" aria-label="섬 친구 도감 열기" onClick={()=>{stop();setFriends(true);visit('friends_open')}}><img className="play-art-icon" src="/kids/icons/friends.webp" alt="" width={36} height={36} draggable={false}/><span className="play-tool-name" aria-hidden="true" data-title="Friends" lang="en">Friends</span></button><button className="kids-button play-mail-button" aria-label="칭찬 우편함 열기" onClick={()=>open('inbox')}><img className="play-art-icon" src="/kids/icons/mail.webp" alt="" width={36} height={36} draggable={false}/><span className="play-tool-name" aria-hidden="true" data-title="Mail" lang="en">Mail</span>{praise.some(p=>!p.openedAt)&&<i/>}</button>{!bindings.state.assessments.some(a=>a.kind==='placement')&&!bindings.state.adjustments.length&&<button className="kids-button" aria-label="처음 소리 여행 시작 위치 찾기" disabled={busy} onClick={()=>{stop();nav.push(`${PLAY_APP_PATH}/assessment?kind=placement`)}}><img className="play-art-icon" src="/kids/icons/compass.webp" alt="" width={36} height={36} draggable={false}/><span className="play-tool-name" aria-hidden="true" data-title="Start" lang="en">Start</span></button>}<button className="kids-button" aria-label="레벨 소리 찾기와 빠른 길" disabled={busy} onClick={()=>void assess('promotion',current?.id)}><img className="play-art-icon" src="/kids/icons/level-up.webp" alt="" width={36} height={36} draggable={false}/><span className="play-tool-name" aria-hidden="true" data-title="Level" lang="en">Level</span></button></nav>
    {error&&<div className="play-inline-error" role="status"><Ear size={28}/><button className="kids-button" aria-label="여행 위치 안내 다시 듣기" onClick={()=>play(audio('promotion'))}><Ear/></button><span className="kids-sr">아직 평가를 열 수 없어요. 유닛을 함께 마친 뒤 다시 와요.</span></div>}
    {space&&<PlaySpaces key={space} kind={space} focusSkill={focusSkill} childId={bindings.childId} stories={bindings.stories} words={bindings.words} units={bindings.units} currentUnitId={bindings.currentUnitId} books={books} completedUnitIds={bindings.completedUnitIds} praise={praise} play={play} stop={stop} onClose={close} audioRecovery={audioRecovery} playingAudio={playingAudio} audioPosition={audioPosition} magazine={bindings.magazine} onMagazine={()=>{if(!canFree||!bindings.magazine?.available)return;stop();setMagazine(true);const cue=autoCueSrc('lets-read');if(cue)play(cue);track({name:'kids_action',props:{action:'magazine_open',activity:'none'}})}} onOpenPraise={async id=>{const next=await bindings.onOpenPraise(id);if(mounted.current)setPraise(next.praise)}}/>}
    {magazine&&bindings.magazine?.available&&<PlayMagazine playingAudio={playingAudio} audioPosition={audioPosition} key={bindings.magazine.id} issue={bindings.magazine} stories={bindings.stories} books={books} canStart={canFree} play={play} stop={stop} onClose={close} onGuardian={()=>{close();onAdult()}} audioRecovery={audioRecovery}/>}
    {friends&&<Sheet label="섬 친구 도감" onClose={close}><PlayFriendsBook assessments={bindings.state.assessments}/></Sheet>}
    {map&&<Sheet label="세계와 섬 지도" onClose={close}><div className="play-world-map">{!island?<>{['소리 섬','글자 섬','파닉스 섬','낱말 섬','문장 섬','이야기 섬'].map((name,index)=>{const entry=bindings.islands[index],Icon=icons[index];return <button className="play-map-island" data-ready={!!entry} key={name} aria-label={entry?`${name} 길 보기`:`${name} 준비 소식 듣기`} onClick={()=>{if(entry)playTransition(()=>setIsland(entry.id));else play(audio('map'))}}><Icon size={65}/><span className="play-map-name break-keep" aria-hidden="true" lang="en">{['Sound','Letter','Phonics','Word','Sentence','Story'][index]} Island</span>{entry&&<Play size={30}/>}</button>})}{(()=>{const sea=openSeaState(bindings.openSeaBooks??0,bindings.openSeaOpen);return <button className="play-map-island play-map-sea" data-ready={sea.open} data-zone="open-sea" key="open-sea" aria-label={sea.open?'열린 바다 책 보기':'열린 바다 곧 열려요'} onClick={()=>{if(sea.open)onBook();else play(audio('map'))}}><Waves size={65}/>{sea.open?<BookOpen size={30}/>:<Lock size={30}/>}</button>})()}</>:<><button className="kids-button" aria-label="세계 지도로" onClick={()=>playTransition(()=>{setIsland(null);setUnitPreview(null)})}><MapIcon/></button>{bindings.islands.find(i=>i.id===island)?.levels.map(level=><section className="play-level-path" key={level.id} aria-label={level.title}><span className="play-level-marker" aria-label={`여행 묶음 ${level.order}`}>{level.order}</span>{level.unitIds.map((id, index) => {
        const cover = mapWords.get(id)?.[0]
        const done = bindings.completedUnitIds.includes(id)
        return <button key={id} className="kids-button play-unit-tile" aria-label={`${id} 유닛 소리 듣기`}
          aria-current={id === bindings.currentUnitId ? 'step' : undefined}
          aria-pressed={id === unitPreview} onClick={() => { setUnitPreview(id); play(cover?.audio ?? audio('map'))
            if (id === unitPreview) previewRef.current?.scrollIntoView?.({ block: 'nearest' }) }}>
          {cover ? <KidsFigure word={cover} size={54} /> : <span>{index + 1}</span>}
          {done && <Heart className="play-unit-done" size={24} fill="currentColor" aria-label="완료" />}
        </button>
      })}
      {unitPreview && level.unitIds.includes(unitPreview) && (
        <section className="play-unit-preview" ref={previewRef} aria-label="유닛에서 만날 그림 낱말">
          <h2 className="kids-sr">{bindings.units?.find(unit => unit.id === unitPreview)?.title}</h2>
          {mapWords.get(unitPreview)?.length ? mapWords.get(unitPreview)?.map(word =>
            <button className="kids-button" aria-label={`${word.ko} 소리 미리 듣기`} key={word.word} onClick={() => play(word.audio)}>
              <KidsFigure word={word} size={64}/>
            </button>
          ) : <span className="break-keep" lang="en" aria-label="아직 미리 들을 낱말이 없어요.">No words yet</span>}
        </section>
      )}
      </section>)}</>}</div>{audioRecovery}</Sheet>}
    {assessment&&<PlayAssessmentView childId={bindings.childId} assessment={assessment} onClose={close} onSubmit={bindings.onSubmitAssessment} play={play} stop={stop} audioRecovery={audioRecovery}/>}
    {practice&&<PlayFreeChoice key={`${bindings.childId}:${practice}`} courses={canFree?bindings.practiceCourses??[]:[]} speechPracticeCourses={canFree?bindings.speechPracticeCourses??[]:[]} currentUnitId={bindings.currentUnitId} mode={practice} play={play} stop={stop} onClose={closePractice} audioRecovery={audioRecovery}/>}
  </>
}

/** refreshAfterSubmit=false: 독립 경로(/assessment)는 새로고침하면 서버가 다음 시도 id 를 내어 완료 화면이 첫 문항으로 되돌아간다. */
export function PlayAssessmentView({childId,assessment,onSubmit,onClose,play,stop,audioRecovery,refreshAfterSubmit=true,motion=false}: {childId:string;assessment:PlayAssessment;onSubmit:PlayExpansionBindings['onSubmitAssessment'];onClose:()=>void;play:(src:string)=>void;stop:()=>void;audioRecovery?:ReactNode;refreshAfterSubmit?:boolean;/** PLAY_MOTION_ENABLED — 레벨 소리 찾기의 결과로 넘어갈 때 문짝 전환(레벨 사이). 거짓이면 지금 그대로 */motion?:boolean}) {
  const router=usePlayNav(),key=`everyen-play-assessment:${childId}:${assessment.id}`
  const [answers,setAnswers]=useState<QuizAnswer[]>([]),[selected,setSelected]=useState<string|null>(null),[begun,setBegun]=useState(false),[done,setDone]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(false)
  const sending=useRef(false),picked=useRef<string|null>(null),live=useRef(true)
  const doorsOn=motion&&assessment.kind==='promotion',root=useRef<HTMLDivElement>(null),levelCover=useMotionCover('level',doorsOn,root)
  useEffect(()=>{live.current=true;try{const saved=JSON.parse(sessionStorage.getItem(key)??'[]') as QuizAnswer[];if(Array.isArray(saved)&&saved.length<5&&saved.every((a,i)=>a.questionId===assessment.quiz.questions[i].id&&assessment.quiz.questions[i].choices.some(w=>w.word===a.choiceWord)))setAnswers(saved)}catch{/* A denied cache never changes server grading. */}return()=>{live.current=false}},[key,assessment.quiz])
  const question=assessment.quiz.questions[answers.length]
  async function next(){if(sending.current||!picked.current)return;const result=[...answers,{questionId:question.id,choiceWord:picked.current}];if(result.length<5){try{sessionStorage.setItem(key,JSON.stringify(result))}catch{/* Session-only fallback. */}setAnswers(result);setSelected(null);picked.current=null;play(assessment.quiz.questions[result.length].promptAudio);return}sending.current=true;setBusy(true);setError(false);try{const after=await onSubmit(assessment.id,result);if(!live.current)return;try{sessionStorage.removeItem(key)}catch{/* Server receipt is authoritative. */}if(doorsOn&&promotionPassed(after?.assessments,assessment.levelId)){await levelCover.cover(()=>{if(live.current)setDone(true)});if(!live.current)return}else setDone(true);stop();{const cue=autoCueSrc('well-done');if(cue)play(cue)}if(refreshAfterSubmit)router.refresh()}catch{if(live.current)setError(true)}finally{sending.current=false;if(live.current)setBusy(false)}}
  return <Sheet label={assessment.kind==='placement'?'처음 소리 여행':'레벨 소리 찾기'} onClose={onClose}><div ref={root} className="play-assessment">{done?<><Heart size={100}/><button className="kids-button" aria-label="소리 여행 홈으로" onClick={onClose}><Home size={46}/></button></>:!begun?<button className="kids-button kids-start" aria-label="평가 소리 듣기 시작" onClick={()=>{stop();setBegun(true);play(question.promptAudio)}}><Play size={65}/></button>:<><div className="kids-progress">{assessment.quiz.questions.map((q,i)=><span key={q.id} data-active={i===answers.length} data-done={i<answers.length}/>)}</div><button className="kids-button" aria-label="평가 소리 다시 듣기" onClick={()=>play(question.promptAudio)}><Ear size={55}/></button><div className="kids-choices">{question.choices.map(word=><button className="kids-answer" key={word.word} aria-label={word.ko} aria-pressed={selected===word.word} disabled={selected!==null||busy} onClick={()=>{if(picked.current!==null)return;picked.current=word.word;setSelected(word.word)}}><KidsFigure word={word} quiz size={145}/></button>)}</div>{selected&&<button className="kids-button kids-next" aria-label={error?'평가 응답 다시 저장':'다음 평가 소리'} disabled={busy} onClick={()=>void next()}><ArrowRight size={44}/></button>}{error&&<span className="kids-sr" role="alert">저장하지 못했어요. 같은 응답을 다시 보내요.</span>}</>}{audioRecovery}{levelCover.layer}</div></Sheet>
}
