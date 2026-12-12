// apps/web/src/lib/play-factory/__tests__/server.test.ts
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createHash } from 'node:crypto'
const mocks = vi.hoisted(() => ({ rpc: vi.fn(), from: vi.fn(), read: vi.fn(), sources: vi.fn() }))
vi.mock('server-only', () => ({}))
vi.mock('@/lib/supabase/admin', () => ({ createAdminClient: () => ({ rpc: mocks.rpc, from: mocks.from }) }))
vi.mock('node:fs/promises', () => ({ readFile: mocks.read }))
vi.mock('../platform-sources', () => ({ resolvePlayPlatformSources: mocks.sources }))
import { factoryAction, factorySubjectHash, factoryAgeBandApproved, generationRequests, prepareFactoryMediaRequests, prepareStoryProductionRequest, inspectFactoryMedia, manifestHash, recordFactoryPreview } from '../server'
import { storyBriefFromExisting } from '../story-model'
import { PLAY_SNACK_STORY } from '@/lib/play-content/stories'
import { assemblePlayUnit } from '../model'
import { KIDS_UNITS, KIDS_COURSES } from '@/app/kids/_data/catalog'
import { KIDS_UNIT_QUIZZES } from '@/app/kids/_data/quiz-catalog'
const spec = { id: 'sky-review', title: '다시 만난 하늘', islandId: 'sound-island', levelId: 'sound-level-1', levelOrder: 1, vLevel: 0 as const, sourceUnitId: 'sky-things', words: [...KIDS_UNITS[0].wordIds] }
const manifest = assemblePlayUnit(spec, { units: KIDS_UNITS, courses: KIDS_COURSES, quizzes: KIDS_UNIT_QUIZZES })
describe('Play factory server gates', () => {
  beforeEach(() => { vi.clearAllMocks(); mocks.read.mockResolvedValue(Buffer.from('actual file bytes')); mocks.rpc.mockResolvedValue({ data: { id: 'saved' }, error: null }); mocks.from.mockImplementation((table: string) => ({ select: () => ({ in: () => Promise.resolve({ data: spec.words.map(word => ({ word, kid_safe: table === 'shared_dictionary', kid_v_level: 0 })), error: null }) }) })) })
  it('hashes object keys canonically and keeps array order meaningful', () => { expect(manifestHash({ b: 2, a: 1 })).toBe(manifestHash({ a: 1, b: 2 })); expect(manifestHash([1, 2])).not.toBe(manifestHash([2, 1])) })
  it('records generation requests as requested, not generated media', () => { const requests = generationRequests(spec); expect(requests).toHaveLength(10); expect(requests.every(r => r.state === 'requested' && r.image.prompt_sha256.length === 64)).toBe(true); expect(requests[0].audio.pronunciationReviewRequired).toBe(true) })
  it('requires the live word gate before emitting generation requests', async () => { expect(await prepareFactoryMediaRequests(spec)).toHaveLength(10); mocks.from.mockImplementation(() => ({ select: () => ({ in: () => Promise.resolve({ data: [], error: null }) }) })); await expect(prepareFactoryMediaRequests(spec)).rejects.toThrow('kid_safe'); expect(mocks.rpc).not.toHaveBeenCalled() })
  function storyGate(change: (table: string, words: string[]) => { data: unknown; error: unknown } = (table, words) => ({ data: words.map(word => ({ word, kid_v_level: 0, kid_safe: table === 'shared_dictionary' })), error: null })) {
    mocks.from.mockImplementation((table: string) => ({ select: () => ({ in: (_column: string, words: string[]) => Promise.resolve(change(table, words)) }) }))
  }
  it('prepares a read-only story request with live safe-word checks and independently computed SHA-256', async () => {
    storyGate()
    const input = storyBriefFromExisting(PLAY_SNACK_STORY)
    const before = JSON.stringify(input)
    const result = await prepareStoryProductionRequest(input)
    expect(result).toMatchObject({ schemaVersion: 1, kind: 'play_picture_story_request', state: 'requested', layout: { columns: 2, rows: 2, atlasAspectRatio: '2:1' }, image: { pipeline: 'codex_image_generation', reference: '/kids/pip-guide.png' }, audio: { language: 'en', pronunciationReviewRequired: true } })
    expect(result.image.prompt_sha256).toBe(createHash('sha256').update(result.image.prompt).digest('hex'))
    const orderedBrief = { id: input.id, revision: input.revision, scenes: input.scenes.map(scene => ({ description: scene.description, words: scene.words })), title: input.title, vLevel: 0 }
    expect(result.brief_sha256).toBe(createHash('sha256').update(JSON.stringify(orderedBrief)).digest('hex'))
    expect(result.scenes.map(scene => scene.audioTranscript)).toEqual(['Bread. Cup.', 'Milk. Cup.', 'Bread. Family.', 'Happy. Family.'])
    expect(result.next).toContain('independent_content_review')
    expect(mocks.from.mock.calls.map(call => call[0])).toEqual(['dictionary_kid_core', 'shared_dictionary'])
    expect(mocks.rpc).not.toHaveBeenCalled()
    expect(mocks.read).not.toHaveBeenCalled()
    expect(JSON.stringify(input)).toBe(before)
  })
  it.each(['missing', 'unsafe', 'not-v0', 'core-error', 'safe-error', 'invalid-data'])('blocks story requests for a failed live word gate: %s', async failure => {
    storyGate((table, words) => ({
      data: failure === 'invalid-data' ? null : words.filter((_, index) => failure !== 'missing' || index !== 0).map(word => ({ word, kid_v_level: failure === 'not-v0' ? 1 : 0, kid_safe: failure !== 'unsafe' })),
      error: (failure === 'core-error' && table === 'dictionary_kid_core') || (failure === 'safe-error' && table === 'shared_dictionary') ? { message: 'query failed' } : null,
    }))
    await expect(prepareStoryProductionRequest(storyBriefFromExisting(PLAY_SNACK_STORY))).rejects.toThrow()
    expect(mocks.rpc).not.toHaveBeenCalled()
    expect(mocks.read).not.toHaveBeenCalled()
  })
  it('rejects malformed story input before querying the dictionary or writing files', async () => {
    await expect(prepareStoryProductionRequest({ ...storyBriefFromExisting(PLAY_SNACK_STORY), vLevel: 1 })).rejects.toThrow()
    expect(mocks.from).not.toHaveBeenCalled()
    expect(mocks.rpc).not.toHaveBeenCalled()
    expect(mocks.read).not.toHaveBeenCalled()
  })
  it('reads actual asset bytes before claiming a reusable file hash', async () => { const media = await inspectFactoryMedia(manifest); expect(media.length).toBeGreaterThan(10); expect(media.every(m => m.sha256.length === 64 && m.provenance === 'reviewed_existing_asset')).toBe(true); expect(mocks.read).toHaveBeenCalledTimes(media.length) })
  it('fails closed on missing or empty files', async () => { mocks.read.mockRejectedValue(new Error('ENOENT')); await expect(inspectFactoryMedia(manifest)).rejects.toThrow('준비'); mocks.read.mockResolvedValue(Buffer.alloc(0)); await expect(inspectFactoryMedia(manifest)).rejects.toThrow('빈 미디어') })
  it('does not label an unregistered local image as reviewed or generated', async () => { const changed = structuredClone(manifest); changed.courses[0].welcomeAudio = '/kids/media/unregistered/welcome.wav'; await expect(inspectFactoryMedia(changed)).rejects.toThrow('생성 기록') })
  it('binds book media to the adapter record hash', async () => {
    const changed = structuredClone(manifest); changed.courses[0].welcomeAudio = '/kids/media/books/the-race-b0cfe86a/page-01.wav'
    const bytes = Buffer.from('page audio'); const sha = createHash('sha256').update(bytes).digest('hex')
    const record = (hash: string) => Buffer.from(JSON.stringify({ assets: { '/kids/media/books/the-race-b0cfe86a/page-01.wav': hash } }))
    mocks.read.mockImplementation(async (file: string) => String(file).endsWith('the-race-b0cfe86a.json') ? record(sha) : bytes)
    expect((await inspectFactoryMedia(changed)).find(m => m.path.includes('/books/'))).toMatchObject({ sha256: sha, source: 'scripts/kids/book-adaptations/the-race-b0cfe86a.json' })
    mocks.read.mockImplementation(async (file: string) => String(file).endsWith('the-race-b0cfe86a.json') ? record('0'.repeat(64)) : bytes)
    await expect(inspectFactoryMedia(changed)).rejects.toThrow('어댑터 기록과 다릅니다')
  })
  it('saves only server-checked specs and passes actor and CAS revision to RPC', async () => { await factoryAction('actor', { action: 'save', spec }); expect(mocks.rpc).toHaveBeenCalledWith('play_factory_save', expect.objectContaining({ p_actor: 'actor', p_expected_revision: 0, p_manifest: null, p_hash: null })) })
  it('blocks unsafe words and does not invoke the write RPC', async () => { mocks.from.mockImplementation(() => ({ select: () => ({ in: () => Promise.resolve({ data: [], error: null }) }) })); await expect(factoryAction('actor', { action: 'save', spec })).rejects.toThrow('kid_safe'); expect(mocks.rpc).not.toHaveBeenCalled() })
  it('does not turn DB errors into a successful draft save', async () => { mocks.rpc.mockResolvedValue({ data: null, error: { code: '42883' } }); await expect(factoryAction('actor', { action: 'save', spec })).rejects.toThrow('저장하지') })
  it('blocks publish without an exact current draft revision', async () => { mocks.from.mockImplementation(() => ({ select: () => ({ eq: () => ({ single: async () => ({ data: { revision: 2, manifest, manifest_sha256: manifestHash(manifest) }, error: null }) }) }) })); await expect(factoryAction('actor', { action: 'publish', id: '00000000-0000-0000-0000-000000000000', revision: 1 })).rejects.toThrow('현재 개정'); expect(mocks.rpc).not.toHaveBeenCalled() })
  function withDraft(changes: Record<string, unknown> = {}) {
    const hash = manifestHash(manifest)
    const approvedSpec = { ...spec, platformReview: { ageBand: { decision: 'approved' as const, ageBand: 'kids' as const, subjectHash: factorySubjectHash(spec), notes: 'Actual original source media inspected for child suitability.', reviewerId: 'reviewer', sourceRevision: 1 } } }
    const draft = { id: '00000000-0000-0000-0000-000000000000', created_by: 'producer', revision: 2, spec: approvedSpec, manifest, manifest_sha256: hash, review: { kind: 'ai_review', model: 'agent-reviewer', subjectHash: factorySubjectHash(approvedSpec), manifest_sha256: hash, checks: { word_picture: true, audio: true, unique_answers: true, child_safety: true, character_style: true }, notes: 'Reviewed source voice transcripts and original artwork.' }, preview: { manifest_sha256: hash, landscape: true, portrait: true }, ...changes }
    mocks.from.mockImplementation((table: string) => ({ select: () => ({ eq: () => ({ single: async () => ({ data: draft, error: null }) }), in: () => Promise.resolve({ data: spec.words.map(word => ({ word, kid_safe: table === 'shared_dictionary', kid_v_level: 0 })), error: null }) }) }))
    return draft
  }
  it('does not trust pasted age approvals on a new specification', async () => {
    const draft = withDraft()
    await factoryAction('actor', { action: 'save', spec: draft.spec })
    expect(mocks.rpc.mock.calls[0][1].p_spec.platformReview).toBeUndefined()
  })
  it('binds age review to semantic input while excluding judgment metadata', () => {
    const draft = withDraft()
    expect(factoryAgeBandApproved(draft.spec)).toBe(true)
    expect(factorySubjectHash(draft.spec)).toBe(factorySubjectHash(spec))
    expect(factoryAgeBandApproved({ ...draft.spec, title: 'changed' })).toBe(false)
  })
  it('records an age decision with server actor and hash, ignoring forged fields', async () => {
    const draft = withDraft()
    await factoryAction('actor', { action: 'age_band', id: draft.id, revision: 2, decision: 'rejected', notes: 'The current source picture needs clearer child-safe composition.', reviewerId: 'forged', subjectHash: 'forged' })
    expect(mocks.rpc.mock.calls[0][1].p_spec.platformReview.ageBand).toMatchObject({ decision: 'rejected', reviewerId: 'actor', sourceRevision: 2, subjectHash: factorySubjectHash(draft.spec) })
  })
  it('stores failed AI judgment durably without manufacturing a passing review', async () => {
    const draft = withDraft()
    await factoryAction('actor', { action: 'judge', id: draft.id, revision: 2, model: 'codex', notes: 'Actual audio inspection found an incorrect spoken target.', checks: { ...draft.review.checks, audio: false } })
    expect(mocks.rpc).toHaveBeenCalledWith('play_factory_save', expect.objectContaining({ p_spec: expect.objectContaining({ platformReview: expect.objectContaining({ quality: expect.objectContaining({ decision: 'rejected', reviewerId: 'actor' }) }) }) }))
  })
  it('rejects creator self-review for both age suitability and AI content review', async () => {
    const draft = withDraft()
    for (const action of ['judge', 'age_band']) await expect(factoryAction('producer', { action, id: draft.id, revision: 2 })).rejects.toThrow('제작자와 다른')
    expect(mocks.rpc).not.toHaveBeenCalled()
  })
  it('rechecks withdrawal of linked platform sources at publication', async () => {
    const linked = { ...spec, sourceRefs: [{ kind: 'word_set' as const, id: 'source' }] }
    const draft = withDraft({ spec: { ...linked, platformReview: { ageBand: { decision: 'approved', ageBand: 'kids', subjectHash: factorySubjectHash(linked) } } } })
    Object.assign(draft.review, { media: await inspectFactoryMedia(manifest), subjectHash: factorySubjectHash(linked) })
    mocks.sources.mockResolvedValue([{ title: 'Withdrawn set', ready: false, issues: ['not published'] }])
    await expect(factoryAction('actor', { action: 'publish', id: draft.id, revision: 2 })).rejects.toThrow('not published')
    expect(mocks.rpc).not.toHaveBeenCalled()
  })
  it('cannot publish with missing or stale AI review', async () => {
    const draft = withDraft({ review: null })
    await expect(factoryAction('actor', { action: 'publish', id: draft.id, revision: 2 })).rejects.toThrow('AI 검수')
    expect(mocks.rpc).not.toHaveBeenCalled()
  })
  it('cannot publish without both preview orientations of the same manifest', async () => {
    const draft = withDraft({ preview: { manifest_sha256: manifestHash(manifest), landscape: true } })
    await expect(factoryAction('actor', { action: 'publish', id: draft.id, revision: 2 })).rejects.toThrow('가로·세로')
    expect(mocks.rpc).not.toHaveBeenCalled()
  })
  it('rejects changed bytes after review even when URL and manifest hash did not change', async () => {
    const draft = withDraft()
    Object.assign(draft.review, { media: [{ path: '/kids/media/old.wav', sha256: 'old' }] })
    await expect(factoryAction('actor', { action: 'publish', id: draft.id, revision: 2 })).rejects.toThrow('파일이 바뀌')
    expect(mocks.rpc).not.toHaveBeenCalled()
  })
  it('publishes only server-rechecked current review, files and two-direction preview', async () => {
    const draft = withDraft()
    Object.assign(draft.review, { media: await inspectFactoryMedia(manifest) })
    await factoryAction('actor', { action: 'publish', id: draft.id, revision: 2 })
    expect(mocks.rpc).toHaveBeenCalledWith('play_factory_publish', { p_actor: 'actor', p_id: draft.id, p_expected_revision: 2 })
  })
  it('preserves the first completed direction while adding the second for the same hash', async () => {
    const hash = manifestHash(manifest)
    const draft = withDraft({ preview: { manifest_sha256: hash, landscape: true } })
    await recordFactoryPreview('actor', draft.id, 2, hash, 'portrait')
    expect(mocks.rpc).toHaveBeenCalledWith('play_factory_preview', expect.objectContaining({ p_preview: expect.objectContaining({ landscape: true, portrait: true, manifest_sha256: hash }) }))
  })
  it('does not reuse an old hash orientation after reassembly', async () => {
    const hash = manifestHash(manifest)
    const draft = withDraft({ preview: { manifest_sha256: 'old', landscape: true } })
    await recordFactoryPreview('actor', draft.id, 2, hash, 'portrait')
    const preview = mocks.rpc.mock.calls[0][1].p_preview
    expect(preview.portrait).toBe(true); expect(preview.landscape).toBeUndefined()
  })
})
