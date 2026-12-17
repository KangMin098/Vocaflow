import type {Unit} from './types'

const frames=['It is','I see','I have','I like','I can','May I have','There is',"Let's",'I feel','Where is my','I need','Please']
const normalized=(line:string)=>line.toLowerCase().replace(/[^a-z]/g,'')

export function patternAudit(units:Unit[]):{blockers:string[]}{
 const blockers=new Set<string>()
 const titles=new Set<string>()
 const used=new Set<string>()
 const seen=new Set<string>()
 const demos=new Set(units.flatMap(u=>[...u.teach.matchAll(/“([^”]+)”/g)].map(m=>normalized(m[1]!))))
 if(units.length<12)blockers.add('말하기 주제 12단원 미만')
 for(const [i,u] of units.entries()){
  const scope=(i+1)+'단원 '
  const title=u.title.trim()
  if(u.id!==5||!title||titles.has(title))blockers.add(scope+'말하기 주제 확인')
  titles.add(title)
  if(u.steps.length!==2)blockers.add(scope+'연습 두 장면 확인')
  const model=u.teach.match(/“([^”]+)”/)?.[1]??''
  const frame=frames.find(f=>model.startsWith(f+' '))
  if(!frame||used.has(frame))blockers.add(scope+'도입 시범과 새 말틀 확인')
  if(frame)used.add(frame)
  if(!u.teach.includes('가림')||!['관찰','도움','전이','첫 기록'].every(k=>u.follow.includes(k)))blockers.add(scope+'가림 및 관찰·전이 지침 확인')
  const pictures=new Set<string>()
  const cues=new Set<string>()
  const stages=[u.steps[0],u.steps[1],u.a,u.b]
  for(const [j,t] of stages.entries()){
   const where=scope+['연습 1','연습 2','평가 A','평가 B'][j]+' '
   if(!t){blockers.add(where+'활동 누락');continue}
   const art=t.art?.trim()??''
   const cue=t.text.split('·').at(-1)?.trim()??''
   if(!art||pictures.has(art)||!cue||cues.has(cue))blockers.add(where+'독립 그림과 상황 확인')
   pictures.add(art)
   cues.add(cue)
   const answer=normalized(t.answer)
   if(seen.has(answer)||demos.has(answer))blockers.add(where+'시범 또는 활동 문장 재사용')
   seen.add(answer)
   const question=frame==='May I have'||frame==='Where is my'
   if(!frame||!t.answer.startsWith(frame+' ')||!t.answer.endsWith(question?'?':'.')||!answer.slice(normalized(frame).length)){
    blockers.add(where+'목표 말틀과 완결 문장 확인')
   }
   if(!frame||!t.why.includes(frame)||!t.why.includes(cue))blockers.add(where+'말틀과 상황 채점 기준 확인')
   if(!t.prompt.trim()||!frame||(j===0&&!t.prompt.includes(frame))||(j===1&&!t.prompt.includes('가리'))||(j>=2&&!t.prompt.includes('혼자'))){
    blockers.add(where+'단계별 발문 확인')
   }
   if(j>0&&(/[a-z]/i.test(t.text+' '+t.prompt+' '+art)||t.audio?.trim()))blockers.add(where+'영어 단서 노출')
  }
 }
 return {blockers:[...blockers]}
}
