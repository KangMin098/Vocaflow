// apps/web/src/lib/admin/play-evidence.ts
import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
import { requireAdmin } from '@/lib/auth/require-admin'
import { createAdminClient } from '@/lib/supabase/admin'

export type PlayAdminView='profiles'|'learning'|'all'
export type PlayAdminPath='/admin/users'|'/admin/users/guardians'|'/admin/users/consents'|'/admin/analytics'|'/admin/reports'
export interface AdminPlayProfile { child:string;guardian:string;acknowledgedAt:string;createdAt:string }
export type AdminPlayProfiles={status:'ok';children:number;guardians:number;acknowledged:number;recent:AdminPlayProfile[]}|{status:'error'}
export interface AdminPlayMetric {id:string;label:string;value:number|null;meaning:string}
export interface AdminPlayEvidence {profiles:AdminPlayProfiles|null;metrics:AdminPlayMetric[]}
const metrics=[
 {id:'positions',table:'kids_curriculum_progress',label:'코스 위치 기록',meaning:'완료 전 위치를 포함한 코스별 원기록입니다.'},
 {id:'completed',table:'kids_curriculum_progress',label:'완료 코스 기록',meaning:'코스 완료는 활동 참여 기록이며 낱말 숙달 판정이 아닙니다.'},
 {id:'independent',table:'kids_curriculum_quiz_receipts',label:'첫 퀴즈 시도 · 무도움',meaning:'attempt_no=1, assisted=false인 서버 채점 시도만 셉니다. 숙달 낱말 수가 아닙니다.'},
 {id:'assisted',table:'kids_curriculum_quiz_receipts',label:'보충 뒤 퀴즈 재시도',meaning:'도움이 포함된 재시도이며 독립 인출 근거로 더하지 않습니다.'},
 {id:'activities',table:'play_activity_receipts',label:'활동 완료 영수증',meaning:'노래·게임·따라 쓰기 등 노출 활동도 포함합니다. 이 합계를 숙달로 쓰지 않습니다.'},
 {id:'books',table:'kids_book_reads',label:'그림책 완독 기록',meaning:'완독 원기록 수입니다. 같은 책의 반복 읽기도 포함하며 숙달이 아닙니다.'},
 {id:'usage',table:'kids_usage_receipts',label:'이용 구간 영수증',meaning:'기기가 보낸 이용 구간의 수이며 집중 시간이나 배움의 증거가 아닙니다.'},
 {id:'placement',table:'play_assessment_receipts',label:'배치 평가 시도',meaning:'시작 위치를 정하기 위한 서버 채점 기록입니다.'},
 {id:'promotion',table:'play_assessment_receipts',label:'승급 평가 시도',meaning:'실패·통과를 모두 포함한 시도 수이며 승급 인원수가 아닙니다.'},
] as const

async function profiles(db:SupabaseClient):Promise<AdminPlayProfiles> {
 try {
  const rows:{id:string;guardian_id:string;guardian_consent_at:string;created_at:string}[]=[]
  let total:number|undefined
  for(let offset=0;;offset+=1000) {
   const result=await db.from('kids_child_profiles').select('id,guardian_id,guardian_consent_at,created_at',{count:'exact'}).order('created_at',{ascending:false}).order('id').range(offset,offset+999)
   if(result.error||!Array.isArray(result.data)||typeof result.count!=='number'||(total!==undefined&&total!==result.count)) throw new Error('Incomplete profile source')
   total=result.count;rows.push(...result.data)
   if(result.data.length<1000) {if(rows.length!==total) throw new Error('Truncated profiles');break}
  }
  if(new Set(rows.map(row=>row.id)).size!==rows.length||rows.some(row=>typeof row.id!=='string'||!row.id||typeof row.guardian_id!=='string'||!row.guardian_id||!Number.isFinite(Date.parse(row.guardian_consent_at))||!Number.isFinite(Date.parse(row.created_at)))) throw new Error('Invalid profile record')
  return {status:'ok',children:rows.length,guardians:new Set(rows.map(row=>row.guardian_id)).size,acknowledged:rows.length,recent:rows.slice(0,20).map(row=>({child:row.id.slice(0,8),guardian:row.guardian_id.slice(0,8),acknowledgedAt:row.guardian_consent_at,createdAt:row.created_at}))}
 } catch {return {status:'error'}}
}
async function count(db:SupabaseClient,metric:typeof metrics[number]):Promise<AdminPlayMetric> {
 let value:number|null=null
 try {
  let query=db.from(metric.table).select('*',{head:true,count:'exact'})
  if(metric.id==='completed'||metric.id==='books') query=query.not('completed_at','is',null)
  if(metric.id==='independent') query=query.eq('attempt_no',1).eq('assisted',false)
  if(metric.id==='assisted') query=query.eq('assisted',true)
  if(metric.id==='placement'||metric.id==='promotion') query=query.eq('kind',metric.id)
  const result=await query
  if(!result.error&&typeof result.count==='number'&&Number.isInteger(result.count)&&result.count>=0) value=result.count
 } catch {value=null}
 return {id:metric.id,label:metric.label,value,meaning:metric.meaning}
}

/** Authentication precedes constructing the privileged reader; no child names, emails or raw answers leave it. */
export async function loadAdminPlayEvidence(path:PlayAdminPath,view:PlayAdminView):Promise<AdminPlayEvidence> {
 await requireAdmin(path)
 const db=createAdminClient() as unknown as SupabaseClient
 const [profileRows,counts]=await Promise.all([view==='learning'?Promise.resolve(null):profiles(db),view==='profiles'?Promise.resolve([]):Promise.all(metrics.map(metric=>count(db,metric)))])
 return {profiles:profileRows,metrics:counts}
}
