// apps/web/src/lib/play-content/__tests__/voice-openai-cast.test.ts
import { describe, expect, it } from 'vitest'
import { OPENAI_VOICE_BASE, OPENAI_VOICE_CAST, castLineAudio, isOpenaiClipUrl, openaiOverride, withCast } from '../voice-openai'

const path = Object.keys(OPENAI_VOICE_CAST.swap)[0]
const line = Object.keys(OPENAI_VOICE_CAST.lines)[0]

describe('63차 cast overlay (PLAY_FRIENDS)', () => {
  it('switch off: same index object, no cast audio', () => {
    expect(withCast(OPENAI_VOICE_BASE, OPENAI_VOICE_CAST, { NODE_ENV: 'test' })).toBe(OPENAI_VOICE_BASE)
    expect(castLineAudio(line, OPENAI_VOICE_CAST, { NODE_ENV: 'test' })).toBeNull()
  })
  it('production stays unchanged even with the switch on', () => {
    expect(withCast(OPENAI_VOICE_BASE, OPENAI_VOICE_CAST, { NODE_ENV: 'production', PLAY_FRIENDS: '1' })).toBe(OPENAI_VOICE_BASE)
    expect(castLineAudio(line, OPENAI_VOICE_CAST, { NODE_ENV: 'production', PLAY_FRIENDS: '1' })).toBeNull()
  })
  it('switch on: app paths play the cast clip first', () => {
    const v = withCast(OPENAI_VOICE_BASE, OPENAI_VOICE_CAST, { NODE_ENV: 'test', PLAY_FRIENDS: '1' })
    const o = openaiOverride(path, v)
    expect(o).not.toBe('silent')
    expect(o && o !== 'silent' && o.url).toMatch(/\/openai\/cast\/(marin|coral)\/[0-9a-f]+\.wav$/)
    expect(isOpenaiClipUrl((o as { url: string }).url, v)).toBe(true)
    expect(isOpenaiClipUrl((o as { url: string }).url, OPENAI_VOICE_BASE)).toBe(false)
  })
  it('switch on: friend/keeper lines resolve to coral', () => {
    const a = castLineAudio(line, OPENAI_VOICE_CAST, { NODE_ENV: 'test', PLAY_FRIENDS: '1' })
    expect(a?.url).toMatch(/\/openai\/cast\/coral\/[0-9a-f]+\.wav$/)
    expect(castLineAudio('friend/nobody/9', OPENAI_VOICE_CAST, { NODE_ENV: 'test', PLAY_FRIENDS: '1' })).toBeNull()
  })
})
