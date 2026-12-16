// packages/library-pipeline/src/ingest/storyweaver-api-error.test.ts
import { describe, expect, it } from 'vitest'
import { storyReadUrl, storyweaverApiError } from './storyweaver'

describe('storyweaverApiError', () => {
  it('names the login requirement on 401', () => {
    expect(storyweaverApiError({ ok: false, data: { errorCode: 401, errorMessage: 'You are not authorized to read this story.' } })).toMatch(/401.*STORYWEAVER_SESSION_COOKIE/)
  })
  it('passes normal responses', () => {
    expect(storyweaverApiError({ ok: true, data: {} })).toBeNull()
    expect(storyweaverApiError({ data: [] })).toBeNull()
    expect(storyweaverApiError(null)).toBeNull()
  })
})

describe('storyReadUrl', () => {
  it('drops embed when a session cookie is present (embed=true is 401 with a session, 2026-12-16)', () => {
    expect(storyReadUrl('26727-welcome-to-the-forest', true)).toMatch(/\/stories\/26727-welcome-to-the-forest\/read$/)
  })
  it('keeps embed=true without a session', () => {
    expect(storyReadUrl('2', false)).toMatch(/\/stories\/2\/read\?embed=true$/)
  })
})
