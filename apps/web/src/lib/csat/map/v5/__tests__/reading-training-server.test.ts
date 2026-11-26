// apps/web/src/lib/csat/map/v5/__tests__/reading-training-server.test.ts
import {beforeEach,describe,expect,it,vi} from 'vitest'
vi.mock('server-only',()=>({}))
const h=vi.hoisted(()=>({catalog:vi.fn(),eligible:vi.fn(),apply:vi.fn(),exposure:vi.fn(),answers:vi.fn(),gate:vi.fn(),item:vi.fn(),keys:vi.fn(),outline:vi.fn()}))
vi.mock('@/lib/csat/browse',()=>({loadBrowseCatalog:h.catalog}))
vi.mock('@/lib/csat/attempts/answer-server',()=>({judgeFirstEligible:h.eligible,loadApplyCandidate:h.apply,priorExposure:h.exposure}))
vi.mock('@/lib/csat/attempts/item-answer',async original=>({...await original<typeof import('@/lib/csat/attempts/item-answer')>(),loadItemAnswers:h.answers}))
vi.mock('@/lib/csat/embargo-gate',()=>({itemRevealDecision:h.gate}))
vi.mock('@/lib/csat/learner',()=>({loadCsatItemExplain:h.item}))
vi.mock('@/lib/csat/map/load',()=>({loadPassageKeys:h.keys}))
vi.mock('../bank-server',()=>({productLessons:h.outline}))
import {loadInsertTraining} from '../reading-training-server'

