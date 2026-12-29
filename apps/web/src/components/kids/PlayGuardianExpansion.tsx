// apps/web/src/components/kids/PlayGuardianExpansion.tsx
'use client'
import { zoneAgeLine } from '@/lib/play-content/scope'
import { useRef, useState } from 'react'
import { usePlayNav } from '@/lib/play-port/nav'
import { Heart, Sparkles, Sun } from 'lucide-react'
import type { KidsRewardsState } from '@/app/kids/_data/rewards'
import type { PlayExpansionBindings } from './PlayExpansionHub'
import { PlayLocalRecordingPanel } from './PlayLocalRecordings'
import { PlayPraiseRecorder } from './PlayPraiseVoice'
import { PlayInterestPicker } from './PlayInterestPicker'
import { PlayOfflinePreparationPanel } from './PlayOffline'
import { PLAY_APP_PATH } from '@/lib/brand'
import { PlayLearningPlan } from './PlayLearningPlan'
import { PlayCurriculumPreview } from './PlayCurriculumPreview'
import { PlayAccessibilitySettings } from './PlayAccessibilitySettings'
import { PlayListenOnlySetting } from './PlayListenOnlySetting'
import { PlayGuardianWorksheets } from './PlayGuardianWorksheets'
import { PlayWeeklyReport } from './PlayWeeklyReport'
import { GuideWeekReport, type GuideWeekData } from './guide/GuideWeekReport'
import { loadGuardianGuideLines } from '@/app/kids/_data/guide-actions'
import { PlayGuardianHeroNotes } from './PlayGuardianHeroNotes'
import { PlayAiMadeNote } from './PlayAiMadeNote'

const guideWeekLoaders = new Map<string, () => Promise<GuideWeekData>>()
/** 자녀마다 한 벌(렌더마다 새로 만들면 다시 불러오기가 돈다) */
function guideWeekLoader(childId: string): () => Promise<GuideWeekData> {
  let found = guideWeekLoaders.get(childId)
  if (!found) { found = () => loadGuardianGuideLines(childId); guideWeekLoaders.set(childId, found) }
  return found
}
import { PlayMonthlyCollection } from './PlayMonthlyCollection'
import { PlayGuardianStartLower } from './PlayGuardianStartLower'
import { PlayHomeGuardianAlbum } from './PlayHome'
import type { PlayGrowth } from '@/lib/play-content/growth'
import './play-guardian-planning.css'

