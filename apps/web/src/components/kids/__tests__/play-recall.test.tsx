// apps/web/src/components/kids/__tests__/play-recall.test.tsx
// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { PlayRecallProvider, usePlayRecall, type PlayRecall, type PlayRecallSubmit } from '../PlayRecall'

let recall: PlayRecall | null
function Harness() { recall = usePlayRecall(); return null }
let root: Root, host: HTMLDivElement
beforeEach(() => { Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true }); host = document.createElement('div'); document.body.append(host); root = createRoot(host) })
afterEach(() => { act(() => root.unmount()); host.remove() })
async function render(childId: string | null, submit?: PlayRecallSubmit) {
  await act(async () => root.render(<PlayRecallProvider childId={childId} submit={submit}><Harness /></PlayRecallProvider>))
}

describe('PlayRecall — in-play first answers become server-judged evidence', () => {
  it('is absent without a child or a submit port (trial play records nothing)', async () => {
    await render(null, vi.fn()); expect(recall).toBeNull()
    await render('child-a'); expect(recall).toBeNull()
  })
  it('sends the first answer with the child id and returns the server verdict', async () => {
    const submit = vi.fn<Parameters<PlayRecallSubmit>, ReturnType<PlayRecallSubmit>>(async (_child, word, choice) => ({ correct: word === choice }))
    await render('child-a', submit)
    let result: boolean | null = null
    await act(async () => { result = await recall!('Sun', 'sun', ['sun', 'Moon', { word: 'star' }]) })
    expect(result).toBe(true)
    expect(submit).toHaveBeenCalledWith('child-a', 'sun', 'sun', ['sun', 'moon', 'star'])
  })
  it('sends a word only once per screen session (a retry is not a first answer)', async () => {
    const submit = vi.fn<Parameters<PlayRecallSubmit>, ReturnType<PlayRecallSubmit>>(async () => ({ correct: false }))
    await render('child-a', submit)
    await act(async () => { expect(await recall!('moon', 'sun', ['moon', 'sun'])).toBe(false) })
    await act(async () => { expect(await recall!('moon', 'moon', ['moon', 'sun'])).toBeNull() })
    expect(submit).toHaveBeenCalledTimes(1)
  })
  it('a refused or failed save never claims a record', async () => {
    await render('child-a', vi.fn<Parameters<PlayRecallSubmit>, ReturnType<PlayRecallSubmit>>(async () => { throw new Error('오늘은 이미 만났어요.') }))
    await act(async () => { expect(await recall!('star', 'star', ['star', 'sun'])).toBeNull() })
  })
})
