import {mockSheet} from './mock-sheet'
import {mockScore} from './mock-score'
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
  expect(audit.rounds).toHaveLength(30)
  for(const r of audit.rounds){
   expect(r.passages).toBe(25)
   expect(r.blankLoad).toHaveLength(4)
   expect(r.blankLoad.every(b=>b.words>=75&&b.longPercent>=0&&b.longPercent<=100)).toBe(true)
   expect(r.uniqueWords).toBeLessThan(r.words)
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

it('flags cross-form listening reuse, misplaced questions, double weights and audio leaks',()=>{
 const u=fullUpper(37)
 const items=u[4]!.steps
 items[1]!.audio=u[0]!.steps[0]!.audio!
 items[2]!.prompt+=' [2점]'
 items[3]!.text+=' '+items[3]!.audio
 items[18]!.text=items[19]!.text
 expect(mockAudit(u).blockers).toEqual(expect.arrayContaining([
  '5회 2번 듣기 대본 누락 또는 중복','5회 3번 배점 표시 확인','5회 4번 학습지에 청취 원문 노출','5회 19번 문항 순서 확인'
 ]))
})

it('rejects crossed marker and answer numbers in the pronoun task',()=>{
 const u=fullUpper(37)
 u[5]!.a.prompt=u[5]!.a.prompt.replace('① A의 첫 표시','① B의 ②')
 expect(mockAudit(u).blockers).toContain('6회 44번 지문 표시와 보기 순서 확인')
})

it('rejects a fixed opening in the set of movable paragraphs',()=>{
 const u=fullUpper(37)
 const t=u[6]!.steps[42]!
 t.prompt=t.prompt.replace('(C) – (D) – (B)','(C) – (A) – (B)')
 expect(mockAudit(u).blockers).toContain('7회 43번 도입부 제외 B·C·D 배열 확인')
})

it('keeps missing and unusable answers separate from scored blanks',()=>{
 for(const unit of fullUpper(37)){
  const values=[...unit.steps,unit.a,unit.b].map((t,i)=>i<17?'yes':t.answer)
  expect(mockScore(unit,values).total).toBe(100)
  values[5]='audio'
  expect(mockScore(unit,values).total).toBeNull()
  values[5]='blank'
  values[44]=''
  expect(mockScore(unit,values).total).toBeNull()
  values[44]='blank'
  const score=mockScore(unit,values)
  expect(score.total).toBe(95)
  expect(score.listening.retry).toEqual([6])
  expect(score.reading.retry).toEqual([45])
 }
})

it('exports just the selected complete form and fails closed across modes',()=>{
 const section=(i:number)=>'<section id="u'+i+'"><aside></aside>'+Array.from({length:45},(_,j)=>
  '<article>'+(j<17?'<audio controls></audio>':'')+'<textarea rows="1"></textarea></article>').join('')+'</section>'
 const html='<title>exam</title><nav><a href="#u0">1</a><a href="#u1">2</a></nav>'+section(0)+section(1)
 const single=mockSheet(html,2,false)
 expect(single).not.toContain('u0')
 expect(single).toContain('id="u1"')
 expect(()=>mockSheet(html,0,false)).toThrow()
 expect(()=>mockSheet(html,1,true)).toThrow()
 expect(()=>mockSheet(html.replace('<audio ','<span '),1,false)).toThrow()
 expect(()=>mockSheet(html.replace('rows="1">','rows="1">답안·관찰 예'),1,false)).toThrow()
})

it('blocks divergent shared passages and unrelated duplicate passages',()=>{
 const u=fullUpper(37)
 u[0]!.steps[41]!.text+=' Added sentence.'
 u[1]!.a.text+=' A different ending.'
 const unit=u[2]!
 unit.steps[19]!.text=unit.steps[18]!.text.replace('19번','20번')
 expect(mockAudit(u).blockers).toEqual(expect.arrayContaining([
  '1회 42번 공유 지문 내용 불일치','2회 44번 공유 지문 내용 불일치','3회 20번 별도 문항에 동일 지문 사용'
 ]))
})

it('checks listening headings across positions without the printed number',()=>{
 const u=fullUpper(37)
 const tasks=u[0]!.steps
 tasks[1]!.text=tasks[0]!.text.replace('1번','2번')
 expect(mockAudit(u).blockers).toContain('1회 2번 듣기 제목 누락 또는 중복')
})
