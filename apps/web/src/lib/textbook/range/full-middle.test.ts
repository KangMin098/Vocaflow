import {describe,expect,it} from 'vitest'
import {fullMiddle} from './full-middle'
describe('middle volumes',()=>{
 for(const [index,min] of [10,12,36,10,8,8,10,8,8,10,10,8,12,8].entries())it('checks '+(index+19),()=>{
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