const db={} as never
const source={id:'2026#38',type_id:'insert',answer:3,answer_unknown:false,analysis_version:2,evidence_quote:'verified',evidence_reasoning:'verified'}
const view={stage:'ready',basis:'kice3',lines:[],gap:{order:[{cell:'R2-D2'},{cell:'R3-D2'}]}} as never
const data={sessions:[{id:'11111111-1111-4111-8111-111111111111',examId:'2026',track:'kice3',wrong:[{itemId:'2026#38',no:38,cell:'R2-D2',hasItemPage:true,mark:'none'}]}],explanations:[]} as never
const bank={offers:{'R2-D2':[{id:'00000000-0000-4000-8000-000000000002',title:'등록 교재',itemTypes:['insert'],finished:false}]},lessons:{},week:null} as never
beforeEach(()=>{
  vi.resetAllMocks()
  h.item.mockImplementation(async(id:string)=>({item:{...source,id}}))
  h.outline.mockResolvedValue([{lessonId:'l1',itemType:'insert',done:false,closed:false,unitNo:1,lessonNo:1,items:2}])
  h.answers.mockResolvedValue({status:'ok',answers:[]})
  h.catalog.mockResolvedValue({error:null,exams:[],items:[
    {id:'2026#38',exam_id:'2026',no:38,type_id:'insert',map:true},
    {id:'2026#39',exam_id:'2026',no:39,type_id:'insert',map:true},
    {id:'2025#39',exam_id:'2025',no:39,type_id:'insert',map:true},
    {id:'2024#38',exam_id:'2024',no:38,type_id:'insert',map:true},
  ]})
  h.gate.mockResolvedValue({held:new Set(),failed:false})
  h.keys.mockResolvedValue({'2026#38':'original','2025#39':'other','2024#38':'original'})
  h.apply.mockResolvedValue({slug:'2025-39',label:'새 기출',kind:'type'})
  h.eligible.mockReturnValue(true)
  h.exposure.mockResolvedValue({status:'ok',value:false})
})
describe('삽입 실제 자료 연결의 읽기 계약',()=>{
  it('과거 삽입 오답만으로 이미 해소된 약점을 현재 처방으로 되살리지 않는다',async()=>{
    expect(await loadInsertTraining(db,db,'u',{...view as object,gap:{order:[{cell:'R3-D2'}]}} as never,data,structuredClone(bank))).toBeNull()
    expect(h.catalog).not.toHaveBeenCalled()
  })
  it('본인 응답지 오답·실제 꼭지에 묶고 기록한 회차와 동일 지문을 새 기출 후보에서 뺀다',async()=>{
    const got=await loadInsertTraining(db,db,'u',view,data,structuredClone(bank))
    expect(got?.source.itemRef).toBe('2026#38');expect(got?.book?.lesson?.lessonId).toBe('l1');expect(got?.independent?.slug).toBe('2025-39')
    expect(h.apply.mock.calls[0][4].map((s:{id:string})=>s.id)).toEqual(['2025#39']);expect(h.apply.mock.calls[0][1]).toBe('u')
  })
  it('현재 분석/정답/근거 확인이 안 되면 독립 링크를 만들지 않는다',async()=>{
    h.eligible.mockReturnValue(false)
    expect((await loadInsertTraining(db,db,'u',view,data,structuredClone(bank)))?.independent).toBeNull()
    h.eligible.mockReturnValue(true);h.item.mockResolvedValue({item:{...source,evidence_quote:null}})
    expect((await loadInsertTraining(db,db,'u',view,data,structuredClone(bank)))?.independent).toBeNull()
  })
  it('노출/첫 시도 또는 공개 판정 읽기 실패를 미노출 성공으로 삼키지 않는다',async()=>{
    h.answers.mockResolvedValue({status:'error'});const failed=await loadInsertTraining(db,db,'u',view,data,structuredClone(bank))
    expect(failed?.independent).toBeNull();expect(failed?.unavailable).toContain('읽지 못해');expect(h.apply).not.toHaveBeenCalled()
    h.answers.mockResolvedValue({status:'ok',answers:[]});h.gate.mockResolvedValue({held:new Set(),failed:true})
    expect((await loadInsertTraining(db,db,'u',view,data,structuredClone(bank)))?.unavailable).toContain('공개 범위')
  })
  it('검증된 적용 기록은 별도로 표시하고 공식 칸·목표 모델을 변경하지 않는다',async()=>{
    h.answers.mockResolvedValue({status:'ok',answers:[{src:'2026#38',phase:'transfer',isCorrect:true,evidenceMatch:false,answeredAt:'2026-11-26T00:00:00Z'}]})
    const snapshot=JSON.stringify(view)
    expect((await loadInsertTraining(db,db,'u',view,data,structuredClone(bank)))?.outcome).toBe('evidence_missing')
    expect(JSON.stringify(view)).toBe(snapshot);expect(h.apply).not.toHaveBeenCalled()
  })
  it('첫 실패는 보존하고 다른 실제 꼭지와 예정된 기존 delayed 확인으로 이어진다',async()=>{
    const first={itemRef:'2026#38',phase:'practice',isCorrect:false,evidenceMatch:false,answeredAt:'2026-11-01T00:00:00Z'}
    const transfer={itemRef:'2025#39',src:'2026#38',phase:'transfer',isCorrect:false,evidenceMatch:false,answeredAt:'2026-11-02T00:00:00Z'}
    const attempts=[first,transfer];h.answers.mockResolvedValue({status:'ok',answers:attempts})
    h.outline.mockResolvedValue([{lessonId:'l1',itemType:'insert',done:true,attempted:2,unitNo:1,lessonNo:1,items:2},{lessonId:'l2',itemType:'insert',done:false,attempted:0,unitNo:1,lessonNo:2,items:2}])
    h.keys.mockResolvedValue({'2026#38':'original','2025#39':'old-transfer','2024#38':'unseen'})
    const got=await loadInsertTraining(db,db,'u',view,data,structuredClone(bank),new Date('2026-11-26T00:00:00Z'))
    expect(got?.outcome).toBe('retry_judgment');expect(got?.repair?.lesson.lessonId).toBe('l2');expect(got?.recheck?.slug).toBe('2024-38')
    expect(h.apply).not.toHaveBeenCalled();expect(h.exposure).toHaveBeenCalledWith(db,'u','2024#38');expect(attempts[1]).toEqual(transfer)
    h.answers.mockResolvedValue({status:'ok',answers:[...attempts,{itemRef:'2024#38',src:'2026#38',phase:'delayed',isCorrect:true,evidenceMatch:true,answeredAt:'2026-11-26T01:00:00Z'}]})
    const later=await loadInsertTraining(db,db,'u',view,data,structuredClone(bank),new Date('2026-11-26T02:00:00Z'))
    expect(later?.outcome).toBe('retry_judgment');expect(later?.recheckResult).toEqual({correct:true,evidenceMatch:true});expect(later?.recheck).toBeUndefined()
    h.answers.mockResolvedValue({status:'ok',answers:attempts})
    h.exposure.mockResolvedValue({status:'error'})
    expect((await loadInsertTraining(db,db,'u',view,data,structuredClone(bank),new Date('2026-11-26T00:00:00Z')))?.recheck).toBeUndefined()
  })
  it('재확인 예정 전·원문항 첫 판단 없음은 새 적용으로 우회하지 않고 다음 응답지를 안내한다',async()=>{
    h.answers.mockResolvedValue({status:'ok',answers:[{itemRef:'2026#38',phase:'practice',isCorrect:true,evidenceMatch:false,answeredAt:'2026-11-26T00:00:00Z'},{src:'2026#38',phase:'transfer',isCorrect:true,evidenceMatch:false,answeredAt:'2026-11-26T01:00:00Z'}]})
    const got=await loadInsertTraining(db,db,'u',view,data,structuredClone(bank),new Date('2026-11-26T02:00:00Z'))
    expect(got?.outcome).toBe('evidence_missing');expect(got?.unavailable).toContain('예정 전');expect(h.apply).not.toHaveBeenCalled();expect(h.exposure).not.toHaveBeenCalled()
  })
})
