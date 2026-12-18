import {apexAudit} from './apex33'
import {describe,it,expect} from 'vitest'
import {fullUpper} from './full-upper'
const norm=(x:string)=>x.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu,'')
describe('upper originals',()=>{
 it.each([16,6,8,8,10,8,6,6,6,8,6,6].map((n,i)=>[i+33,n]))('family %i has %i units',(id,n)=>{
 const units=fullUpper(id!)
 expect(units.length).toBe(n)
 const texts=new Set<string>()
 for(const u of units){
 expect(u.id).toBe(id)
 const ts=[...u.steps,u.a,u.b]
 expect(ts.length).toBeGreaterThanOrEqual(4)
 if(id===37){expect(ts.length).toBe(45);expect(ts.filter(x=>x.audio)).toHaveLength(17)}
 for(const t of ts){
 for(const f of [t.text,t.prompt,t.answer,t.why]){expect(f.trim()).toBeTruthy();expect(f).not.toContain('undefined')}
 const s=norm(t.text.replace(/^(듣기|독해) \d+번 · /,''))
 expect(texts.has(s),s).toBe(false);texts.add(s)
 }
 }
 })
})

it('keeps shared notices consistent across book variants',()=>{
 for(const id of [33,38,40,42]){
  const tasks=fullUpper(id).flatMap(u=>[...u.steps,u.a,u.b])
  for(const task of tasks){
   if(task.text.includes('service stairs'))expect(task.prompt).not.toContain('비상용 계단')
   expect(task.text).not.toContain('A free delivery requires')
   expect(task.why).not.toContain('A free delivery requires')
  }
 }
})

it('keeps timed assessment types aligned with their practice and keyed options',()=>{
 const units=fullUpper(33)
 expect(apexAudit(units)).toEqual([])
 units[8]!.a.answer='① invalid'
 units[9]!.b.prompt=units[9]!.a.prompt
 units[10]!.a.text=units[10]!.steps[0]!.text
 units[11]!.b.prompt=units[11]!.b.prompt.replace('초','분')
 expect(apexAudit(units)).toEqual(expect.arrayContaining(['9강 다섯 보기와 정답 일치 확인','10강 연습과 평가 유형 대응 확인','11강 독립 지문 확인','12강 시간 제한 전후 근거 기록 확인']))
})
