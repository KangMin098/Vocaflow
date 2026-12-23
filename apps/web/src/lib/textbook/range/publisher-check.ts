import {scopeNotes,type ScopeNote} from './publisher-scope'
import type {Unit} from './types'
import {references} from './publisher-data'
import {catalog} from './catalog'

export type Metric='miniReading'|'units'|'headwords'|'practice'|'listening'|'fullTest'|'shortVowels'|'longest'|'reference'
export type Reference={
 kind:number;edition:string;publisher:string;age:string;url:string;metric:string;value:number
 basis:string;limits:string;measure:Metric;checked:string;digest:string
}
export type MarketRecord={
 scopeNote?:ScopeNote
 kind:number;name:string;age:string;level:string;outcome:string;digest:string
 ref:Reference|null;measured:number|null;delta:number|null;state:'matched'|'context'|'stale'|'missing'
 units:number;practice:number;audioScripts:number;headwords:number;publication:false;marketWin:null
}

// 34번 독해 미니 14회 원고(mini34.ts · 37번 재구성)의 해시 — 원고나 출처 문구가 바뀌면 비교는 「판본 재확인」으로 돌아간다.
const miniDigest='befc392b4170ed0a3ffc3c761ea5aba76485e3638c75dd29aa50e2289e5ae62e'
const wordCount=(t:Unit['a'])=>t.text.match(/[a-z]+(?:['’-][a-z]+)*/gi)?.length??0
export function publisherCheck(kind:number,units:Unit[],digest:string,headwords:number,valid:boolean):MarketRecord{
 const profile=catalog[kind-1]!
 const tasks=units.flatMap(u=>u.steps)
 const base={kind,name:profile.name,age:profile.age,level:profile.level,outcome:profile.measure,digest,
  units:units.length,practice:tasks.length,audioScripts:tasks.filter(t=>t.audio).length,headwords,publication:false as const,marketWin:null}
 const original=references.find(v=>v.kind===kind)??null
 const ref:Reference|null=kind===34&&original&&digest===miniDigest
  ? {...original,digest,measure:'miniReading',
     basis:'NE능률 ISBN 9791125353720. 회당 독해 10문항을 기준으로 기본 10회와 추가 2회를 포함합니다. 자체 확인 A·B는 제외합니다.',
     limits:'시판 고2와 자사 고3의 수록 회차만 대조합니다. 자사 37번 문항을 재구성해 중복 노출이 가능하며 난도와 제한 시간은 동등성이 확인되지 않았습니다.'}
  :original
 const empty={...base,ref,measured:null,delta:null}
 if(!ref)return {...empty,state:'missing'}
 if(!valid||ref.digest!==digest)return {...empty,state:'stale'}
 let measured:number|null=null
 switch(ref.measure){
  case 'miniReading':
   if(units.length===14&&units.every(u=>u.steps.length===10&&u.steps.every(t=>!t.audio&&/^[1-5]$/.test(t.answer))))measured=units.length
   break
  case 'units':measured=units.length;break
  case 'headwords':if(headwords>0)measured=headwords;break
  case 'practice':measured=tasks.length;break
  case 'fullTest':measured=units.filter(u=>u.steps.length===43&&[...u.steps,u.a,u.b].filter(t=>t.audio).length===17).length;break
  case 'listening':measured=units.filter(u=>u.steps.length===20&&u.steps.every(t=>t.audio)).length;break
  case 'shortVowels':measured=units.filter(u=>/^[aeiou] 소리로 읽기(?: ·|$)/.test(u.title)).length;break
  case 'longest':measured=Math.max(...units.flatMap((u,i)=>{
   const lengths=u.steps.map(wordCount)
   return i<12?lengths:[lengths.reduce((a,b)=>a+b,0)]
  }));break
 }
 if(measured===null){
  const scopeNote=scopeNotes[kind]
  return {...empty,state:'context',...(scopeNote?.digest===digest?{scopeNote}:{})}
 }
 return {...base,ref,measured,delta:measured-ref.value,state:'matched'}
}
