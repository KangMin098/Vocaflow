// packages/library-pipeline/src/story/classic-rewrite.test.ts
import { describe, expect, it } from 'vitest'

import { buildClassicRewrite, type ClassicRewriteInput } from './classic-rewrite'
import { decideEdition } from './plan'
import { validateEdition, validatePolicy, validateSnapshot } from './validate'

function input(): ClassicRewriteInput {
  return {
    book: {
      bookId: 'd79e10ed-49e3-41c2-9323-559372cf80cf', source: 'manual', sourceId: 'test-only',
      title: 'The Kite', author: null, revision: 'r1', sourceUrl: null, originalLanguage: 'en', translator: null,
      paragraphs: ['  A kite soared above Rene\u0301.  ', '🪁 It came loose.\r\nHe ran.', 'The string caught in an apple tree.'],
    },
    title: 'The Lost Kite', hook: 'How high can a kite fly?', staffId: 'editor',
    now: new Date('2026-12-20T12:00:00+09:00'),
    units: [
      {
        first_paragraph: 0, last_paragraph: 1, title: 'The wind',
        paragraphs: ['The kite flew high.', 'It broke free. René ran.'],
        observation: '연이 풀려 아이가 달린다.', motivation: '연을 놓치고 싶지 않다.',
        rationale: '먼저 연을 보여 주고 달리는 이유를 잇는다.', reader_expectation: '어디에 멈출까?',
      },
      {
        first_paragraph: 2, last_paragraph: 2, paragraphs: ['The string got stuck in an apple tree.'],
        observation: '사과나무에 줄이 걸린다.', rationale: '나무보다 줄의 상태에 집중한다.',
        reader_expectation: '달리던 아이의 다음 행동을 상상한다.',
      },
    ],
  }
}

function build(data = input()) {
  const built = buildClassicRewrite(data)
  if (!built.ok) throw new Error(JSON.stringify(built.issues))
  return built
}

