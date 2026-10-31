// apps/web/src/lib/csat/map/management/server.ts
import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
import { baselineCatalog } from './baseline'
import { parseMapDocument, learnerCatalog, validateCatalog, type ManagementSnapshot, type MapControl, type MapDraft, type MapRelease, type MapEvent } from './model'

const missing = (e: {code?:string} | null) => e && ['42P01','PGRST205','PGRST202'].includes(e.code ?? '')
export async function readManagement(db: SupabaseClient): Promise<ManagementSnapshot> {
  const baseline = baselineCatalog()
  const ctrl = await db.from('csat_map_control').select('active_release,revision').eq('singleton',true).single()
  if (missing(ctrl.error)) return {installed:false,baseline,active:null,control:{active_release:null,revision:1},drafts:[],releases:[],events:[]}
  if (ctrl.error || !ctrl.data) throw new Error('학습지도 적용 상태를 읽지 못했습니다.')
  const control = ctrl.data as MapControl
  const [drafts,releases,events,active,plans,attempts] = await Promise.all([
    db.from('csat_map_drafts').select('*').order('updated_at',{ascending:false}).limit(50),
    db.from('csat_map_releases').select('id,title,note,created_by,created_at').order('created_at',{ascending:false}).limit(100),
    db.from('csat_map_events').select('*').order('id',{ascending:false}).limit(100),
    control.active_release ? db.from('csat_map_releases').select('*').eq('id',control.active_release).single() : Promise.resolve({data:null,error:null}),
    db.from('learner_workspace_plan').select('id',{head:true,count:'exact'}),
    db.from('learning_task_attempts').select('id',{head:true,count:'exact'}),
  ])
  if (drafts.error || releases.error || events.error || active.error) throw new Error('학습지도 개정·이력을 읽지 못했습니다.')
  const document = active.data ? parseMapDocument((active.data as MapRelease).document) : null
  return {installed:true,baseline,control,active:active.data ? {...active.data,document:document!} as MapRelease : null,drafts:(drafts.data as MapDraft[]).map(d => ({...d,document:parseMapDocument(d.document)})),releases:releases.data as Omit<MapRelease,'document'>[],events:events.data as MapEvent[],impact:{planVersions:plans.error?null:plans.count,attempts:attempts.error?null:attempts.count}}
}

export async function readRelease(db: SupabaseClient,id: string): Promise<MapRelease> {
  const {data,error} = await db.from('csat_map_releases').select('*').eq('id',id).single()
  if (error || !data) throw new Error('적용 버전을 읽지 못했습니다.')
  return {...data,document:parseMapDocument(data.document)} as MapRelease
}

export async function runMapCommand(db: SupabaseClient,actor: string,action: string,input: Record<string,unknown>) {
  const snapshot = await readManagement(db)
  if (!snapshot.installed) throw Object.assign(new Error('학습지도 저장 구조가 아직 설치되지 않았습니다.'),{status:503})
  let payload = {...input}
  const current = snapshot.active?.document ?? snapshot.baseline
  if (action === 'create') payload = {title:typeof input.title === 'string' && input.title.trim() ? input.title.trim() : '학습지도 개정',document:current,control_revision:input.control_revision}
  else if (['save','review','apply'].includes(action)) {
    const draft = snapshot.drafts.find(d => d.id === input.id)
    if (!draft) throw new Error('개정안을 찾을 수 없습니다. 목록을 다시 불러오세요.')
    const document = action === 'save' ? parseMapDocument(input.document) : draft.document
    const previous = draft.base_release ? (await readRelease(db,draft.base_release)).document : snapshot.baseline
    const errors = validateCatalog(document,snapshot.baseline,previous).filter(i => i.level === 'error')
    if (action !== 'save' && errors.length) throw new Error(errors.map(e => `${e.target}: ${e.message}`).join('\n'))
    if (action === 'save') payload = {id:draft.id,revision:input.revision,title:String(input.title ?? '').trim(),note:String(input.note ?? '').trim(),document}
    else payload = {id:draft.id,revision:input.revision}
  } else if (action !== 'restore') throw new Error('지원하지 않는 작업입니다.')
  if (action === 'restore' && input.release_id) {
    const target = await readRelease(db,String(input.release_id)); const errors = validateCatalog(target.document,snapshot.baseline,target.document).filter(i => i.level === 'error')
    if (errors.length) throw new Error('현재 실행 기준과 호환되지 않는 적용판입니다.')
  }
  const {data,error} = await db.rpc('csat_map_command',{p_actor:actor,p_action:action,p_input:payload})
  if (error) {
    if (error.code === '40001') throw Object.assign(new Error('다른 변경이 먼저 저장되었거나 기준 버전이 바뀌었습니다. 다시 불러온 뒤 확인하세요.'),{status:409})
    throw new Error('저장에 실패했습니다. 권한·설치 상태·입력 내용을 확인하세요.')
  }
  return data
}

/** The read is server-only and allowlisted. Missing installation retains the built-in service. */
export async function readLearnerCatalog(db: SupabaseClient) {
  const {data,error} = await db.from('csat_map_control').select('active_release').eq('singleton',true).single()
  if (missing(error)) return {status:'builtin' as const,catalog:null}
  if (error || !data) return {status:'error' as const,catalog:null}
  if (!data.active_release) return {status:'builtin' as const,catalog:null}
  try {
    const r = await readRelease(db,String(data.active_release))
    const baseline = baselineCatalog()
    if (validateCatalog(r.document,baseline,r.document).some(i => i.level === 'error')) return {status:'error' as const,catalog:null}
    return {status:'active' as const,catalog:learnerCatalog(r.document,r.id)}
  } catch { return {status:'error' as const,catalog:null} }
}
export type ManagedMapRead = Awaited<ReturnType<typeof readLearnerCatalog>>
