// apps/web/src/lib/admin/__tests__/play-evidence.test.tsx
import {beforeEach,describe,expect,it,vi} from 'vitest'
import {renderToStaticMarkup} from 'react-dom/server'
import {readFileSync} from 'node:fs'
import {resolve} from 'node:path'
const mocks=vi.hoisted(()=>({guard:vi.fn(),admin:vi.fn(),from:vi.fn()}))
vi.mock('server-only',()=>({}))
vi.mock('@/lib/auth/require-admin',()=>({requireAdmin:mocks.guard}))
vi.mock('@/lib/supabase/admin',()=>({createAdminClient:mocks.admin}))
import {loadAdminPlayEvidence} from '../play-evidence'
import {PlayEvidencePanel} from '@/components/admin/PlayEvidencePanel'
type Row=Record<string,unknown>
let tables:Record<string,Row[]>,broken:Set<string>,missing:Set<string>,reads:{table:string;columns:string;head:boolean}[]
const profile=(index:number):Row=>({id:`child-${String(index).padStart(8,'0')}`,guardian_id:`guardian-${index%2}`,guardian_consent_at:'2026-12-08T00:00:00Z',created_at:'2026-12-08T00:00:00Z',display_name:'private child name',email:'private@example.test'})
beforeEach(()=>{
 vi.clearAllMocks();broken=new Set();missing=new Set();reads=[]
 tables={kids_child_profiles:[profile(1),profile(2)],kids_curriculum_progress:[{completed_at:null},{completed_at:'2026-12-08T00:00:00Z'}],kids_curriculum_quiz_receipts:[{attempt_no:1,assisted:false},{attempt_no:2,assisted:true},{attempt_no:3,assisted:true}],play_activity_receipts:[{}],kids_book_reads:[{completed_at:null},{completed_at:'2026-12-08T00:00:00Z'}],kids_usage_receipts:[{},{}],play_assessment_receipts:[{kind:'placement'},{kind:'promotion'},{kind:'promotion'}]}
 mocks.guard.mockResolvedValue({id:'admin'});mocks.admin.mockReturnValue({from:mocks.from})
 mocks.from.mockImplementation((table:string)=>{
  const filters:((row:Row)=>boolean)[]=[];let range:[number,number]|null=null
  const result=()=>{const rows=(tables[table]??[]).filter(row=>filters.every(filter=>filter(row)));return {error:broken.has(table)?{code:'42P01'}:null,count:missing.has(table)?null:rows.length,data:range?rows.slice(range[0],range[1]+1):rows}}
  const query={select:(columns:string,options?:{head?:boolean})=>{reads.push({table,columns,head:options?.head===true});return query},order:()=>query,range:(from:number,to:number)=>{range=[from,to];return query},eq:(column:string,value:unknown)=>{filters.push(row=>row[column]===value);return query},not:(column:string,_operator:string,value:unknown)=>{filters.push(row=>row[column]!==value);return query},then:(done:(value:ReturnType<typeof result>)=>unknown)=>Promise.resolve(result()).then(done)}
  return query
 })
})
describe('shared admin Play source evidence',()=>{
 it('requires the admin guard before constructing any privileged reader',async()=>{mocks.guard.mockRejectedValue(new Error('not admin'));await expect(loadAdminPlayEvidence('/admin/users','all')).rejects.toThrow('not admin');expect(mocks.admin).not.toHaveBeenCalled();expect(mocks.from).not.toHaveBeenCalled()})
 it('counts actual child/guardian assertions while returning no names, emails or full identifiers',async()=>{
  const result=await loadAdminPlayEvidence('/admin/users','profiles')
  expect(result.profiles).toMatchObject({status:'ok',children:2,guardians:2,acknowledged:2})
  expect(result.metrics).toEqual([])
  expect(JSON.stringify(result)).not.toMatch(/private|guardian-1|child-00000001|answers/)
  expect(reads).toEqual([{table:'kids_child_profiles',columns:'id,guardian_id,guardian_consent_at,created_at',head:false}])
 })
 it('exhausts profile pages rather than truncating at the Supabase row cap',async()=>{
  tables.kids_child_profiles=Array.from({length:1001},(_,index)=>profile(index))
  const result=await loadAdminPlayEvidence('/admin/users/guardians','profiles')
  expect(result.profiles).toMatchObject({status:'ok',children:1001,guardians:2})
  if(result.profiles?.status==='ok') expect(result.profiles.recent).toHaveLength(20)
  expect(reads).toHaveLength(2)
 })
 it('never treats absent count, invalid consent time or a failed profile query as zero',async()=>{
  missing.add('kids_child_profiles');expect((await loadAdminPlayEvidence('/admin/users','profiles')).profiles).toEqual({status:'error'})
  missing.clear();tables.kids_child_profiles[0].guardian_consent_at=null
  expect((await loadAdminPlayEvidence('/admin/users','profiles')).profiles).toEqual({status:'error'})
  broken.add('kids_child_profiles');expect((await loadAdminPlayEvidence('/admin/users','profiles')).profiles).toEqual({status:'error'})
 })
 it('counts independent first quizzes separately from assisted retries and exposure records',async()=>{
  const result=await loadAdminPlayEvidence('/admin/analytics','learning')
  const values=Object.fromEntries(result.metrics.map(metric=>[metric.id,metric.value]))
  expect(values).toEqual({positions:2,completed:1,independent:1,assisted:2,activities:1,books:1,usage:2,placement:1,promotion:2})
  expect(result.profiles).toBeNull();expect(reads.every(read=>read.head)).toBe(true)
 })
 it('preserves partial known counts and shows unknown for missing new schema',async()=>{
  missing.add('play_activity_receipts');broken.add('play_assessment_receipts')
  const result=await loadAdminPlayEvidence('/admin/reports','all')
  expect(result.metrics.find(metric=>metric.id==='activities')?.value).toBeNull()
  expect(result.metrics.find(metric=>metric.id==='promotion')?.value).toBeNull()
  expect(result.metrics.find(metric=>metric.id==='completed')?.value).toBe(1)
  expect(result.profiles?.status).toBe('ok')
 })
 it('renders consent as account-holder assertion and raw counts without mastery claims or exports',async()=>{
  missing.add('play_activity_receipts')
  const html=renderToStaticMarkup(<PlayEvidencePanel evidence={await loadAdminPlayEvidence('/admin/reports','all')} showProfiles/>)
  expect(html).toContain('조회 실패');expect(html).toContain('법정대리인 신원 확인');expect(html).toContain('내부·테스트 계정')
  expect(html).toContain('숙달 낱말 수가 아닙니다');expect(html).not.toMatch(/private child name|private@example|download=|숙달률/)
 })
 it('connects the actual users/consents/analytics/report routes and help entries',()=>{
  for(const file of ['users/page.tsx','users/guardians/page.tsx','users/consents/page.tsx','analytics/page.tsx','reports/page.tsx']) {
   const source=readFileSync(resolve(process.cwd(),'src/app/admin',file),'utf8')
   expect(source).toContain('loadAdminPlayEvidence');expect(source).toContain('PlayEvidencePanel')
  }
  const report=readFileSync(resolve(process.cwd(),'src/app/admin/reports/page.tsx'),'utf8')
  expect(report).not.toContain('redirect(')
  const help=readFileSync(resolve(process.cwd(),'src/lib/admin/help/ops.ts'),'utf8')
  expect(help).toContain('OPS_HELP.reports');expect(help).toContain('Play 첫 퀴즈·보충·노출')
 })
})
