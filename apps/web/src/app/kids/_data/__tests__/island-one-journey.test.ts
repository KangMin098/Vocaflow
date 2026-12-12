// apps/web/src/app/kids/_data/__tests__/island-one-journey.test.ts
import { afterEach,beforeEach,describe,expect,it,vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
const mocks=vi.hoisted(()=>({guardian:vi.fn(),owned:vi.fn(),catalog:vi.fn(),course:vi.fn(),quiz:vi.fn(),from:vi.fn()}))
vi.mock('server-only',()=>({}))
vi.mock('../profiles',()=>({guardianClient:mocks.guardian,ownedChild:mocks.owned,UUID:/^[0-9a-f-]{36}$/}))
vi.mock('../bundle-server',()=>({playBundlesEnabled:()=>true,loadPlayCatalog:mocks.catalog}))
vi.mock('../load-course',()=>({loadKidsCourse:mocks.course,loadKidsUnitQuiz:mocks.quiz}))
import { buildIslandOne } from '@/lib/play-content/island-one'
import { KIDS_COURSES,KIDS_UNITS } from '../catalog'
import { publicKidsQuiz } from '../quiz-catalog'
import { gradeKidsQuiz,projectCurriculum,type CurriculumProgress,type CurriculumQuizReceipt } from '../curriculum'
import { kidsCurriculumContext } from '../curriculum-server'
import { loadPlayAssessment } from '../expansion-actions'
import { validatePlayBundle } from '../bundles'

// In-memory owner-bound read adapter: no Auth, RLS, SQL writer or real DB claim.
const manifest=validatePlayBundle(buildIslandOne()),child='child',guardian='guardian'
const counts=new Map(manifest.courses.map(course=>[`${course.id}:${course.revision}`,course.activities.length]))
const origin=Date.parse('2026-12-08T00:00:00Z'),day=(index:number)=>new Date(origin+index*86400000)
type Row=Record<string,unknown>
let progress:CurriculumProgress[],quizzes:CurriculumQuizReceipt[],tables:Record<string,Row[]>
const owned=(rows:readonly object[])=>rows.map(row=>({...row,child_id:child,guardian_id:guardian}))
function receipt(unitIndex:number,score=5):CurriculumQuizReceipt {
 const quiz=manifest.quizzes[unitIndex]
 const answers=quiz.questions.map((question,index)=>({questionId:question.id,choiceWord:index<score?question.answer:question.choices.find(choice=>choice.word!==question.answer)!.word}))
 const graded=gradeKidsQuiz(quiz.questions,answers)
 return {id:`receipt-${unitIndex}`,unit_id:quiz.unitId,revision:quiz.revision,attempt_no:1,answers:graded.answers,score:graded.score,assisted:false,submitted_at:day(unitIndex*5+4).toISOString(),support_answers:[],support_completed_at:null}
}
function finishCourses(count:number) {
 progress=manifest.courses.slice(0,count).map((course,ordinal)=>({course_id:course.id,revision:course.revision,ordinal,activity_index:course.activities.length,completed_at:day(ordinal).toISOString()}))
 quizzes=manifest.units.slice(0,Math.floor(count/5)).map((_,index)=>receipt(index))
}
function sourceRows(table:string):Row[] {return table==='kids_curriculum_progress'?owned(progress):table==='kids_curriculum_quiz_receipts'?owned(quizzes):tables[table]??[]}
function query(table:string) {
 const filters:((row:Row)=>boolean)[]=[],orders:{column:string;ascending:boolean}[]=[]
 let maximum=Infinity
 const result=()=>{
  let data=sourceRows(table).filter(row=>filters.every(filter=>filter(row)))
  const count=data.length
  for(const order of [...orders].reverse()) data.sort((a,b)=>{
   const left=a[order.column],right=b[order.column]
   return (typeof left==='number'&&typeof right==='number'?left-right:String(left??'').localeCompare(String(right??'')))*(order.ascending?1:-1)
  })
  data=data.slice(0,maximum)
  return {data,count,error:null}
 }
 const builder={
  select:()=>builder,
  eq:(column:string,value:unknown)=>{filters.push(row=>row[column]===value);return builder},
  gte:(column:string,value:number)=>{filters.push(row=>Number(row[column])>=value);return builder},
  order:(column:string,options?:{ascending?:boolean})=>{orders.push({column,ascending:options?.ascending!==false});return builder},
  limit:(count:number)=>{maximum=count;return builder},
  maybeSingle:async()=>({...result(),data:result().data[0]??null}),
  then:(resolve:(value:ReturnType<typeof result>)=>unknown)=>Promise.resolve(result()).then(resolve),
 }
 return builder
}

describe('actual generated island-one receipt journeys (in-memory source)',()=>{
 beforeEach(()=>{
  vi.clearAllMocks();vi.stubEnv('KIDS_CURRICULUM_ENABLED','1');vi.useFakeTimers();vi.setSystemTime(day(200))
  progress=[];quizzes=[];tables={}
  mocks.guardian.mockResolvedValue({db:{from:mocks.from},guardianId:guardian});mocks.owned.mockResolvedValue(undefined)
  mocks.from.mockImplementation(query);mocks.catalog.mockResolvedValue({...manifest,history:[manifest]})
  mocks.course.mockImplementation(async(id:string,revision?:string)=>({course:manifest.courses.find(course=>course.id===id&&(!revision||course.revision===revision))}))
  mocks.quiz.mockImplementation(async(unitId:string)=>({quiz:publicKidsQuiz(manifest.quizzes.find(quiz=>quiz.unitId===unitId)!)}))
 })
 afterEach(()=>{vi.useRealTimers();vi.unstubAllEnvs()})
 it('contains five V0 content levels, thirty units and exactly 150 courses',()=>{
  expect(JSON.parse(readFileSync(resolve(process.cwd(),'../../scripts/kids/expansion/island-one.bundle.json'),'utf8'))).toEqual(manifest)
  expect(manifest.islands[0].levels).toHaveLength(5)
  expect(manifest.islands[0].levels.every(level=>level.vLevel===0&&level.unitIds.length===6)).toBe(true)
  expect(manifest.units).toHaveLength(30);expect(manifest.courses).toHaveLength(150)
  expect(manifest.courses.slice(20).every(course=>course.activities.length===6)).toBe(true)
 })
 it('preserves every old activity, course, quiz address and cursor across the first twenty courses',()=>{
  expect(manifest.courses.slice(0,20)).toEqual(KIDS_COURSES)
  expect(manifest.units.slice(0,4)).toEqual(KIDS_UNITS)
  for(let ordinal=0;ordinal<20;ordinal++) {
   finishCourses(ordinal)
   for(let index=0;index<5;index++) {
    const rows=[...progress,{course_id:manifest.courses[ordinal].id,revision:'1',ordinal,activity_index:index,completed_at:null}]
    expect(projectCurriculum(manifest.units,rows,quizzes,day(200),counts)).toMatchObject({status:'course',courseId:KIDS_COURSES[ordinal].id,activityIndex:index})
   }
  }
 })
 it('resumes every variable six-activity cursor and does not grow a backlog after missed days',()=>{
  for(let ordinal=20;ordinal<150;ordinal++) {
   finishCourses(ordinal)
   const course=manifest.courses[ordinal]
   for(let index=0;index<course.activities.length;index++) {
    const rows=[...progress,{course_id:course.id,revision:course.revision,ordinal,activity_index:index,completed_at:null}]
    const snapshot=structuredClone(rows)
    expect(projectCurriculum(manifest.units,rows,quizzes,day(200),counts)).toMatchObject({status:'course',courseId:course.id,activityIndex:index})
    expect(projectCurriculum(manifest.units,rows,quizzes,day(500),counts)).toMatchObject({status:'course',courseId:course.id,activityIndex:index})
    expect(rows).toEqual(snapshot)
   }
  }
 })
 it('finishes all 150 courses only with thirty separately graded unit receipts',()=>{
  for(let ordinal=0;ordinal<150;ordinal++) {
   const course=manifest.courses[ordinal],now=day(ordinal*2)
   progress.push({course_id:course.id,revision:course.revision,ordinal,activity_index:course.activities.length,completed_at:now.toISOString()})
   const state=projectCurriculum(manifest.units,progress,quizzes,now,counts)
   if((ordinal+1)%5===0) {
    expect(state).toMatchObject({status:'quiz',unitId:course.unitId})
    quizzes.push({...receipt(Math.floor(ordinal/5)),submitted_at:now.toISOString()})
   } else expect(state.status).toBe('done_today')
   const after=projectCurriculum(manifest.units,progress,quizzes,now,counts)
   expect(after.status).toBe(ordinal===149?'complete':'done_today')
  }
  expect(progress).toHaveLength(150);expect(quizzes).toHaveLength(30)
 })
 it('blocks the first course of level two after the actual thirty-day level-one boundary',async()=>{
  finishCourses(30)
  expect((await kidsCurriculumContext(child,day(200))).state).toMatchObject({status:'done_today',promotionLevelId:'sound-level-1',courseId:manifest.courses[29].id})
  const test=await loadPlayAssessment(child,'promotion','sound-level-1')
  expect(test?.quiz.unitId).toBe(manifest.islands[0].levels[0].unitIds[5])
  expect(test?.quiz.questions.every(question=>!('answer'in question))).toBe(true)
  tables.play_assessment_receipts=[{id:'promotion:sound-level-1:1:1',child_id:child,guardian_id:guardian,kind:'promotion',level_id:'sound-level-1',quiz_revision:'1',score:4,created_at:day(31).toISOString()}]
  tables.play_level_assignments=[{id:'assignment',child_id:child,guardian_id:guardian,start_ordinal:30,created_at:day(31).toISOString()}]
  expect((await kidsCurriculumContext(child,day(200))).state).toMatchObject({status:'course',courseId:manifest.courses[30].id,activityIndex:0,completedCourseIds:manifest.courses.slice(0,30).map(course=>course.id)})
 })
 it('keeps the thirtieth-day unit quiz and failed-quiz support ahead of the promotion screen',async()=>{
  finishCourses(30);quizzes.pop()
  expect((await kidsCurriculumContext(child,day(200))).state).toMatchObject({status:'quiz',unitId:manifest.units[5].id})
  quizzes.push(receipt(5,3))
  expect((await kidsCurriculumContext(child,day(200))).state).toMatchObject({status:'support',unitId:manifest.units[5].id,lastQuiz:{score:3}})
 })
 it('offers the final published level promotion and completes without inventing a sixth level assignment',async()=>{
  finishCourses(150)
  tables.play_level_assignments=[{id:'last-level',child_id:child,guardian_id:guardian,start_ordinal:120,created_at:day(121).toISOString()}]
  expect((await kidsCurriculumContext(child,day(200))).state).toMatchObject({status:'done_today',promotionLevelId:'sound-level-5',courseId:manifest.courses[149].id})
  const assessment=await loadPlayAssessment(child,'promotion','sound-level-5')
  expect(assessment?.quiz.unitId).toBe(manifest.units[29].id)
  tables.play_assessment_receipts=[{id:'promotion:sound-level-5:1:1',child_id:child,guardian_id:guardian,kind:'promotion',level_id:'sound-level-5',quiz_revision:'1',score:4,created_at:day(151).toISOString()}]
  expect((await kidsCurriculumContext(child,day(200))).state).toMatchObject({status:'complete',completedCourseIds:manifest.courses.map(course=>course.id)})
  expect(tables.play_level_assignments).toHaveLength(1)
  expect(tables.play_level_assignments[0].start_ordinal).toBe(120)
 })
 it('offers an early promotion assessment after three first-attempt perfect unit quizzes, without inventing completion',async()=>{
  finishCourses(10)
  expect(await loadPlayAssessment(child,'promotion','sound-level-1')).toBeNull()
  finishCourses(15)
  const before=structuredClone(progress)
  expect(await loadPlayAssessment(child,'promotion','sound-level-1')).toMatchObject({kind:'promotion',levelId:'sound-level-1'})
  expect(progress).toEqual(before);expect(progress).toHaveLength(15)
  quizzes[2]={...quizzes[2],score:4,answers:receipt(2,4).answers}
  expect(await loadPlayAssessment(child,'promotion','sound-level-1')).toBeNull()
 })
})