/** Every report is projected from server receipts; none is a stored mastery summary. */
export function PlayGuardianExpansion({bindings,rewards,childName,growth}: {bindings:PlayExpansionBindings;rewards?:KidsRewardsState;childName?:string;growth?:PlayGrowth|null}) {
  const router=usePlayNav(),[level,setLevel]=useState(''),[busy,setBusy]=useState(false),[message,setMessage]=useState(''),[freshAsk,setFreshAsk]=useState(false)
  const pending=useRef(false),request=useRef<{kind:string;id:string}|null>(null)
  const month=rewards?.report.month,calendar=rewards?.report.calendar??[]
  async function save(kind:string,run:(id:string)=>Promise<unknown>){if(pending.current)return;pending.current=true;setBusy(true);setMessage('');request.current=request.current?.kind===kind?request.current:{kind,id:crypto.randomUUID()};try{await run(request.current.id);request.current=null;setMessage('저장했어요.');router.refresh()}catch{setMessage('저장하지 못했어요. 같은 단추로 다시 시도해 주세요.')}finally{pending.current=false;setBusy(false)}}
  const independentlySelected=new Set([...(month?.independentCorrectWords??[]),...(rewards?.report.lastWeek.independentCorrectWords??[])])
  return <div className="play-guardian-expansion" aria-label="보호자 추가 관리">
    {rewards?.available && <PlayWeeklyReport name={childName ?? '우리 아이'} report={rewards.report} reviews={bindings.reviewWeek} growth={growth} childId={bindings.childId} />}
    <GuideWeekReport load={guideWeekLoader(bindings.childId)} />
    <PlayGuardianHeroNotes childId={bindings.childId} completedUnitIds={bindings.completedUnitIds} currentUnitId={bindings.currentUnitId} heroServer={bindings.heroServer} friends={bindings.friends} />
    <PlayMonthlyCollection key={`month-${bindings.childId}`} childId={bindings.childId}/>
    <PlayAccessibilitySettings />
    <PlayListenOnlySetting />
    <PlayOfflinePreparationPanel key={`offline-${bindings.childId}`} childId={bindings.childId}/>
    <PlayLearningPlan state={bindings.learningSchedule} onSave={bindings.onSaveSchedule}/>
    <PlayCurriculumPreview preview={bindings.curriculumPreview} currentUnitId={bindings.currentUnitId}/>
    <section aria-label="이번 주 매거진 안내"><h3>이번 주 매거진</h3>{bindings.magazine?.available ? <><p>{bindings.magazine.from} – {bindings.magazine.to} · {bindings.magazine.title}</p><p>이번 주 주제에 맞춰 이야기와 책을 다시 만나고, 낱말 챈트로 함께 소리 내어 말해 보세요.</p><p>{bindings.magazine.worksheetStatus === 'ready' ? `인쇄 놀이: ${bindings.magazine.worksheet?.title}. 아래 워크시트에서 열어 주세요.` : bindings.magazine.worksheetStatus === 'preparing' ? '이 묶음의 인쇄 놀이는 준비 중이에요. 아래 워크시트에서 준비 상태를 확인해 주세요.' : '인쇄 자료 상태를 확인하지 못했어요. 아래 워크시트에서 다시 불러와 주세요.'}</p><p>열기·이야기·챈트는 코스 진행·숙달·별을 더하지 않아요. 책 읽기 기록과 보상은 기존 하루 한 번 규칙을 유지해요.</p></> : <p>검토된 서로 다른 책 두 권과 소리가 준비되면 우편함에 표시해요.</p>}</section>
    <PlayGuardianWorksheets key={bindings.childId} childId={bindings.childId} state={bindings.worksheets} onReload={bindings.onReloadWorksheets}/>
    <section><h3>이번 달 소리 발자국</h3>{month?<><p>{month.from} – {month.to} · 한국 시간</p><p>첫 퀴즈에서 스스로 고른 낱말 {month.independentCorrectWords.length}개 · 코스 {month.completedCourses}개 · 끝까지 읽은 책 {month.finishedBooks}권</p><p>보거나 재생한 기록은 독립 정답과 합산하지 않습니다.</p></>:<p>월간 기록을 아직 확인하지 못했습니다.</p>}</section>
    <section><h3>학습 달력</h3><ul className="play-month-calendar">{calendar.map(day=><li key={day.date}><time dateTime={day.date}>{day.date.slice(-2)}일</time><br/>코스 {day.completedCourses}<br/>책 {day.finishedBooks}</li>)}</ul>{!calendar.length&&<p>확인된 날짜 기록이 없습니다.</p>}</section>
    <section aria-label="다시 만난 낱말"><h3>이번 주 다시 만난 낱말</h3>{bindings.reviewWeek?.length?<><p>지난 7일 · 다시 만나기 {bindings.reviewWeek.length}번 · 스스로 맞힘 {bindings.reviewWeek.filter(item=>item.correct).length}번</p><ul>{bindings.reviewWeek.map(item=><li key={`${item.word}-${item.at}`}><span lang="en">{item.word}</span> · {item.ko} · {item.correct?'첫 선택으로 맞힘':'다른 그림을 골랐어요 — 다음에 다시 만나요'}</li>)}</ul></>:<p>지난 7일 동안 다시 만난 낱말이 없어요. 잊을 때가 된 낱말이 생기면 홈에 나타나요.</p>}<p>첫 선택 한 번만 기록하며, 보거나 재생한 기록은 합산하지 않습니다.</p></section>
    <section><h3>그림 낱말과 첫 응답</h3><ul>{bindings.words.map(word=><li key={word.word}><span lang="en">{word.word}</span> · {word.ko} · {independentlySelected.has(word.word)?'이달·지난주 첫 퀴즈에서 스스로 고름':'그림과 소리로 만나는 낱말'}</li>)}</ul><p>철자 정답·기억 상태의 근거가 없는 낱말은 그 상태를 추정해 표시하지 않습니다.</p></section>
    <section><h3>칭찬 보내기</h3><p>아이의 우편함에 그림과 미리 준비한 음성으로 전달됩니다.</p><div className="play-praise-choices">{([{kind:'sun',Icon:Sun,label:'햇살 응원'},{kind:'heart',Icon:Heart,label:'사랑해'},{kind:'hug',Icon:Sparkles,label:'꼭 안아 줄게'}] as const).map(({kind,Icon,label})=><button key={kind} aria-label={label} disabled={busy} onClick={()=>void save(`praise-${kind}`,id=>bindings.onPraise(kind,id))}><Icon/><span>{label}</span></button>)}</div></section>
    <section aria-label="영어가 처음이에요"><h3>영어가 처음이에요</h3><p>시작 위치 찾기를 건너뛰고 섬 1 첫 묶음부터 시작합니다. 첫날에는 스스로 한 수 대신 오늘 만난 낱말을 보여 줍니다.</p>{freshAsk
      ? <div role="group" aria-label="처음부터 시작 확인"><p>섬 1 첫 묶음으로 옮길까요? 지금까지의 응답과 완료 기록은 그대로 남습니다.</p><button disabled={busy} onClick={()=>{setFreshAsk(false);const first=bindings.islands[0]?.levels[0]?.id;if(first)void save(`level-${first}`,id=>bindings.onLevel(first,id))}}>네, 처음부터</button><button disabled={busy} onClick={()=>setFreshAsk(false)}>그대로 둘게요</button></div>
      : <button disabled={busy||!bindings.islands[0]?.levels[0]} onClick={()=>setFreshAsk(true)}>처음부터 시작하기</button>}</section>
    <PlayGuardianStartLower childId={bindings.childId} islands={bindings.islands} adjustments={bindings.state.adjustments}/>
    <section><h3>여행 위치 조정</h3><p>학습 난이도는 V-Level을 따릅니다. 소리 섬 안의 다섯 묶음은 코스 위치입니다. 위치를 옮겨도 이전 응답을 지우거나 완료 기록을 만들지 않습니다.</p><label>시작할 코스 묶음<select value={level} onChange={event=>setLevel(event.target.value)} disabled={busy}><option value="">선택하세요</option>{bindings.islands.flatMap((i,index)=>i.levels.map(item=><option key={item.id} value={item.id}>{item.title} · V{item.vLevel} · {zoneAgeLine(Math.min(6,index+1) as 1)}</option>))}</select></label><button disabled={busy||!level} onClick={()=>void save(`level-${level}`,id=>bindings.onLevel(level,id))}>이 위치에서 이어가기</button><button disabled={busy} onClick={()=>router.push(`${PLAY_APP_PATH}/assessment?kind=placement`)}>배치 소리 찾기 다시 하기</button></section>
    <PlayHomeGuardianAlbum childId={bindings.childId}/>
    <PlayLocalRecordingPanel/>
    <PlayPraiseRecorder childId={bindings.childId}/>
    <PlayInterestPicker childId={bindings.childId}/>
    <PlayAiMadeNote />
    {message&&<p role="status">{message}</p>}
  </div>
}
