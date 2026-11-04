// apps/web/src/components/csat/diagnosis/map/ManagedStudyPlan.tsx
'use client'
import { useEffect,useRef,useState } from 'react'
import Link from 'next/link'
import { ArrowRight,Save } from 'lucide-react'
import { useStoryAuthGuard } from '@/components/library/story/use-story-auth-guard'
import type { LearnerCatalog } from '@/lib/csat/map/management/model'
import type { readManagedPlans } from '@/lib/csat/map/management/managed-plan-server'
import s from './managed.module.css'
import { track } from '@/lib/analytics/client'
type Plans=Awaited<ReturnType<typeof readManagedPlans>>
type Props={initial:Plans;catalog:LearnerCatalog|null;viewerId:string;initialWorkspace?:string}
export function ManagedStudyPlan(props:Props) {
  return <OwnerStudyPlan key={props.viewerId} {...props}/>
}
function OwnerStudyPlan({initial,catalog,viewerId,initialWorkspace}:Props) {
  const {guard,status}=useStoryAuthGuard(viewerId)
  const live=useRef(false)
  const [data,setData]=useState(initial);const [selected,setSelected]=useState(initialWorkspace??initial.plans[0]?.workspaceId??catalog?.workspaces[0]?.id??'')
  const [busy,setBusy]=useState(false);const [error,setError]=useState('');const [message,setMessage]=useState('')
  const pending=useRef<{sig:string;key:string}|null>(null)
  useEffect(()=>{
    live.current=true
    const unsubscribe=guard.subscribe(()=>{if(guard.status!=='same')setBusy(false)})
    return()=>{live.current=false;unsubscribe()}
  },[guard])
  const saved=data.plans.find(p=>p.workspaceId===selected);const current=catalog?.workspaces.find(w=>w.id===selected)
  const available=current?catalog!.materials.filter(m=>current.materialIds.includes(m.id)&&['explanation','practice'].includes(m.role)):[]
  const options=[...new Map([...(catalog?.workspaces??[]).map(w=>[w.id,w.name] as const),...data.plans.map(p=>[p.workspaceId,p.title] as const)]).entries()]
  async function save() {
    const token=guard.token();const isCurrent=()=>live.current&&guard.isCurrent(token)
    if(!isCurrent()||!catalog?.releaseId||!current)return
    const sig=JSON.stringify([catalog.releaseId,selected,saved?.version??0])
    const request=pending.current?.sig===sig?pending.current:{sig,key:crypto.randomUUID()};pending.current=request
    setBusy(true);setError('');setMessage('')
    try {
      const response=await fetch('/api/csat/learning-map/plan',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({releaseId:catalog.releaseId,workspaceId:selected,expectedVersion:saved?.version??0,clientKey:request.key})})
      const result=await response.json();if(!isCurrent())return;if(!response.ok)throw Error(result.error??'계획을 저장하지 못했어요.')
      const fresh=await fetch('/api/csat/learning-map/plan',{cache:'no-store'});const body=await fresh.json();if(!isCurrent())return;if(!fresh.ok)throw Error(body.error??'저장 결과를 읽지 못했어요. 같은 요청으로 다시 시도해 주세요.')
      setData(body);pending.current=null;setMessage('계획을 저장했어요. 활동을 열어 보는 것만으로 성취가 기록되지는 않아요.')
    } catch(e) {if(isCurrent())setError(e instanceof Error?e.message:'계획 저장 실패')}finally{if(isCurrent())setBusy(false)}
  }
  if(status==='changed')return <section className={s.root}><h2>계정을 다시 확인해 주세요</h2><p>이전 계정의 계획을 숨겼어요. 현재 계정으로 화면을 다시 열어 주세요.</p><Link className={s.link} href="/csat/map-plan">다시 열기</Link></section>
  if(status==='checking')return <section className={s.root} aria-busy="true"><p role="status">계정을 확인하고 있어요.</p></section>
  return <section className={`${s.root} ${s.planRoot}`} aria-busy={busy}><header className={s.header}><div><span className={s.caption}>버전별 학습계획</span><h2>정한 순서대로 이어가기</h2><p>저장할 때의 학습 기준과 자료 구성을 보존해요. 새 기준으로 바꾸면 새 계획 버전을 남겨요.</p></div><Link className={s.link} href="/csat/diagnosis?tab=map&view=full">학습지도로 <ArrowRight size={15}/></Link></header>
    {options.length>0&&<label className={s.planSelect}><span>학습 묶음</span><select value={selected} disabled={busy} onChange={e=>{setSelected(e.target.value);pending.current=null;setError('');setMessage('');track({name:'csat_map_node_opened',props:{kind:'track'}})}}>{options.map(([id,name])=><option key={id} value={id}>{name}</option>)}</select></label>}
    {error&&<p role="alert" className={s.notice}>{error}</p>}{message&&<p role="status" className={s.notice}>{message}</p>}
    {saved?<><h3>{saved.title} · 저장 {saved.version}판</h3><p>{saved.goal}</p>{catalog?.releaseId!==saved.releaseId&&<p className={s.notice}>현재 지도와 다른 기준으로 저장한 계획이에요. 기존 자료로 이어가거나 새 기준을 확인한 뒤 계획을 갱신할 수 있어요.</p>}<ol className={s.materials}>{saved.materials.map(m=><li key={m.id}><Link href={m.href}><span>{m.title}</span><ArrowRight size={15}/></Link></li>)}</ol><details><summary>계획 이력</summary><ul>{saved.history.map(h=><li key={h.version}>저장 {h.version}판 · {h.createdAt.slice(0,10)}</li>)}</ul></details></>:selected&&<p>아직 이 묶음의 계획을 저장하지 않았어요.</p>}
    {current&&<><h3>{saved?'현재 기준으로 갱신할 자료':'계획에 넣을 자료'}</h3><ul className={s.materials}>{available.map(m=><li key={m.id}>{m.title}</li>)}</ul><button className={s.savePlan} disabled={busy||status!=='same'||!data.installed||!available.length} onClick={save}><Save size={15}/>{saved?'현재 기준으로 새 계획 저장':'이 구성으로 계획 저장'}</button>{!available.length&&<p>계획에 넣을 설명·연습 자료를 준비하고 있어요.</p>}</>}
    {!options.length&&<p>지도에서 학습 묶음을 선택하면 계획을 정할 수 있어요.</p>}
    <Link className={s.link} href="/csat/diagnosis?tab=map&view=full&map_legacy=1">기존 확인·학습계획 이어가기</Link>
  </section>
}