describe('classic rewrite admin files', () => {
  it('binds the hook through the opening stage direction within the first scene', () => {
    expect(build().edition.hook.source_anchors).toHaveLength(1)
    const { edition, policy } = build({ ...input(), entryEnd: 1 })
    expect(edition.hook.source_anchors).toEqual(edition.units[0]!.source_anchors)
    expect(policy.entry_scene.anchors).toEqual(edition.hook.source_anchors)
    expect(buildClassicRewrite({ ...input(), entryEnd: 2 })).toMatchObject({
      ok: false, issues: [{ code: 'classic_range_invalid', path: 'classic.entryEnd' }],
    })
  })

  it('round-trips normalized source, policy and edition through the existing validators', () => {
    const data = input()
    const result = build(data)
    expect(build(data)).toEqual(result)
    const { source, policy, edition } = result
    expect(source.captured_at).toBe('2026-12-20T03:00:00.000Z')
    expect(source.edition.library_book_id).toBe(data.book.bookId)
    expect(source.text).toBe('A kite soared above René.\n\n🪁 It came loose.\nHe ran.\n\nThe string caught in an apple tree.')
    expect(source.rights).toMatchObject([{ status: 'unverified', checked_at: null }])
    expect(policy.production[0]).toMatchObject({ edition_key: 'easy-b1', coverage: 'excerpt', target: { language: { cefr: 'B1' } } })
    expect(policy.review_concerns.join(' ')).toContain(data.units[0]!.reader_expectation)
    expect(policy.preserve.motivations[0]?.description).toBe(data.units[0]!.motivation)
    expect(edition).toMatchObject({ review_profile: 'reader-interest-v1', kind: 'easy_reader', assets: [], activities: [] })
    expect(edition.units[0]!.text).toBe(data.units[0]!.paragraphs.join('\n\n'))
    expect(edition.units.flatMap((unit) => unit.source_anchors.map((anchor) => anchor.quote))).toEqual(source.text.split('\n\n'))
    expect(edition.change_log.map((item) => item.rationale)).toEqual(data.units.map((unit) => unit.rationale))
    const s = validateSnapshot(JSON.parse(JSON.stringify(source)), data.now).value!
    const p = validatePolicy(JSON.parse(JSON.stringify(policy)), s).value!
    const ctx = { source: s, policy: p, task_id: edition.task_id, edition_key: 'easy-b1' }
    expect(validateEdition(JSON.parse(JSON.stringify(edition)), ctx).ok).toBe(true)
    data.book.revision = 'r2'
    const changed = build(data)
    expect(changed.edition.binding.source_sha256).toBe(edition.binding.source_sha256)
    expect(validateEdition(edition, { ...ctx, source: validateSnapshot(changed.source, data.now).value! }).ok).toBe(false)
  })

  it('requires translator details without asserting rights to either text', () => {
    const data = input()
    data.book.originalLanguage = 'fr'
    expect(buildClassicRewrite(data)).toMatchObject({ ok: false, issues: [{ code: 'translator_missing' }] })
    data.book.translator = 'Test translator'
    expect(build(data).source.rights).toMatchObject([
      { asset: 'source_text', status: 'unverified' }, { asset: 'translation', status: 'unverified' },
    ])
  })

  const picture = { unit: 0, after: 1, sha256: 'a'.repeat(64), alt: '아이가 연을 쫓아간다.', width: 720, height: 480 }

  it('places all 48 inherited pictures after the chosen paragraphs without approving source or edition rights', () => {
    const data = input()
    data.units[0]!.paragraphs = Array.from({ length: 47 }, (_, n) => `The kite rose higher. Flight ${n + 1}.`)
    data.illustrations = Array.from({ length: 48 }, (_, n) => ({
      ...picture, unit: n === 47 ? 1 : 0, after: n === 47 ? 0 : n, sha256: n.toString(16).padStart(64, '0'),
    }))
    const result = build(data)
    expect(result.source.rights.map(r => [r.asset, r.status])).toEqual([
      ['source_text', 'unverified'], ['illustration', 'unverified'],
    ])
    expect(result.edition.assets).toHaveLength(48)
    data.illustrations.forEach(({ unit, after, sha256 }, i) => {
      const scene = result.edition.units[unit]!
      expect(result.edition.assets[i]).toMatchObject({
        asset_id: `illustration-${i + 1}`, kind: 'illustration', origin: 'inherited_from_source',
        unit_ids: [scene.unit_id], rights_status: 'unverified', rights_evidence_ref: null, alignment: 'unverified',
        illustration: { sha256, url: `/reading-illustrations/${sha256}.webp`, after_paragraph: after,
          alt_ko: picture.alt, width: 720, height: 480, role: 'scene' },
      })
      expect(scene.source_anchors[0]!.paragraph).toBe(data.units[unit]!.first_paragraph)
    })
    const source = validateSnapshot(result.source, data.now).value!
    const policy = validatePolicy(result.policy, source).value!
    const ctx = { source, policy, edition_key: 'easy-b1', task_id: result.edition.task_id }
    const edition = validateEdition(result.edition, ctx).value!
    const decision = decideEdition({ ...ctx, edition, edition_state: 'valid', reviews: [] })
    expect(decision.release).toBeNull()
    expect(decision.reasons.map(r => r.code)).toEqual(expect.arrayContaining([
      'asset_rights_unconfirmed:illustration-1', 'asset_source_rights_unconfirmed:illustration-48',
      'asset_alignment_unverified:illustration-48',
    ]))
  })

  it.each([
    { unit: -1 }, { unit: 2 }, { after: -1 }, { after: 2 }, { after: 0.5 },
    { sha256: 'not-a-hash' }, { alt: ' ' }, { width: 0 }, { height: 4097 },
    { url: '/custom.webp' }, { alignment: 'verified' }, { rights_status: 'confirmed' },
    { evidenceRef: '  ' }, { alignmentVerified: 'true' },
  ])('refuses invalid or untrusted picture metadata %o', patch => {
    const data = input()
    data.illustrations = [{ ...picture }]
    Object.assign(data.illustrations[0]!, patch)
    expect(buildClassicRewrite(data).ok).toBe(false)
  })

  it('binds individual rights evidence and alignment independently while source and review gates stay closed', () => {
    const data = input()
    data.illustrations = [
      { ...picture, after: 0, evidenceRef: '  proof-1  ' },
      { ...picture, alignmentVerified: true },
      { ...picture, unit: 1, after: 0, evidenceRef: 'proof-3', alignmentVerified: true },
    ]
    const result = build(data)
    expect(result.edition.assets).toMatchObject([
      { rights_status: 'confirmed', rights_evidence_ref: 'proof-1', alignment: 'unverified' },
      { rights_status: 'unverified', rights_evidence_ref: null, alignment: 'verified' },
      { rights_status: 'confirmed', rights_evidence_ref: 'proof-3', alignment: 'verified' },
    ])
    const source = validateSnapshot(result.source, data.now).value!
    const policy = validatePolicy(result.policy, source).value!
    const ctx = { source, policy, edition_key: 'easy-b1', task_id: result.edition.task_id }
    const edition = validateEdition(result.edition, ctx).value!
    const decision = decideEdition({ ...ctx, edition, edition_state: 'valid', reviews: [] })
    expect(decision.release).toBeNull()
    expect(decision.reasons.map(r => r.code)).toEqual(expect.arrayContaining([
      'asset_alignment_unverified:illustration-1', 'asset_rights_unconfirmed:illustration-2',
      'asset_source_rights_unconfirmed:illustration-3', 'review_missing',
    ]))
  })

  it('rejects repeated or backwards placements, and preserves text-only output when pictures are absent', () => {
    for (const after of [0, 1]) {
      expect(buildClassicRewrite({ ...input(), illustrations: [picture, { ...picture, after }] }))
        .toMatchObject({ ok: false, issues: [{ code: 'asset_order_invalid' }] })
    }
    expect(build({ ...input(), illustrations: [] })).toEqual(build())
  })

  it('retains every source paragraph in the edition but avoids repeating the entire book in review records', () => {
    const data = input()
    data.units.splice(1)
    data.units[0]!.last_paragraph = 2
    const { policy, edition } = build(data)
    expect(edition.units[0]!.source_anchors.map((a) => a.paragraph)).toEqual([0, 1, 2])
    for (const anchors of [
      policy.preserve.events[0]!.anchors,
      policy.preserve.motivations[0]!.anchors,
      edition.change_log[0]!.source_anchors,
    ]) {
      expect(anchors.map((a) => a.paragraph)).toEqual([0, 2])
    }
  })

  it.each([[1, 1], [0, 0], [0, 2], [0, 3], [0, -1], [0, 1.5]])('rejects invalid first span %s..%s', (first, last) => {
    const data = input()
    Object.assign(data.units[0]!, { first_paragraph: first, last_paragraph: last })
    expect(buildClassicRewrite(data).ok).toBe(false)
  })

  it('rejects incomplete coverage and duplicate output', () => {
    const data = input()
    data.units[1]!.paragraphs = data.units[0]!.paragraphs
    expect(buildClassicRewrite(data)).toMatchObject({ ok: false, issues: [{ code: 'unit_duplicate_text' }] })
    data.units.pop()
    expect(buildClassicRewrite(data)).toMatchObject({ ok: false, issues: [{ code: 'alignment_gap' }] })
  })

  it.each(['', '  ', 'bad\ud800text', 'two\n\nparagraphs', '영문 없음'])('rejects invalid draft paragraphs without throwing', (value) => {
    const data = input()
    data.units[0]!.paragraphs = [value]
    expect(buildClassicRewrite(data).ok).toBe(false)
  })

  it('does not allow client-provided rights, missing editorial notes or extra embedded source paragraphs', () => {
    const data = input()
    expect(buildClassicRewrite({ ...data, book: { ...data.book, ...{ rights: [] } } }).ok).toBe(false)
    data.book.paragraphs[0] = 'CHAPTER XXX'
    expect(buildClassicRewrite(data).ok).toBe(true)
    data.units[0]!.observation = ' '
    expect(buildClassicRewrite(data).ok).toBe(false)
    data.units[0]!.observation = '연이 풀린다.'
    data.book.paragraphs[0] = 'One\r\n\r\nTwo'
    expect(buildClassicRewrite(data).ok).toBe(false)
  })
})
