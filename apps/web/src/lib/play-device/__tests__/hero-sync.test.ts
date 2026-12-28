// apps/web/src/lib/play-device/__tests__/hero-sync.test.ts
// 57차: 기기 값과 서버 값(kids_child_profiles.hero_picks) — 늦게 고친 쪽을 따른다. 서버 모양에 횟수 · 점수가 없다.
import { describe, expect, it } from 'vitest'
import { cleanHeroes, EMPTY_HEROES, heroesForServer, reconcileHeroes, storeHeroes, readHeroes, type HeroStore } from '../hero-picks'

const NOW = '2026-12-28T09:00:00.000Z'
const local = (at?: string, say = 'I like red.'): HeroStore => ({ picks: { 1: 'zig' }, met: [1], say, ...(at ? { at } : {}) })
const server = (at: string, say = 'From the pad.') => ({ picks: { 1: 'fen' }, met: [1], say, at })

describe('reconcileHeroes', () => {
  it('server newer → device takes server, nothing to push', () => {
    const r = reconcileHeroes(local('2026-12-28T08:00:00.000Z'), server('2026-12-28T08:30:00.000Z'), NOW)
    expect(r.use.picks[1]).toBe('fen'); expect(r.use.say).toBe('From the pad.'); expect(r.push).toBeNull()
  })
  it('device newer → keep device and push it', () => {
    const r = reconcileHeroes(local('2026-12-28T08:45:00.000Z'), server('2026-12-28T08:30:00.000Z'), NOW)
    expect(r.use.picks[1]).toBe('zig'); expect(r.push?.say).toBe('I like red.')
  })
  it('same time → device, no push', () => {
    const r = reconcileHeroes(local('2026-12-28T08:30:00.000Z'), server('2026-12-28T08:30:00.000Z'), NOW)
    expect(r.use.picks[1]).toBe('zig'); expect(r.push).toBeNull()
  })
  it('old device value without time and empty server → stamped with now and pushed', () => {
    const r = reconcileHeroes(local(), null, NOW)
    expect(r.use.at).toBe(NOW); expect(r.push?.at).toBe(NOW)
  })
  it('old device value without time loses to any timed server value', () => {
    const r = reconcileHeroes(local(), server('2026-01-01T00:00:00.000Z'), NOW)
    expect(r.use.picks[1]).toBe('fen'); expect(r.push).toBeNull()
  })
  it('new device (empty) takes the server value — picks follow to another device', () => {
    const r = reconcileHeroes(EMPTY_HEROES, server('2026-12-28T08:30:00.000Z'), NOW)
    expect(r.use).toMatchObject({ picks: { 1: 'fen' }, say: 'From the pad.' }); expect(r.push).toBeNull()
  })
  it('both empty → nothing pushed (no empty rows on the server)', () => {
    expect(reconcileHeroes(EMPTY_HEROES, null, NOW)).toEqual({ use: EMPTY_HEROES, push: null })
  })
  it('broken server value is ignored', () => {
    const r = reconcileHeroes(local('2026-12-28T08:00:00.000Z'), { picks: 'x', at: 'not a date' }, NOW)
    expect(r.use.picks[1]).toBe('zig'); expect(r.push).not.toBeNull()
  })
})

describe('heroesForServer', () => {
  it('only picks · me · say · met · at — no counts or scores', () => {
    const body = heroesForServer(cleanHeroes({ ...server('2026-12-28T08:30:00.000Z'), me: 'fen', score: 9, count: 3 }))!
    expect(Object.keys(body).sort()).toEqual(['at', 'me', 'met', 'picks', 'say'])
  })
  it('no time → not sent', () => { expect(heroesForServer(local())).toBeNull() })
})

describe('storeHeroes', () => {
  it('writes the value as is, time included', () => {
    const m = new Map<string, string>(), mem = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v) } }
    storeHeroes(mem, 'c1', cleanHeroes(server('2026-12-28T08:30:00.000Z')))
    expect(readHeroes(mem, 'c1').at).toBe('2026-12-28T08:30:00.000Z')
  })
})
