// apps/web/src/lib/library/vocab/__tests__/pending-toast.test.ts
// 담기 성공 토스트의 모듈 기억 — 리마운트 복구 · 수명 · 닫기(시각 주입).
import { beforeEach, describe, expect, it } from 'vitest'

import { clearSubscribeToast, rememberSubscribeToast, takeSubscribeToast } from '../pending-toast'

const data = { setTitle: '수능 빈칸추론 빈출', importedCount: 29, alreadyOwnedCount: 0, totalWords: 430 }

beforeEach(() => {
  clearSubscribeToast()
})

describe('rememberSubscribeToast / takeSubscribeToast', () => {
  it('기억 전에는 null', () => {
    expect(takeSubscribeToast(() => 1_000)).toBeNull()
  })
  it('신선하면 같은 값을 돌려주고, 돌려줘도 지우지 않는다(두 번째 리마운트도 살린다)', () => {
    rememberSubscribeToast(data, () => 1_000)
    expect(takeSubscribeToast(() => 1_300)).toEqual(data)
    expect(takeSubscribeToast(() => 4_000)).toEqual(data)
  })
  it('8초가 지나면 null 이고 기억도 지운다', () => {
    rememberSubscribeToast(data, () => 1_000)
    expect(takeSubscribeToast(() => 9_001)).toBeNull()
    expect(takeSubscribeToast(() => 1_100)).toBeNull()
  })
  it('닫기(clear) 뒤에는 null', () => {
    rememberSubscribeToast(data, () => 1_000)
    clearSubscribeToast()
    expect(takeSubscribeToast(() => 1_100)).toBeNull()
  })
  it('나중 기억이 앞 기억을 덮는다', () => {
    rememberSubscribeToast(data, () => 1_000)
    rememberSubscribeToast({ ...data, setTitle: '수능 필수 2,000', importedCount: 40 }, () => 2_000)
    expect(takeSubscribeToast(() => 2_100)?.setTitle).toBe('수능 필수 2,000')
  })
})
