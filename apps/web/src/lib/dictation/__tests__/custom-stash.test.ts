// apps/web/src/lib/dictation/__tests__/custom-stash.test.ts
// @vitest-environment node
// 붙여넣은 글 넘기기 — 쓰기 실패·되읽기 불일치·SSR 이면 false, 옛 글(A)은 지우지도 쓰지도 않는다.
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { CUSTOM_SCRIPT_KEY, readCustomScript, stashCustomScript } from '../source'

class ControlledStorage {
  map = new Map<string, string>()
  failSet: Error | null = null
  failGet: Error | null = null
  /** 쓰기는 성공한 척하고 되읽기에는 이 값을 돌려준다 */
  readOverride: string | null | undefined = undefined
  setCalls = 0
  getItem(k: string) {
    if (this.failGet) throw this.failGet
    if (this.readOverride !== undefined) return this.readOverride
    return this.map.get(k) ?? null
  }
  setItem(k: string, v: string) {
    this.setCalls++
    if (this.failSet) throw this.failSet
    this.map.set(k, v)
  }
  removeItem(k: string) { this.map.delete(k) }
}

const A = { title: '옛 글', script: 'An older text that was pasted a while ago.' }
const B = { title: '새 글', script: 'The new text the learner just chose to dictate today.' }
const g = globalThis as unknown as { window?: { sessionStorage: ControlledStorage } }
let s: ControlledStorage

beforeEach(() => { s = new ControlledStorage(); g.window = { sessionStorage: s } })
afterEach(() => { delete g.window })

describe('stashCustomScript', () => {
  it('정상: 정확한 B 를 같은 키·같은 payload 로 넣고 true', () => {
    expect(stashCustomScript(B)).toBe(true)
    expect(s.map.get(CUSTOM_SCRIPT_KEY)).toBe(JSON.stringify(B))
    expect(readCustomScript()).toEqual(B)
  })

  it('A 위에 B 정상 저장 — A 를 대체한다', () => {
    expect(stashCustomScript(A)).toBe(true)
    expect(stashCustomScript(B)).toBe(true)
    expect(readCustomScript()).toEqual(B)
  })

  for (const name of ['QuotaExceededError', 'SecurityError']) {
    it(`옛 A + B 쓰기 ${name} → false, A 는 지우지 않고 그대로(다른 곳에 저장 0)`, () => {
      stashCustomScript(A)
      s.failSet = Object.assign(new Error(name), { name })
      expect(stashCustomScript(B)).toBe(false)
      expect([...s.map.keys()]).toEqual([CUSTOM_SCRIPT_KEY])
      expect(s.map.get(CUSTOM_SCRIPT_KEY)).toBe(JSON.stringify(A))
    })
  }

  it('이전 값 없음 + 쓰기 실패 → false', () => {
    s.failSet = new Error('quota')
    expect(stashCustomScript(B)).toBe(false)
    expect(s.map.size).toBe(0)
  })

  it('쓰기 성공 뒤 되읽기가 throw → false', () => {
    s.failGet = new Error('denied')
    expect(stashCustomScript(B)).toBe(false)
  })

  it('쓰기 성공 뒤 되읽기가 다르면(옛 A) → false', () => {
    s.readOverride = JSON.stringify(A)
    expect(stashCustomScript(B)).toBe(false)
  })

  it('쓰기 성공 뒤 되읽기가 비면 → false', () => {
    s.readOverride = null
    expect(stashCustomScript(B)).toBe(false)
  })

  it('실패 뒤 다시 시도해 성공하면 정확한 B 로 true', () => {
    stashCustomScript(A)
    s.failSet = new Error('quota')
    expect(stashCustomScript(B)).toBe(false)
    s.failSet = null
    expect(stashCustomScript(B)).toBe(true)
    expect(readCustomScript()).toEqual(B)
  })

  it('SSR(window 없음) → false', () => {
    delete g.window
    expect(stashCustomScript(B)).toBe(false)
  })
})
