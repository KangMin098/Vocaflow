// packages/library-pipeline/src/story/source-reader.test.ts
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { validateEdition, validatePolicy, validateSnapshot } from './validate'

const fixture = (name: string) => JSON.parse(readFileSync(new URL(`./fixtures/${name}`, import.meta.url), 'utf8'))
function prepared() {
  const snapshot = fixture('gull-rock.snapshot.json')
  snapshot.synthetic = false
  snapshot.edition.source_kind = 'external_file'
  snapshot.edition.revision = 'a'.repeat(64)
  snapshot.rights.forEach((r: { status: string }) => { r.status = 'claimed_by_source' })
  const source = validateSnapshot(snapshot, new Date('2030-01-01')).value!
  const policy = fixture('gull-rock.policy.json')
  policy.sensitive_content = []
  policy.production = [{ ...policy.production[0], kind: 'source_reader', transformation: 'source_preservation', coverage: 'excerpt', activities: [] }]
  policy.source_captions = { format: 'ebu_stl', fps: 25, raw_sha256: snapshot.edition.revision, attribution: 'Exact source file attribution and original 25fps clock; no other master alignment claimed.', cues: source.paragraphs.map((p, i) => ({ cue: i + 1, paragraph: p.index, timecode_in: `00:00:${String(i * 2).padStart(2, '0')}:00`, timecode_out: `00:00:${String(i * 2 + 1).padStart(2, '0')}:24` })) }
  const pol = validatePolicy(policy, source)
  expect(pol.errors).toEqual([])
  const base = fixture('gull-rock.story-b1.edition.out.json')
  const item = pol.value!.items.get('story-b1')!
  const edition = { ...base, kind: 'source_reader', produced_by: { agent: 'test', session_id: 'source-producer', provenance: 'ai_generated' }, binding: { source_sha256: source.sha256, source_identity_sha256: source.identity_sha256, policy_sha256: pol.value!.policy_sha256, target_sha256: item.target_sha256 }, units: source.paragraphs.map(p => ({ unit_id: `u${p.index + 1}`, order: p.index + 1, title: null, text: source.text.slice(p.start, p.end), source_anchors: [{ source_sha256: source.sha256, paragraph: p.index, start: p.start, end: p.end, quote: source.text.slice(p.start, p.end) }], preserves: [] })), change_log: [], activities: [], assets: [] as unknown[] }
  return { source, policy, edition, ctx: { source, policy: pol.value!, edition_key: 'story-b1', task_id: base.task_id } }
}

describe('unchanged source captions', () => {
  it('accepts a source-preserving edition and rejects changed, omitted or reordered source', () => {
    const { edition, ctx } = prepared()
    expect(validateEdition(edition, ctx).ok).toBe(true)
    const altered = structuredClone(edition)
    altered.units[0]!.text += ' Invented.'
    expect(validateEdition(altered, ctx).errors.map(e => e.code)).toContain('source_reader_text_changed')
    const omitted = structuredClone(edition)
    omitted.units.splice(1, 1)
    expect(validateEdition(omitted, ctx).errors.map(e => e.code)).toContain('source_reader_text_changed')
    const repeated = structuredClone(edition)
    repeated.units[1]!.source_anchors = repeated.units[0]!.source_anchors
    expect(validateEdition(repeated, ctx).errors.map(e => e.code)).toContain('source_reader_text_changed')
  })
  it('binds the clock to the original file revision and rejects missing cues and invalid 25fps frames', () => {
    const { policy, source } = prepared()
    policy.source_captions.raw_sha256 = 'b'.repeat(64)
    expect(validatePolicy(policy, source).errors.map(e => e.code)).toContain('caption_revision_mismatch')
    policy.source_captions.cues.pop()
    expect(validatePolicy(policy, source).errors.map(e => e.code)).toContain('caption_coverage_gap')
    policy.source_captions.cues[0].timecode_out = '00:00:01:25'
    expect(validatePolicy(policy, source).ok).toBe(false)
  })
  it('requires hash-addressed local image delivery, alt and a position inside the unit', () => {
    const { edition, ctx } = prepared()
    const image = { asset_id: 'a1', kind: 'illustration', origin: 'newly_produced', unit_ids: ['u1'], rights_status: 'confirmed', rights_evidence_ref: 'reviewed-file', alignment: 'verified', illustration: { url: `/reading-illustrations/${'a'.repeat(64)}.webp`, sha256: 'a'.repeat(64), alt_ko: '해안 위의 바위', width: 1536, height: 1024, role: 'scene', after_paragraph: 0, character_ids: [], stage: 'environment' } }
    edition.assets = [image]
    expect(validateEdition(edition, ctx).ok).toBe(true)
    image.illustration.after_paragraph = 1
    expect(validateEdition(edition, ctx).errors.map(e => e.code)).toContain('asset_position_invalid')
    image.illustration.after_paragraph = 0
    image.illustration.url = 'javascript:alert(1)'
    expect(validateEdition(edition, ctx).ok).toBe(false)
  })
})
