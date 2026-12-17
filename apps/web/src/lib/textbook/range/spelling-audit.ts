import type {Unit} from './types'

export function spellingAudit(units:Unit[]){
 const blockers=new Set<string>()
 const targets=new Set<string>()
 const heard=new Set<string>()
 const words=(line:string):string[]=>line.toLowerCase().match(/[a-z]+(?:['’-][a-z]+)*/g)??[]
 for(const [i,u] of units.entries()){
  const scope=(i+1)+'단원 '
  const pair=(u.headwords??[]).map(w=>w.toLowerCase())
  if(pair.length!==2||!pair.every(w=>/^[a-z]+$/.test(w))||new Set(pair).size!==2||pair.some(w=>targets.has(w))){
   blockers.add(scope+'새 목표어 두 개 확인')
  }
  if([...(u.headwords??[]),u.title,u.teach,...[...u.steps,u.a,u.b].flatMap(t=>[t.text,t.prompt,t.audio,t.answer])].some(s=>s&&/\bi\b/.test(s))){
   blockers.add(scope+'대명사 I 대문자 확인')
  }
  pair.forEach(w=>targets.add(w))
  if(u.steps.length!==2)blockers.add(scope+'카드 연습과 가림 연습 확인')
  const items=[...u.steps,u.a,u.b]
  for(const [j,t] of items.entries()){
   const label=scope+(j<u.steps.length?'연습 '+(j+1):j===u.steps.length?'평가 A':'평가 B')+' '
   const line=t.audio??''
   const tokens=words(line)
   if(!line||line!==t.answer)blockers.add(label+'대본과 정답 불일치')
   if(tokens.length<3||tokens.length>7||!pair.every(w=>tokens.includes(w)))blockers.add(label+'목표어 두 개와 3~7단어 문장 확인')
   if((t.text.match(/＿＿/g)??[]).length!==tokens.length)blockers.add(label+'받아쓰기 칸 수 확인')
   if(heard.has(tokens.join(' ')))blockers.add(label+'앞선 듣기 문장 반복')
   heard.add(tokens.join(' '))
   const hint=words(t.text+' '+t.prompt+' '+(t.art??''))
   if(j>=u.steps.length&&(hint.length||/참고 낱말/.test(t.text+t.prompt)))blockers.add(label+'평가 철자 힌트 금지')
   if(j===0?!pair.every(w=>hint.includes(w)):pair.some(w=>hint.includes(w)))blockers.add(label+(j===0?'목표 카드 누락':'목표 철자 노출'))
  }
 }
 if(targets.size<110)blockers.add('받아쓰기 목표어 110개 미만')
 return {words:targets.size,sentences:heard.size,blockers:[...blockers]}
}
