// apps/web/src/lib/play-factory/server.ts
import 'server-only'
import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { activityWords } from '@/components/kids/contracts'
import { createAdminClient } from '@/lib/supabase/admin'
import { KIDS_COURSES, KIDS_UNITS } from '@/app/kids/_data/catalog'
import { KIDS_UNIT_QUIZZES } from '@/app/kids/_data/quiz-catalog'
import { validatePlayBundle } from '@/app/kids/_data/bundles'
import { assemblePlayUnit, appendFactoryUnit, factoryAssets, gatePlayWords, parsePlayUnitSpec, validateFactoryReview, PLAY_ART_STYLE, type FactoryManifest, type PlayUnitSpec } from './model'
import { resolvePlayPlatformSources } from './platform-sources'
import { loadFactoryBase } from './admin-catalog'
import { buildStoryProductionRequest } from './story-request'

export interface FactoryDraft { id: string; created_by: string; revision: number; state: 'draft' | 'assembled' | 'reviewed' | 'previewed' | 'published'; spec: PlayUnitSpec; manifest: FactoryManifest | null; manifest_sha256: string | null; review: unknown; preview: unknown; updated_at: string }
// New schema is deliberately ungenerated until its exact SQL has been approved and applied.
interface FactoryDb { from(table: string): { select(columns: string): { order(column: string, options: { ascending: boolean }): { limit(n: number): Promise<{ data: unknown; error: unknown }> }; eq(column: string, value: string): { single(): Promise<{ data: unknown; error: unknown }> }; in(column: string, values: string[]): Promise<{ data: unknown; error: unknown }> } }; rpc(name: string, args: Record<string, unknown>): Promise<{ data: unknown; error: unknown }> }
const db = () => createAdminClient() as unknown as FactoryDb
export function manifestHash(value: unknown): string { return createHash('sha256').update(stableJson(value)).digest('hex') }
export function factorySubjectHash(spec: PlayUnitSpec): string { const { platformReview: _excluded, ...subject } = spec; void _excluded; return manifestHash(subject) }
export function factoryAgeBandApproved(spec: PlayUnitSpec): boolean { const review = spec.platformReview?.ageBand; return review?.ageBand === 'kids' && review.decision === 'approved' && review.subjectHash === factorySubjectHash(spec) }
async function platformGate(spec: PlayUnitSpec) {
  if (!factoryAgeBandApproved(spec)) throw new Error('커리큘럼 연령 적합성 화면에서 현재 명세를 kids로 판정하세요.')
  const sources = spec.sourceRefs?.length ? await resolvePlayPlatformSources(spec.sourceRefs) : []
  const blocked = sources.filter(source => !source.ready)
  if (blocked.length) throw new Error(blocked.map(source => `${source.title}: ${source.issues.join(', ')}`).join(' / '))
  const gates = []
  for (const source of sources) if (source.qualityScope) {
    const r = await db().rpc('run_content_quality_gates', { p_scope: source.qualityScope, p_id: source.ref.id })
    if (r.error || !Array.isArray(r.data) || !r.data.length) throw new Error(`${source.title}: 플랫폼 품질 게이트를 확인하지 못했습니다.`)
    if (r.data.some(row => row.severity === 'critical' && row.verdict !== 'PASS')) throw new Error(`${source.title}: 플랫폼 품질 게이트를 먼저 통과하세요.`)
    gates.push({ ref: source.ref, rows: r.data })
  }
  return { sources, gates }
}
function stableJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(stableJson).join(',')}]`
  if (value && typeof value === 'object') return `{${Object.keys(value).sort().map(k => `${JSON.stringify(k)}:${stableJson((value as Record<string, unknown>)[k])}`).join(',')}}`
  return JSON.stringify(value)
}
export async function listFactoryDrafts(): Promise<FactoryDraft[]> {
  const r = await db().from('play_factory_drafts').select('*').order('updated_at', { ascending: false }).limit(50)
  if (r.error || !Array.isArray(r.data)) throw new Error('콘텐츠 공장 DB를 읽지 못했습니다. 승인된 마이그레이션 적용 여부를 확인하세요.')
  return r.data as FactoryDraft[]
}
export async function getFactoryDraft(id: string): Promise<FactoryDraft> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) throw new Error('올바른 초안 ID가 필요합니다.')
  const r = await db().from('play_factory_drafts').select('*').eq('id', id).single()
  if (r.error || !r.data) throw new Error('초안을 읽지 못했습니다.')
  return r.data as FactoryDraft
}
async function safeGate(spec: Pick<PlayUnitSpec, 'words'>) {
  const client = db()
  // The core view is V0 gated below; kid_safe remains a separate dictionary decision.
  const [core, safe] = await Promise.all([client.from('dictionary_kid_core').select('word,kid_v_level').in('word', spec.words), client.from('shared_dictionary').select('word,kid_safe').in('word', spec.words)])
  if (core.error || safe.error || !Array.isArray(core.data) || !Array.isArray(safe.data)) throw new Error('낱말 관문을 읽지 못했습니다.')
  gatePlayWords(spec, new Set((core.data as { word: string; kid_v_level: number }[]).filter(r => r.kid_v_level === 0).map(r => r.word)), new Set((safe.data as { word: string; kid_safe: boolean }[]).filter(r => r.kid_safe === true).map(r => r.word)))
}
/** Every hash is computed from actual bytes; a requested/generated flag never substitutes for a file. */
export async function inspectFactoryMedia(manifest: FactoryManifest) {
  const publicRoot = path.resolve(process.cwd(), 'public')
  return Promise.all(factoryAssets(manifest).map(async asset => {
    if (!/^\/kids\/media\/[a-zA-Z0-9/_-]+\.(wav|mp3|m4a|webp|png|svg|mp4)$/.test(asset)) throw new Error('허용되지 않은 미디어 경로입니다.')
    const file = path.resolve(publicRoot, `.${asset}`)
    if (!file.startsWith(`${publicRoot}${path.sep}`)) throw new Error('미디어 경로가 공개 자산 밖입니다.')
    let bytes: Buffer
    try { bytes = await readFile(file) } catch { throw new Error(`미디어가 준비되지 않았습니다: ${asset}`) }
    if (!bytes.length) throw new Error(`빈 미디어입니다: ${asset}`)
    const source = asset.includes('/sun-moon/') ? 'scripts/kids/sun-moon/media.json' : asset.includes('/curriculum/') ? 'scripts/kids/curriculum/media.json' : asset.includes('/expansion/') ? `scripts/kids/expansion/${/\.(wav|mp3|m4a)$/.test(asset) ? 'media.json' : 'illustrations.json'}` : null
    const sha256 = createHash('sha256').update(bytes).digest('hex')
    // 원문 그림책 자산: 어댑터 기록(scripts/kids/book-adaptations/<slug>.json)의 SHA-256 과 실제 바이트가 같아야 한다.
    const book = /^\/kids\/media\/books\/([a-z0-9-]{3,60})\//.exec(asset)
    if (book) {
      const record = `scripts/kids/book-adaptations/${book[1]}.json`
      let recorded: unknown
      try { recorded = (JSON.parse(await readFile(path.resolve(process.cwd(), '../..', record), 'utf8')) as { assets?: Record<string, string> }).assets?.[asset] } catch { throw new Error(`책 어댑터 기록이 없습니다: ${record}`) }
      if (recorded !== sha256) throw new Error(`책 자산이 어댑터 기록과 다릅니다: ${asset}`)
      return { path: asset, sha256, provenance: 'reviewed_existing_asset', source: record }
    }
    if (!source) throw new Error(`미디어 원천·생성 기록을 먼저 등록하세요: ${asset}`)
    return { path: asset, sha256, provenance: 'reviewed_existing_asset', source }
  }))
}
export function generationRequests(spec: PlayUnitSpec) {
  return spec.words.map(word => {
    const prompt = `${PLAY_ART_STYLE} One clear picture for the English word: ${word}. No writing.`
    return { word, state: 'requested', image: { pipeline: 'codex_image_generation', reference: '/kids/pip-guide.png', prompt, prompt_sha256: createHash('sha256').update(prompt).digest('hex') }, audio: { pipeline: 'prerecorded_tts', transcript: word, pronunciationReviewRequired: true } }
  })
}
export async function prepareFactoryMediaRequests(input: unknown) {
  const spec = parsePlayUnitSpec(input)
  await safeGate(spec)
  return generationRequests(spec)
}
/** Read-only handoff: no queue claim, file generation, review or publication. */
export async function prepareStoryProductionRequest(input: unknown) {
  const request = buildStoryProductionRequest(input), brief = request.brief
  await safeGate({ words: [...new Set(brief.scenes.flatMap(scene => scene.words))] })
  return request
}
async function call(name: string, args: Record<string, unknown>) {
  const result = await db().rpc(name, args)
  if (result.error || !result.data) throw new Error('저장하지 못했습니다. 권한·초안 개정·DB 준비 상태를 확인한 뒤 다시 시도하세요.')
  return result.data
}
export async function factoryAction(actor: string, input: Record<string, unknown>) {
  const action = input.action
  if (action === 'save' || action === 'assemble') {
    const spec = parsePlayUnitSpec(input.spec)
    // Judgments may only come from the guarded platform action, never pasted spec JSON.
    delete spec.platformReview
    if (typeof input.id === 'string') {
      const old = await getFactoryDraft(input.id)
      if (old.revision !== input.revision) throw new Error('초안 개정이 바뀌었습니다.')
      if (factorySubjectHash(old.spec) === factorySubjectHash(spec) && old.spec.platformReview) spec.platformReview = old.spec.platformReview
    }
    await safeGate(spec)
    let manifest: FactoryManifest | null = null
    if (action === 'assemble') {
      await platformGate(spec)
      const addition = assemblePlayUnit(spec, { units: KIDS_UNITS, courses: KIDS_COURSES, quizzes: KIDS_UNIT_QUIZZES })
      const base: FactoryManifest = await loadFactoryBase() ?? { schemaVersion: 1, id: 'play-legacy', revision: '1', units: [...KIDS_UNITS], courses: [...KIDS_COURSES], quizzes: [...KIDS_UNIT_QUIZZES], islands: [{ id: 'sound-island', title: '소리 섬', vLevel: 0, levels: [{ id: 'sound-level-1', title: '첫 소리', order: 1, vLevel: 0, unitIds: KIDS_UNITS.map(u => u.id) }] }] }
      manifest = validatePlayBundle(appendFactoryUnit(base, addition))
    }
    if (manifest) { await safeGate({ ...spec, words: [...new Set([...manifest.units.flatMap(u => [...u.wordIds]), ...manifest.courses.flatMap(c => c.activities.flatMap(activityWords).map(w => w.word)), ...manifest.quizzes.flatMap(q => q.questions.flatMap(item => item.choices.map(w => w.word)))])] }); await inspectFactoryMedia(manifest) }
    return call('play_factory_save', { p_id: input.id ?? null, p_expected_revision: input.revision ?? 0, p_actor: actor, p_spec: spec, p_manifest: manifest, p_hash: manifest ? manifestHash(manifest) : null })
  }
  if (typeof input.id !== 'string' || !Number.isInteger(input.revision)) throw new Error('초안과 개정 번호가 필요합니다.')
  const draft = await getFactoryDraft(input.id)
  if (draft.revision !== input.revision) throw new Error('현재 개정을 다시 여세요.')
  const common = { p_id: draft.id, p_expected_revision: draft.revision, p_actor: actor }
  if (action === 'age_band') {
    if (!draft.created_by || draft.created_by === actor) throw new Error('제작자와 다른 인증된 AI 검수 계정에서 적합성을 판정하세요.')
    if (!['approved', 'rejected'].includes(String(input.decision)) || typeof input.notes !== 'string' || input.notes.trim().length < 20 || input.notes.length > 5000) throw new Error('판정과 20자 이상의 적합성 근거가 필요합니다.')
    const spec: PlayUnitSpec = { ...draft.spec, platformReview: { ...draft.spec.platformReview, ageBand: { ageBand: 'kids', decision: input.decision as 'approved' | 'rejected', subjectHash: factorySubjectHash(draft.spec), reviewerId: actor, sourceRevision: draft.revision, notes: input.notes.trim() } } }
    return call('play_factory_save', { ...common, p_spec: spec, p_manifest: draft.manifest, p_hash: draft.manifest_sha256 })
  }
  if (draft.revision !== input.revision || !draft.manifest || !draft.manifest_sha256 || manifestHash(draft.manifest) !== draft.manifest_sha256) throw new Error('현재 개정의 조립된 초안을 다시 여세요.')
  await safeGate({ ...draft.spec, words: [...new Set(draft.manifest.units.flatMap(u => [...u.wordIds]))] })
  const media = await inspectFactoryMedia(draft.manifest)
  if (action === 'judge') {
    if (!draft.created_by || draft.created_by === actor) throw new Error('제작자와 다른 인증된 AI 검수 계정에서 판정하세요.')
    if (!['codex', 'claude'].includes(String(input.model))) throw new Error('실제 검수한 AI 에이전트를 선택하세요.')
    if (typeof input.notes !== 'string' || input.notes.trim().length < 20 || input.notes.length > 5000) throw new Error('20자 이상의 실제 검수 근거가 필요합니다.')
    const checks = input.checks as Record<string, unknown> | null
    if (!checks || ['word_picture','audio','unique_answers','child_safety','character_style'].some(key => typeof checks[key] !== 'boolean')) throw new Error('다섯 검수 항목의 판정이 필요합니다.')
    if (Object.values(checks).some(value => value === false)) {
      const spec: PlayUnitSpec = { ...draft.spec, platformReview: { ...draft.spec.platformReview, quality: { decision: 'rejected', model: input.model as 'codex' | 'claude', subjectHash: factorySubjectHash(draft.spec), notes: input.notes.trim(), reviewerId: actor, sourceRevision: draft.revision } } }
      return call('play_factory_save', { ...common, p_spec: spec, p_manifest: draft.manifest, p_hash: draft.manifest_sha256 })
    }
    const platform = await platformGate(draft.spec)
    const review = validateFactoryReview({ kind: 'ai_review', model: input.model, manifest_sha256: draft.manifest_sha256, checks: input.checks, notes: input.notes }, draft.manifest_sha256)
    return call('play_factory_review', { ...common, p_review: { ...review, verdict: 'approved', media, platform, subjectHash: factorySubjectHash(draft.spec), reviewerId: actor, sourceRevision: draft.revision } })
  }
  if (action === 'publish') {
    validateFactoryReview(draft.review, draft.manifest_sha256)
    const preview = draft.preview as { manifest_sha256?: string; landscape?: boolean; portrait?: boolean } | null
    if (preview?.manifest_sha256 !== draft.manifest_sha256 || !preview.landscape || !preview.portrait) throw new Error('현재 개정의 iPad 가로·세로 5일·퀴즈 미리보기 완료가 필요합니다.')
    const reviewedMedia = (draft.review as { media?: unknown }).media
    if (manifestHash(media) !== manifestHash(reviewedMedia)) throw new Error('검수 후 미디어 파일이 바뀌었습니다. 다시 검수하세요.')
    await platformGate(draft.spec)
    if ((draft.review as { subjectHash?: string }).subjectHash !== factorySubjectHash(draft.spec)) throw new Error('품질 판정 뒤 명세나 연결 자료가 바뀌었습니다.')
    return call('play_factory_publish', common)
  }
  throw new Error('지원하지 않는 콘텐츠 공장 동작입니다.')
}
export interface PlayQualityGateRow { pipeline: 'play'; invariant: string; severity: 'critical'; fail_count: number; verdict: 'PASS' | 'FAIL'; detail: { draftId: string; message: string } }
export async function runPlayQualityGates(id?: string): Promise<PlayQualityGateRow[]> {
  const drafts = id ? [await getFactoryDraft(id)] : (await listFactoryDrafts()).filter(draft => draft.state !== 'published')
  const rows: PlayQualityGateRow[] = []
  for (const draft of drafts) {
    const check = async (invariant: string, run: () => Promise<unknown>) => {
      try { await run(); rows.push({ pipeline: 'play', invariant, severity: 'critical', fail_count: 0, verdict: 'PASS', detail: { draftId: draft.id, message: draft.spec.title } }) }
      catch (error) { rows.push({ pipeline: 'play', invariant, severity: 'critical', fail_count: 1, verdict: 'FAIL', detail: { draftId: draft.id, message: error instanceof Error ? error.message : '확인 실패' } }) }
    }
    await check('play.dictionary_core_safe', () => safeGate(draft.spec))
    await check('play.platform_sources_age_quality', () => platformGate(draft.spec))
    await check('play.bundle_media', async () => { if (!draft.manifest || manifestHash(draft.manifest) !== draft.manifest_sha256) throw new Error('현재 명세의 5일 코스를 조립하세요.'); validatePlayBundle(draft.manifest); await inspectFactoryMedia(draft.manifest) })
  }
  return rows
}
export async function recordFactoryPreview(actor: string, id: string, revision: number, hash: string, orientation: 'portrait' | 'landscape') {
  const draft = await getFactoryDraft(id)
  if (draft.revision !== revision || draft.manifest_sha256 !== hash) throw new Error('초안이 바뀌었습니다. 미리보기를 다시 시작하세요.')
  validateFactoryReview(draft.review, hash)
  const old = draft.preview as Record<string, unknown> | null
  return call('play_factory_preview', { p_id: id, p_expected_revision: revision, p_actor: actor, p_preview: { ...(old?.manifest_sha256 === hash ? old : {}), manifest_sha256: hash, [orientation]: true, kind: 'ipad_webkit_full_course_quiz', courses: 5, quiz: true } })
}
