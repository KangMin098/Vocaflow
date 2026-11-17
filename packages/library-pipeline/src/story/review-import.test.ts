// packages/library-pipeline/src/story/review-import.test.ts
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { ReviewArtifactSchema, EditionArtifactSchema } from './schema'
import { requiredChecks, validateReview } from './validate'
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
  const scheduledIssue = { id: 'A1', severity: 'major', status: 'open', unit: 'u1', quote: 'A source-dependent sentence.', problem: 'The meaning changed.', fix: 'Restore the source meaning.' }
  it('preserves every scheduled issue field and its canonical hash', () => {
    const raw = { ...fixture('story-b1.review.synthetic.out'), verdict: 'changes_requested', issues: [scheduledIssue] }
    const parsed = ReviewArtifactSchema.parse(raw)
    expect(parsed.issues).toEqual(raw.issues)
    expect(sha256Canonical(parsed)).toBe(sha256Canonical(raw))
    expect(parsed.issues[0]).not.toHaveProperty('issue_id')
    expect(ReviewArtifactSchema.safeParse({ ...raw, issues: [{ ...scheduledIssue, severity: 'low' }] }).success).toBe(false)
    expect(ReviewArtifactSchema.safeParse({ ...raw, issues: [{ ...scheduledIssue, status: 'ignored' }] }).success).toBe(false)
    expect(ReviewArtifactSchema.safeParse({ ...raw, issues: [{ ...scheduledIssue, issue_id: 'conflicting-alias' }] }).success).toBe(false)
  })
  it('rejects duplicate IDs across formats and retains critical-issue restrictions', () => {
    const original = fixture('story-b1.review.synthetic.out')
    const check = (issues: unknown[], verdict = 'changes_requested') => validateReview({ ...original, issues, verdict }, { edition_key: original.binding.edition_key, current_binding: original.binding, now: new Date('2026-10-25T12:00:00+09:00') }).errors.map(error => error.code)
    expect(check([scheduledIssue, { issue_id: 'A1', severity: 'minor', status: 'resolved', unit_ids: ['u1'], summary: 'Same ID under the other format.' }])).toContain('duplicate_id')
    expect(check([{ ...scheduledIssue, severity: 'critical', status: 'accepted_risk' }])).toContain('critical_issue_accepted')
    expect(check([{ ...scheduledIssue, severity: 'critical' }], 'approve')).toContain('review_inconsistent')
  })
  it('keeps a multi-unit scheduled observation unchanged without weakening its verdict', () => {
    const original = fixture('story-b1.review.synthetic.out')
    const issue = { ...scheduledIssue, unit: 'e01, e04, e06, e07, e10' }
    const raw = { ...original, verdict: 'changes_requested', issues: [issue] }
    const parsed = ReviewArtifactSchema.parse(raw)
    expect(parsed).toEqual(raw)
    expect(sha256Canonical(parsed)).toBe(sha256Canonical(raw))
    for (const unit of ['목차', 's01,s06,s10,s12,s16 외', 'e01, e04, e06, e07, e10']) {
      const labelled = { ...raw, issues: [{ ...issue, unit }] }
      expect(ReviewArtifactSchema.parse(labelled)).toEqual(labelled)
    }
    for (const unit of ['', ' ', 'e01, <script>', 'e01\u0000']) {
      expect(ReviewArtifactSchema.safeParse({ ...raw, issues: [{ ...issue, unit }] }).success).toBe(false)
    }
    const check = (verdict: string) => validateReview({ ...raw, verdict, issues: [{ ...issue, severity: 'critical' }] }, { edition_key: original.binding.edition_key, current_binding: original.binding, now: new Date('2026-10-25T12:00:00+09:00') })
    expect(check('changes_requested').value).not.toBeNull()
    expect(check('approve').errors.map(error => error.code)).toContain('review_inconsistent')
  })
})
