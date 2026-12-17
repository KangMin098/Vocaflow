import {passageAudit} from './full'
import {readingAudit} from './reading-course'
import {listeningAudit} from './listening-audit'
import {describe,expect,it} from 'vitest'
import {fullMiddle} from './full-middle'
describe('middle volumes',()=>{
 for(const [index,min] of [10,12,36,20,35,8,10,8,16,22,14,8,12,8].entries())it('checks '+(index+19),()=>{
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

describe('independent evidence reading',()=>{
 it('balances titles independently in each paper and checks the source of every quote',()=>{
  const units=fullMiddle(22)
  expect(readingAudit(units)).toMatchObject({passages:80,balance:[[7,7,6],[6,7,7],[7,6,7],[6,7,7]],blockers:[]})
  units[0]!.a=units[1]!.b
  units[3]!.b.audio='different'
  units[7]!.a.answer+=' invented.'
  units[9]!.b.answer='X · missing'
  const error=readingAudit(units).blockers.join(' ')
  for(const cause of ['지문 중복','낭독 대본','근거 문장','보기·정답'])expect(error).toContain(cause)
 })
})

describe('advanced reading transfer',()=>{
 for(const [kind,start,size,min] of [[27,8,8,55],[28,10,12,55],[29,10,4,145]] as const){
  it('uses unseen sustained contexts in volume '+kind,()=>{
   const entire=fullMiddle(kind)
   expect(passageAudit(kind,entire).blockers).toEqual([])
   const units=entire.slice(start)
   expect(units).toHaveLength(size)
   const distinct=new Set<string>()
   for(const u of units){
    expect(u.steps).toHaveLength(2)
    for(const item of [...u.steps,u.a,u.b]){
     const tokens=item.text.toLowerCase().match(/[a-z]+(?:['’-][a-z]+)*/g)??[]
     expect(tokens.length).toBeGreaterThanOrEqual(min)
     const passage=tokens.join(' ')
     expect(distinct.has(passage)).toBe(false)
     distinct.add(passage)
    }
   }
  })
 }
})

it('rejects padded passages sharing twelve consecutive words and short transfer texts',()=>{
 const u=fullMiddle(29)
 u[0]!.a.text='Intro '+u[3]!.b.text
 u[1]!.b.text='A sentence.'
 expect(passageAudit(29,u).blockers.join(' ')).toMatch(/연속 12단어/)
 expect(passageAudit(29,u).blockers.join(' ')).toMatch(/단어 미만/)
})

it('makes each fact checking task self-contained and distinguishes people from records',()=>{
 const units=fullMiddle(32)
 for(const u of units){
  const [first,second]=u.steps
  const headline=first!.text.split('2025, the monthly number of distinct ')[1]!.split('.')[0]
  expect(headline).toBeTruthy()
  expect(second!.text).toContain('the monthly number of distinct '+headline)
  expect(second!.text).toContain('Counting policy')
  expect(second!.text).toContain('Monthly records')
  expect(second!.text).not.toContain('person or group')
  expect(second!.prompt).not.toContain('앞의 주장')
  expect(second!.answer).toMatch(/코드|한 번만/)
 }
 expect(units[6]!.b.text).toContain('may vote more than once')
})
