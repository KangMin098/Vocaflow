// apps/web/src/app/kids/_data/__tests__/curriculum-bundle-server.test.ts
import {afterEach,beforeEach,describe,it,expect,vi} from 'vitest'
const mocks=vi.hoisted(()=>({guardian:vi.fn(),owned:vi.fn(),catalog:vi.fn(),course:vi.fn(),quiz:vi.fn(),from:vi.fn()}))
vi.mock('server-only',()=>({}))
vi.mock('../profiles',()=>({guardianClient:mocks.guardian,ownedChild:mocks.owned}))
vi.mock('../bundle-server',()=>({playBundlesEnabled:()=>true,loadPlayCatalog:mocks.catalog}))
vi.mock('../load-course',()=>({loadKidsCourse:mocks.course,loadKidsUnitQuiz:mocks.quiz}))
import {kidsCurriculumContext} from '../curriculum-server'
import {KIDS_COURSES,KIDS_UNITS} from '../catalog'
import {KIDS_UNIT_QUIZZES,publicKidsQuiz} from '../quiz-catalog'
import type {PlayCatalog} from '../bundles'
const child='child',guardian='guardian',now=new Date('2026-12-08T00:00:00Z')
let tables:Record<string,Record<string,unknown>[]>,catalog:PlayCatalog
describe('published bundle curriculum integration',()=>{
 afterEach(()=>{vi.unstubAllEnvs()})
 beforeEach(()=>{
  vi.clearAllMocks();vi.stubEnv('KIDS_CURRICULUM_ENABLED','1')
  tables={kids_curriculum_progress:[],kids_curriculum_quiz_receipts:[],kids_course_starts:[],play_level_assignments:[],play_assessment_receipts:[]}
  catalog={courses:structuredClone([...KIDS_COURSES]),units:KIDS_UNITS,quizzes:KIDS_UNIT_QUIZZES,islands:[],history:[]}
  mocks.catalog.mockImplementation(async()=>catalog);mocks.owned.mockResolvedValue(undefined);mocks.guardian.mockResolvedValue({db:{from:mocks.from},guardianId:guardian})
  mocks.course.mockImplementation(async(id:string,revision:string)=>({course:[...catalog.courses,...(catalog.history?.flatMap(bundle=>bundle.courses)??[])].find(course=>course.id===id&&course.revision===revision)}))
  mocks.quiz.mockResolvedValue({quiz:publicKidsQuiz(KIDS_UNIT_QUIZZES[0])})
  mocks.from.mockImplementation((table:string)=>{
   const result={data:tables[table],count:tables[table].length,error:null}
   const query={select:vi.fn(),eq:vi.fn(),order:vi.fn(),limit:vi.fn(),gte:vi.fn(),maybeSingle:async()=>({...result,data:tables[table][0]??null}),then:(resolve:(result:unknown)=>unknown)=>Promise.resolve(result).then(resolve)}
   for(const key of ['select','eq','order','limit','gte'] as const) query[key].mockReturnValue(query)
   return query
  })
 })
 it('resumes a six-activity course at index five rather than treating it as complete',async()=>{
  const course=catalog.courses[0];course.activities.push({...course.activities[0],id:'sixth'})
  tables.kids_curriculum_progress=[{child_id:child,guardian_id:guardian,course_id:course.id,revision:'1',ordinal:0,activity_index:5,completed_at:null}]
  expect((await kidsCurriculumContext(child,now)).state).toMatchObject({status:'course',activityIndex:5,courseRevision:'1'})
 })
 it('a raw course start pins the old revision before the first activity receipt exists',async()=>{
  const original=structuredClone(catalog.courses[0]);catalog.courses[0].revision='2'
  catalog.history=[{schemaVersion:1,id:'old',revision:'1',islands:[],courses:[original],units:[],quizzes:[]}]
  tables.kids_course_starts=[{child_id:child,guardian_id:guardian,course_id:original.id,revision:'1'}]
  expect((await kidsCurriculumContext(child,now)).state.courseRevision).toBe('1')
  expect((await kidsCurriculumContext(child,now)).state.courseRevisions).toEqual({[original.id]:'1'})
  expect(mocks.course).toHaveBeenCalledWith(original.id,'1',child)
 })
 it('fails closed rather than remapping a missing started revision to the latest content',async()=>{
  tables.kids_course_starts=[{child_id:child,guardian_id:guardian,course_id:catalog.courses[0].id,revision:'missing'}]
  await expect(kidsCurriculumContext(child,now)).rejects.toThrow('확인')
 })
 it('stops at a full content level until a server-graded promotion receipt exists',async()=>{
  catalog.islands=[{id:'sound',title:'소리',vLevel:0,levels:[{id:'sound-1',title:'처음',order:1,vLevel:0,unitIds:KIDS_UNITS.slice(0,2).map(unit=>unit.id)},{id:'sound-2',title:'다음',order:2,vLevel:0,unitIds:KIDS_UNITS.slice(2).map(unit=>unit.id)}]}]
  tables.kids_curriculum_progress=catalog.courses.slice(0,10).map((course,ordinal)=>({child_id:child,guardian_id:guardian,course_id:course.id,revision:'1',ordinal,activity_index:5,completed_at:new Date(Date.UTC(2026,10,ordinal+1)).toISOString()}))
  tables.kids_curriculum_quiz_receipts=KIDS_UNIT_QUIZZES.slice(0,2).map(quiz=>({id:quiz.id,child_id:child,guardian_id:guardian,unit_id:quiz.unitId,revision:'1',attempt_no:1,score:5,assisted:false,answers:quiz.questions.map(question=>({questionId:question.id,choiceWord:question.answer})),submitted_at:'2026-12-01T00:00:00Z',support_answers:[],support_completed_at:null}))
  expect((await kidsCurriculumContext(child,now)).state).toMatchObject({status:'done_today',promotionLevelId:'sound-1',courseId:catalog.courses[9].id})
  tables.play_assessment_receipts=[{id:'promotion:sound-1:1:1'}]
  expect((await kidsCurriculumContext(child,now)).state).toMatchObject({status:'course',courseId:catalog.courses[10].id})
 })
})
