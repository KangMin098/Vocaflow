// packages/library-pipeline/src/ingest/storyweaver-api-error.test.ts
import { describe, expect, it } from 'vitest'
import { storyweaverApiError } from './storyweaver'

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
