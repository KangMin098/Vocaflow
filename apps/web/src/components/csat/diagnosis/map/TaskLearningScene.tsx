// apps/web/src/components/csat/diagnosis/map/TaskLearningScene.tsx
'use client'
import { useState } from 'react'
import { ArrowDown,BookOpen,MousePointer2,CircleCheck } from 'lucide-react'
import { TASK_SCENES } from '@/lib/csat/map/task-scenes'
import { track } from '@/lib/analytics/client'
import s from './task-scene.module.css'

/** Authored examples only: changing the focus never grades or writes a learner record. */
export function TaskLearningScene({task,criterion}:{task:string;criterion:string}) {
  const [selection,setSelection]=useState<{task:string;index:number}>({task,index:0})
  const scene=TASK_SCENES[task]
  const index=selection.task===task?selection.index:0
  if(!scene)return <section className={s.scene}><BookOpen size={24} aria-hidden="true"/><h3>어떤 힘을 살펴보나요?</h3><p>{criterion}</p><small>이 항목의 대조 예문을 준비하고 있어요.</small></section>
  const active=scene.variants[index]
  return <section className={s.scene} data-testid="task-learning-scene" aria-labelledby="task-scene-title">
    <div className={s.heading}><span className={s.icon}><BookOpen size={19} aria-hidden="true"/></span><div><small>이런 힘이에요</small><h3 id="task-scene-title">{scene.aim}</h3></div></div>
    <p className={s.prompt}><MousePointer2 size={14} aria-hidden="true"/>{scene.prompt}</p>
    <div className={s.choices} aria-label="대조 예문">{scene.variants.map((item,i)=><button type="button" key={item.label} aria-pressed={index===i} onClick={()=>{setSelection({task,index:i});track({name:'csat_path_chosen',props:{axis:'map_detail',need:'none',action:'go',source:'task',tab:'overview',comparison:i===0?0:1}})}}><span className={s.label}>{item.label}{index===i && <CircleCheck size={13} aria-hidden="true"/>}</span><span lang="en" className={s.sentence}>{item.before}<mark>{item.focus}</mark>{item.after}</span></button>)}</div>
    <div className={s.meaning} aria-live="polite" data-testid="task-scene-explanation"><ArrowDown size={20} aria-hidden="true"/><strong>{active.meaning}</strong><p>{active.reason}</p></div>
    <small className={s.note}>직접 만든 비교 예문 · 선택은 수행 기록에 반영하지 않아요.</small>
  </section>
}
