// apps/web/src/app/kids/_data/__tests__/bundles.test.ts
import { describe,expect,it,vi } from 'vitest'
vi.mock('server-only',()=>({}))
import { KIDS_COURSES,KIDS_UNITS } from '../catalog'
import { KIDS_UNIT_QUIZZES } from '../quiz-catalog'
import { catalogCourse,catalogQuiz,validatePlayBundle,type PlayBundle } from '../bundles'
import { projectCurriculum } from '../curriculum'

const bundle=():PlayBundle=>({schemaVersion:1,id:'sound-island',revision:'1',islands:[{id:'sound',title:'소리 섬',vLevel:0,levels:[{id:'sound-1',title:'첫 만남',order:1,vLevel:0,unitIds:KIDS_UNITS.map(unit=>unit.id)}]}],units:structuredClone([...KIDS_UNITS]),courses:structuredClone([...KIDS_COURSES]),quizzes:structuredClone([...KIDS_UNIT_QUIZZES])})
describe('revisioned Play content bundles',()=>{
 it('keeps all legacy ids/revisions/ordinals unchanged',()=>{
  const parsed=validatePlayBundle(bundle())
  expect(parsed.courses.map(course=>[course.id,course.revision])).toEqual(KIDS_COURSES.map(course=>[course.id,course.revision]))
  expect(parsed.courses[0].id).toBe('sun-moon-v0-01')
 })
 it('permits a single unit and variable five to seven activities',()=>{
  const input=bundle();input.units=input.units.slice(0,1);input.courses=input.courses.slice(0,5);input.quizzes=input.quizzes.slice(0,1);input.islands[0].levels[0].unitIds=[input.units[0].id]
  input.courses[0].activities.push({...input.courses[0].activities[0],id:'extra-listen'})
  expect(validatePlayBundle(input).courses[0].activities).toHaveLength(6)
  expect(projectCurriculum(input.units,[{course_id:input.courses[0].id,revision:'1',ordinal:0,activity_index:5,completed_at:null}],[],new Date('2026-12-08T00:00:00Z'),new Map([[input.courses[0].id,6]]))).toMatchObject({status:'course',activityIndex:5})
 })
 it.each(['duplicate-course','duplicate-unit','dangling-level','reordered-course','bad-day','missing-quiz','wrong-answer','eight-activities'])('rejects %s',scenario=>{
  const input=bundle()
  if(scenario==='duplicate-course') input.courses[1].id=input.courses[0].id
  if(scenario==='duplicate-unit') input.units[1].id=input.units[0].id
  if(scenario==='dangling-level') input.islands[0].levels[0].unitIds.push('unknown')
  if(scenario==='reordered-course') input.courses.reverse()
  if(scenario==='bad-day') input.courses[0].dayInUnit=2
  if(scenario==='missing-quiz') input.quizzes.pop()
  if(scenario==='wrong-answer') input.quizzes[0].questions[0].answer='unsafe-unknown'
  if(scenario==='eight-activities') input.courses[0].activities.push(...[1,2,3].map(number=>({...input.courses[0].activities[0],id:`extra-${number}`})))
  expect(()=>validatePlayBundle(input)).toThrow()
 })
 it('resolves a started course and quiz from immutable historical revisions',()=>{
  const old=bundle(),active=bundle();active.courses[0].revision='2';active.quizzes[0].revision='2'
  const catalog={...active,history:[old,active]}
  expect(catalogCourse(catalog,old.courses[0].id,'1')).toBe(old.courses[0])
  expect(catalogQuiz(catalog,old.units[0].id,'1')).toBe(old.quizzes[0])
  expect(catalogCourse(catalog,old.courses[0].id,'unknown')).toBeUndefined()
 })
 it('starts a guardian-selected unit boundary without inventing completed receipts',()=>{
  const input=bundle(),state=projectCurriculum(input.units,[],[],new Date('2026-12-08T00:00:00Z'),new Map(),5)
  expect(state).toMatchObject({status:'course',courseId:input.courses[5].id,activityIndex:0,completedCourseIds:[]})
 })
 it('a level move cannot reopen a second course on the same KST day',()=>{
  const input=bundle(),state=projectCurriculum(input.units,[{course_id:input.courses[0].id,revision:'1',ordinal:0,activity_index:5,completed_at:'2026-12-08T00:00:00Z'}],[],new Date('2026-12-08T01:00:00Z'),new Map(),5)
  expect(state).toMatchObject({status:'done_today',courseId:input.courses[0].id,completedCourseIds:[input.courses[0].id]})
 })
 it('can return to the first level while retaining receipts from an earlier guardian skip',()=>{
  const input=bundle(),archived={course_id:input.courses[10].id,revision:'1',ordinal:10,activity_index:2,completed_at:null}
  expect(projectCurriculum(input.units,[archived],[],new Date('2026-12-08T00:00:00Z'),new Map(),0)).toMatchObject({status:'course',courseId:input.courses[0].id,activityIndex:0})
  expect(archived.activity_index).toBe(2)
 })
})
