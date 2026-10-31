// apps/web/src/components/spellforge/__tests__/terminal-skip.test.tsx
// Exercise the actual parent callback extracted from SpellForge; mounted PC evidence covers the real hook/completion.
import fs from 'node:fs'
import path from 'node:path'
import ts from 'typescript'
import { afterEach, describe, expect, it, vi } from 'vitest'

const source = fs.readFileSync(path.resolve(__dirname, '../SpellForge.tsx'), 'utf8').replace(/\r\n/g, '\n')
const match = /const handleSkip = useCallback\(\(\) => \{([\s\S]*?)\n  \}, \[([^\]]+)\]\)/.exec(source)
if (!match) throw new Error('Actual SpellForge skip callback not found')

function callback(options: { terminal?: boolean; accepted?: boolean; owner?: boolean; word?: boolean } = {}) {
  const word = { id: 'word-one', text: 'resilient' }
  const dependencies = {
    currentWord: options.word === false ? undefined : word,
    ownsSession: () => options.owner !== false,
    window: { confirm: vi.fn(() => options.accepted !== false) },
    hintCount: 0,
    markMissed: vi.fn(),
    getCachedCard: vi.fn(() => null),
    createNewCard: vi.fn((id: string) => ({ id })),
    applyReview: vi.fn((input: { card: { id: string }; rating: number; reviewedAt: Date }) => ({ card: input.card, log: { rating: input.rating, reviewedAt: input.reviewedAt } })),
    spellforgeResultToRating: vi.fn(() => 1),
    cacheCard: vi.fn(),
    pushOwnedResult: vi.fn((result: { cardId: string; word: string; rating: number; module: string }, owner: string, current: () => boolean) => ({ result, owner, current })),
    cardToUpdatePayload: vi.fn((card: { id: string }) => ({ id: card.id })),
    viewerId: 'owner-a',
    guardRef: { current: { status: 'same' } },
    recordRating: vi.fn(),
    skipWord: vi.fn(),
    isComplete: options.terminal !== false,
    setShowCompletion: vi.fn(),
  }
  const compiled = ts.transpileModule(`function skip() {\n${match![1]}\n}`, { compilerOptions: { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.ESNext } }).outputText
  const names = Object.keys(dependencies)
  const run = new Function(...names, compiled + '\nreturn skip')(...names.map(name => dependencies[name as keyof typeof dependencies])) as () => void
  return { dependencies, run }
}

afterEach(() => { vi.useRealTimers() })

describe('SpellForge terminal skip — actual parent callback', () => {
  it('finishes a confirmed last word after the existing skipped/Again bookkeeping', () => {
    vi.useFakeTimers().setSystemTime(new Date('2026-10-31T09:00:00Z'))
    const { dependencies: d, run } = callback()
    run()
    expect(d.markMissed).toHaveBeenCalledWith('word-one', 'skipped')
    expect(d.applyReview).toHaveBeenCalledTimes(1)
    expect(d.spellforgeResultToRating).toHaveBeenCalledWith({ finalCorrect: false, hintsUsed: 0, errors: 0 })
    expect(d.cacheCard).toHaveBeenCalledTimes(1)
    expect(d.pushOwnedResult).toHaveBeenCalledTimes(1)
    expect(d.pushOwnedResult.mock.calls[0][0]).toMatchObject({ cardId: 'word-one', word: 'resilient', rating: 1, module: 'spellforge' })
    expect(d.recordRating).toHaveBeenCalledTimes(1)
    expect(d.recordRating).toHaveBeenCalledWith({ wordId: 'word-one', attempts: 0, errors: 0, hintsUsed: 0, finalCorrect: false, timeSpentMs: 0 })
    expect(d.recordRating.mock.invocationCallOrder[0]).toBeLessThan(d.setShowCompletion.mock.invocationCallOrder[0])
    expect(d.setShowCompletion).toHaveBeenCalledTimes(1)
    expect(d.setShowCompletion).toHaveBeenCalledWith(true)
    expect(d.skipWord).not.toHaveBeenCalled()
  })

  it('keeps nonterminal progression and terminal completion distinct in a two-word session', () => {
    const first = callback({ terminal: false })
    first.run()
    expect(first.dependencies.recordRating).toHaveBeenCalledTimes(1)
    expect(first.dependencies.skipWord).toHaveBeenCalledTimes(1)
    expect(first.dependencies.setShowCompletion).not.toHaveBeenCalled()
    const last = callback({ terminal: true })
    last.run()
    expect(last.dependencies.skipWord).not.toHaveBeenCalled()
    expect(last.dependencies.setShowCompletion).toHaveBeenCalledTimes(1)
    expect(last.dependencies.setShowCompletion).toHaveBeenCalledWith(true)
  })

  it('cancel preserves rating, position and completion state', () => {
    const { dependencies: d, run } = callback({ accepted: false })
    run()
    expect(d.window.confirm).toHaveBeenCalledTimes(1)
    for (const effect of [d.markMissed, d.applyReview, d.cacheCard, d.pushOwnedResult, d.recordRating, d.skipWord, d.setShowCompletion]) expect(effect).not.toHaveBeenCalled()
  })

  it.each([{ owner: false }, { word: false }])('rejects an unavailable current word/session before confirmation: %j', options => {
    const { dependencies: d, run } = callback(options)
    run()
    for (const effect of [d.window.confirm, d.markMissed, d.applyReview, d.pushOwnedResult, d.recordRating, d.skipWord, d.setShowCompletion]) expect(effect).not.toHaveBeenCalled()
  })

  it('binds the callback to the current completion position', () => {
    expect(match![2].split(',').map(value => value.trim())).toContain('isComplete')
  })
})
