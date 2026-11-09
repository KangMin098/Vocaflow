// apps/web/src/components/spellforge/__tests__/terminal-skip.test.tsx
// Exercise the actual parent callback extracted from SpellForge; mounted PC evidence covers the real hook/completion.
import fs from 'node:fs'
import path from 'node:path'
import ts from 'typescript'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { evaluateInput, generateReflectionMessage } from '@/lib/spellforge/scoring'
import { spellforgeResultToRating } from '@/lib/srs/rating-mapper'
import { makeRetry } from '../error-retry'

const source = fs.readFileSync(path.resolve(__dirname, '../SpellForge.tsx'), 'utf8').replace(/\r\n/g, '\n')
const match = /const handleSkip = useCallback\(\(\) => \{([\s\S]*?)\n  \}, \[([^\]]+)\]\)/.exec(source)
if (!match) throw new Error('Actual SpellForge skip callback not found')
const successMatch = /const handleSuccess = useCallback\(\(\) => \{([\s\S]*?)\n  \}, \[([^\]]+)\]\)/.exec(source)
if (!successMatch) throw new Error('Actual SpellForge success callback not found')
const pauseMatch = /const handlePauseSkip = useCallback\(\(\) => \{([\s\S]*?)\n  \}, \[([^\]]+)\]\)/.exec(source)
if (!pauseMatch) throw new Error('Actual SpellForge next callback not found')

function pauseCallback(options: { index?: number; terminal?: boolean; owner?: boolean; phase?: string; advancedIndexRef?: { current: number } } = {}) {
  let position = options.index ?? 0
  const dependencies = {
    session: { currentIdx: position },
    phase: options.phase ?? 'paused',
    ownsSession: () => options.owner !== false,
    advancedIndexRef: options.advancedIndexRef ?? { current: -1 },
    setPauseInfo: vi.fn(),
    setPhase: vi.fn(),
    isComplete: options.terminal ?? false,
    setShowCompletion: vi.fn(),
    nextWord: vi.fn(() => { position = Math.min(position + 1, 2) }),
    setTimeout: vi.fn(),
    inputRef: { current: { focus: vi.fn() } },
  }
  const compiled = ts.transpileModule(`function next() {\n${pauseMatch![1]}\n}`, { compilerOptions: { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.ESNext } }).outputText
  const names = Object.keys(dependencies)
  const run = new Function(...names, compiled + '\nreturn next')(...names.map(name => dependencies[name as keyof typeof dependencies])) as () => void
  return { dependencies, run, position: () => position }
}

function callback(options: { terminal?: boolean; accepted?: boolean; owner?: boolean; word?: boolean; settledIndexRef?: { current: number }; index?: number } = {}) {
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
    spellforgeResultToRating: vi.fn<[{ finalCorrect: boolean; hintsUsed: number; errors: number }], number>(() => 1),
    cacheCard: vi.fn(),
    pushOwnedResult: vi.fn((result: { cardId: string; word: string; rating: number; module: string }, owner: string, current: () => boolean) => ({ result, owner, current })),
    cardToUpdatePayload: vi.fn((card: { id: string }) => ({ id: card.id })),
    viewerId: 'owner-a',
    guardRef: { current: { status: 'same' } },
    recordRating: vi.fn(),
    skipWord: vi.fn(),
    isComplete: options.terminal !== false,
    setShowCompletion: vi.fn(),
    settledIndexRef: options.settledIndexRef ?? { current: -1 },
    session: { currentIdx: options.index ?? 0, startedAt: new Date('2026-11-05T00:00:00Z') },
  }
  const compiled = ts.transpileModule(`function skip() {\n${match![1]}\n}`, { compilerOptions: { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.ESNext } }).outputText
  const names = Object.keys(dependencies)
  const run = new Function(...names, compiled + '\nreturn skip')(...names.map(name => dependencies[name as keyof typeof dependencies])) as () => void
  return { dependencies, run }
}

