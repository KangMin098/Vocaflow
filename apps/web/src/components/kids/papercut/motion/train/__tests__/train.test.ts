import { describe, expect, it } from 'vitest'
import type { KidsActivity } from '@/components/kids/contracts'
import { slotOf } from '../SentenceTrainGame'
import { TrainRound, trainLesson, type TrainLine } from '../round'

const base = { id: 'a', instruction: '-', instructionAudio: '/kids/media/x.wav' }
const line: TrainLine = { text: 'The cat is happy.', audio: '/kids/media/a.wav', pieces: ['The', 'cat', 'is', 'happy.'], shown: [2, 0, 3, 1] }
const build = { ...base, kind: 'sentence-build', ...line } as unknown as KidsActivity
describe('문장 기차', () => {
  it('듣기 전에는 잇지 못하고, 낱말의 차례대로만 이어진다', () => {
    const r = new TrainRound(line); expect(r.pick(0)).toBeNull(); r.heard = true
    expect(r.pick(1)).toMatchObject({ picked: 'cat', firstTry: true, ask: { goal: 'The' } }); expect(r.linked).toBe(0)
    for (const i of [0, 1, 2, 3]) r.pick(i); expect(r.done).toBe(true); expect(r.pick(3)).toBeNull()
  })
  it('두 번 헷갈리면 다음 칸이 밝고, 세 번이면 그 칸만 남는다', () => { const r = new TrainRound(line); r.heard = true; r.pick(2); expect(r.hint).toBeNull(); r.pick(3); expect(r.hint).toBe(0); r.pick(1); expect([0, 1, 2, 3].filter(i => r.enabled(i))).toEqual([0]); expect(r.pick(0)?.hinted).toBe(true); expect(r.misses).toBe(0) })
  it('그 수업의 문장만, 같은 문장은 한 번, 셋까지. 같은 낱말이 두 번 나오는 문장은 뺀다', () => {
    const blank = (text: string, i: number) => ({ ...base, kind: 'sentence-blank', text, audio: `/kids/media/b${i}.wav`, blank: 0, target: {}, choices: [] }) as unknown as KidsActivity
    const got = trainLesson({ activities: [build, blank('The cat is happy.', 1), blank('I see the cat and the dog.', 2), blank('We go home.', 3), blank('Look at my big red bus.', 4), blank('She can run fast.', 5)] })
    expect(got.map(l => l.text)).toEqual(['The cat is happy.', 'We go home.', 'Look at my big red bus.']); for (const l of got) expect(l.shown).not.toEqual([...l.shown.keys()])
  })
  it('칸은 여섯까지 기관차 앞에 든다', () => { for (const n of [3, 4, 5, 6]) { expect(slotOf(0, n).x - slotOf(0, n).w / 2).toBeGreaterThanOrEqual(26); expect(slotOf(n - 1, n).x + slotOf(n - 1, n).w / 2).toBeCloseTo(1160) } })
})
