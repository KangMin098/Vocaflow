// apps/web/src/lib/csat/__tests__/principle-save.test.ts
import fs from 'node:fs'
import path from 'node:path'
import ts from 'typescript'
import { describe, expect, it, vi } from 'vitest'

import { persistPrinciple } from '../principle-save'

// 전체 극장을 별도 브라우저로 구동하지 않고 실제 저장 콜백만 실행한다. UI 렌더·실제 IndexedDB 검증과는 별개다.
function theaterSave(deps: Record<string, unknown>): () => void {
  const file = path.resolve(__dirname, '../../../components/csat/theater/AnalysisTheater.tsx')
  const source = ts.createSourceFile(file, fs.readFileSync(file, 'utf8'), ts.ScriptTarget.ES2022, true, ts.ScriptKind.TSX)
  let initializer: ts.Expression | undefined
  const visit = (node: ts.Node) => {
    if (ts.isVariableDeclaration(node) && node.name.getText(source) === 'savePrinciple') initializer = node.initializer
    ts.forEachChild(node, visit)
  }
  visit(source)
  if (!initializer) throw new Error('극장의 원리 저장 콜백이 없다')
  const code = ts.transpileModule(`const savePrinciple = ${initializer.getText(source)}`, { compilerOptions: { target: ts.ScriptTarget.ES2022 } }).outputText
  return new Function(...Object.keys(deps), `${code}\nreturn savePrinciple`)(...Object.values(deps)) as () => void
}

describe('원리 보관의 저장 결과 경계', () => {
  it('저장 응답 전에는 완료·저장 이벤트를 보내지 않고, 같은 프레임·대기 중 중복 요청을 막는다', async () => {
    let settle!: (result: { saved: boolean }) => void
    const save = vi.fn(() => new Promise<{ saved: boolean }>((resolve) => { settle = resolve }))
    const onSaved = vi.fn(), onFailed = vi.fn()
    const args = { pending: { current: false }, save, onSaved, onFailed }
    const request = persistPrinciple(args)
    await persistPrinciple(args)
    expect(save).toHaveBeenCalledTimes(1)
    expect(onSaved).not.toHaveBeenCalled()
    expect(onFailed).not.toHaveBeenCalled()
    settle({ saved: true })
    await request
    expect(onSaved).toHaveBeenCalledTimes(1)
    expect(onFailed).not.toHaveBeenCalled()
    expect(args.pending.current).toBe(false)
  })

  it.each(['false', 'reject', 'throw'] as const)('%s 실패는 완료로 알리지 않고 같은 원리 저장을 재시도할 수 있다', async (failure) => {
    const save = vi.fn<[], Promise<{ saved: boolean }>>()
    if (failure === 'false') save.mockResolvedValueOnce({ saved: false })
    else if (failure === 'reject') save.mockRejectedValueOnce(new Error('기기 저장 차단'))
    else save.mockImplementationOnce(() => { throw new Error('기기 저장 차단') })
    save.mockResolvedValue({ saved: true })
    const onSaved = vi.fn(), onFailed = vi.fn()
    const args = { pending: { current: false }, save, onSaved, onFailed }
    await persistPrinciple(args)
    expect(onSaved).not.toHaveBeenCalled()
    expect(onFailed).toHaveBeenCalledTimes(1)
    expect(args.pending.current).toBe(false)
    await persistPrinciple(args)
    expect(save).toHaveBeenCalledTimes(2)
    expect(onSaved).toHaveBeenCalledTimes(1)
    expect(onFailed).toHaveBeenCalledTimes(1)
  })
})

describe('AnalysisTheater의 실제 저장 콜백 연결', () => {
  it('기기 저장 실패·예외는 실패 안내를 열고 저장됨으로 바꾸지 않으며, 재시도 성공 뒤에만 완료·이벤트를 반영한다', async () => {
    // 2026-11-14 기준 한 줄(A3): 저장 완료는 「이 문항으로 담은 기준 태그 집합」 에 태그를 더하는 것으로 반영한다(setSavedTags)
    const setPrincipleSaved = vi.fn(), track = vi.fn(), setSaveFailed = vi.fn()
    const persist = vi.fn().mockResolvedValueOnce({ saved: false }).mockRejectedValueOnce(new Error('기기 저장 오류')).mockResolvedValue({ saved: true })
    const save = theaterSave({
      criterion: { source: 'type', label: '이 유형의 기준', statement: '검수된 관계', when: [], whenNot: [] }, principleTag: 'tag', principleSaved: false,
      principleSaving: { current: false }, persistPrinciple, persist, setSavedTags: setPrincipleSaved, setKeptMine: vi.fn(), track, setSaveFailed,
    })
    save()
    save()
    expect(persist).toHaveBeenCalledTimes(1)
    expect(setPrincipleSaved).not.toHaveBeenCalled()
    expect(track).not.toHaveBeenCalled()
    await vi.waitFor(() => expect(setSaveFailed).toHaveBeenCalledWith(true))
    expect(setPrincipleSaved).not.toHaveBeenCalled()
    save()
    await vi.waitFor(() => expect(setSaveFailed).toHaveBeenCalledTimes(2))
    expect(setPrincipleSaved).not.toHaveBeenCalled()
    save()
    expect(setPrincipleSaved).not.toHaveBeenCalled()
    await vi.waitFor(() => expect(setPrincipleSaved).toHaveBeenCalledTimes(1))
    // 갱신 함수는 지금 태그를 집합에 더한다
    expect([...(setPrincipleSaved.mock.calls[0][0] as (prev: Set<string>) => Set<string>)(new Set(['old']))]).toEqual(['old', 'tag'])
    expect(persist).toHaveBeenCalledTimes(3)
    expect(setPrincipleSaved).toHaveBeenCalledTimes(1)
    expect(track).toHaveBeenCalledTimes(1)
    expect(track).toHaveBeenCalledWith({ name: 'csat_principle_saved', props: { from: 'theater' } })
  })
})
