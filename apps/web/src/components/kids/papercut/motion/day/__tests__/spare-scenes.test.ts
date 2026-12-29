import { expect, it } from 'vitest'
import type { KidsActivity } from '@/components/kids/contracts'
import { planScenes } from '../word-scenes'

const w = (word: string) => ({ word, ko: word, kind: 'shape', value: 'box', audio: `/${word}.wav`, picture: { src: `/kids/media/story-island/pics/${word}.webp` } })
const odd = { id: 'o', kind: 'odd-one-out', answer: 'oak', choices: ['ant', 'oak'].map(w) } as unknown as KidsActivity
const say = { id: 's', kind: 'say-frame', retell: [{}], choices: ['glue', 'crowd', 'asleep'].map(w) } as unknown as KidsActivity
const order = { id: 'r', kind: 'scene-order' } as unknown as KidsActivity, read = { id: 'p', kind: 'read-pick', target: w('chest'), choices: [] } as unknown as KidsActivity

it('다른 활동이 없는 날에는 찾아낸 낱말과 다시 말한 낱말의 장면이 선다', () => {
  const plan = planScenes({ activities: [odd, order, say, order], dayInUnit: 5 }, {})
  expect([...plan.entries()].map(([i, p]) => [i, p.word])).toEqual([[0, 'oak'], [2, 'crowd']])
})
it('이미 장면이 있는 날은 그대로다', () => {
  expect([...planScenes({ activities: [read, order, odd, say, order], dayInUnit: 5 }, {}).values()].map(p => p.word)).toEqual(['chest'])
})