function successCallback(index = 0, settledIndexRef = { current: -1 }) {
  const base = callback()
  const dependencies = {
    ...base.dependencies,
    settledIndexRef,
    session: { ...base.dependencies.session, currentIdx: index },
    setPhase: vi.fn(),
    result: null,
    setTimeout: vi.fn(),
    playWordAudio: vi.fn(),
    setPauseInfo: vi.fn(),
    SUCCESS_MESSAGES: [{ icon: '', message: '' }],
    submittedErrorsRef: { current: 0 },
  }
  const compiled = ts.transpileModule(`function success() {\n${successMatch![1]}\n}`, { compilerOptions: { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.ESNext } }).outputText
  const names = Object.keys(dependencies)
  const run = new Function(...names, compiled + '\nreturn success')(...names.map(name => dependencies[name as keyof typeof dependencies])) as () => void
  return { dependencies, run }
}

function retryBeforeSuccess(input: string | string[]) {
  const c = successCallback()
  const retry = { current: null as (() => boolean) | null }
  const dependencies = {
    ...c.dependencies,
    submittedErrorsRef: c.dependencies.submittedErrorsRef,
    generateReflectionMessage,
    retryEpochRef: { current: { current: 0 } },
    makeRetry,
    setRetryAction: (store: (() => () => boolean) | null) => { retry.current = store === null ? null : store() },
    setUserInput: vi.fn(),
    inputRef: { current: { value: '', focus: vi.fn() } },
    resetFeedback: vi.fn(),
    setReflectionMsg: vi.fn(),
    setFirstErrors: vi.fn(),
    firstErrorKey: 'session-word',
    bumpRetryEpoch: vi.fn(),
    resetHints: vi.fn(),
    NO_FIRST_ERRORS: {},
  }
  const error = /const handleError = useCallback\(\s*([\s\S]*?),\n\s*\[[^\]]*\]\n\s*\)/.exec(source)
  if (!error) throw new Error('Actual SpellForge error callback not found')
  const compiled = ts.transpileModule(`const wrong = (${error[1]})`, { compilerOptions: { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.ESNext } }).outputText
  const names = Object.keys(dependencies)
  const wrong = new Function(...names, compiled + '\nreturn wrong')(...names.map(name => dependencies[name as keyof typeof dependencies])) as (result: ReturnType<typeof evaluateInput>, input: string) => void
  const inputs = typeof input === 'string' ? [input] : input
  for (const submitted of inputs) {
    wrong(evaluateInput(submitted, 'resilient'), submitted)
    expect(retry.current).not.toBeNull()
    expect(retry.current!()).toBe(true)
  }
  expect(dependencies.resetFeedback).toHaveBeenCalledTimes(inputs.length)
  return { ...c, errorDependencies: dependencies }
}

