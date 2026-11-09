// apps/web/src/components/pairflip/__tests__/partial-leave-fsrs.test.ts
// 중도 이탈한 PairFlip 판도 맞춘 짝의 FSRS 평가를 대기열에 넣는다 — 실제 언마운트 정리 본문을 추출해 실행한다.
import fs from 'node:fs'
import path from 'node:path'
import ts from 'typescript'
import { describe, expect, it, vi } from 'vitest'

const source = fs.readFileSync(path.resolve(__dirname, '../PairFlipGameScreen.tsx'), 'utf8').replace(/\r\n/g, '\n')
const match = /useEffect\(\n    \(\) => \(\) => \{([\s\S]*?)\n    \},\n    \/\/ 언마운트/.exec(source)
if (!match) throw new Error('Actual PairFlip unmount cleanup not found')

const PAIR = { pairId: 'vocab-1', word: 'brisk', meaning: '활발한', attempts: 1, matchedAt: 1000, fsrsRating: 3 }

function run(o: { real?: boolean; completed?: boolean; owner?: boolean; results?: unknown[] } = {}) {
  const deps = {
    sessionRef: { current: { matchedPairs: 1, pairResults: o.results ?? [PAIR], score: 100, startedAt: 0, maxCombo: 1, hintsUsed: 0, totalAttempts: 1 } },
    preparationBlockedRef: { current: false },
    completedRef: { current: o.completed ?? false },
    usable: () => o.owner !== false,
    PAIRFLIP_LEVELS: [{ id: 'easy', pairCount: 2 }],
    config: { level: 'easy', mode: 'word-meaning' },
    pairs: o.real === false ? undefined : [{}, {}],
    content: undefined,
    viewerId: 'owner-a',
    pushPairResults: vi.fn(),
    flushOnLeave: vi.fn(),
    writeScore: vi.fn(),
  }
  const compiled = ts.transpileModule(`function cleanup() {\n${match![1]}\n}`, { compilerOptions: { target: ts.ScriptTarget.ES2020 } }).outputText
  const names = Object.keys(deps)
  ;(new Function(...names, compiled + '\nreturn cleanup')(...names.map((n) => deps[n as keyof typeof deps])) as () => void)()
  return deps
}

describe('PairFlip 중도 이탈 FSRS', () => {
  it('실 페어로 맞춘 짝을 넣고 다시 보낸다', () => {
    const d = run()
    expect(d.pushPairResults).toHaveBeenCalledWith([PAIR])
    expect(d.flushOnLeave).toHaveBeenCalledTimes(1)
    expect(d.writeScore).toHaveBeenCalledTimes(1)
  })
  it('완주 판은 onComplete 가 이미 넣었으므로 다시 넣지 않는다', () => {
    const d = run({ completed: true })
    expect(d.pushPairResults).not.toHaveBeenCalled()
    expect(d.writeScore).not.toHaveBeenCalled()
  })
  it('mock 판 · 계정이 바뀐 판은 넣지 않는다', () => {
    expect(run({ real: false }).pushPairResults).not.toHaveBeenCalled()
    expect(run({ owner: false }).pushPairResults).not.toHaveBeenCalled()
  })
})
