import type { Unit } from './types'

const tokens=(s:string):string[]=>s.toLowerCase().match(/[a-z]+(?:['’-][a-z]+)*/g)??[]
export function listeningAudit(units:Unit[]){
 const forms=units.filter(u=>/^듣기 모의 \d+회/.test(u.title))
 const tests=units.filter(u=>/^누적 단어 시험 \d+회/.test(u.title))
 const errors=new Set<string>()
 if(!forms.length&&!tests.length)return undefined
 if(forms.length!==20||tests.length!==7)errors.add('듣기 모의 20회와 누적 단어 시험 7회 구성 확인')
 const phrases=new Map<string,number>()
 const scripts=forms.map((u,i)=>{
  const n=i+1
  if(u.title!=='듣기 모의 '+n+'회 · '+(n>18?'심화':'일반')||u.steps.length!==20)errors.add(n+'회 제목·순서 또는 20문항 확인')
  const words=new Set<string>()
  let dictations=0
  for(const [j,t] of u.steps.entries()){
   const line=tokens(t.audio||'')
   if(t.text!=='듣기 모의 '+n+'회 · '+(j+1)+'번'||line.length<(n>18?32:18)||!t.audio)errors.add(n+'회 '+(j+1)+'번 대본 길이·번호 확인')
   if(/^[A-Za-z]+$/.test(t.answer)){
    dictations++
    if(!line.includes(t.answer.toLowerCase()))errors.add(n+'회 '+(j+1)+'번 받아쓰기 원형 불일치')
   }
   for(let k=0;k+10<=line.length;k++){
    const phrase=line.slice(k,k+10).join(' ')
    const prev=phrases.get(phrase)
    if(prev&&prev!==n)errors.add(prev+'회와 '+n+'회에 연속 10단어 대본 중복')
    phrases.set(phrase,n)
   }
   for(const w of line)words.add(w)
  }
  if(dictations!==2)errors.add(n+'회 영단어 받아쓰기 2문항 확인')
  return words
 })
 const assessed=new Set<string>()
 for(const [index,u] of tests.entries()){
  const end=Math.min((index+1)*3,20)
  const label=(index+1)+'회 누적 어휘'
  if(u.steps.length!==8||!u.title.startsWith('누적 단어 시험 '+(index+1)+'회 · '))errors.add(label+' 순서·8문항 확인')
  const sources=new Set<number>()
  for(const t of [...u.steps,u.a,u.b]){
   const from=Number(t.why.match(/듣기 모의 (\d+)회에/)?.[1])
   const word=t.answer.toLowerCase()
   if(assessed.has(word)||!(from>=1&&from<=end)||!scripts[from-1]?.has(word))errors.add(label+' 출제 범위 또는 단어 중복 확인')
   sources.add(from)
   assessed.add(word)
  }
  if(sources.size<3||(index>0&&![...sources].some(n=>n<=index*3)))errors.add(label+' 앞 회차 포함 여부 확인')
 }
 for(const u of [...forms,...tests]){
  const fill=forms.includes(u)?[u.a,u.b]:[...u.steps,u.a,u.b]
  if(fill.some(t=>!t.text.includes('________')||t.text.split('\n').slice(1).join('\n').replace('________',t.answer)!==t.audio))errors.add(u.title+' 빈칸·대본·답 불일치')
 }
 return {rounds:forms.length,items:forms.reduce((n,u)=>n+u.steps.length,0),tests:tests.length,words:assessed.size,blockers:[...errors]}
}
