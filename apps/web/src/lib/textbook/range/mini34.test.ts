import {describe,expect,it} from 'vitest'
import {fullUnits,inspectVolume} from './full'
import {miniEdition,miniSource} from './mini34'

describe('34번 독해 미니 14회의 시판 비교',()=>{
 it('막힌 곳 없는 14회 원고를 회차 수로만 대조하고 우위를 주장하지 않는다',()=>{
  const v=inspectVolume(34,miniEdition(fullUnits(37)),miniSource)
  expect(v.blockers).toEqual([])
  expect(v.market).toMatchObject({state:'matched',measured:14,delta:2,marketWin:null,publication:false})
 })
 it('문항이나 출처 문구가 바뀌면 비교를 거둔다',()=>{
  const units=miniEdition(fullUnits(37))
  expect(inspectVolume(34,units,miniSource+' 수정').market.delta).toBeNull()
  units[0]={...units[0]!,title:units[0]!.title+' 수정'}
  expect(inspectVolume(34,units,miniSource).market.delta).toBeNull()
 })
 it('기존 단기 연습판은 참고 수치로 남는다',()=>{
  expect(inspectVolume(34,fullUnits(34),'everyEN · 자체 개발 원고').market).toMatchObject({state:'context',delta:null})
 })
})
