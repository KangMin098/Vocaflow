// apps/web/src/lib/admin/__tests__/play-pipeline.test.ts
import { describe, expect, it, vi } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'
vi.mock('server-only', () => ({}))
vi.mock('@/lib/play-factory/server', () => ({ factorySubjectHash: () => 'current-subject' }))
import { loadAdminPlayPipeline, playDraftFailed, playDraftInboxHref, projectPlayDraft, projectPlayUnits } from '../play-pipeline'
import type { FactoryDraft } from '@/lib/play-factory/server'
import { KIDS_UNITS, KIDS_COURSES } from '@/app/kids/_data/catalog'
import { KIDS_UNIT_QUIZZES } from '@/app/kids/_data/quiz-catalog'

const draft: FactoryDraft = { id: 'draft-id', created_by: 'producer', revision: 3, state: 'assembled', updated_at: '2026-12-08T00:00:00Z', manifest: null, manifest_sha256: 'manifest', review: null, preview: null, spec: { id: 'new-unit', title: '새 유닛', islandId: 'sound-island', levelId: 'sound-level-1', levelOrder: 1, vLevel: 0, sourceUnitId: 'sky-things', words: ['sun', 'moon'], platformReview: { ageBand: { ageBand: 'kids', decision: 'approved', notes: '실제 그림과 음성 맥락의 아이 적합성을 확인했습니다.', reviewerId: 'server-admin', sourceRevision: 2, subjectHash: 'current-subject' } } } }
const bundle = { schemaVersion: 1 as const, id: 'release', revision: '1', units: [...KIDS_UNITS], courses: [...KIDS_COURSES], quizzes: [...KIDS_UNIT_QUIZZES], islands: [{ id: 'sound-island', title: '소리 섬', vLevel: 0 as const, levels: [{ id: 'sound-level-1', title: '첫 소리', order: 1, vLevel: 0 as const, unitIds: KIDS_UNITS.map(unit => unit.id) }] }] }
describe('platform admin Play inventory projection', () => {
  it('projects actual authored counts without copying quiz answers or manifests', () => {
    const rows = projectPlayUnits(bundle)
    expect(rows).toHaveLength(KIDS_UNITS.length)
    expect(rows[0]).toMatchObject({ id: KIDS_UNITS[0].id, courses: 5, vLevel: 0 })
    expect(rows[0].activities).toBe(KIDS_COURSES.filter(course => KIDS_UNITS[0].courseIds.includes(course.id)).reduce((n, course) => n + course.activities.length, 0))
    expect(JSON.stringify(rows)).not.toContain('answer')
  })
  it('binds suitability to the semantic subject, not the incremented saved revision', () => {
    expect(projectPlayDraft(draft).ageBandReview).toMatchObject({ current: true, sourceRevision: 2 })
    const changed = structuredClone(draft); changed.spec.platformReview!.ageBand!.subjectHash = 'stale'
    expect(projectPlayDraft(changed).ageBandReview?.current).toBe(false)
    expect(projectPlayDraft(draft)).not.toHaveProperty('manifest')
  })
  it('treats current suitability rejection as failed but not stale historical rejection', () => {
    const rejected = structuredClone(draft); rejected.spec.platformReview!.ageBand!.decision = 'rejected'
    expect(playDraftFailed(projectPlayDraft(rejected))).toBe(true)
    rejected.spec.platformReview!.ageBand!.subjectHash = 'stale'
    expect(playDraftFailed(projectPlayDraft(rejected))).toBe(false)
  })
  it('keeps a rejected quality decision visible until a current passing review supersedes it', () => {
    const rejected = structuredClone(draft)
    rejected.spec.platformReview!.quality = { decision: 'rejected', model: 'codex', subjectHash: 'current-subject', notes: '아이에게 모호한 장면을 직접 확인하여 반려했습니다.', reviewerId: 'reviewer', sourceRevision: 2 }
    expect(projectPlayDraft(rejected).qualityFailed).toBe(true)
    expect(playDraftInboxHref(projectPlayDraft(rejected))).toBe('/admin/quality/judge?draft=draft-id')
    rejected.review = { kind: 'ai_review', subjectHash: 'current-subject', manifest_sha256: 'manifest', checks: { word_picture: true, audio: true, unique_answers: true, child_safety: true, character_style: true } }
    expect(projectPlayDraft(rejected).qualityFailed).toBe(false)
    ;(rejected.review as { manifest_sha256: string }).manifest_sha256 = 'stale'
    expect(projectPlayDraft(rejected).qualityFailed).toBe(true)
  })
  it('routes current suitability failures back to the shared age-band queue', () => {
    const rejected = structuredClone(draft); rejected.spec.platformReview!.ageBand!.decision = 'rejected'
    expect(playDraftInboxHref(projectPlayDraft(rejected))).toBe('/admin/curriculum/age-band?asset=play')
    expect(playDraftInboxHref(projectPlayDraft(draft))).toBe('/admin/quality/judge?draft=draft-id')
    expect(playDraftInboxHref(projectPlayDraft({ ...draft, state: 'reviewed' }))).toBe('/admin/play/preview/draft-id')
  })
  it('does not substitute an empty inventory for unread factory or release tables', async () => {
    const builder = { select: () => builder, order: () => builder, limit: async () => ({ data: null, error: new Error('missing') }), eq: () => builder, maybeSingle: async () => ({ data: null, error: new Error('missing') }) }
    const result = await loadAdminPlayPipeline({ from: () => builder } as unknown as SupabaseClient)
    expect(result).toMatchObject({ draftsAvailable: false, releaseAvailable: false, drafts: [], units: [] })
  })
  it('reads the exact active release and retains an independent failed draft query', async () => {
    const eq = vi.fn().mockReturnThis()
    const db = { from: (table: string) => ({ select() { return this }, order() { return this }, eq, limit: async () => ({ data: null, error: 'missing' }), maybeSingle: async () => ({ data: { bundle_id: 'release', bundle_revision: '1' }, error: null }), single: async () => ({ data: table === 'play_content_bundles' ? { id: 'release', revision: '1', manifest: bundle } : null, error: null }) }) }
    // Preserve fluent receiver for eq() calls.
    const result = await loadAdminPlayPipeline(db as unknown as SupabaseClient)
    expect(result.releaseAvailable).toBe(true)
    expect(result.draftsAvailable).toBe(false)
    expect(result.units).toHaveLength(KIDS_UNITS.length)
    expect(eq).toHaveBeenCalledWith('revision', '1')
    expect(eq).toHaveBeenCalledWith('status', 'published')
  })
})
