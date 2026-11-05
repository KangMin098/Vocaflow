// apps/web/src/components/csat/theater/__tests__/restart-completion.test.ts
import fs from 'node:fs'
import path from 'node:path'
import ts from 'typescript'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { emptyDissectionRecord, type DissectionRecord } from '@/lib/csat/dissect'
import { completionOf, finishSession, latestSession, openSession, restartSession, revealSession } from '@/lib/csat/learning-session'
import { toItemSlug } from '@/lib/csat/item-slug'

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
    const sync = vi.fn((r: DissectionRecord, id: string) => r.sessions?.find((s) => s.id === id) ?? null)
    let ownerReady!: (owner: string) => void
    const currentUserId = vi.fn(() => new Promise<string>((resolve) => { ownerReady = resolve }))
    const sendReveal = vi.fn().mockResolvedValue(undefined)
    const restart = restartCallback({
      restartSession, revealSession, itemId, steps: [1, 2, 3, 4], newId: () => 'new-session',
      persist: async (fn: (r: DissectionRecord) => DissectionRecord) => { record = fn(record); return { record, saved: true } },
      setResumedAt: vi.fn(), setCursor: vi.fn(), sync, currentUserId, sendReveal, toItemSlug,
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
    expect(currentUserId).toHaveBeenCalledTimes(1)
    expect(sendReveal).not.toHaveBeenCalled()
    vi.setSystemTime(now + 1000)
    ownerReady('synthetic-owner')
    await vi.waitFor(() => expect(sendReveal).toHaveBeenCalledTimes(1))
    expect(sendReveal).toHaveBeenCalledWith({
      slug: toItemSlug(itemId), sessionId: 'new-session', help: 'viewed_first',
      revealedAt: new Date(now).toISOString(), userId: 'synthetic-owner',
    })
    record = finishSession(record, fresh.id, now + 1)
    expect(latestSession(record, itemId)?.stage).toBe('finished')
    expect(completionOf(latestSession(record, itemId)!)).toBe('guided')
    expect(record.sessions?.find((s) => s.id === 'old-session')).toEqual(old)
  })

  it.each([null, { stage: 'open', revealedAt: 1 }, { stage: 'revealed' }])('실제 새 공개 세션이나 고정 공개 시각이 없으면 보내지 않는다: %j', async (synced) => {
    const currentUserId = vi.fn(), sendReveal = vi.fn()
    const restart = restartCallback({
      restartSession, revealSession, itemId: '2026#34', steps: [1], newId: () => 'new-session',
      persist: async (fn: (r: DissectionRecord) => DissectionRecord) => ({ record: fn(emptyDissectionRecord(1)), saved: true }),
      setResumedAt: vi.fn(), setCursor: vi.fn(), sync: () => synced, currentUserId, sendReveal, toItemSlug,
    })
    restart()
    await Promise.resolve()
    expect(currentUserId).not.toHaveBeenCalled()
    expect(sendReveal).not.toHaveBeenCalled()
  })

  it('계정을 확인하지 못한 값도 기존 sendReveal 경로로 그대로 전달한다', async () => {
    const now = Date.UTC(2026, 10, 6, 0)
    vi.useFakeTimers(); vi.setSystemTime(now)
    const currentUserId = vi.fn().mockResolvedValue(null), sendReveal = vi.fn().mockResolvedValue(undefined)
    const restart = restartCallback({
      restartSession, revealSession, itemId: '2026#34', steps: [1], newId: () => 'new-session',
      persist: async (fn: (r: DissectionRecord) => DissectionRecord) => ({ record: fn(emptyDissectionRecord(1)), saved: true }),
      setResumedAt: vi.fn(), setCursor: vi.fn(),
      sync: (record: DissectionRecord, id: string) => record.sessions?.find((s) => s.id === id) ?? null,
      currentUserId, sendReveal, toItemSlug,
    })
    restart()
    await vi.waitFor(() => expect(sendReveal).toHaveBeenCalledTimes(1))
    expect(sendReveal).toHaveBeenCalledWith({
      slug: toItemSlug('2026#34'), sessionId: 'new-session', help: 'viewed_first',
      revealedAt: new Date(now).toISOString(), userId: null,
    })
  })
})
