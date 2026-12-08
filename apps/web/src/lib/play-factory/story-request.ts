// apps/web/src/lib/play-factory/story-request.ts
import 'server-only'
import { createHash } from 'node:crypto'
import { parsePlayStoryBrief, storyProductionPlan } from './story-model'

export function canonicalStoryJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonicalStoryJson).join(',')}]`
  if (value && typeof value === 'object') return `{${Object.keys(value).sort().map(key => `${JSON.stringify(key)}:${canonicalStoryJson((value as Record<string, unknown>)[key])}`).join(',')}}`
  const serialized = JSON.stringify(value)
  if (serialized === undefined) throw new Error('JSON 제작 자료가 필요합니다.')
  return serialized
}
export function storyRequestHash(value: unknown): string { return createHash('sha256').update(canonicalStoryJson(value)).digest('hex') }
/** Deterministic request; live word validation belongs to the guarded server entry. */
export function buildStoryProductionRequest(input: unknown) {
  const brief = parsePlayStoryBrief(input), plan = storyProductionPlan(brief)
  return {
    schemaVersion: 1, kind: 'play_picture_story_request', state: 'requested',
    brief, brief_sha256: storyRequestHash(brief), layout: { columns: 2, rows: 2, atlasAspectRatio: '2:1' },
    scenes: plan.scenes.map(scene => ({ ...scene, audioTranscript: scene.caption })),
    image: { pipeline: 'codex_image_generation', reference: '/kids/pip-guide.png', prompt: plan.prompt, prompt_sha256: createHash('sha256').update(plan.prompt).digest('hex') },
    audio: { pipeline: 'prerecorded_tts', language: 'en', pronunciationReviewRequired: true },
    next: ['generate_actual_assets', 'independent_content_review', 'ipad_preview', 'revision_publication_and_binding'],
  }
}
export type StoryProductionRequest = ReturnType<typeof buildStoryProductionRequest>
/** Never trust hashes, transcripts or a changed prompt from an uploaded JSON file. */
export function validateStoryProductionRequest(value: unknown): StoryProductionRequest {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('제작 요청 파일이 필요합니다.')
  const canonical = buildStoryProductionRequest((value as Record<string, unknown>).brief)
  if (canonicalStoryJson(value) !== canonicalStoryJson(canonical)) throw new Error('제작 요청의 명세·프롬프트·대본·해시가 일치하지 않습니다. 요청을 다시 만드세요.')
  return canonical
}
