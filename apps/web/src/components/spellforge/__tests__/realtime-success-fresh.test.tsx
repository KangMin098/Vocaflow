// apps/web/src/components/spellforge/__tests__/realtime-success-fresh.test.tsx
// Realtime 정답은 입력 콜백이 부른다 — 힌트를 쓴 뒤에도 그때의 정답 처리(힌트 수 포함)로 평가해야 한다.
// 실제 SpellForge 소스의 handleInputChange 를 꺼내 실행한다(terminal-skip.test.tsx 와 같은 방식).
import fs from 'node:fs'
import path from 'node:path'
import ts from 'typescript'
import { describe, expect, it, vi } from 'vitest'

const source = fs.readFileSync(path.resolve(__dirname, '../SpellForge.tsx'), 'utf8').replace(/\r\n/g, '\n')
const match = /const handleInputChange = useCallback\(\s*([\s\S]*?),\n\s*\[([^\]]*)\]\n\s*\)/.exec(source)
if (!match) throw new Error('Actual SpellForge input callback not found')

function inputCallback(mode: string) {
  const handleSuccessRef = { current: vi.fn() }
  const dependencies = {
    mode,
    currentWord: { id: 'w', text: 'Cat' },
    checkInput: (v: string) => v,
    setUserInput: vi.fn(),
    handleSuccessRef,
    handleSuccess: vi.fn(),
  }
  const compiled = ts.transpileModule(`const change = (${match![1]})`, { compilerOptions: { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.ESNext } }).outputText
  const names = Object.keys(dependencies)
  const run = new Function(...names, compiled + '\nreturn change')(...names.map((n) => dependencies[n as keyof typeof dependencies])) as (e: { target: { value: string } }) => void
  return { dependencies, run }
}

describe('SpellForge realtime success uses the current render', () => {
  it('calls the latest success handler through the ref, never a captured one', () => {
    const c = inputCallback('realtime')
    const later = vi.fn()
    c.dependencies.handleSuccessRef.current = later // 힌트 사용 뒤 렌더가 바꿔 끼운 처리
    c.run({ target: { value: 'cat' } })
    expect(later).toHaveBeenCalledTimes(1)
    expect(c.dependencies.handleSuccess).not.toHaveBeenCalled()
  })

  it('does not grade partial input or delayed mode on change', () => {
    const partial = inputCallback('realtime')
    partial.run({ target: { value: 'ca' } })
    expect(partial.dependencies.handleSuccessRef.current).not.toHaveBeenCalled()
    const delayed = inputCallback('delayed')
    delayed.run({ target: { value: 'cat' } })
    expect(delayed.dependencies.handleSuccessRef.current).not.toHaveBeenCalled()
  })

  it('the ref is refreshed with handleSuccess every render', () => {
    expect(source).toMatch(/\n {2}handleSuccessRef\.current = handleSuccess\n/)
  })
})
