// apps/web/src/components/knowledge/__tests__/claim-explanation-boundary.test.ts
import fs from 'node:fs'
import path from 'node:path'
import { setImmediate as finishMicrotasks } from 'node:timers/promises'
import ts from 'typescript'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// Execute the existing callbacks with request doubles; no renderer, Auth or network.
function action(name: 'sendPreView' | 'noteView', deps: Record<string, unknown>): () => Promise<boolean> | void {
  const file = path.resolve(__dirname, '../ClaimPractice.tsx')
  const source = ts.createSourceFile(file, fs.readFileSync(file, 'utf8'), ts.ScriptTarget.ES2022, true, ts.ScriptKind.TSX)
  let declaration: ts.FunctionDeclaration | undefined
  const visit = (node: ts.Node) => {
    if (ts.isFunctionDeclaration(node) && node.name?.text === name) declaration = node
    ts.forEachChild(node, visit)
  }
  visit(source)
  if (!declaration) throw new Error(`Missing explanation callback: ${name}`)
  const code = ts.transpileModule(declaration.getText(source), { compilerOptions: { target: ts.ScriptTarget.ES2022 } }).outputText
  return new Function(...Object.keys(deps), `${code}\nreturn ${name}`)(...Object.values(deps)) as ReturnType<typeof action>
}

type Kind = 'sendPreView' | 'noteView'
type Failure = 'http' | 'reject'
function fixture(kind: Kind) {
  const body = { itemId: 'synthetic-a', clientSessionId: 'session-a' }
  const preView: { current: { body: Record<string, unknown>; saved: boolean } | null } = { current: { body, saved: false } }
  const lastBody: { current: Record<string, unknown> | null } = { current: body }
  let resolve!: (response: { ok: boolean; json: () => Promise<{ ok: boolean }> }) => void
  let reject!: (error: Error) => void
  const fetch = vi.fn<[string, RequestInit], Promise<{ ok: boolean; json: () => Promise<{ ok: boolean }> }>>(
    () => new Promise((done, fail) => { resolve = done; reject = fail }),
  )
  const setError = vi.fn()
  const run = action(kind, { preView, lastBody, fetch, setError, explanationViewedAt: null, setExplanationViewedAt: vi.fn() })
  return {
    preView, lastBody, fetch, setError, run,
    settle(success: boolean, failure: Failure = 'http') {
      if (failure === 'reject') reject(new Error('Synthetic request failure'))
      else resolve({ ok: success, json: async () => ({ ok: success }) })
    },
  }
}

beforeEach(() => { vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(new Date('2026-11-06T03:00:00Z')) })
afterEach(() => { vi.useRealTimers() })

describe.each(['sendPreView', 'noteView'] as const)('%s explanation feedback belongs to its request', (kind) => {
  it.each([
    ['different item', 'http'], ['different item', 'reject'],
    ['new session on the same item', 'http'], ['new session on the same item', 'reject'],
  ] as const)('%s ignores a late %s failure', async (boundary, failure) => {
    const f = fixture(kind)
    const running = f.run()
    const next = { itemId: boundary === 'different item' ? 'synthetic-b' : 'synthetic-a', clientSessionId: 'session-new' }
    // choose() already replaces these refs; preserve that existing boundary.
    f.preView.current = { body: next, saved: false }
    f.lastBody.current = next
    f.settle(false, failure)
    await running; await finishMicrotasks()
    expect(f.setError).not.toHaveBeenCalled()
    expect(f.preView.current.saved).toBe(false)
    expect(JSON.parse(String(f.fetch.mock.calls[0][1]?.body ?? '{}'))).toMatchObject({ itemId: 'synthetic-a', clientSessionId: 'session-a' })
  })

  it.each(['http', 'reject'] as const)('keeps %s failure feedback for the unchanged request', async (failure) => {
    const f = fixture(kind)
    const running = f.run()
    f.settle(false, failure)
    await running; await finishMicrotasks()
    expect(f.setError).toHaveBeenCalledTimes(1)
  })

  it('keeps successful completion and sends the original payload once', async () => {
    const f = fixture(kind)
    const running = f.run()
    f.settle(true)
    const result = await running
    await finishMicrotasks()
    expect(f.setError).not.toHaveBeenCalled()
    expect(f.fetch).toHaveBeenCalledTimes(1)
    if (kind === 'sendPreView') { expect(result).toBe(true); expect(f.preView.current?.saved).toBe(true) }
  })
})
