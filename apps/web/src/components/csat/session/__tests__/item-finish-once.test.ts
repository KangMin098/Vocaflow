// apps/web/src/components/csat/session/__tests__/item-finish-once.test.ts
import fs from 'node:fs'
import path from 'node:path'
import ts from 'typescript'
import { describe, expect, it, vi } from 'vitest'

// Run the actual completion callback with one render's captured state.
// No browser or real storage is invoked; this does not claim a mounted UI verification.
function finishCallback(deps: Record<string, unknown>): (decision: 'save' | 'unsure' | 'transfer') => Promise<void> {
  const file = path.resolve(__dirname, '../ItemScreen.tsx')
  const source = ts.createSourceFile(file, fs.readFileSync(file, 'utf8'), ts.ScriptTarget.ES2022, true, ts.ScriptKind.TSX)
  let initializer: ts.Expression | undefined
  const visit = (node: ts.Node) => {
    if (ts.isVariableDeclaration(node) && node.name.getText(source) === 'finish') initializer = node.initializer
    ts.forEachChild(node, visit)
  }
  visit(source)
  if (!initializer) throw new Error('ItemScreen completion callback is missing')
  const code = ts.transpileModule(`const finish = ${initializer.getText(source)}`, { compilerOptions: { target: ts.ScriptTarget.ES2022 } }).outputText
  return new Function(...Object.keys(deps), `${code}\nreturn finish`)(...Object.values(deps)) as ReturnType<typeof finishCallback>
}

describe('ItemScreen completion for one mounted item', () => {
  it('allows only one completion while saving and after that same item has completed', async () => {
    let release!: () => void
    const save = new Promise<void>((resolve) => { release = resolve })
    const onDone = vi.fn(() => save)
    const setBusy = vi.fn(), finishPending = { current: false }
    const finish = finishCallback({ busy: false, finishPending, setBusy, onDone, evidenceLabel: '1번째 문장' })
    const first = finish('save')
    const second = finish('unsure')
    expect(onDone).toHaveBeenCalledTimes(1)
    expect(onDone).toHaveBeenCalledWith('save', '1번째 문장')
    release()
    await Promise.all([first, second])
    await finish('transfer')
    expect(onDone).toHaveBeenCalledTimes(1)
    expect(setBusy.mock.calls).toEqual([[true], [false]])
  })

  it('allows a failed completion to be retried without keeping the item busy', async () => {
    const onDone = vi.fn().mockRejectedValueOnce(new Error('synthetic save failure')).mockResolvedValue(undefined)
    const setBusy = vi.fn(), finishPending = { current: false }
    const finish = finishCallback({ busy: false, finishPending, setBusy, onDone, evidenceLabel: '1번째 문장' })
    await expect(finish('save')).rejects.toThrow('synthetic save failure')
    expect(finishPending.current).toBe(false)
    expect(setBusy).toHaveBeenLastCalledWith(false)
    await finish('save')
    expect(onDone).toHaveBeenCalledTimes(2)
    expect(finishPending.current).toBe(true)
  })
})
