// apps/web/src/lib/play-port/__tests__/contract.test.ts
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { PLAY_COMMAND_NAMES } from '../contract'
import { bindHome, type PlayHomeData } from '../home'
import type { PlayCommands } from '../contract'

/** 부른 동작과 인자를 기록하는 가짜 포트. */
function fakePort() {
  const calls: [string, unknown[]][] = []
  const port = Object.fromEntries(PLAY_COMMAND_NAMES.map(name => [name, (...args: unknown[]) => { calls.push([name, args]); return Promise.resolve(undefined) }])) as unknown as PlayCommands
  return { port, calls }
}

describe('PlayPort contract', () => {
  it('names every command once and matches the PlayCommands keys', () => {
    expect(new Set(PLAY_COMMAND_NAMES).size).toBe(PLAY_COMMAND_NAMES.length)
    const source = readFileSync('src/lib/play-port/contract.ts', 'utf8')
    const keys = [...source.slice(source.indexOf('export interface PlayCommands'), source.indexOf('export type PlayCommandName')).matchAll(/^ {2}(\w+): typeof/gm)].map(match => match[1])
    expect([...keys].sort()).toEqual([...PLAY_COMMAND_NAMES].sort())
  })
  it('web port maps every contract name to a server action', () => {
    const source = readFileSync('src/app/kids/_data/port.ts', 'utf8')
    for (const name of PLAY_COMMAND_NAMES) expect(source).toMatch(new RegExp(`\\b${name}: \\w+`))
  })
  it('the web page goes through the port, not direct action wiring', () => {
    const page = readFileSync('src/app/kids/page.tsx', 'utf8')
    expect(page).toContain('serverActionPort')
    expect(page).not.toMatch(/\.bind\(null/)
  })
})

describe('bindHome', () => {
  const base = { profiles: [], selectedProfileId: 'child-1', signedIn: true, availability: { course: null, reason: 'source_unavailable' as const } }
  it('binds the selected child into commands and hides profile actions when signed out', async () => {
    const { port, calls } = fakePort()
    const data = { ...base, mode: 'curriculum', books: [], originals: [], rewardsEnabled: true, rewards: { stars: 0 } } as unknown as PlayHomeData
    const props = bindHome(data, port)
    await props.rewards!.onPurchase('hat')
    expect(calls).toEqual([['purchaseRoomItem', ['child-1', 'hat']]])
    expect(props.onCreateProfile).toBe(port.createProfile)
    expect(bindHome({ ...data, signedIn: false }, port).onCreateProfile).toBeUndefined()
  })
  it('legacy snapshot keeps only profiles, course and progress', () => {
    const { port } = fakePort()
    const props = bindHome({ ...base, mode: 'legacy', initialProgress: 3 }, port)
    expect(props.initialProgress).toBe(3)
    expect(props.rewards).toBeUndefined()
    expect(props.expansion).toBeUndefined()
  })
  it('passes the server recall-correct total to the home (null when missing)', () => {
    const { port } = fakePort()
    const data = { ...base, mode: 'curriculum', books: [], originals: [], rewardsEnabled: false, growth: null } as unknown as PlayHomeData
    expect(bindHome({ ...data, recallCorrect: 12 } as PlayHomeData, port).recallCorrect).toBe(12)
    expect(bindHome({ ...data, recallCorrect: 0 } as PlayHomeData, port).recallCorrect).toBe(0)
    expect(bindHome(data, port).recallCorrect).toBeNull()
    expect(bindHome({ ...base, mode: 'legacy' }, port).recallCorrect).toBeUndefined()
  })
  it('no rewards wiring when rewards are off', () => {
    const { port } = fakePort()
    const props = bindHome({ ...base, mode: 'curriculum', books: [], originals: [], rewardsEnabled: false } as unknown as PlayHomeData, port)
    expect(props.rewards).toBeUndefined()
  })
})
