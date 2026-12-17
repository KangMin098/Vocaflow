import {expect,it} from 'vitest'
import {fullEarly} from './full-early'
import {patternAudit} from './pattern-audit'

it('covers twelve guided patterns with two independent checks each',()=>{
 const units=fullEarly(5)
 expect(units).toHaveLength(12)
 expect(patternAudit(units)).toEqual({blockers:[]})
 expect(patternAudit(units.slice(0,8)).blockers).toContain('말하기 주제 12단원 미만')
})

it('detects reuse, missing picture, leaked English and inconsistent scoring',()=>{
 const units=fullEarly(5)
 units[0]!.a.answer='It is purple.'
 units[1]!.b.answer=units[1]!.a.answer
 units[2]!.a.art=''
 units[3]!.steps[1]!.prompt+=' I like'
 units[4]!.b.audio=units[4]!.b.answer
 units[5]!.b.why='좋아요'
 units[9]!.a.answer='Where is my bag.'
 units[10]!.follow=''
 units[11]!.steps.pop()
 const errors=patternAudit(units).blockers.join('\n')
 for(const issue of ['1단원 평가 A 시범 또는 활동 문장 재사용','2단원 평가 B 시범 또는 활동 문장 재사용',
  '3단원 평가 A 독립 그림','4단원 연습 2 영어 단서 노출','5단원 평가 B 영어 단서 노출',
  '6단원 평가 B 말틀과 상황 채점 기준','10단원 평가 A 목표 말틀','11단원 가림 및 관찰','12단원 연습 두 장면']){
  expect(errors).toContain(issue)
 }
})

it('uses directly visible objects and accepts a broader label for a cap',()=>{
 const units=fullEarly(5)
 expect(units[9]!.steps[0]).toMatchObject({art:'🧢',answer:'Where is my cap?'})
 expect(units[9]!.steps[0]!.why).toContain('hat')
 expect(units[10]!.steps[1]).toMatchObject({art:'🧼',answer:'I need soap.'})
 expect(units[10]!.b).toMatchObject({art:'🧣',answer:'I need a scarf.'})
})
