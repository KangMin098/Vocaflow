import {sightCards} from './sight-cards'
import {it,expect} from 'vitest'
import {fullUnits,inspectVolume} from './full'
import {spellingAudit} from './spelling-audit'

it('covers every word in both guided sentences and both independent forms',()=>{
 const u=fullUnits(7)
 expect(spellingAudit(u)).toEqual({words:110,sentences:220,blockers:[]})
 expect(inspectVolume(7,u,'everyEN · 자체 개발 원고').minimum).toBe(55)
 expect(spellingAudit(u.slice(0,-1)).blockers).toContain('받아쓰기 목표어 110개 미만')
})
it('detects target, transcript, hint, blank and repetition defects',()=>{
 const u=fullUnits(7)
 u[0]!.a.text+=' WE'
 u[1]!.steps[1]!.prompt+='see'
 u[2]!.a.answer='They like ducks.'
 u[3]!.a.audio='She sees a ball.'
 u[4]!.b.text+=' ＿＿'
 u[5]!.a.audio=u[5]!.b.audio!
 u[6]!.headwords=['she','she']
 const got=spellingAudit(u).blockers.join(' ')
 for(const s of ['평가 A 목표 철자 노출','연습 2 목표 철자 노출','대본과 정답 불일치','목표어 두 개와','칸 수 확인','듣기 문장 반복','새 목표어 두 개'])expect(got).toContain(s)
})

it('aligns each duplex pair and never prints independent test sentences on the back',()=>{
 const units=fullUnits(7)
 const html=sightCards(units,'a'.repeat(64))
 const pages=html.split('<section>').slice(1)
 expect(pages).toHaveLength(22)
 const ids=(page:string)=>[...page.matchAll(/data-card="([0-9]+)"/g)].map(m=>m[1])
 for(let i=0;i<22;i+=2){
  const a=ids(pages[i]!),b=ids(pages[i+1]!)
  expect(a.length).toBe(10)
  expect(a.map((_,j)=>a[j^1])).toEqual(b)
 }
 const sentences=[...html.matchAll(/<p>(.*?)<\/p>/g)].map(m=>m[1]!.replace(/<\/?b>/g,''))
 expect(sentences.sort()).toEqual(units.flatMap(u=>u.steps.map(t=>t.audio)).sort())
 expect(sentences.some(line=>units.some(u=>u.a.audio===line||u.b.audio===line))).toBe(false)
})

it('requires a capital I on the card and in dictation',()=>{
 const u=fullUnits(7)
 expect(u[10]!.headwords).toContain('I')
 u[10]!.steps[0]!.text+=' i'
 u[11]!.a.audio='Here i am.'
 expect(spellingAudit(u).blockers).toEqual(expect.arrayContaining(['11단원 대명사 I 대문자 확인','12단원 대명사 I 대문자 확인']))
})

it('attaches the Korean particle to a stable Korean noun',()=>{
 for(const u of fullUnits(7)) expect(u.teach).toContain('두 낱말('+u.headwords!.join(' / ')+')을 읽고')
})

it('blocks non-target spelling cues on both independent forms',()=>{
 const u=fullUnits(7)
 u[2]!.b.text+=' · 참고 낱말 fruit'
 u[6]!.a.prompt+=' key'
 expect(spellingAudit(u).blockers).toEqual(expect.arrayContaining(['3단원 평가 B 평가 철자 힌트 금지','7단원 평가 A 평가 철자 힌트 금지']))
})
