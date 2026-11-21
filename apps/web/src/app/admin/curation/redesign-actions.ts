// apps/web/src/app/admin/curation/redesign-actions.ts
'use server'

import { callStoryRpc, failStory, isRecord, isUuid, loadStoryBundle, requireStoryStaff, storyServerError, type StoryRpcClient } from '@/lib/library/story/admin'
import { EditionArtifactSchema, measureStoryEdition, storyMeasurementWords, type StoryDictionaryRow } from '@vocaflow/library-pipeline/story'
import { createClient } from '@/lib/supabase/server'
import type { StoryResult } from '@/lib/library/story/types'
import { validSeries, type StorySeries } from './story-operations'

async function staffRpc(fn: string, args: Record<string, unknown>): Promise<StoryResult<unknown>> {
  try {
    const client = await createClient() as unknown as StoryRpcClient
    const auth = await requireStoryStaff(client, 'curator')
    if (!auth.ok) return auth
    const result = await callStoryRpc(client, fn, args)
    return result.ok ? { ok: true, viewer: auth.viewer, data: result.data } : result
  } catch {
    return storyServerError()
  }
}

export async function readStorySeriesAction(): Promise<StoryResult<StorySeries[]>> {
  const result = await staffRpc('story_admin_series', {})
  if (!result.ok) return result
  return validSeries(result.data) ? { ...result, data: result.data } : failStory('rpc_unexpected_response', 'rpc')
}

export async function arrangeStorySeriesAction(input: { seriesKey: string; title: string; releaseKey: string; position: number }): Promise<StoryResult<unknown>> {
  if (!input || typeof input.seriesKey !== 'string' || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(input.seriesKey) || input.seriesKey.length > 64
    || typeof input.title !== 'string' || !input.title.trim() || input.title.length > 160
    || typeof input.releaseKey !== 'string' || !/^lsr_[0-9a-f]{32}$/.test(input.releaseKey) || !Number.isSafeInteger(input.position) || input.position < 0 || input.position > 9999) {
    return failStory('invalid_input', 'input')
  }
  return staffRpc('story_admin_set_series', {
    p_series_key: input.seriesKey, p_title: input.title, p_release_key: input.releaseKey, p_position: input.position,
  })
}

export async function readStoryMeasurementAction(versionId: string): Promise<StoryResult<Record<string, unknown> | null>> {
  if (!isUuid(versionId)) return failStory('invalid_input', 'input')
  const result = await staffRpc('story_admin_measurement', { p_version_id: versionId })
  if (!result.ok) return result
  return result.data === null || isRecord(result.data) ? { ...result, data: result.data } : failStory('rpc_unexpected_response', 'rpc')
}

/** Dictionary reads and storage use the authenticated staff session; no service-role elevation. */
export async function measureStoryVersionAction(versionId: string): Promise<StoryResult<unknown>> {
  if (!isUuid(versionId)) return failStory('invalid_input', 'input')
  try {
    const client = await createClient()
    const rpcClient = client as unknown as StoryRpcClient
    const bundle = await loadStoryBundle({ client: rpcClient, now: () => new Date() }, versionId)
    if (!bundle.ok) return bundle
    const edition = EditionArtifactSchema.safeParse(bundle.data.version.artifact)
    const production = recordProduction(bundle.data.slot.production)
    if (!edition.success || !production) return failStory('validation_failed', 'edition')
    const words = storyMeasurementWords(edition.data)
    const rows: StoryDictionaryRow[] = []
    for (let start = 0; start < words.length; start += 200) {
      const result = await client.from('shared_dictionary').select('word, v_level').in('word', words.slice(start, start + 200))
      if (result.error || !Array.isArray(result.data)) return failStory('rpc_failed', 'rpc')
      for (const row of result.data) {
        if (typeof row.word !== 'string' || (row.v_level !== null && typeof row.v_level !== 'number')) return failStory('rpc_unexpected_response', 'rpc')
        rows.push({ word: row.word, v_level: row.v_level })
      }
    }
    const report = measureStoryEdition(edition.data, rows, production, `shared_dictionary:${new Date().toISOString()}`)
    return staffRpc('story_admin_store_measurement', { p_version_id: versionId, p_report: report })
  } catch {
    return storyServerError()
  }
}

function recordProduction(production: Record<string, unknown>): { v_level_min: number; v_level_max: number } | null {
  const target = isRecord(production.target) ? production.target : null
  const language = target && isRecord(target.language) ? target.language : null
  if (!language || typeof language.v_level_min !== 'number' || typeof language.v_level_max !== 'number') return null
  return { v_level_min: language.v_level_min, v_level_max: language.v_level_max }
}
