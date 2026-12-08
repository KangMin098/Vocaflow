// apps/web/src/lib/play-factory/__tests__/story-request.test.ts
import { createHash } from 'node:crypto'
import { describe, expect, it, vi } from 'vitest'
vi.mock('server-only', () => ({}))
import { canonicalStoryJson, storyRequestHash, buildStoryProductionRequest, validateStoryProductionRequest } from '../story-request'
import { storyProductionPlan } from '../story-model'
const brief = () => ({ id: 'pip-request', revision: 1, title: '핍의 나눔', vLevel: 0, scenes: Array.from({ length: 4 }, (_, index) => ({ description: `핍이 친구와 함께 컵을 나누는 따뜻한 장면 ${index + 1}`, words: ['cup', 'family'] })) })
describe('canonical picture-story production request', () => {
  it('matches canonical SHA-256 and the existing four-scene plan bytes', () => {
    const request = buildStoryProductionRequest(brief()); const plan = storyProductionPlan(request.brief)
    expect(request.brief_sha256).toBe(createHash('sha256').update(canonicalStoryJson(request.brief)).digest('hex'))
    expect(request.image.prompt).toBe(plan.prompt)
    expect(request.image.prompt_sha256).toBe(createHash('sha256').update(plan.prompt).digest('hex'))
    expect(request.scenes.map(scene => [scene.id, scene.x, scene.y, scene.audioTranscript])).toEqual(Array.from({ length: 4 }, (_, index) => [`pip-request-scene-${index + 1}`, index % 2, Math.floor(index / 2), 'Cup. Family.']))
    expect(request.state).toBe('requested'); expect(request.audio.pronunciationReviewRequired).toBe(true)
  })
  it('allows reordered object keys but preserves meaningful array ordering', () => {
    const request = buildStoryProductionRequest(brief())
    const reversed = Object.fromEntries(Object.entries(request).reverse())
    expect(validateStoryProductionRequest(reversed)).toEqual(request)
    expect(storyRequestHash({ b: 2, a: 1 })).toBe(storyRequestHash({ a: 1, b: 2 }))
    expect(storyRequestHash([1, 2])).not.toBe(storyRequestHash([2, 1]))
  })
  it.each(['extra', 'brief-hash', 'prompt-hash', 'prompt', 'transcript', 'scenes', 'layout', 'audio', 'state', 'next'])('rejects request tampering: %s', failure => {
    const request = buildStoryProductionRequest(brief())
    if (failure === 'extra') Object.assign(request, { approved: true })
    if (failure === 'brief-hash') request.brief_sha256 = '0'.repeat(64)
    if (failure === 'prompt-hash') request.image.prompt_sha256 = '0'.repeat(64)
    if (failure === 'prompt') request.image.prompt += ' Different.'
    if (failure === 'transcript') request.scenes[0].audioTranscript = 'Different.'
    if (failure === 'scenes') request.scenes.reverse()
    if (failure === 'layout') request.layout.columns = 3
    if (failure === 'audio') request.audio.language = 'ko'
    if (failure === 'state') request.state = 'approved'
    if (failure === 'next') request.next = []
    expect(() => validateStoryProductionRequest(request)).toThrow('일치')
  })
  it.each([null, undefined, [], 'request', {}, { brief: { ...brief(), id: '../outside' } }, { brief: { ...brief(), vLevel: 1 } }, { brief: { ...brief(), scenes: [] } }])('rejects invalid request input %#', value => {
    expect(() => validateStoryProductionRequest(value)).toThrow()
  })
  it('does not mutate the supplied brief or trust extra fields inside it', () => {
    const value = brief(); const before = JSON.stringify(value); buildStoryProductionRequest(value)
    expect(JSON.stringify(value)).toBe(before)
    const request = buildStoryProductionRequest(value); Object.assign(request.brief, { approved: true })
    expect(() => validateStoryProductionRequest(request)).toThrow()
    expect(() => canonicalStoryJson(undefined)).toThrow()
  })
})
