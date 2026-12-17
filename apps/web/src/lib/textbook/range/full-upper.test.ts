import {describe,it,expect} from 'vitest'
import {fullUpper} from './full-upper'
const norm=(x:string)=>x.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu,'')
describe('upper originals',()=>{
 it.each([8,6,8,8,4,8,6,6,6,8,6,6].map((n,i)=>[i+33,n]))('family %i has %i units',(id,n)=>{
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
