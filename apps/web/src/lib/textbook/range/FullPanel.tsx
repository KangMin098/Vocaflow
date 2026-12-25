'use client'
import { useEffect, useState } from 'react'
import { OriginPanel } from './OriginPanel'
import { PictureDraft } from './PictureDraft'
import { StudioStudy } from '../StudioStudy'
import { catalog } from './catalog'
import { StoryRecall } from './StoryRecall'
import { PublisherPanel } from './PublisherPanel'
import { sightCards } from './sight-cards'
import { mockSheet } from './mock-sheet'
import { MockScores } from './MockScores'
import { SightPractice } from './SightPractice'
import { SkillCheck } from './SkillCheck'
import { RangePlan } from './RangePlan'
import type { Unit } from './types'
import type { inspectVolume, verdict } from './full'

type Report=ReturnType<typeof inspectVolume>
type Book=ReturnType<typeof verdict>&{id:string;digest:string;report:Report;edition:string;units:Unit[];files:Record<string,string>;media:{local:number;missing:number}}
const downloadLabel:Record<string,string>={student:'학생용 학습지',a:'평가 A 문제지',b:'평가 B 문제지',teacher:'교사용 지도안·정답'}
const button='rounded-md border border-[var(--bd)] min-h-11 px-3 py-2 disabled:opacity-50'
function save(file:string,data:unknown){
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob([typeof data==='string'?data:JSON.stringify(data,null,2)],{type:file.endsWith('.html')?'text/html;charset=utf-8':'application/json'}))
 a.download=file;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000)
}
export function FullPanel(){
 const [round,setRound]=useState(1)
 const [reader,setReader]=useState<'choose'|'read'|'recall'>('choose')
 const [ready,setReady]=useState(false)
 useEffect(()=>{setReady(true)},[])
 const [id,setId]=useState(''),[kind,setKind]=useState(19),[msg,setMsg]=useState(''),[busy,setBusy]=useState(false)
 const [report,setReport]=useState<Report>(),[rows,setRows]=useState<(Report & {originUnits:{title:string;digest:string}[]})[]>([])
 const [book,setBook]=useState<Book>(),[mode,setMode]=useState('student'),[index,setIndex]=useState(0)
 async function request(action:string,input:Record<string,unknown>={}){
  const r=await fetch('/api/admin/csat/local-production',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...input,id,kind,action:'studio.full.'+action})})
  const data=await r.json()
  if(!r.ok&&action==='preview'&&r.status===422){
   if(data.error==='studio_not_passed')throw Error('내용 검수에서 보류된 판본입니다. 보류 사유를 확인하고 원고를 수정하세요.')
   throw Error('판본을 열 수 없습니다. 판본 ID, Claude Code 검수 완료 여부, 다른 관리자의 검수 결과 반영 여부를 확인하세요.')
  }
  if(!r.ok)throw Error(data.error==='studio_self'?'제작자와 다른 관리자 계정이 필요합니다.':'판본과 검수 상태를 확인하세요. '+data.error)
  return data
 }
 async function run(action:string,input?:Record<string,unknown>){
  setBusy(true);setMsg('처리 중…');setBook(undefined);setIndex(0);setRound(1);setReader('choose');setMode('student');setReport(undefined)
  try{
   const d=await request(action,input)
   if(d.report)setReport(d.report)
   if(d.status==='blocked'){setMsg(d.report.blockers.join(' · '));return}
   if(action==='inventory'){setRows(d.rows);setMsg('44개 유형의 구조 검사 결과입니다. 내용 검수·발행과 별개입니다.')}
   if(action==='create'){setId(d.id);setMsg('원고 생성 완료. 아래 명령은 원고와 답안을 Claude Code에 전송합니다.')}
   if(action==='draft'){save('volume-'+d.kind+'.json',{source:d.source,original:false,transfer:'',units:d.units});setMsg('검수 전 원고 · 수정용이며 외부 배포 금지')}
   if(action==='accept')setMsg(d.status==='pass'?'내용 검수 통과':d.holds.map((v:string[])=>v.join(' ')).join('\n'))
   if(action==='preview'){setBook(d);setMsg('내용 검수 통과 · 정규권 출고 및 학습효과는 별도 확인')}
  }catch(e){setMsg(String(e))}finally{setBusy(false)}
 }
 const profile=catalog[(report?.id??kind)-1]!
 return <section aria-label="정규권 제작" className="grid min-w-0 gap-3 rounded-xl border border-[var(--bd)] p-4">
  <h3 className="font-bold text-lg">정규권 제작 · 44개 유형</h3>
  {!ready&&<p aria-live="polite">제작 도구를 준비하고 있습니다.</p>}
  <p>한 권의 목차와 학습지·지도안·평가지를 함께 제작합니다. 모든 내장 원고는 자체 개발용이며 동일 원고 재생성 시 문항이 반복됩니다.</p>
  <div className="flex flex-wrap gap-2">
   <select className={button+' max-w-full'} aria-label="정규권 유형" value={kind} disabled={!ready||busy} onChange={e=>{setKind(Number(e.target.value));setId('');setBook(undefined);setReport(undefined);setMsg('')}}>
    {catalog.map(p=><option value={p.id} key={p.id}>{p.id} · {p.age} {p.name}</option>)}
   </select>
   <button className={button} type="button" disabled={!ready||busy} onClick={()=>run('create')}>한 권 제작</button>
   <button className={button} type="button" disabled={!ready||busy} onClick={()=>run('inventory')}>44종 구조 검사</button>
  </div>
  {kind===34&&<div className="grid gap-2 rounded-lg border border-[var(--bd)] p-3">
   <p>독해 14회 · 회당 10문항과 별도 확인 A·B. 전범위 37번 교재에서 재구성하므로 이미 푼 문제는 첫 응시 점수에서 제외하세요. 기존 단기 연습판은 한 권 제작으로 만듭니다.</p>
   <button className={button} type="button" disabled={!ready||busy} onClick={()=>run('create',{edition:'reading-mini'})}>독해 미니 모의 14회 제작</button>
  </div>}
  {kind===11&&<PictureDraft/>}
  {!!rows.length&&<OriginPanel records={rows} download={data=>save('origin-links.json',data)}/>}
  {!!rows.length&&<PublisherPanel records={rows.map(r=>r.market)} download={data=>save('everyEN-market.json',{schema:'everyEN.market/1',publication:false,marketWin:null,records:data})}/>}
  {!!rows.length&&<details><summary>유형별 단원·문항 수</summary>{rows.map(r=><p key={r.id}>{r.id} {r.name} · {r.count}단원 · {r.activities}문항 · {r.blockers.join(' / ')||'구조 확인'}</p>)}</details>}
  <div className="flex flex-wrap gap-2">
   <input aria-label="정규권 판본 ID" className={button+' min-w-0 grow'} disabled={!ready||busy} placeholder="정규권 판본 ID" value={id} onChange={e=>{setId(e.target.value.trim());setBook(undefined);setReport(undefined);setMsg('')}}/>
   {(['draft','accept','preview'] as const).map((a,i)=><button type="button" className={button} disabled={!ready||busy||!id} key={a} onClick={()=>run(a)}>{['수정용 원고 받기','정규권 검수 반영','정규권 열기'][i]}</button>)}
  </div>
  {/^[a-f0-9-]{36}$/.test(id)&&<code className="break-all">python scripts/textbook/full-review.py {id} --authorized-originals</code>}
  <details><summary>교정한 자체 원고로 새 판본 제작</summary>
   <p>선택한 유형의 자체 원고만 허용합니다. source에 관리번호와 버전을 쓰고 개인정보·제3자 원문이 없음을 확인한 뒤 original을 true, transfer를 claude-review-only로 지정하세요.</p>
   <input aria-label="정규권 원고" type="file" accept=".json" disabled={!ready||busy} onChange={async e=>{const file=e.target.files?.[0];e.target.value='';if(!file)return;try{
    if(file.size>550000)throw Error()
    const {units,source,original,transfer}=JSON.parse(await file.text())
    if(!Array.isArray(units))throw Error()
    await run('create',{units,source,original,transfer})
   }catch{setMsg('원고 형식 또는 용량을 확인하세요.')}}}/>
  </details>
  <p role="status" className="whitespace-pre-wrap">{msg}</p>
  {report&&<><p>{report.name} · {report.count}단원 / 편집 목표 {report.minimum} · {report.activities}문항 · 원문 묶음 {report.sourceFamilies}개</p>
   {report.extended&&report.extended.lengths.length>0&&<details open>
    <summary>실전 지문 범위</summary>
    <p>{report.extended.start}~{report.count}단원 · 연습과 평가 합계 {report.extended.passages}{report.id===15?'개 지문':'편'} · 지문당 {Math.min(...report.extended.lengths)}~{Math.max(...report.extended.lengths)}단어</p>
    {report.id===15&&<p>1~12단원은 단편 24편, 이후에는 두 장으로 이어지는 작품 {report.count-12}편입니다. 별도의 평가 단편 {report.count*2}편은 완독량에 더하지 않습니다.</p>}
    <p>서로 다른 지문에서 연속 12단어가 겹치면 제작을 보류합니다. 문항 지시문과 해설은 지문 길이에서 제외합니다.</p>
   </details>}
   {report.reading&&<details open>
    <summary>독해 구성과 채점 기준</summary>
    <p>독립 지문 {report.reading.passages}편 · 총 {report.reading.words.toLocaleString('ko-KR')}단어 · 지문당 {Math.min(...report.reading.lengths)}~{Math.max(...report.reading.lengths)}단어</p>
    <p>연습 {report.count*2}편과 평가 A·B 각 {report.count}편을 구분합니다. 제목 선택과 본문 근거에 각각 1점을 주고, 두 기준을 모두 충족한 글만 성공으로 기록하세요.</p>
    <p>먼저 낭독 없이 읽게 하세요. 제목만 맞으면 관련 문장 찾기를, 근거만 맞으면 글 전체를 포괄하는 제목 고르기를 다시 지도하세요.</p>
   </details>}
   {report.listening&&<details open><summary>듣기 실전 구성</summary>
    <p>모의 {report.listening.rounds}회 · {report.listening.items}문항 · 누적 단어 시험 {report.listening.tests}회</p>
    <p>누적 시험과 별도 확인에서 총 {report.listening.words}개 낱말을 이전 회차의 대본과 대조했습니다. 모의 점수에는 별도 확인 A/B를 합산하지 않습니다.</p>
   </details>}
   {report.comparison&&<details open><summary>모의고사 회차별 비교</summary>
    <p>기출 4회 표본의 독해 분량은 {report.comparison.minWords}~{report.comparison.maxWords}단어입니다. 지문은 문항마다 집계하며 분량만으로 난도나 학습 효과를 판정하지 않습니다.</p>
    {report.comparison.rounds.map((r,i)=><p key={i}>{i+1}회 · 문항별 합계 {r.words}단어 · 중복 제외 {r.passages}지문 {r.uniqueWords}단어 · 듣기 {r.hearingPoints}점 · 독해 {r.readingPoints}점 · 정답 ①~⑤ 분포 {r.buckets.join(' / ')} · 다른 회차와 20단어 이상 연속 중복 {r.shared.length}문항<br/>빈칸 31~34번 지문 길이와 8자 이상 단어 비율 · {r.blankLoad.map(b=>b.words+'단어 ('+b.longPercent+'%)').join(' / ')}</p>)}
   </details>}
   <details><summary>편집 기준과 출고 보류 사유</summary>{[...report.requirements,...report.gaps].map((s,i)=><p key={i}>{s}</p>)}</details></>}
  {book&&profile.id===15&&<div className="flex flex-wrap items-center gap-2">
   {reader==='choose'&&<p>회상을 먼저 하려면 교재를 펼치지 마세요.</p>}
   {reader!=='read'&&<button className={button} type="button" onClick={()=>setReader('read')}>{reader==='recall'?'회상 종료하고 교재 열기':'다독 교재 펼치기'}</button>}
   {reader!=='recall'&&<button className={button} type="button" onClick={()=>setReader('recall')}>본문 가리고 이틀 뒤 회상</button>}
  </div>}
  {book&&profile.id===15&&reader==='recall'&&<StoryRecall key={book.edition} units={book.units}/>}
  {book&&<div hidden={profile.id===15&&reader!=='read'} className="space-y-3">
   <div className="flex flex-wrap gap-2">{Object.keys(book.files).map(k=><button type="button" key={k} className={button} onClick={()=>setMode(k)} aria-pressed={mode===k}>{{student:'학습용',teacher:'지도안',a:'평가 A',b:'평가 B'}[k as 'student'|'teacher'|'a'|'b']}</button>)}
    <button type="button" className={button} onClick={()=>save(['everyEN',profile.id,mode,book.id,book.digest.slice(0,12),book.edition.slice(0,12)].join('-')+'.html',book.files[mode])}>{downloadLabel[mode]} HTML 다운로드</button></div>
   {profile.id===37&&<div className="flex flex-wrap items-center gap-2">
    <label>개별 출력 회차 <select className={button} value={round} onChange={e=>setRound(Number(e.target.value))}>
     {book.units.map((_,i)=><option key={i} value={i+1}>{i+1}회</option>)}
    </select></label>
    {(['student','teacher'] as const).map(role=><button key={role} type="button" className={button}
     disabled={book.media.missing>0}
     onClick={()=>{
      try{save(['everyEN',37,role,round,book.edition.slice(0,12)].join('-')+'.html',mockSheet(book.files[role]!,round,role==='teacher'))}
      catch{setMsg('회차별 문항과 음원을 확인할 수 없어 개별 출력을 중단했습니다.')}
     }}>{round}회 {role==='student'?'학생용':'교사용'}만 받기</button>)}
    {book.media.missing>0&&<p>모든 음원 연결 후 회차별 출력이 가능합니다.</p>}
   </div>}
   <p>원고 {book.digest.slice(0,12)} · 출력 판본 {book.edition.slice(0,12)}</p>
   <p>미리보기 응답은 저장되지 않으며 내려받은 파일의 응답란은 비어 있습니다. 이름·연락처 등 개인정보를 적지 마세요.</p>
   <p>내려받은 HTML을 브라우저에서 열고 {mode==='teacher'?'':'응답을 작성한 뒤 창을 닫기 전에 '}인쇄(Ctrl/⌘+P)에서 A4와 ‘PDF로 저장’을 선택하세요. 머리글·바닥글을 끄고 긴 글의 끝이 잘리지 않았는지 확인한 뒤 내 기기에 저장하세요.</p>
   <p>음원 {book.media.local}개 · 대본 대체 {book.media.missing}개</p>
   <iframe title="정규권 미리보기" sandbox="" className="w-full h-[560px]" srcDoc={book.files[mode]}/>
   {profile.id===37&&<MockScores key={book.edition} units={book.units}/>}
   {profile.id!==37&&<><select aria-label="복습 단원" className={button+' max-w-full'} value={index} onChange={e=>setIndex(Number(e.target.value))}>{book.units.map((u,i)=><option key={i} value={i}>{i+1} {u.title}</option>)}</select>
   {profile.id===7&&<div className="space-y-2 rounded-lg border p-3">
    <button type="button" className={button} onClick={()=>save('everyEN-cards-'+book.digest.slice(0,12)+'.html',sightCards(book.units,book.digest))}>양면 낱말 카드 {book.report.headwords}장 받기</button>
    <p className="text-sm">앞면은 낱말, 뒷면은 해당 단원의 연습 문장입니다. 평가 전에는 치워 주세요. 인쇄할 때 A4 세로, 실제 크기, 양면 긴 쪽 넘김을 선택하세요. 먼저 한 장을 인쇄해 양쪽 카드 번호가 맞는지 확인한 뒤 점선을 따라 자르세요.</p>
   </div>}
   {profile.id===7&&<SightPractice key={book.edition} units={book.units}/>}
   <SkillCheck key={book.edition} units={book.units} index={index}/>
   <RangePlan key={index} unit={book.units[index]!} digest={book.edition}/></>}
   <PublisherPanel records={[book.report.market]}/>
   <h4 className="font-bold">같은 범위에서 비교하기</h4><p>{profile.measure}</p>
   {book.checks.map((v,i)=><p key={i}>{v.reason} {v.gap}</p>)}
   {profile.refs.map(([label,type,,url])=><a key={url} className="underline" target="_blank" rel="noreferrer" href={url}>{label} · {type}</a>)}
   <StudioStudy key={book.edition} digest={book.edition} verify={()=>request('study')}/>
  </div>}
 </section>
}
