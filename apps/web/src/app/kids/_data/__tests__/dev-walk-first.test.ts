// apps/web/src/app/kids/_data/__tests__/dev-walk-first.test.ts
// 10차: 개발 확인용 그림 산책 앞세우기는 개발 가지가 열린 자녀에게만 — 운영·다른 자녀는 늘 빈 목록.
import { describe, expect, it, vi } from 'vitest'
vi.mock('server-only', () => ({}))
vi.mock('@/lib/supabase/admin', () => ({ createAdminClient: vi.fn() }))
import { devTodayFirstIds, devWalkFirstIds } from '../today-book-server'

const child = '777b3f51-555e-4590-8bcf-2f905f2cca0e'
const dev = { NODE_ENV: 'development', PLAY_DEV_GUIDE_CHILD_IDS: child, PLAY_DEV_WALK_FIRST: ' book-a , book-b ' }

describe('개발 그림 산책 앞세우기(10차)', () => {
  it('개발 가지가 열린 자녀에게는 지정한 책 id 를 순서대로', () => {
    expect(devWalkFirstIds(child, dev)).toEqual(['book-a', 'book-b'])
  })
  it('목록에 없는 자녀·운영 환경·값 없음은 빈 목록', () => {
    expect(devWalkFirstIds('00000000-0000-4000-8000-000000000001', dev)).toEqual([])
    expect(devWalkFirstIds(child, { ...dev, NODE_ENV: 'production' })).toEqual([])
    expect(devWalkFirstIds(child, { ...dev, VERCEL_ENV: 'production' })).toEqual([])
    expect(devWalkFirstIds(child, { ...dev, PLAY_DEV_WALK_FIRST: undefined })).toEqual([])
  })
})

describe('개발 오늘의 책 다시 열기(17차)', () => {
  const env = { NODE_ENV: 'development', PLAY_DEV_GUIDE_CHILD_IDS: child, PLAY_DEV_TODAY_FIRST: 'book-x,  book-y' }
  it('개발 가지가 열린 자녀에게만 지정한 책 id', () => {
    expect(devTodayFirstIds(child, env)).toEqual(['book-x', 'book-y'])
  })
  it('운영·다른 자녀·값 없음은 빈 목록(책 자리 닫기 규칙 그대로)', () => {
    expect(devTodayFirstIds('00000000-0000-4000-8000-000000000001', env)).toEqual([])
    expect(devTodayFirstIds(child, { ...env, NODE_ENV: 'production' })).toEqual([])
    expect(devTodayFirstIds(child, { ...env, NEXT_PUBLIC_VERCEL_ENV: 'production' })).toEqual([])
    expect(devTodayFirstIds(child, { ...env, PLAY_DEV_TODAY_FIRST: '' })).toEqual([])
  })
})
