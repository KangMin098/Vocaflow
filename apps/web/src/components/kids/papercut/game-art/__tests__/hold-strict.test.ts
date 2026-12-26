// apps/web/src/components/kids/papercut/game-art/__tests__/hold-strict.test.ts
// @vitest-environment happy-dom
// 19차 걷기: 개발 모드 효과 재실행(정리 → 다시 실행)에서 아직 붙잡히지 않은 붙잡기를 다음 holdLeaving 이 버리며
// React 가 그리는 살아 있는 장면(코스 시작 화면)을 DOM 에서 떼었다. 버린 붙잡기는 붙잡힌 요소만 뗀다.
import { afterEach, describe, expect, it } from 'vitest'
import { holdLeaving } from '../hold'

function scene(name: string) {
  const el = document.createElement('div')
  el.className = name
  el.getBoundingClientRect = () => ({ left: 0, top: 0, width: 300, height: 200, right: 300, bottom: 200, x: 0, y: 0, toJSON() {} }) as DOMRect
  return el
}

afterEach(() => { document.body.innerHTML = '' })

describe('holdLeaving — 붙잡기 전에 버려진 붙잡기', () => {
  it('같은 커밋 안의 두 정리(개발 모드 재실행)에서 앞 요소를 떼지 않는다', async () => {
    const root = document.createElement('div'); root.className = 'pc-root'
    const stage = document.createElement('section')
    const invite = scene('pc-invite'), other = scene('pc-other')
    stage.append(invite, other); root.append(stage); document.body.append(root)
    holdLeaving(invite) // 정리 1 — 아직 붙어 있다(떠나지 않음)
    holdLeaving(other)  // 정리 2 — 앞 붙잡기를 버린다
    expect(invite.isConnected).toBe(true)
    expect(invite.parentElement).toBe(stage)
    await Promise.resolve()
    expect(invite.isConnected && other.isConnected).toBe(true)
    expect(invite.dataset.pcHeld).toBeUndefined()
  })

  it('실제로 떠난 장면은 그대로 붙잡는다(고정 위치로 다시 붙음)', async () => {
    const root = document.createElement('div'); root.className = 'pc-root'
    const leaving = scene('pc-leaving')
    root.append(leaving); document.body.append(root)
    holdLeaving(leaving)
    leaving.remove() // React 가 떼어 냄
    await Promise.resolve()
    expect(leaving.isConnected).toBe(true)
    expect(leaving.dataset.pcHeld).toBe('true')
  })
})
