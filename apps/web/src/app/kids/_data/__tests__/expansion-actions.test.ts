// apps/web/src/app/kids/_data/__tests__/expansion-actions.test.ts
import {beforeEach,describe,it,expect,vi} from 'vitest'
const mocks=vi.hoisted(()=>({guardian:vi.fn(),owned:vi.fn(),admin:vi.fn(),rpc:vi.fn(),from:vi.fn(),catalog:vi.fn(),curriculum:vi.fn(),quiz:vi.fn()}))
vi.mock('server-only',()=>({}))
vi.mock('../profiles',()=>({guardianClient:mocks.guardian,ownedChild:mocks.owned,UUID:/^[0-9a-f-]{36}$/}))
vi.mock('@/lib/supabase/admin',()=>({createAdminClient:mocks.admin}))
vi.mock('../bundle-server',()=>({playBundlesEnabled:()=>true,loadPlayCatalog:mocks.catalog}))
vi.mock('../curriculum-server',()=>({kidsCurriculumContext:mocks.curriculum}))
vi.mock('../load-course',()=>({loadKidsUnitQuiz:mocks.quiz}))
import {loadPlayExpansion,openPlayPraise,sendPlayPraise,setPlayBookFavorite,setPlayLevel,loadPlayAssessment,submitPlayAssessment} from '../expansion-actions'
import {KIDS_COURSES,KIDS_UNITS} from '../catalog'
import {KIDS_UNIT_QUIZZES,publicKidsQuiz} from '../quiz-catalog'
const child='11111111-1111-4111-8111-111111111111',guardian='guardian',request='22222222-2222-4222-8222-222222222222'
let tables:Record<string,Record<string,unknown>[]>
const level={id:'sound-1',title:'처음',order:1,vLevel:0,unitIds:KIDS_UNITS.map(unit=>unit.id)}
describe('owner-bound Play extension actions',()=>{
 beforeEach(()=>{
  vi.clearAllMocks();tables={play_book_favorites:[],play_praise:[],play_assessment_receipts:[],play_level_assignments:[]}
  mocks.guardian.mockResolvedValue({db:{from:mocks.from},guardianId:guardian});mocks.owned.mockResolvedValue(undefined);mocks.admin.mockReturnValue({rpc:mocks.rpc})
  mocks.catalog.mockResolvedValue({units:KIDS_UNITS,courses:KIDS_COURSES,quizzes:KIDS_UNIT_QUIZZES,islands:[{id:'sound',levels:[level]}]})
  mocks.curriculum.mockResolvedValue({quizzes:[]});mocks.quiz.mockResolvedValue({quiz:publicKidsQuiz(KIDS_UNIT_QUIZZES.at(-1)!)})
  mocks.from.mockImplementation((table:string)=>{const query={select:vi.fn(),eq:vi.fn(),order:vi.fn()};query.select.mockReturnValue(query);query.eq.mockReturnValue(query);let orders=0;query.order.mockImplementation(()=>++orders===2?Promise.resolve({data:tables[table],count:tables[table].length,error:null}):query);return query})
  mocks.rpc.mockImplementation(async(_name:string,args:Record<string,unknown>)=>{
   const base={child_id:child,guardian_id:guardian,created_at:'2026-12-08T00:00:00Z'}
   if(args.p_operation==='favorite') tables.play_book_favorites=[{...base,id:request,book_id:args.p_key,favorite:args.p_value}]
   if(args.p_operation==='praise') tables.play_praise=[{...base,id:args.p_request,kind:args.p_key,opened_at:null}]
   if(args.p_operation==='praise_open') tables.play_praise[0].opened_at='2026-12-08T01:00:00Z'
   if(args.p_operation==='level') tables.play_level_assignments=[{...base,id:args.p_request,level_id:args.p_key,source:'guardian',start_ordinal:0}]
   return {data:{saved:true},error:null}
  })
 })
 it('does not construct privileged writer before cookie auth and child ownership',async()=>{mocks.owned.mockRejectedValue(new Error('not owned'));await expect(sendPlayPraise(child,'sun',request)).rejects.toThrow('not owned');expect(mocks.admin).not.toHaveBeenCalled()})
 it('persists favorite false without deleting a row and verifies actual state',async()=>{expect((await setPlayBookFavorite(child,'sun-moon',true)).favorites).toEqual(['sun-moon']);expect((await setPlayBookFavorite(child,'sun-moon',false)).favorites).toEqual([]);expect(tables.play_book_favorites).toHaveLength(1)})
 it('rejects unpublished book ids and malformed praise before writing',async()=>{await expect(setPlayBookFavorite(child,'unpublished',true)).rejects.toThrow();await expect(sendPlayPraise(child,'sun','invalid')).rejects.toThrow();expect(mocks.admin).not.toHaveBeenCalled()})
 it('does not treat a bare acknowledgement as a praise receipt',async()=>{mocks.rpc.mockResolvedValue({error:null});await expect(sendPlayPraise(child,'sun',request)).rejects.toThrow('기록')})
 it('sends an idempotency id and opens only confirmed owned praise',async()=>{await sendPlayPraise(child,'heart',request);expect((await openPlayPraise(child,request)).praise[0].openedAt).not.toBeNull();expect(mocks.rpc).toHaveBeenCalledWith('play_expansion_write',expect.objectContaining({p_guardian:guardian,p_child:child,p_request:request}))})
 it('appends a guardian level request without marking courses complete',async()=>{const state=await setPlayLevel(child,'sound-1',request);expect(state.adjustments[0]).toMatchObject({source:'guardian',startOrdinal:0});expect(mocks.rpc).toHaveBeenCalledWith('play_expansion_write',expect.objectContaining({p_operation:'level'}))})
 it('does not offer promotion without end-level or fast-path quiz evidence',async()=>{expect(await loadPlayAssessment(child,'promotion','sound-1')).toBeNull();expect(mocks.quiz).not.toHaveBeenCalled()})
 it('exposes no authored answer in placement and rejects caller scores',async()=>{const test=await loadPlayAssessment(child,'placement');expect(test?.quiz.questions.every(question=>!('answer' in question))).toBe(true);const answers=KIDS_UNIT_QUIZZES.at(-1)!.questions.map(question=>({questionId:question.id,choiceWord:question.answer,correct:true}));await expect(submitPlayAssessment(child,test!.id,answers)).rejects.toThrow();expect(mocks.rpc).not.toHaveBeenCalled()})
 it('fails closed on a truncated or foreign-owner read',async()=>{tables.play_praise=[{id:request,child_id:'other',guardian_id:guardian,kind:'sun'}];expect((await loadPlayExpansion(child)).available).toBe(false)})
})
