// apps/web/src/lib/knowledge/__tests__/synthetic-account.test.ts
import { describe, expect, it } from 'vitest'
import { isSyntheticAccount, isSyntheticEmail, SYNTHETIC_EMAIL_DOMAINS } from '../practice'

const email = 'learner@school.invalid'
const metadata = { vfc_actor: 'ai_development', vfc_dev_run: ' QA-run ' }

describe('server-verified account QA provenance', () => {
  it.each(SYNTHETIC_EMAIL_DOMAINS)('preserves existing reserved-domain fallback %s', domain => {
    expect(isSyntheticEmail(`learner@${domain}`)).toBe(true)
    expect(isSyntheticAccount({ email: `learner@${domain}`, app_metadata: { vfc_actor: 'ordinary' } })).toBe(true)
  })
  it('recognizes exact trusted AI app_metadata on a nonreserved address', () => {
    expect(isSyntheticEmail(email)).toBe(false)
    expect(isSyntheticAccount({ email, app_metadata: metadata })).toBe(true)
    expect(isSyntheticAccount({ email: null, app_metadata: metadata })).toBe(true)
  })
  it('classifies the exact development domain example.test without matching arbitrary test domains', () => {
    expect(isSyntheticAccount({ email: 'learner@example.test' })).toBe(true)
    expect(isSyntheticEmail('learner@EXAMPLE.TEST')).toBe(true)
    for (const domain of ['school.test', 'sub.example.test', 'example.test.school.invalid', 'notexample.test']) {
      expect(isSyntheticAccount({ email: `learner@${domain}` })).toBe(false)
    }
  })
  it('ordinary nonreserved accounts stay false', () => {
    expect(isSyntheticAccount({ email, app_metadata: {} })).toBe(false)
    expect(isSyntheticAccount(null)).toBe(false)
    expect(isSyntheticAccount(undefined)).toBe(false)
  })
  it.each([undefined, null, [], 'ai_development', 1, {}, { vfc_actor: 'AI_DEVELOPMENT', vfc_dev_run: 'run' }, { vfc_actor: ' ai_development ', vfc_dev_run: 'run' }, { vfc_actor: 'ordinary', vfc_dev_run: 'run' }, { vfc_dev_run: 'run' }, { vfc_actor: 'ai_development' }, { vfc_actor: 'ai_development', vfc_dev_run: '' }, { vfc_actor: 'ai_development', vfc_dev_run: ' \t\n ' }, { vfc_actor: 'ai_development', vfc_dev_run: 7 }])('rejects missing/wrong/blank/malformed metadata case%#', app_metadata => {
    expect(isSyntheticAccount({ email, app_metadata })).toBe(false)
  })
  it('ignores user metadata, body-like flags, role and inherited app claims', () => {
    const spoofed = { email, user_metadata: metadata, synthetic: true, vfc_actor: 'ai_development', vfc_dev_run: 'run', role: 'admin', body: { app_metadata: metadata } }
    expect(isSyntheticAccount(spoofed)).toBe(false)
    expect(isSyntheticAccount({ email, app_metadata: Object.create(metadata) })).toBe(false)
    expect(isSyntheticAccount({ email, app_metadata: { role: 'admin', synthetic: true } })).toBe(false)
  })
})
