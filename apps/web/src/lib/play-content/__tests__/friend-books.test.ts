// apps/web/src/lib/play-content/__tests__/friend-books.test.ts
import { describe, expect, it } from 'vitest'
import { friendBookOf, FRIEND_BOOKS } from '../friend-books'

describe('새 친구의 책 고리', () => {
  it('연 책(lum · vox)만 돌려준다', () => {
    expect(friendBookOf('lum')).toBe(FRIEND_BOOKS.lum)
    expect(friendBookOf('vox')).toBe(FRIEND_BOOKS.vox)
    expect(friendBookOf('pip')).toBeNull()
    expect(friendBookOf('zig')).toBeNull()
  })
  it('책장에 없으면 그리지 않는다', () => {
    expect(friendBookOf('lum', [{ id: 'other' }])).toBeNull()
    expect(friendBookOf('lum', [{ id: FRIEND_BOOKS.lum }])).toBe(FRIEND_BOOKS.lum)
  })
})
