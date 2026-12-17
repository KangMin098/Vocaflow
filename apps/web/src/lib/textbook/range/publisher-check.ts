import type {Unit} from './types'
import {references} from './publisher-data'
import {catalog} from './catalog'

export type Metric='units'|'headwords'|'practice'|'listening'|'fullTest'|'shortVowels'|'longest'|'reference'
export type Reference={
 kind:number;edition:string;publisher:string;age:string;url:string;metric:string;value:number
 basis:string;limits:string;measure:Metric;checked:string;digest:string
}
export type MarketRecord={
 kind:number;name:string;age:string;level:string;outcome:string;digest:string
 ref:Reference|null;measured:number|null;delta:number|null;state:'matched'|'context'|'stale'|'missing'
 units:number;practice:number;audioScripts:number;headwords:number;publication:false;marketWin:null
}

const wordCount=(t:Unit['a'])=>t.text.match(/[a-z]+(?:['’-][a-z]+)*/gi)?.length??0
export function publisherCheck(kind:number,units:Unit[],digest:string,headwords:number,valid:boolean):MarketRecord{
 const profile=catalog[kind-1]!
 const tasks=units.flatMap(u=>u.steps)
 const base={kind,name:profile.name,age:profile.age,level:profile.level,outcome:profile.measure,digest,
  units:units.length,practice:tasks.length,audioScripts:tasks.filter(t=>t.audio).length,headwords,publication:false as const,marketWin:null}
 const ref:Reference|null=references.find(v=>v.kind===kind)??null
 const empty={...base,ref,measured:null,delta:null}
 if(!ref)return {...empty,state:'missing'}
 if(!valid||ref.digest!==digest)return {...empty,state:'stale'}
 let measured:number|null=null
 switch(ref.measure){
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
 if(measured===null)return {...empty,state:'context'}
 return {...base,ref,measured,delta:measured-ref.value,state:'matched'}
}
