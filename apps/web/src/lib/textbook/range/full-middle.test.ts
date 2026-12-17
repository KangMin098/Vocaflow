import {listeningAudit} from './listening-audit'
import {describe,expect,it} from 'vitest'
import {fullMiddle} from './full-middle'
describe('middle volumes',()=>{
 for(const [index,min] of [10,12,36,10,35,8,10,8,8,10,10,8,12,8].entries())it('checks '+(index+19),()=>{
  const id=index+19, units=fullMiddle(id)
  expect(units.length).toBeGreaterThanOrEqual(min)
  const texts=new Set(), words=new Set()
  for(const u of units){
   expect(u.id).toBe(id)
   expect(u.steps.length).toBeGreaterThanOrEqual(2)
   const tasks=[...u.steps,u.a,u.b]
   for(const task of tasks){
    for(const s of [task.text,task.answer,task.prompt,task.why,u.title,u.goal,u.teach,u.follow]){
     expect(s.trim()).not.toEqual('')
     expect(s).not.toMatch(/undefined|NaN/)
    }
    const t=task.text.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu,'')
    expect(texts.has(t),task.text).toBe(false)
    texts.add(t)
    if(id===23)expect(task.audio).toMatch(/^[A-Za-z\s.,?!'’-]+$/)
   }
   if([19,20,31].includes(id)){
    expect(u.headwords!.length).toBeGreaterThanOrEqual(2)
    for(const w of u.headwords!){
     expect(words.has(w)).toBe(false)
     words.add(w)
     expect(tasks.flatMap(t=>t.text.toLowerCase().match(/[a-z]+/g)||[])).toContain(w)
    }
   }
  }
 })
})

describe('listening course',()=>{
 it('separates exams, extra forms and spaced word checks',()=>{
  const units=fullMiddle(23)
  expect(listeningAudit(units)).toEqual({rounds:20,items:400,tests:7,words:70,blockers:[]})
 })
 it('rejects copied scripts, bad scoring spans and references to future rounds',()=>{
  const u=fullMiddle(23)
  u[9]!.steps[0]!.audio=u[8]!.steps[0]!.audio!
  u[28]!.steps[0]!.why='듣기 모의 20회에 나온 단어'
  u[8]!.a.answer='unrelated'
  const errors=listeningAudit(u)!.blockers.join(' ')
  expect(errors).toContain('대본 중복')
  expect(errors).toContain('출제 범위')
  expect(errors).toContain('빈칸')
 })
})
