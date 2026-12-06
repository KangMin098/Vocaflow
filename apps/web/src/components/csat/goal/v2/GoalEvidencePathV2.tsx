// apps/web/src/components/csat/goal/v2/GoalEvidencePathV2.tsx
'use client'
import { useEffect, useMemo, useRef, useState } from 'react'
import { track } from '@/lib/analytics/client'
import type { GoalReachView } from '@/lib/csat/map/v5/compose'
import type { GoalView } from '@/lib/csat/map/v5/load'
import type { BankView } from '@/lib/csat/map/v5/bank-server'
import type { CellId } from '@/lib/csat/map/v5/definition'
import { STABLE_MIN_ITEMS, STABLE_RATE } from '@/lib/csat/map/v5/definition'
import { parseCell, taskOf } from '@/lib/csat/map/v5/definition'
import { statusOf } from '@/lib/csat/map/v5/cells'
import { goalEvidenceOf, type EvidenceSheet } from '@/lib/csat/map/v5/goal-evidence'
import { GoalEvidenceGraph } from './GoalEvidenceGraph'
import { GUIDE_CUE_EVENT, GuideSceneV2, l3Of } from './GuideSceneV2'
import { GuideLecturePlayer } from '../../lecture/GuideLecturePlayer'
import { lectureL3, lectureL7 } from '@/lib/csat/lecture/guide-scripts'
import { openSheetInput } from './sheetEntry'
import { PastRoundButtons, pastSays, usePastRoad } from './PastRoads'
import { reachSays, windowSays } from './reach-says'
import { GradeTurn } from './seen'
import { GoalFlow } from '../flow/GoalFlow'
import { useNavV3 } from '../../nav/CsatNav'
import { goalFlowDataOf } from '../flow/flow-data'
import { GoalHeroV2 } from './GoalHeroV2'
import { nextStepOf, todayStepOf } from '@/lib/csat/map/v5/next-step'
import { plainText } from '@/lib/csat/map/v5/plain-words'
import type { CellOffer } from '@/lib/csat/map/v5/bank'
import { nearGoalOf, thinEvidenceOf, todayPickOf } from './firstScreen'
import s from './goal-evidence.module.css'

type GuideStepKey = 'goal' | 'sheet' | 'save_plan' | 'plan_change' | 'checkpoints' | 'lesson' | 'practice'
const GUIDE_STEP_KEYS: readonly string[] = ['goal', 'sheet', 'save_plan', 'plan_change', 'checkpoints', 'lesson', 'practice']
let firstActionSent = false
/** 「다음에 할 것」 누름 — 키는 닫힌 목록만 · 첫 누름까지 걸린 초(화면 연 뒤 · 600초 상한)를 한 번만 */
function guideStepClicked(raw: string) {
  if (!GUIDE_STEP_KEYS.includes(raw)) return
  const key = raw as GuideStepKey
  track({ name: 'csat_guide_next_step', props: { key } })
  if (firstActionSent) return
  firstActionSent = true
  track({ name: 'csat_guide_first_action', props: { key, seconds: Math.min(600, Math.round(performance.now() / 1000)) } })
}

const BASIS_SHORT ={ kice3: '고3·수능', g2: '고2 학력평가', g1: '고1 학력평가' } as Record<string, string>