function runReset(dependencies: Record<string, unknown>, deps: string) {
  const tree = ts.createSourceFile('SpellForge.tsx', source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
  let callbackSource: string | undefined
  function visit(node: ts.Node) {
    if (ts.isCallExpression(node) && node.expression.getText(tree) === 'useEffect' && node.arguments[1]?.getText(tree) === deps) {
      callbackSource = node.arguments[0].getText(tree)
    }
    ts.forEachChild(node, visit)
  }
  visit(tree)
  if (!callbackSource) throw new Error(`Actual SpellForge reset effect not found: ${deps}`)
  const compiled = ts.transpileModule(`const reset = (${callbackSource})`, { compilerOptions: { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.ESNext } }).outputText
  const names = Object.keys(dependencies)
  const reset = new Function(...names, compiled + '\nreturn reset')(...names.map(name => dependencies[name])) as () => void
  reset()
}

afterEach(() => { vi.useRealTimers() })

describe('SpellForge feedback to next word — actual parent callback', () => {
  it('consumes one feedback only once before a render, leaving the next word available to answer', () => {
    const c = pauseCallback()
    c.run()
    c.run()
    expect(c.position()).toBe(1)
    expect(c.dependencies.nextWord).toHaveBeenCalledTimes(1)
  })

  it('the next answered word can advance, while a held previous feedback cannot advance again', () => {
    const advancedIndexRef = { current: -1 }
    const first = pauseCallback({ advancedIndexRef })
    first.run()
    const second = pauseCallback({ index: 1, advancedIndexRef })
    first.run()
    second.run()
    first.run()
    expect(first.position()).toBe(1)
    expect(second.position()).toBe(2)
    expect(first.dependencies.nextWord).toHaveBeenCalledTimes(1)
    expect(second.dependencies.nextWord).toHaveBeenCalledTimes(1)
  })

  it('the final feedback opens completion once and never advances past the last word', () => {
    const c = pauseCallback({ index: 2, terminal: true })
    c.run()
    c.run()
    expect(c.dependencies.setShowCompletion).toHaveBeenCalledTimes(1)
    expect(c.dependencies.setShowCompletion).toHaveBeenCalledWith(true)
    expect(c.dependencies.nextWord).not.toHaveBeenCalled()
    expect(c.dependencies.setTimeout).not.toHaveBeenCalled()
  })

  it.each([{ owner: false }, { phase: 'typing' }, { phase: 'error' }, { phase: 'success' }])('does not consume unavailable feedback: %j', options => {
    const c = pauseCallback(options)
    c.run()
    expect(c.dependencies.advancedIndexRef.current).toBe(-1)
    for (const effect of [c.dependencies.setPhase, c.dependencies.setPauseInfo, c.dependencies.nextWord, c.dependencies.setShowCompletion, c.dependencies.setTimeout]) expect(effect).not.toHaveBeenCalled()
  })
})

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

describe('SpellForge one outcome per current word — actual parent callbacks', () => {
  it.each(['xesilient', 'xxsilient'])('retains submitted error evidence after explicit retry: %s', input => {
    const c = retryBeforeSuccess(input)
    c.run()
    const errors = evaluateInput(input, 'resilient').errorPositions.length
    expect(c.dependencies.spellforgeResultToRating).toHaveBeenCalledWith({ finalCorrect: true, hintsUsed: 0, errors })
    expect(c.dependencies.recordRating).toHaveBeenCalledWith(expect.objectContaining({ errors, finalCorrect: true }))
    const actual = c.dependencies.spellforgeResultToRating.mock.calls[0]?.[0]
    expect(spellforgeResultToRating(actual!)).toBe(errors === 1 ? 3 : 2)
  })

  it('retains the largest submitted error count across retries without adding attempts together', () => {
    const c = retryBeforeSuccess(['xxsilient', 'xesilient', 'xesilient'])
    c.run()
    expect(c.dependencies.recordRating).toHaveBeenCalledWith(expect.objectContaining({ errors: 2, attempts: 1 }))
    expect(c.dependencies.spellforgeResultToRating).toHaveBeenCalledWith({ finalCorrect: true, hintsUsed: 0, errors: 2 })
  })

  it.each(['[currentWord?.id, resetFeedback, resetHints]', '[firstErrorKey]'])('clears previous submitted errors at the actual word/session reset boundary: %s', deps => {
    const c = retryBeforeSuccess('xxsilient')
    runReset(c.errorDependencies, deps)
    c.run()
    expect(c.dependencies.recordRating).toHaveBeenCalledWith(expect.objectContaining({ errors: 0 }))
    expect(spellforgeResultToRating(c.dependencies.spellforgeResultToRating.mock.calls[0][0])).toBe(4)
  })

  it('preserves submitted errors during the same viewer checking to same recheck', () => {
    const c = retryBeforeSuccess('xxsilient')
    runReset(c.errorDependencies, '[viewerId, authStatus]')
    runReset(c.errorDependencies, '[viewerId, authStatus]')
    c.run()
    expect(c.dependencies.recordRating).toHaveBeenCalledWith(expect.objectContaining({ errors: 2 }))
    expect(spellforgeResultToRating(c.dependencies.spellforgeResultToRating.mock.calls[0][0])).toBe(2)
  })

  it('mode changes preserve submitted errors for the same word', () => {
    const c = retryBeforeSuccess('xxsilient')
    runReset(c.errorDependencies, '[mode, resetFeedback, resetHints]')
    c.run()
    expect(c.dependencies.recordRating).toHaveBeenCalledWith(expect.objectContaining({ errors: 2 }))
  })

  it('a first-try correct answer remains zero errors and Easy', () => {
    const c = successCallback()
    c.run()
    expect(c.dependencies.recordRating).toHaveBeenCalledWith(expect.objectContaining({ errors: 0 }))
    expect(spellforgeResultToRating(c.dependencies.spellforgeResultToRating.mock.calls[0][0])).toBe(4)
  })
  it('repeated correct submissions before a render enqueue and count the word only once', () => {
    const { dependencies: d, run } = successCallback()
    run()
    run()
    expect(d.pushOwnedResult).toHaveBeenCalledTimes(1)
    expect(d.recordRating).toHaveBeenCalledTimes(1)
    expect(d.applyReview).toHaveBeenCalledTimes(1)
    expect(d.setTimeout).toHaveBeenCalledTimes(2)
  })

  it('repeated skips confirm and record the current word only once', () => {
    const { dependencies: d, run } = callback({ terminal: false })
    run()
    run()
    expect(d.window.confirm).toHaveBeenCalledTimes(1)
    expect(d.pushOwnedResult).toHaveBeenCalledTimes(1)
    expect(d.recordRating).toHaveBeenCalledTimes(1)
    expect(d.skipWord).toHaveBeenCalledTimes(1)
  })

  it('success and skip share the same word outcome boundary in either order', () => {
    for (const skipFirst of [false, true]) {
      const settledIndexRef = { current: -1 }
      const correct = successCallback(0, settledIndexRef)
      const skip = callback({ settledIndexRef })
      if (skipFirst) { skip.run(); correct.run() }
      else { correct.run(); skip.run() }
      expect(correct.dependencies.pushOwnedResult.mock.calls.length + skip.dependencies.pushOwnedResult.mock.calls.length).toBe(1)
      expect(correct.dependencies.recordRating.mock.calls.length + skip.dependencies.recordRating.mock.calls.length).toBe(1)
    }
  })

  it('a cancelled skip leaves the word available for a correct submission', () => {
    const settledIndexRef = { current: -1 }
    const skip = callback({ accepted: false, settledIndexRef })
    skip.run()
    expect(settledIndexRef.current).toBe(-1)
    const correct = successCallback(0, settledIndexRef)
    correct.run()
    expect(correct.dependencies.pushOwnedResult).toHaveBeenCalledTimes(1)
  })

  it('the next index can complete, while a late previous-word callback cannot record again', () => {
    const settledIndexRef = { current: -1 }
    const first = successCallback(0, settledIndexRef)
    const next = successCallback(1, settledIndexRef)
    first.run()
    next.run()
    first.run()
    expect(first.dependencies.pushOwnedResult).toHaveBeenCalledTimes(1)
    expect(next.dependencies.pushOwnedResult).toHaveBeenCalledTimes(1)
    expect(settledIndexRef.current).toBe(1)
  })

  it('does not repeat an outcome after a processing exception with an unknown save result', () => {
    const { dependencies: d, run } = successCallback()
    d.pushOwnedResult.mockImplementationOnce(() => { throw new Error('unknown storage result') })
    expect(run).toThrow('unknown storage result')
    expect(run).not.toThrow()
    expect(d.applyReview).toHaveBeenCalledTimes(1)
    expect(d.pushOwnedResult).toHaveBeenCalledTimes(1)
    expect(d.recordRating).not.toHaveBeenCalled()
  })
})
