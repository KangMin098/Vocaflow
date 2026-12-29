// apps/web/src/components/kids/papercut/motion/day/__tests__/lesson-actors.test.ts
import { describe, expect, it } from 'vitest'
import { answerPose, taskPose } from '../lesson-actors'
import { ANSWER_S } from '../../grow/react'
import kits from '../../rig/heroes.json'

describe('답과 차례에 맞춘 몸짓', () => {
  it('여덟 가지를 한 바퀴 돌며 경계에서도 같은 조합을 잇지 않는다', () => {
    const pairs = Array.from({length:9}, (_,variant) => [.2,.7].map(k=>answerPose({kind:'right', k, variant})))
    expect(new Set(pairs.map(p=>p.join('/'))).size).toBe(8)
    expect(pairs[8]).toEqual(pairs[0])
    for(const {poses} of Object.values(kits)) for(const p of pairs.flat()) expect(poses).toHaveProperty(p)
  })
  it('다시 할 때 갸웃하고 가리킨다',()=>{
    expect([.2,.6].map(k=>answerPose({kind:'again',k,variant:0}))).toEqual(['curious','point'])
    for(const s of Object.values(ANSWER_S)) expect(s >= .6 && s <= 1.2).toBe(true)
  })
  it('재생이 끝나면 귀를 떼고 다음 차례에 맞춘다',()=>{
    expect(taskPose('listen',.5,true)).toBe('listen')
    expect(taskPose('listen',.51,false)).toBe('front')
    expect(taskPose('talk',.1,false)).toBe('talk')
    expect([.2,2.8,3.4].map(t=>taskPose('read',t,false))).toEqual(['read','page-turn','read'])
    expect([.1,1].map(t=>taskPose('write',t,false))).toEqual(['think','point'])
  })
})
