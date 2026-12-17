import { describe,it,expect } from 'vitest'
import { randomUUID } from 'node:crypto'
import { units,assess,validate,stimulus } from './range'
import { pages } from './pages'
import { catalog } from './catalog'
import { independent,importBank } from './bank'
describe('market workshops',()=>{
 it('has all 44 profiles and two separate reserves per unit',()=>{
  expect(units.map(u=>u.id)).toEqual(Array.from({length:44},(_,i)=>i+1))
  expect(catalog.every(p=>p.target&&p.refs.length&&p.measure)).toBe(true)
  expect(catalog.map(p=>p.before).filter(s=>s==='대조')).toHaveLength(5)
  validate(units)
  independent(units)
  expect(new Set(units.flatMap(u=>[stimulus(u.a),stimulus(u.b)])).size).toBe(88)
 })
 it('blocks reused and empty content',()=>{
  const u=units[19]!
  expect(()=>validate([{...u,a:u.steps[0]!}])).toThrow()
  expect(()=>validate([{...u,steps:[]}])).toThrow()
  expect(()=>validate([{...u,a:{...u.a,why:''}}])).toThrow()
  expect(()=>validate([{...u,b:{...u.a,text:'  '+u.a.text+'!'}}])).toThrow()
 })
 it('keeps answer keys and the other form out of each student file',()=>{
  const u=units[20]!
  const mark=(t:typeof u.a,s:string)=>({...t,text:s,answer:'SECRET',why:'NEVER'})
  const files=pages({...u,a:mark(u.a,'TEST_A'),b:mark(u.b,'TEST_B'),steps:[mark(u.a,'<img>')]},'hash','.')
  expect(files.student).toContain('&lt;img&gt;')
  expect(files.student).not.toContain('TEST_A')
  expect(files.a).not.toContain('TEST_B')
  expect(files.b).not.toContain('TEST_A')
  for(const page of [files.student,files.a,files.b])expect(page).not.toMatch(/SECRET|NEVER/)
  expect(files.teacher).toContain('SECRET')
 })
 it('checks declaration and a new reserve against old passages',()=>{
  const u=units[18]!
  const bank={entries:[{unit:u,reference:'right-owner-v1'}],original:true,transfer:'claude-review-only'}
  expect(()=>importBank(bank,units)).toThrow()
  expect(()=>importBank({...bank,original:false},units)).toThrow()
  const fresh={...u,a:{...u.a,text:'Alice will return the compass.'},b:{...u.b,text:'Mira has two extra crayons.'}}
  expect(importBank({...bank,entries:[{unit:fresh,reference:'right-owner-v2'}]},units)).toHaveLength(1)
 })
 it('rejects repeated sessions, missing blind answers and mismatched judgment counts',()=>{
  const u=units[0]!
  const votes=Array.from({length:3},(_,i)=>({session:randomUUID(),models:['claude-test'],promptHash:'a'.repeat(64),result:i===2?{match:'partial',checks:['pass','pass','hold','pass'],gap:'gap',reason:'reason'}:['a','b','c','d']}))
  expect(assess(votes,u).checks).toContain('hold')
  expect(()=>assess([votes[0]!,votes[0]!,votes[2]!],u)).toThrow()
  expect(()=>assess(votes,{...u,steps:[]})).toThrow()
  expect(()=>assess([{...votes[0]!,result:[]},...votes.slice(1)],u)).toThrow()
 })
})
