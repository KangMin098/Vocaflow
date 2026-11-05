// apps/web/src/components/csat/theater/__tests__/restart-completion.test.ts
import fs from 'node:fs'
import path from 'node:path'
import ts from 'typescript'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { emptyDissectionRecord, type DissectionRecord } from '@/lib/csat/dissect'
import { completionOf, finishSession, latestSession, openSession, restartSession, revealSession } from '@/lib/csat/learning-session'

// Execute the current theater restart callback; storage and rendering are not run.
function restartCallback(deps: Record<string, unknown>): () => void {
  const file = path.resolve(__dirname, '../AnalysisTheater.tsx')
  const source = ts.createSourceFile(file, fs.readFileSync(file, 'utf8'), ts.ScriptTarget.ES2022, true, ts.ScriptKind.TSX)
  let initializer: ts.Expression | undefined
  const visit = (node: ts.Node) => {
    if (ts.isVariableDeclaration(node) && node.name.getText(source) === 'restart') initializer = node.initializer
    ts.forEachChild(node, visit)
  }
  visit(source)
  if (!initializer) throw new Error('The theater restart callback is missing')
  const code = ts.transpileModule(`const restart = ${initializer.getText(source)}`, { compilerOptions: { target: ts.ScriptTarget.ES2022 } }).outputText
  return new Function(...Object.keys(deps), `${code}\nreturn restart`)(...Object.values(deps)) as () => void
}

afterEach(() => { vi.useRealTimers() })

describe('처음부터 다시 본 해설의 완료 연결', () => {
  it('새 세션으로 처음부터 본 뒤 완료할 수 있고, 지난 완료 기록은 그대로 남는다', async () => {
    const now = Date.UTC(2026, 10, 6, 0)
    vi.useFakeTimers(); vi.setSystemTime(now)
    const itemId = '2026#34'
    const opened = openSession(emptyDissectionRecord(1), { itemId, steps: 4, now: now - 3, newId: () => 'old-session' })
    let record = finishSession(revealSession(opened.record, 'old-session', 'independent', null, now - 2), 'old-session', now - 1)
    const old = latestSession(record, itemId)
    const sync = vi.fn()
    const restart = restartCallback({
      restartSession, revealSession, itemId, steps: [1, 2, 3, 4], newId: () => 'new-session',
      persist: async (fn: (r: DissectionRecord) => DissectionRecord) => { record = fn(record); return { record, saved: true } },
      setResumedAt: vi.fn(), setCursor: vi.fn(), sync,
    })
    restart()
    await Promise.resolve()
    const fresh = latestSession(record, itemId)!
    expect(fresh.id).toBe('new-session')
    expect(fresh.stage).toBe('revealed')
    expect(fresh.help).toBe('viewed_first')
    expect(fresh.attempt).toBeUndefined()
    expect(record.predictions).toEqual([])
    expect(record.formulas).toEqual([])
    expect(sync).toHaveBeenCalledWith(record, 'new-session')
    record = finishSession(record, fresh.id, now + 1)
    expect(latestSession(record, itemId)?.stage).toBe('finished')
    expect(completionOf(latestSession(record, itemId)!)).toBe('guided')
    expect(record.sessions?.find((s) => s.id === 'old-session')).toEqual(old)
  })
})
