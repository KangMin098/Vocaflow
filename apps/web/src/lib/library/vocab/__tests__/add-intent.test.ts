// apps/web/src/lib/library/vocab/__tests__/add-intent.test.ts
import { describe, expect, it } from 'vitest'

import { resolveReturnTo } from '@/lib/auth/redirect'
import { decideAddIntent, loginUrlWithAddIntent, parseAddIntentId } from '../add-intent'

const ID = '3f2b6c1e-9a4d-4c2b-8e7f-0123456789ab'
const sets = [{ id: ID }, { id: '11111111-2222-3333-4444-555555555555' }]

describe('parseAddIntentId', () => {
  it('uuid 만 받는다', () => {
    expect(parseAddIntentId(ID)).toBe(ID)
    expect(parseAddIntentId(ID.toUpperCase())).toBe(ID)
    expect(parseAddIntentId('abc')).toBeNull()
    expect(parseAddIntentId(`${ID}&x=1`)).toBeNull()
    expect(parseAddIntentId(null)).toBeNull()
  })
})

describe('loginUrlWithAddIntent', () => {
  it('next 안에 add 의도를 싣고, 로그인 쪽이 그대로 복원한다', () => {
    const url = loginUrlWithAddIntent(ID)
    expect(url).toBe(`/login?next=${encodeURIComponent(`/library/vocab?add=${ID}`)}`)
    const params = new URLSearchParams(url.split('?')[1])
    expect(resolveReturnTo(params)).toBe(`/library/vocab?add=${ID}`)
  })
  it('형식이 틀리면 의도 없이 서가로만 돌아온다', () => {
    expect(loginUrlWithAddIntent('not-a-uuid')).toBe('/login?next=%2Flibrary%2Fvocab')
  })
})

describe('decideAddIntent', () => {
  const base = { isLoggedIn: true, sets, subscribedIds: new Set<string>() }
  it('파라미터 없으면 none', () => {
    expect(decideAddIntent({ ...base, raw: null })).toEqual({ kind: 'none' })
  })
  it('로그인 + 게시 세트 + 미구독이면 subscribe', () => {
    expect(decideAddIntent({ ...base, raw: ID })).toEqual({ kind: 'subscribe', set: sets[0] })
  })
  it('이미 구독이면 아무것도 하지 않는다(discard)', () => {
    expect(decideAddIntent({ ...base, raw: ID, subscribedIds: new Set([ID]) }).kind).toBe(
      'discard',
    )
  })
  it('비로그인·형식 오류·서가에 없는 세트는 discard', () => {
    expect(decideAddIntent({ ...base, raw: ID, isLoggedIn: false }).kind).toBe('discard')
    expect(decideAddIntent({ ...base, raw: 'x' }).kind).toBe('discard')
    expect(
      decideAddIntent({ ...base, raw: '99999999-2222-3333-4444-555555555555' }).kind,
    ).toBe('discard')
  })
})
