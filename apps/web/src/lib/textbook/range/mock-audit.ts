import type { Task, Unit } from './types'

// Internal editorial screen calibrated to the four local exam profiles.
// A match is a reason to inspect an edition, never evidence of learning gains.
const tokens=(s:string)=>s.normalize('NFKC').toLowerCase().match(/[a-z]+(?:[-’'][a-z]+)*/g)??[]
const marks=['①','②','③','④','⑤']
const points=(t:Task)=>Number(t.prompt.match(/\[([23])점\]/)?.[1]??0)
const passage=(t:Task)=>tokens(t.text.replace(/^독해\s*\d+번\s*·[^\n]*\n/u,''))
const reference=[5225,4928,5090,5273] // 2026 main, June, Sept; 2027 June
const minWords=Math.min(...reference),maxWords=Math.max(...reference)
export function mockAudit(units:Unit[]){
 const holds=new Set<string>()
 const listening=new Set<string>()
 const captions=new Set<string>()
 const windows=new Map<string,number>()
 const options:number[][]=[]
 const rounds=units.map((u,i)=>{
  const items=[...u.steps,u.a,u.b],hear=items.slice(0,17),read=items.slice(17)
  const hold=(s:string)=>holds.add((i+1)+'회 '+s)
  if(hear.some(t=>!t.audio)||read.some(t=>t.audio)||read.length!==28)hold('듣기 1~17번·독해 18~45번 순서 확인')
  if(hear.some(t=>/[?？.!。]\s*에 해당하는/u.test(t.prompt)))hold('듣기 발문과 지시문 연결 오류')
  for(const [j,t] of items.entries()){
   const order=j+1
   if(!t.text.startsWith((order<=17?'듣기 ':'독해 ')+order+'번 · '))hold(order+'번 문항 순서 확인')
   if((t.prompt.match(/\[[23]점\]/g)??[]).length!==1)hold(order+'번 배점 표시 확인')
   if(order>17)continue
   const caption=t.text.replace(/^듣기 \d+번 · /,'').normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu,'')
   if(!caption||captions.has(caption))hold(order+'번 듣기 제목 누락 또는 중복')
   captions.add(caption)
   const script=tokens(t.audio??'').join(' ')
   if(!script||listening.has(script))hold(order+'번 듣기 대본 누락 또는 중복')
   listening.add(script)
   if(script&&tokens(t.text+' '+t.prompt).join(' ').includes(script))hold(order+'번 학습지에 청취 원문 노출')
  }
  const total=(a:Task[])=>a.reduce((n,t)=>n+points(t),0)
  if(total(hear)!==37||total(read)!==63||items.some(t=>!points(t)))hold('문항별 2·3점과 듣기 37점·독해 63점 확인')
  const keys=read.map(t=>Number(t.answer))
  const buckets=marks.map((_,j)=>keys.filter(k=>k===j+1).length)
  if(buckets.some(n=>n===0||n>11))hold('정답 번호 쏠림')
  for(const [j,prior] of options.entries()){
   const shifts=marks.map((_,d)=>keys.filter((k,n)=>(k-prior[n]!+5)%5===d).length)
   if(Math.max(...shifts)>=20)hold((j+1)+'회와 정답 배열 반복·규칙 이동')
  }
  options.push(keys)
  let words=0,uniqueWords=0
  const bodies=new Map<string,number>()
  const shared=new Set<number>()
  for(const [j,t] of read.entries()){
   const choices=t.prompt.split(/\n[ \t]*[①②③④⑤][ \t]+/u).slice(1).map(x=>x.trim().replace(/\s+/g,' '))
   if(!/^[1-5]$/.test(t.answer)||choices.length!==5||choices.some(v=>!v)||new Set(choices).size!==5||
    marks.some((m,k)=>t.prompt.split('\n').filter(line=>/^\s*[①②③④⑤]\s+/.test(line))[k]?.trim()[0]!==m))hold((j+18)+'번 5개 보기·정답 번호 확인')
   if(j+18===43&&/^\s*\(D\)/m.test(t.text)){
    const orders=choices.map(option=>(option.match(/[A-D]/g)??[]).join(''))
    if(new Set(orders).size!==5||orders.some(order=>[...order].sort().join('')!=='BCD'))hold('43번 도입부 제외 B·C·D 배열 확인')
   }
   if(j+18===44){
    const tagged=t.text.split('\n').flatMap(line=>{
     const part=line.match(/^\s*\(([A-D])\)/)?.[1]
     return part?(line.match(/[①②③④⑤]/g)??[]).map(mark=>({part,mark})):[]
    })
    if(tagged.length&&(tagged.length!==5||tagged.some(({part,mark},q)=>{
     const option=choices[q]??''
     return mark!==marks[q]||/[①②③④⑤]/.test(option)||(/^[A-D]의/.test(option)&&!option.startsWith(part+'의'))
    })))hold('44번 지문 표시와 보기 순서 확인')
   }
   const body=passage(t)
   words+=body.length
   const num=j+18
   const group=num===42?41:num>=44?43:num
   const key=body.join(' ')
   if(!key)hold(num+'번 영어 본문 누락')
   if(group===num){
    if(bodies.has(key))hold(num+'번 별도 문항에 동일 지문 사용')
    else {bodies.set(key,num);uniqueWords+=body.length}
   }else if(bodies.get(key)!==group)hold(num+'번 공유 지문 내용 불일치')

   for(let p=0;p+20<=body.length;p++){
    const s=body.slice(p,p+20).join(' ')
    const prior=windows.get(s)
    if(prior===undefined)windows.set(s,i)
    else if(prior!==i)shared.add(j+18)
   }
  }
  if(shared.size)hold('다른 회차와 20단어 이상 연속 중복 '+[...shared].join(', ')+'번')
  if(words<minWords||words>maxWords)hold('독해 분량 '+words+'단어 · 내부 대조 범위 '+minWords+'~'+maxWords)
  const blankLoad=read.slice(13,17).map(t=>{
   const text=passage(t)
   return {words:text.length,longPercent:text.length?Math.round(text.filter(word=>word.length>=8).length*1000/text.length)/10:0}
  })
  return {blankLoad,words,uniqueWords,passages:bodies.size,hearingPoints:total(hear),readingPoints:total(read),buckets,shared:[...shared]}
 })
 return {rounds,blockers:[...holds],minWords,maxWords}
}
