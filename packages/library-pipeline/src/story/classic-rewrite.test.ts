// packages/library-pipeline/src/story/classic-rewrite.test.ts
import { describe, expect, it } from 'vitest'

import { buildClassicRewrite, type ClassicRewriteInput } from './classic-rewrite'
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
