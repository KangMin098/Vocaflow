import type { Unit } from './types'
export function mockScore(unit:Unit, responses:string[]){
 const tasks=[...unit.steps,unit.a,unit.b]
 if(unit.id!==37||tasks.length!==45)throw Error('mock_form')
 const group=(start:number,end:number)=>{
  let earned=0,marked=0,possible=0,missing=0,invalid=0
  const retry:number[]=[]
  for(let i=start;i<end;i++){
   const t=tasks[i]!
   const points=Number(t.prompt.match(/\[([23])점\]/)?.[1])
   if(!points)throw Error('mock_weight')
   const value=responses[i]??''
   if(value===''){missing++;continue}
   if(i<17&&value==='audio'){invalid++;continue}
   if(value!=='blank'&&!(i<17?['yes','no'].includes(value):/^[1-5]$/.test(value)))throw Error('mock_response')
   marked++
   possible+=points
   if(value===(i<17?'yes':t.answer))earned+=points
   else retry.push(i+1)
  }
  return {earned,marked,possible,missing,invalid,retry}
 }
 const listening=group(0,17),reading=group(17,45)
 const total=listening.invalid||listening.missing||reading.missing?null:listening.earned+reading.earned
 return {listening,reading,total}
}
