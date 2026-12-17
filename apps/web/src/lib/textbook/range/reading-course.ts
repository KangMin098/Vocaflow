import type { Task, Unit } from './types'

// Each column (two practice items, test A, test B) keeps each key within one item of the others.
const keys=['BCBA', 'CBCA', 'ACBC', 'ABBC', 'CABB', 'ACCB', 'BCAA', 'CAAB', 'ABAC', 'CBAA', 'BACC', 'BACB', 'AABC', 'BCAC', 'BCCA', 'ABCB', 'BBAC', 'CACB', 'ACBA', 'CBAB']
const letters='ABC'
export function readingCourse(parts:string[]):Unit[]{
 const rows=parts.flatMap(part=>part.split(/\r?\n/).map(r=>r.trim()).filter(Boolean))
 if(rows.length!==100)throw Error('reading rows')
 return keys.map((order,i)=>{
  const header=rows[i*5]!.split('|')
  if(header.length!==4)throw Error('reading header '+i)
  const [title,goal,teach,follow]=header as [string,string,string,string]
  const tasks=Array.from({length:4},(_,j):Task=>{
   const cells=rows[i*5+j+1]!.split('|').map(x=>x.trim())
   if(cells.length!==7||cells.some(x=>!x))throw Error('reading item '+i+'-'+j)
   const [passage,best,other,third,evidence,why,words]=cells as [string,string,string,string,string,string,string]
   const key=order[j]!
   const choices=(i+j)%2?[other,third]:[third,other]
   choices.splice(letters.indexOf(key),0,best)
   return {
    text:passage+'\n'+choices.map((t,k)=>letters[k]+'. '+t).join('\n'),
    prompt:'글 전체에 가장 알맞은 제목의 기호를 쓰고, 선택을 뒷받침하는 본문 한 문장을 그대로 인용하세요.',
    answer:key+' · '+best+'\n근거 예시 · '+evidence,
    why:why+'\n어휘 · '+words,
    audio:passage,
   }
  })
  return {id:22,title,goal,teach,steps:tasks.slice(0,2),a:tasks[2]!,b:tasks[3]!,follow}
 })
}

const words=(s:string)=>s.toLowerCase().match(/[a-z]+(?:['’-][a-z]+)*/g)??[]
export function readingAudit(units:Unit[]){
 const blockers=new Set<string>()
 const seen=new Set<string>()
 const spans=new Map<string,number>()
 const lengths:number[]=[]
 const balance=Array.from({length:4},()=>[0,0,0])
 if(units.length!==20)blockers.add('독해 20단원 확인')
 for(const [i,u] of units.entries()){
  if(u.steps.length!==2)blockers.add('독해 연습 2개와 독립 평가 A/B 확인')
  for(const [j,t] of [...u.steps,u.a,u.b].entries()){
   const [passage='',...choices]=t.text.split('\n')
   const label=(i+1)+'단원 '+(['연습 1','연습 2','A','B'][j]??'?')
   const tokens=words(passage), normalized=tokens.join(' ')
   const floor=[75,90,105][Math.floor(i/4)]??110
   lengths.push(tokens.length)
   if(tokens.length<floor||tokens.length>floor+20)blockers.add(label+' 지문 길이 '+tokens.length)
   if(seen.has(normalized))blockers.add(label+' 지문 중복')
   seen.add(normalized)
   for(let k=0;k+12<=tokens.length;k++){
    const span=tokens.slice(k,k+12).join(' ')
    if(spans.has(span)&&spans.get(span)!==lengths.length)blockers.add(label+' 연속 12단어 재사용')
    spans.set(span,lengths.length)
   }
   if(t.audio!==passage)blockers.add(label+' 낭독 대본 불일치')
   const [title='',quote='',...extra]=t.answer.split('\n근거 예시 · ')
   const key=letters.indexOf(title[0]??'?')
   if(choices.length!==3||choices.some((s,n)=>!s.startsWith(letters[n]+'. ')||!words(s.slice(3)).length)||
      new Set(choices.map(s=>words(s.slice(3)).join(' '))).size!==3||key<0||title!==choices[key]?.replace('. ',' · '))blockers.add(label+' 제목 보기·정답 불일치')
   else if(balance[j])balance[j]![key]=balance[j]![key]!+1
   const pos=passage.indexOf(quote)
   if(extra.length||pos<0||!/[.!?]["”]?$/.test(quote)||(pos>0&&!/[.!?]["”]?\s$/.test(passage.slice(0,pos))))blockers.add(label+' 근거 문장 인용 확인')
   if(!t.why.includes('\n어휘 · '))blockers.add(label+' 어휘 설명 누락')
  }
 }
 if(balance.some(group=>group.some(n=>n<6||n>7)))blockers.add('독해 정답 위치 편중')
 return {passages:seen.size,words:lengths.reduce((x,y)=>x+y,0),lengths,balance,blockers:[...blockers]}
}
