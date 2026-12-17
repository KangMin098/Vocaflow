import { createHash } from 'node:crypto'

import { contentCheck } from './content-check'
import { samplePassage, studentSamplePassage, type LocalSampleVolume } from './local-sample'
import { buildQuality } from './quality-package'

export const roles = ['solve','challenge','key'] as const
export type Input = { id:string; answer:string }
export type Ballot = {
  role:typeof roles[number]; session:string; models:string[]; digest:string
  answers:Record<string,string>; issues:{id:string; severity:'fail'|'hold'|'note'; reason:string}[]
}
export function reviewInput(v:LocalSampleVolume, binding:{packet:string;importId:string}|null=null) {
  return { schema:'vf.content-input/1', binding, edition:buildQuality(v).digest, goal:v.goal, words:v.new_words??[],
    items:v.activities.map((a,i)=>({id:String(i+1),passage:studentSamplePassage(v,a),stem:a.stem,
      original:samplePassage(v,a),choices:a.choices,answer:a.answer,explanation:a.explanation,quotes:a.evidence_quotes})) }
}
export function inputHash(data:unknown) {
  return createHash('sha256').update(JSON.stringify(data)).digest('hex')
}
export function compareBallots(items:Input[],digest:string,votes:Ballot[]) {
  if (!Array.isArray(votes) || votes.length!==3 || !/^[a-f0-9]{64}$/.test(digest) ||
    !items.length || new Set(items.map(x=>x.id)).size!==items.length) throw Error('board_shape')
  const sessions=new Set<string>()
  const ids=new Set(items.map(i=>i.id))
  const findings:Ballot['issues']=[]
  for (const role of roles) {
    const vote=votes.find(v=>v.role===role)
    if (!vote || vote.digest!==digest || typeof vote.session!=='string' || !vote.session.trim() ||
        !Array.isArray(vote.models) || !vote.models.some(m=>typeof m==='string' && /^claude[-.]/i.test(m)) ||
        !vote.answers || Array.isArray(vote.answers) || Object.keys(vote.answers).length!==items.length ||
        !Array.isArray(vote.issues)) throw Error('board_incomplete')
    sessions.add(vote.session.trim().toLowerCase())
    for (const i of items) {
      const answer=vote.answers[i.id]
      if (typeof answer!=='string' || !answer.trim()) throw Error('blank_review')
      if (answer!==i.answer) findings.push({id:i.id,severity:'hold',reason:role+' 독립 풀이와 정답 불일치'})
    }
    for(const issue of vote.issues){
      if(!ids.has(issue.id) || !['fail','hold','note'].includes(issue.severity) ||
          typeof issue.reason!=='string' || !issue.reason.trim()) throw Error('invalid_objection')
      findings.push({...issue,reason:role+' · '+issue.reason})
    }
  }
  if(sessions.size!==3) throw Error('reused_session')
  return findings
}

export function contentDecision(v:LocalSampleVolume, votes:Ballot[], binding:{packet:string;importId:string}|null=null) {
  const data=reviewInput(v,binding)
  const digest=inputHash(data)
  const findings=compareBallots(data.items,digest,votes)
  const rules=contentCheck(v)
  const items=v.activities.map((a,i)=>{
    const issues=findings.filter(f=>f.id===String(i+1))
    const checks=rules.filter(f=>f.id===a.id)
    const verdict=issues.some(f=>f.severity==='fail')?'fail':checks.length||issues.some(f=>f.severity==='hold')?'hold':'pass'
    return {id:a.id,verdict,issues,checks}
  })
  return {digest,items,conclusion:items.some(i=>i.verdict==='fail')?'fail':items.some(i=>i.verdict==='hold')?'hold':'pass',
    ai_identity_attested:false,publication:false}
}
