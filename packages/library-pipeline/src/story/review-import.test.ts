// packages/library-pipeline/src/story/review-import.test.ts
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { ReviewArtifactSchema, EditionArtifactSchema } from './schema'
import { requiredChecks } from './validate'
import { sha256Canonical } from './canonical'

const fixture = (name: string) => JSON.parse(readFileSync(new URL(`./fixtures/gull-rock.${name}.json`, import.meta.url), 'utf8'))
describe('external review import preserves assessments', () => {
  it.each(['changes_requested', 'approve'])('retains %s without inventing four profile passes', (verdict) => {
    const original = fixture('story-b1.review.synthetic.out')
    const aggregate = { check: 'reader_experience', verdict: 'pass', note: 'External editorial assessment; no learner study.' }
    const raw = { ...original, checks: [...original.checks, aggregate], issues: [{ issue_id: 'E1-source-meaning', severity: 'minor', status: 'resolved', unit_ids: ['u1'], summary: 'Preserve the original adjective.' }], verdict, review_time_precision: 'day', external_source_sha256: 'a'.repeat(64), recommendations: ['Keep the source description.'] }
    const parsed = ReviewArtifactSchema.parse(raw)
    expect(parsed.checks).toEqual(raw.checks)
    expect(parsed.reviewer).toEqual(raw.reviewer)
    expect(parsed.issues).toEqual(raw.issues)
    expect(parsed.verdict).toBe(verdict)
    expect(parsed.recommendations).toEqual(raw.recommendations)
    const method = 'Read the complete revision and compare its changes with the earlier independent review.'
    expect(ReviewArtifactSchema.parse({ ...raw, method }).method).toBe(method)
    const edition = EditionArtifactSchema.parse({ ...fixture('story-b1.edition.out'), review_profile: 'reader-interest-v1' })
    expect(requiredChecks(edition)).toContain('clue_preservation')
    expect(parsed.checks.some(check => check.check === 'clue_preservation')).toBe(false)
  })
  it('does not alter legacy review canonical hashes', () => {
    const raw = fixture('story-b1.review.synthetic.out')
    expect(sha256Canonical(ReviewArtifactSchema.parse(raw))).toBe(sha256Canonical(raw))
  })
})
