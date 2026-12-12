// apps/web/src/lib/admin/play-pipeline.ts
import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
import { validatePlayBundle, type PlayBundle } from '@/app/kids/_data/bundles'
import type { FactoryDraft } from '@/lib/play-factory/server'
import { factorySubjectHash } from '@/lib/play-factory/server'

export interface AdminPlayDraft {
  id: string; revision: number; title: string; unitId: string; islandId: string; levelId: string; levelOrder: number; vLevel: number
  words: string[]; state: string; manifestHash: string | null; review: { status?: unknown; verdict?: unknown } | null; updatedAt: string
  ageBandReview: { decision: 'approved' | 'rejected'; notes: string; reviewerId: string; sourceRevision: number; current: boolean } | null
  qualityFailed: boolean
}
export interface AdminPlayUnit {
  id: string; title: string; islandId: string; islandTitle: string; levelId: string; levelTitle: string; order: number; vLevel: number; courses: number; activities: number
}
export interface AdminPlayPipeline { drafts: AdminPlayDraft[]; units: AdminPlayUnit[]; draftsAvailable: boolean; releaseAvailable: boolean }

/** Answer-free projections only. Pages must requireAdmin before passing a service client. */
export function projectPlayDraft(draft: FactoryDraft): AdminPlayDraft {
  const ageBand = draft.spec.platformReview?.ageBand
  const subjectHash = factorySubjectHash(draft.spec)
  const quality = draft.spec.platformReview?.quality
  const review = draft.review as { status?: unknown; verdict?: unknown; subjectHash?: string; manifest_sha256?: string; kind?: string; checks?: Record<string, unknown> } | null
  const passing = !!draft.manifest_sha256 && review?.kind === 'ai_review' && review.subjectHash === subjectHash && review.manifest_sha256 === draft.manifest_sha256 && ['word_picture', 'audio', 'unique_answers', 'child_safety', 'character_style'].every(key => review.checks?.[key] === true)
  return { id: draft.id, revision: draft.revision, title: draft.spec.title, unitId: draft.spec.id, islandId: draft.spec.islandId, levelId: draft.spec.levelId, levelOrder: draft.spec.levelOrder, vLevel: draft.spec.vLevel, words: [...draft.spec.words], state: draft.state, manifestHash: draft.manifest_sha256, review: review ? { status: review.status, verdict: review.verdict } : null, updatedAt: draft.updated_at, ageBandReview: ageBand ? { decision: ageBand.decision, notes: ageBand.notes, reviewerId: ageBand.reviewerId, sourceRevision: ageBand.sourceRevision, current: ageBand.subjectHash === subjectHash } : null, qualityFailed: !!quality && quality.subjectHash === subjectHash && !passing }
}
export function projectPlayUnits(bundle: PlayBundle): AdminPlayUnit[] {
  return bundle.islands.flatMap(island => island.levels.flatMap(level => level.unitIds.map(id => {
    const unit = bundle.units.find(unit => unit.id === id)!
    const courses = bundle.courses.filter(course => unit.courseIds.includes(course.id))
    return { id, title: unit.title, islandId: island.id, islandTitle: island.title, levelId: level.id, levelTitle: level.title, order: level.order, vLevel: level.vLevel, courses: courses.length, activities: courses.reduce((n, course) => n + course.activities.length, 0) }
  })))
}
export async function loadAdminPlayPipeline(db: SupabaseClient): Promise<AdminPlayPipeline> {
  const data: AdminPlayPipeline = { drafts: [], units: [], draftsAvailable: false, releaseAvailable: false }
  await Promise.all([
    (async () => {
      try {
        // A bounded recent queue, never presented as a total inventory count.
        const result = await db.from('play_factory_drafts').select('id,revision,state,spec,manifest_sha256,review,updated_at').order('updated_at', { ascending: false }).limit(50)
        if (result.error || !Array.isArray(result.data)) return
        data.drafts = (result.data as FactoryDraft[]).map(projectPlayDraft)
        data.draftsAvailable = true
      } catch { /* An unread queue is shown explicitly, never counted as zero. */ }
    })(),
    (async () => {
      try {
        const release = await db.from('play_bundle_releases').select('bundle_id,bundle_revision').eq('channel', 'default').maybeSingle()
        if (release.error) return
        if (!release.data) { data.releaseAvailable = true; return }
        const result = await db.from('play_content_bundles').select('id,revision,manifest').eq('id', release.data.bundle_id).eq('revision', release.data.bundle_revision).eq('status', 'published').single()
        if (result.error || !result.data) return
        const bundle = validatePlayBundle(result.data.manifest)
        if (bundle.id !== result.data.id || bundle.revision !== result.data.revision) return
        data.units = projectPlayUnits(bundle)
        data.releaseAvailable = true
      } catch { /* Keep release failure separate from an empty active release. */ }
    })(),
  ])
  return data
}

export function playDraftNeedsReview(draft: AdminPlayDraft): boolean { return !['published', 'previewed'].includes(draft.state) }
export function playDraftFailed(draft: AdminPlayDraft): boolean {
  const review = draft.review as { status?: unknown; verdict?: unknown } | null
  return draft.qualityFailed || (draft.ageBandReview?.current === true && draft.ageBandReview.decision === 'rejected') || review?.status === 'failed' || review?.verdict === 'reject' || review?.verdict === 'rejected'
}
export function playDraftInboxHref(draft: AdminPlayDraft): string {
  if (draft.qualityFailed) return `/admin/quality/judge?draft=${encodeURIComponent(draft.id)}`
  if (!draft.ageBandReview?.current || draft.ageBandReview.decision !== 'approved') return '/admin/curriculum/age-band?asset=play'
  if (draft.state === 'assembled') return `/admin/quality/judge?draft=${encodeURIComponent(draft.id)}`
  if (draft.state === 'reviewed') return `/admin/play/preview/${encodeURIComponent(draft.id)}`
  return `/admin/play?draft=${encodeURIComponent(draft.id)}`
}