export function GoalEvidencePathV2({view,goal,bank,sheets=[],older=[],onBook,onStartToday,busy=false,preview=false}:{view:GoalReachView;goal:GoalView|null;bank:BankView|null;sheets?:EvidenceSheet[];older?:{at:string;date:string}[];onBook:(cell:CellId)=>void
  /** 「풀기」 — 제안된 계획을 기존 계획 저장 경로로 시작하고 그 꼭지로 간다(검수 첫화면 ①) */
  onStartToday?:(cell:CellId,offer:CellOffer)=>void;busy?:boolean
  /** 개발 미리보기(?preview=low|mid|one) — 「풀기」 는 저장하지 않고 말만 */
  preview?:boolean}){
  const [previewSaid,setPreviewSaid]=useState(false)
  // 회차 단추 = 판정 창 밖의 옛 응답지(시각만 · 서버가 읽기 전용으로 준 목록) + 판정에 든 응답지. 누르면 그 시각의 길을 서버가 같은 계산으로
  const rounds=useMemo<EvidenceSheet[]>(()=>[...older.filter((o)=>!sheets.some((x)=>x.at===o.at)).map((o)=>({at:o.at,date:o.date,cells:{}})),...sheets],[older,sheets])
  // 메뉴 v3 에서는 대문(map.html)이 「길」 맨 위에 있다 — 3차의 GoalFlow 는 v3 가 꺼졌을 때만
  const navV3=useNavV3()
  const [selected,setSelected]=useState<CellId|null>(null)
  const viewed=useRef(false)
  useEffect(()=>{if(!viewed.current){viewed.current=true;track({name:'csat_path_chosen',props:{axis:'goal_workspace',need:'evidence',action:'open'}})}},[])
  const m=goalEvidenceOf(view,goal,bank,sheets,selected)
  const flow=useMemo(()=>goalFlowDataOf(view,goal,bank,sheets),[view,goal,bank,sheets])
  const [why,setWhy]=useState(false)
  // 지나온 길 — 회차 단추로 그 회차까지의 길(서버가 같은 계산을 그 시각으로 다시 부른 값)
  const pastRoad=usePastRoad()
  const inputHref=view.stage==='need_goal'?'#goal-h':'#rec-h'
  const target=m.targetCell
  const open=()=>{if(target){if(m.route==='next')setSelected(target);onBook(target)}}
  const ready=view.stage==='ready'&&m.focus!==null
  const latest=m.matches?m.focusSheets.at(-1):null
  const previous=m.matches&&m.focusSheets.length>1?m.focusSheets.at(-2):null
  if(view.stage==='ready'&&view.reached.cellsMet&&view.reached.scoreMet===true)return <section className={s.board} data-testid="goal-evidence-path" data-route="reached"><GoalHeroV2 view={view} goal={goal} next={nextStepOf(view,bank?.week??null)}/><p>이번 자료에서 시험 등급과 도달 조건을 충족했어요. 채울 자리를 새로 늘리지 않고, 다음 시험의 응답지로 유지되는지 확인해요.</p>{m.missing.length>0&&<p data-testid="reached-left">남은 {m.missing.length}자리는 더 단단하게 — 길에 그대로 두어요.</p>}<a className={s.primary} href="#rec-h">다음 시험 응답지로 유지 확인</a></section>
  // 응답지가 있는 길 탭 머리 — 소개 줄(「내 목표로 이어지는 학습 경로」)은 뺀다(검수 묶음3 ⑤)
  // 지난 회차를 보는 동안 머리는 그 회차 값(서버가 이미 준 값만) — 없으면 흐리게 「지난 길을 보는 중」(검수 묶음7 ①)
  const pastView=pastRoad.past?.view??null
  const headCur=pastView?pastView.current:view.current
  const headDim=pastView!==null&&headCur.score===null
  const head=<header className={s.header} data-past={pastView?'1':undefined}><div><h2 id="evidence-path-h" style={headDim?{opacity:0.55}:undefined} data-testid="evidence-head">{headDim?'지난 길을 보는 중':headCur.score===null?'시험 점수 확인 전':<>{headCur.score}점 · <GradeTurn grade={headCur.grade} off={pastView!==null}/></>} <span aria-hidden="true">→</span> {goal?.targetGrade?`목표 ${goal.targetGrade}등급`:'목표를 정해요'}</h2></div><p>{goal?.targetDate?`목표일 ${goal.targetDate}`:'목표 기간을 입력해요'} · {BASIS_SHORT[view.basis]} · {windowSays(view.map.window.records,rounds.length)}</p></header>
  // 길 탭 — 머리 한 줄 · 다음 한 걸음(자막 + 채운 단추 하나) · 길 · 목적지 표식(06 묶음 3 · 04 §4-2 (나)). 분석 3열 · 바닥 결정은 자리 카드와 점검 탭으로 옮겼다
  if(ready&&m.matches){
    const step=todayStepOf(view,bank?.week??null,m.road.firstCell,(c)=>{const pc=parseCell(c as CellId);return pc?taskOf(pc.task).name:c})
    // 길 강의 L3 — 다음 한 걸음 옆 글자 단추(새 화면 · 메뉴 v3 의 길 그림일 때만). 값이 강의를 틀리게 만들면 내지 않는다
    // 길 강의 L7 — 자리는 다 채웠고 시험 등급(연속 조건)이 아직일 때 목적지 줄에. 이때는 L3 를 내지 않는다
    // 세 번 연속 규칙은 목적지 줄의 글(reachSays)을 그대로 읽는다 — 그 글이 없으면 강의를 내지 않는다
    const destText=reachSays(view,m.road.gate,goal?.targetGrade??null)
    const reachTop=destText!==null&&view.reached.scoreMet===true&&!view.reached.cellsMet
    const l7=navV3&&m.road.gate.total>0&&view.reached.cellsMet&&view.reached.scoreMet!==true&&(view.reached.scoreRule!=='three_in_row'||destText!==null)?lectureL7(view.reached.scoreRule==='two_in_row'?'two_in_row':view.reached.scoreRule==='three_in_row'?'three_in_row':null,destText):null
    const l3v=navV3&&!l7?l3Of(view,goal,bank,sheets,m.road.firstCell):null
    const l3=l3v?{lecture:lectureL3(l3v.values),present:l3v.present}:null
    // 첫 화면(검수 첫화면 가치) — 계획이 제안만 됐으면 첫 줄은 오늘 할 꼭지 하나 · 가까운 목적지 · 자료가 얇을 때 한 줄(표시만)
    const pick=step.key==='save_plan'?todayPickOf(view,goal,bank):null
    const near=nearGoalOf(view,goal)
    const thin=thinEvidenceOf(view,pick?.cell??m.road.firstCell)
    return <section className={s.board} data-testid="goal-evidence-path" data-route={m.route} data-layout="today" aria-labelledby="evidence-path-h">
      {head}
      {/* 시험 등급은 채웠고 ◆ 자리가 남은 때 — 목적지 줄의 글을 머리 바로 아래로(검수 묶음12 ②). 판정값은 그대로, 글만 옮긴다 */}
      {reachTop&&!pastView&&<p className="m-0 mt-1 text-[15px] font-semibold break-keep" data-testid="reach-says-top">{destText}</p>}
      {near&&!pastView&&<p className={s.nearGoal} data-testid="near-goal" data-grade={near.grade}>먼저 {near.grade}등급까지 — 자리 {near.cells.length}개</p>}
      {navV3&&<PastRoundButtons sheets={rounds}past={pastRoad.past} loading={pastRoad.loading} failed={pastRoad.failed} onPick={(at,i)=>{track({name:'csat_guide_round',props:{index:i,now:at===null}});void pastRoad.pick(at,i)}}/>}
      {pastView?<div data-testid="past-back"><button type="button" className="min-h-[44px] text-[14px] underline underline-offset-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--p)]" onClick={()=>{track({name:'csat_guide_round',props:{index:rounds.length-1,now:true}});void pastRoad.pick(null,rounds.length-1)}}>지금으로 돌아가기</button></div>
      :pick?<div className={s.todayStep} data-testid="today-step" data-key="today_pick" data-cell={pick.cell} data-lecture-target="goal:next"><p>오늘은 이 꼭지 하나 — {pick.name}{pick.minutes?` · 약 ${pick.minutes}분`:''}</p><button type="button" className={s.primary} disabled={busy} onClick={()=>{guideStepClicked('save_plan');if(preview){setPreviewSaid(true);return}onStartToday?.(pick.cell,pick.offer)}} data-testid="today-step-go">풀기</button><a className={s.todayLink} href="#plan-h" data-testid="today-step-plan">계획 보기 · 바꾸기</a>{previewSaid&&<span role="status" className="text-sm font-normal text-[var(--t2)]" data-testid="today-step-preview">미리보기라 시작하지 않아요</span>}</div>
      :<div className={s.todayStep} data-testid="today-step" data-key={step.key} data-lecture-target="goal:next"><p>{plainText(step.says)}</p><a className={s.primary} href={step.href} data-testid="today-step-go" onClick={()=>guideStepClicked(step.key)}>{step.cta}</a></div>}
      {thin&&!pastView&&<p className={s.todayNote} data-testid="today-thin">아직 응답이 적어서, 쉬운 자리부터 시작해요. 시험을 한 번 더 넣으면 길이 또렷해져요.</p>}
      {/* L3 링크는 길 상자 오른쪽 위 — 길의 「먼저」 표시 가까이(검수 묶음6 ⑤). 계획 문장 옆에 두면 무엇을 묻는지 흐려진다 */}
      {l3&&!pastView&&<div className="flex justify-end -mb-2" data-testid="lecture-l3-corner"><GuideLecturePlayer lecture={l3.lecture} present={l3.present} onCue={(c)=>window.dispatchEvent(new CustomEvent(GUIDE_CUE_EVENT,{detail:`${c.target.kind}:${c.target.id}`}))} testid="lecture-l3"/></div>}
      {flow&&!navV3?<GoalFlow data={flow} evidenceOpen={why} onEvidence={()=>setWhy(v=>!v)} onOpenLesson={flow.book?()=>onBook(flow.cells[flow.first].id as CellId):undefined}/>
        :pastRoad.past?<div data-testid="past-road" data-at={pastRoad.past.at}><p className="m-0 text-[13px] text-[var(--t2)] break-keep" aria-live="polite">{pastSays(pastRoad.past,rounds)}</p><GuideSceneV2 key={pastRoad.past.at} view={pastRoad.past.view} goal={goal} bank={null} sheets={pastRoad.past.sheets} onBook={()=>{}} onSelect={()=>{}}/></div>
        :<GuideSceneV2 view={view} goal={goal} bank={bank} sheets={sheets} onBook={onBook} onSelect={setSelected} near={near?near.cells:null}/>}
      {m.road.gate.total?<p className={s.boundary} data-testid="evidence-destination" data-lecture-target={l7?'goal:dest':undefined}>{goal?.targetGrade?`${goal.targetGrade}등급 `:''}도달 조건 · <span title="도달을 확인할 때 꼭 보는 자리예요" aria-label="도달을 확인할 때 꼭 보는 자리">◆</span> 자리 <span data-testid="evidence-gate">{m.road.gate.stable}/{m.road.gate.total}</span> · 시험 등급 {view.reached.scoreMet===true?'충족':'아직'}{(()=>{const rs=reachTop&&!pastView?null:destText;return rs?<span className="block break-keep" data-testid="reach-says">{rs}</span>:null})()}{l7&&!pastView&&<> · <button type="button" className="min-h-[44px] underline underline-offset-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--p)]" onClick={()=>openSheetInput()} data-testid="dest-next-sheet">다음 시험 결과 넣기</button> <GuideLecturePlayer lecture={l7} present={['goal:dest']} testid="lecture-l7"/></>}</p>:<p className={s.boundary} data-testid="evidence-gate-none">도달 조건은 목표 등급을 정하면 보여요.</p>}
    </section>
  }
  return <section className={s.board} data-testid="goal-evidence-path" data-route={m.route} aria-labelledby="evidence-path-h">
    <header className={s.header}><div><p className={s.eyebrow}>내 목표로 이어지는 학습 경로</p><h2 id="evidence-path-h">{view.current.score===null?'시험 점수 확인 전':`${view.current.score}점 · ${view.current.grade??'등급 확인 전'}${view.current.grade===null?'':'등급'}`} <span aria-hidden="true">→</span> {goal?.targetGrade?`목표 ${goal.targetGrade}등급`:'목표를 정해요'}</h2></div><p>{goal?.targetDate?`목표일 ${goal.targetDate}`:'목표 기간을 입력해요'}</p></header>
    {ready&&m.matches&&flow&&!navV3?<><GoalFlow data={flow} evidenceOpen={why} onEvidence={()=>setWhy(v=>!v)} onOpenLesson={flow.book?()=>onBook(flow.cells[flow.first].id as CellId):undefined}/>
      {why&&(()=>{const f=goalEvidenceOf(view,goal,bank,sheets,flow.cells[flow.first].id as CellId);return <div className={s.flowWhy} data-testid="goal-flow-evidence"><p>{f.reason}</p>{f.focusSheets.map((r,i)=><p key={`${r.at}-${i}`}>{i+1}회 · {r.date} · {r.correct}/{r.n}</p>)}<p>안정은 {STABLE_MIN_ITEMS}문항 이상·정답 비율 {STABLE_RATE*100}% 이상이에요.</p></div>})()}</>
    :ready&&m.matches?<GuideSceneV2 view={view} goal={goal} bank={bank} sheets={sheets} onBook={onBook} onSelect={setSelected}/>:<>
    {ready&&<div className={s.picker}><p>근거를 볼 능력</p><div className={s.choices} aria-label="부족하거나 확인할 능력">{m.missing.map(c=><button type="button" key={c.id} aria-pressed={m.focus?.cell===c.id} onClick={()=>{setSelected(c.id);track({name:'csat_path_chosen',props:{axis:'goal_workspace',need:'evidence',action:'go'}})}}>{c.name} <span>{c.status.correct}/{c.status.n}{c.status.n===0?' · 자료 없음':''}</span></button>)}</div></div>}
    <div className={`${s.graph} ${s.desktopGraph}`}><GoalEvidenceGraph key={`${view.asOf}-${m.focus?.cell}-${m.route}`} model={m} liveMotion/></div>
    <div className={`${s.graph} ${s.mobileGraph}`}><GoalEvidenceGraph key={`${view.asOf}-${m.focus?.cell}-${m.route}`} model={m} compact liveMotion/></div>
    </>}
    <div className={s.columns}>
      <section><h3>학습자 분석</h3><p>{view.basis==='kice3'?'고3·수능':view.basis==='g2'?'고2 학력평가':'고1 학력평가'} 기준 · {view.map.window.records}회 응답지</p>
        {view.current.takenAt&&<p className={s.muted}>성적 기록 {view.current.takenAt.slice(0,10)}</p>}
        {m.focus&&<p className={s.metric} data-testid="evidence-focus-count">{m.name} {m.focus.status.correct}/{m.focus.status.n}</p>}
        {previous&&latest&&<p data-testid="evidence-recent">이전 {previous.correct}/{previous.n} → 최근 {latest.correct}/{latest.n}{latest.correct/latest.n>previous.correct/previous.n?' · 최근 기록은 개선됐어요.':' · 최근 기록도 함께 살펴요.'}</p>}
        {!m.matches&&<p className={s.muted}>회차별 정오는 아직 연결하지 못했어요. 합계는 현재 지도 판정값이에요.</p>}
        <details><summary>분석에 사용한 근거</summary><p>{view.map.window.from?`${view.map.window.from.slice(0,10)}부터 ${view.asOf.slice(0,10)}까지, ${view.map.window.rule==='exams'?'회차':'기간'} 기준 창을 사용했어요.`:'판정할 응답지가 없어요.'}</p>{m.focusSheets.map((r,i)=><p key={`${r.at}-${i}`}>{r.date} · {r.correct}/{r.n}</p>)}<p>안정은 {STABLE_MIN_ITEMS}문항 이상·정답 비율 {STABLE_RATE*100}% 이상이에요. 이미 본 문항은 빼고, 찍음·시간 초과는 정답으로 세지 않아요.</p></details>
      </section>
      <section><h3>나의 분석 결과</h3><p className={s.metric} data-testid="evidence-required">{ready?`남은 자리 ${m.missing.length}개`:'남은 자리 판정 대기'}</p><p>{ready?m.missing.length?'목표까지 정해진 순서대로 하나씩 채워요.':'남은 자리를 모두 채웠어요':'점수만으로 부족한 능력을 정하지 않아요. 기준·목표·응답지를 먼저 연결해요.'}</p>
        {ready&&m.stable.length>0&&<details><summary>채운 자리</summary>{m.stable.map(id=>{const p=parseCell(id)!,st=statusOf(view.map,id);return <p key={id}>{taskOf(p.task).name} · 난도 {p.level} · {st.correct}/{st.n}</p>})}</details>}
        <p><strong>{m.focus?.cell===m.priority?.cell?'이번에 먼저':'살펴보는 자리'} · {m.name??'입력부터 준비해요'}</strong></p>{m.focus&&<p>{m.focus.step}등급 준비 단계에서 먼저 볼 능력이에요. 같은 단계의 유형 평균 배점 {m.focus.pointsPerExam}점을 순서에 반영했어요.</p>}<details><summary>순서와 배점의 상세 근거</summary><p data-testid="evidence-priority-reason">{m.reason}</p></details>
      </section>
      <section><h3>나의 목표 경로</h3>
        <p className={s.metric} data-testid="evidence-book" data-kind={m.bookKind}>{m.route==='next'?`다음 · ${m.targetName??'다음 자리 확인'}`:m.book?`${m.bookKind==='neighbor'?'비슷한 교재 · ':''}${m.book.title}`:'추가 근거부터 확인해요'}</p>
        {m.lesson&&<p>{m.lesson.unitNo}단원 {m.lesson.lessonNo}꼭지 · 실제 {m.lesson.items}문항</p>}
        <p data-testid="evidence-reading-action">{m.waiting?'자료가 부족해 어떤 판단이 막혔는지 아직 정하지 않아요. 적격 응답지에서 답과 근거를 더 확인해요.':m.action}</p>
        {ready&&m.book&&!m.waiting&&m.route!=='next'?<button className={s.primary} type="button" onClick={open} data-testid="evidence-book-open">이 판단을 연습할 교재·꼭지 확인</button>:m.route==='next'&&target?<button className={s.primary} type="button" onClick={open} data-testid="evidence-next-open">다음 자리의 근거·교재 확인</button>:<a className={s.primary} href={inputHref}>목표·응답지 준비</a>}
        <p>{m.expectation}</p><details><summary>추천과 확인의 근거·한계</summary><p>어떤 선지 때문에 틀렸는지는 아직 확인 전이에요. 이 행동은 읽기 훈련의 제안이며 오답 원인 확정이 아니에요.</p>{m.offers.length>1&&<p>동등 후보 {m.offers.length}권 · 교재별 효과의 우열은 확인되지 않았어요.</p>}<p>교재 완료와 설명 열람은 연습 기록이에요. 독립 과제의 첫 답·근거, 다음 응답지의 유지, 목표 도달은 따로 확인해요.</p></details>
      </section>
    </div>
    <footer className={s.next} data-testid="evidence-decision"><div><strong>{m.nextLabel}</strong><p>{m.check?`가중 응답지 점검 · ${m.fresh.n?`이번 주기 새 문항 ${m.fresh.correct}/${m.fresh.n}`:'새 응답지 없음'} · ${m.check.result.message}`:'다음 응답지가 들어오면 같은 능력을 다시 계산해요.'}</p></div>
      {m.route==='adjust'?<a href="#chk-h">근거부터 짚는 방법으로 계획 검토</a>:m.route==='next'?<a href="#chk-h">가중 점검 결과 확인</a>:<a href="#rec-h" data-testid="evidence-add-sheet">다음 시험 응답지 입력·확인</a>}
    </footer>
    {m.road.gate.total ? <p className={s.boundary}>도달 조건 · <span title="도달을 확인할 때 꼭 보는 자리예요" aria-label="도달을 확인할 때 꼭 보는 자리">◆</span> 자리 <span data-testid="evidence-gate">{m.road.gate.stable}/{m.road.gate.total}</span> · 시험 등급 {view.reached.scoreMet===true?'충족':'아직 충족 전'}. 가중 점검 통과를 전체 시험 도달로 바꾸지 않아요.</p> : <p className={s.boundary} data-testid="evidence-gate-none">도달 조건은 목표 등급을 정하면 보여요.</p>}
  </section>
}
