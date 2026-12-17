import {describe,expect,it} from 'vitest'
import {fullUpper} from './full-upper'
import {mockAudit} from './mock-audit'

describe('mock forms',()=>{
 it('rejects a complete question glued to the listening suffix',()=>{
  const u=fullUpper(37)
  u[2]!.steps[3]!.prompt='잘못 고른 것은?에 해당하는 내용을 한국어로 적으세요. [2점]'
  expect(mockAudit(u).blockers).toContain('3회 듣기 발문과 지시문 연결 오류')
 })
 it('measures each form with the same passage-only rule and scoring scale',()=>{
  const audit=mockAudit(fullUpper(37))
  expect(audit.blockers).toEqual([])
  expect(audit.rounds).toHaveLength(4)
  for(const r of audit.rounds){
   expect(r.hearingPoints).toBe(37)
   expect(r.readingPoints).toBe(63)
   expect(r.words).toBeGreaterThanOrEqual(4928)
   expect(r.words).toBeLessThanOrEqual(5273)
   expect(r.shared).toEqual([])
  }
 })
 it('detects reuse even when exercise labels, places and question numbers differ',()=>{
  const u=fullUpper(37)
  const copy=u[0]!.steps[18]!.text.split('\n').slice(1).join(' ')
  u[1]!.a.text+=' '+copy.toUpperCase()
  const r=mockAudit(u)
  expect(r.rounds[1]!.shared).toContain(44)
 })
 it('detects rotation, duplicated options and unscored items',()=>{
  const u=fullUpper(37)
  const tasks=u.map(r=>[...r.steps,r.a,r.b])
  for(let i=17;i<45;i++)tasks[1]![i]!.answer=String(Number(tasks[0]![i]!.answer)%5+1)
  u[0]!.a.prompt='표시 없음\n① A\n② A\n③ B\n④ C\n⑤ D'
  const errors=mockAudit(u).blockers.join(' ')
  expect(errors).toContain('정답 배열')
  expect(errors).toContain('44번 5개 보기')
  expect(errors).toContain('63점')
 })
})
