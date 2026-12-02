// apps/web/src/lib/library/__tests__/illustration-production.test.ts
import { describe, expect, it } from 'vitest'
import lostIllusionsCheckpoint from '../__fixtures__/lost-illusions-checkpoint.json'
import {
  blankIllustrationCheckpoint,
  createIllustrationBatch,
  illustrationEligibility,
  illustrationFilmDirection,
  illustrationPageKey,
  illustrationProfile,
  illustrationTypesetLayout,
  ILLUSTRATION_QUALITY_STANDARD,
  ILLUSTRATION_CAST_LIMIT,
  parseIllustrationCheckpoint,
  printedIllustrationPage,
  saveIllustrationCharacter,
  saveIllustrationReview,
  savePrintedIllustrationPage,
  savedPrintedIllustrationPages,
  typesetIllustrationPages,
  type IllustrationBook,
} from '../illustration-production'
import type { ChapterContent } from '../reader-queries'

const book: IllustrationBook = {
  id: 'scarlet',
  title: 'A Study in Scarlet',
  status: 'published',
  copyrightSafe: true,
  license: 'PD-US',
  source: 'standard_ebooks',
  sourceId: 'scarlet',
  sourceUrl: null,
  pictureBook: false,
  language: 'en',
  level: 8,
  genre: '추리',
  tags: ['detective'],
}
const cast = { id: 'watson', name: '왓슨', traits: '긴 얼굴, 콧수염', wardrobe: '1장 갈색 코트와 크라바트', reference: 'assets/cast/watson.webp' }
const block = (prefix: string, count: number) => Array.from({ length: count }, (_, i) => `${prefix}${i}`).join(' ') + '.'
function chapterFrom(parts: string[]): ChapterContent {
  let next = 0
  return {
    chapter_idx: 1,
    chapter_title: 'An introduction',
    content: parts.join('\n\n'),
    word_count: 0,
    content_hash: 'a'.repeat(64),
    paragraph_offsets: parts.map((part) => {
      const offset = next
      next += part.length + 2
      return offset
    }),
    sentence_offsets: [],
  }
}
const normalized = (text: string) => text.replace(/\s+/g, ' ').trim()

describe('도서 삽화 제작', () => {
  it('기존 52명과 381개 검수 기록을 손실 없이 불러오고 같은 저장 상한을 쓴다', () => {
    const restored = parseIllustrationCheckpoint(JSON.stringify(lostIllusionsCheckpoint), lostIllusionsCheckpoint.bookId)
    expect(restored.cast).toHaveLength(52)
    expect(restored.cast).toEqual(lostIllusionsCheckpoint.cast)
    expect(restored.castVersion).toBe(53)
    expect(restored.reviewed).toEqual(lostIllusionsCheckpoint.reviewed)
    expect(restored.reviewed).toHaveLength(381)
    expect(parseIllustrationCheckpoint(JSON.stringify(restored), restored.bookId)).toEqual(restored)
    let full = restored
    for (let index = 52; index < ILLUSTRATION_CAST_LIMIT; index++) {
      full = saveIllustrationCharacter(full, { ...restored.cast[0]!, id: `additional-${index}` })
    }
    expect(parseIllustrationCheckpoint(JSON.stringify(full), full.bookId)).toEqual(full)
    expect(() => saveIllustrationCharacter(full, { ...restored.cast[0]!, id: 'over-limit' })).toThrow('64명')
    expect(() => parseIllustrationCheckpoint(JSON.stringify({ ...full, cast: [...full.cast, { ...full.cast[0], id: 'over-limit' }] }), full.bookId)).toThrow('일치하지 않습니다')
    const updated = saveIllustrationCharacter(full, { ...full.cast[0]!, wardrobe: '원문으로 확인한 다른 복장' })
    expect(updated.cast).toHaveLength(64)
    expect(updated.reviewed).toEqual(restored.reviewed)
    expect(() => parseIllustrationCheckpoint(JSON.stringify({ ...restored, cast: [...restored.cast, restored.cast[0]] }), restored.bookId)).toThrow('일치하지 않습니다')
    expect(() => parseIllustrationCheckpoint(JSON.stringify({ ...restored, reviewed: [{ ...restored.reviewed[0], review: { ...restored.reviewed[0]!.review, checks: { readerView: 'true' } } }] }), restored.bookId)).toThrow('일치하지 않습니다')
    expect(() => parseIllustrationCheckpoint(JSON.stringify({ ...restored, reviewed: [{ ...restored.reviewed[0], review: { ...restored.reviewed[0]!.review, checks: { humanApproved: true } } }] }), restored.bookId)).toThrow('일치하지 않습니다')
    const ageReferences = Array.from({ length: 7 }, (_, index) => ({ stage: `원문 시점 ${index}`, sourceBasis: '원문에 기록된 시점과 복장', reference: `assets/stage-${index}.webp` }))
    expect(saveIllustrationCharacter(restored, { ...restored.cast[0]!, ageReferences: ageReferences.slice(0, 6) }).cast[0]!.ageReferences).toHaveLength(6)
    expect(() => saveIllustrationCharacter(restored, { ...restored.cast[0]!, ageReferences })).toThrow('나이대 참조')
    expect(() => parseIllustrationCheckpoint(JSON.stringify({ ...restored, cast: [{ ...restored.cast[0], ageReferences }, ...restored.cast.slice(1)] }), restored.bookId)).toThrow('일치하지 않습니다')
  })
  it('제목 없는 SE 장도 첫 그림을 표식 뒤 실제 본문부터 조판한다', () => {
    const marker = 'CHAPTER 1. \u001ehttps://standardebooks.org/ebooks/l-m-montgomery/the-blue-castle/text/chapter-1'
    const body = block('valancy', 590)
    const chapter = chapterFrom([marker, body, block('breakfast', 120)])
    const pages = typesetIllustrationPages(chapter, illustrationProfile(8, '로맨스'))
    expect(pages[0]!.start).toBe(chapter.content.indexOf(body))
    expect(pages[0]!.text.startsWith('valancy0')).toBe(true)
    expect(pages.map(page => page.text).join(' ')).not.toContain('standardebooks.org')
    expect(normalized(pages.map(page => page.text).join(' '))).toBe(normalized(chapter.content.slice(pages[0]!.start)))
    expect(chapter.content.startsWith(marker)).toBe(true)
  })
  it('발행·검토 대기 영어 도서를 받되 동화·우화·그림책과 권리 미확인을 제외한다', () => {
    expect(illustrationEligibility(book)).toBeNull()
    expect(illustrationEligibility({ ...book, status: 'ready' })).toBeNull()
    for (const changes of [
      { pictureBook: true },
      { source: 'storyweaver' },
      { genre: '환상 동화' },
      { tags: ['fable'] },
      { genre: '우화' },
      { tags: ['fairy-tale'] },
    ]) expect(illustrationEligibility({ ...book, ...changes })).toContain('제외')
    expect(illustrationEligibility({ ...book, copyrightSafe: false })).toContain('권리')
    expect(illustrationEligibility({ ...book, level: null })).toContain('V-Level')
    expect(illustrationEligibility({ ...book, license: null })).toContain('권리')
    expect(illustrationEligibility({ ...book, status: 'archived' })).toContain('권리')
  })

  it('수준별 목표량과 장르별 삽화 방식이 독립적으로 적용된다', () => {
    expect([3, 5, 8, 9].map((level) => illustrationProfile(level, '수필').target)).toEqual([240, 410, 620, 680])
    expect(illustrationProfile(8, '추리').diagram).toBe(false)
    expect(illustrationProfile(8, '사회학 교과서')).toMatchObject({ target: 620, diagram: true })
    expect(illustrationProfile(8, '운문').preserveLines).toBe(true)
  })

  it('수준의 정보량과 장르의 표현 초점을 분리하고 정적 제작 도구를 고정한다', () => {
    const mystery = illustrationProfile(8, '추리')
    expect(mystery).toMatchObject({ genreFocus: { label: '단서·반응' }, rendering: { motion: 'static', engine: 'builtin-imagegen', assetsPerPage: 1 } })
    expect(illustrationProfile(3, '추리').genreFocus).toEqual(mystery.genreFocus)
    expect(illustrationProfile(3, '추리').style).not.toBe(mystery.style)
    expect(illustrationProfile(8, '과학기술', ['science-tech'])).toMatchObject({ genreFocus: { label: '구조·과정' }, rendering: { engine: 'code-native-svg' } })
    expect(illustrationProfile(8, '역사')).toMatchObject({ genreFocus: { label: '사건·시간 관계' } })
    expect(illustrationProfile(8, '희곡').genreFocus.label).toBe('인물·동선')
    expect(illustrationProfile(8, '운문').genreFocus.label).toBe('이미지·대조')
    expect(illustrationProfile(8, '모험').genreFocus.label).toBe('행동·공간')
  })

  it('인쇄 쪽을 수준 기준으로 줄이지 않고 원문 구간을 그대로 돌려준다', () => {
    const body = `Opening phrase ${block('word', 700)} final printed phrase.`
    const chapter = chapterFrom(['An earlier paragraph.', body, 'And the following page.'])
    const page = printedIllustrationPage(chapter, '1891 · 14쪽', 'Opening phrase', 'final printed phrase.')
    expect(page.text).toBe(body)
    expect(page.words).toBeGreaterThan(illustrationProfile(8, '추리').max)
    expect(chapter.content.slice(page.start, page.end)).toBe(body)
  })

  it('겹치는 앵커·원문에 없는 앵커·붙임표나 아포스트로피 안의 경계를 거절한다', () => {
    const chapter = chapterFrom(["He wasn't crossing the well-lit courtyard. Closing phrase. Closing phrase."])
    expect(() => printedIllustrationPage(chapter, '3쪽', 'was not crossing', 'Closing phrase.')).toThrow('한 번씩')
    expect(() => printedIllustrationPage(chapter, '3쪽', 'crossing the', 'Closing phrase.')).toThrow('한 번씩')
    expect(() => printedIllustrationPage(chapter, '3쪽', 'lit courtyard', 'lit courtyard.')).toThrow('잘리지')
    expect(() => printedIllustrationPage(chapter, '3쪽', "t crossing", 'well-lit courtyard.')).toThrow('잘리지')
  })

  it('조판은 장 표식만 빼고 문단·문장 경계에서 이어지며 원문 낱말을 잃지 않는다', () => {
    const first = block('a', 300)
    const second = block('b', 287)
    const third = block('c', 525)
    const fourth = block('d', 242)
    const marker = 'CHAPTER 1. Original\u001ehttps://example.org/book'
    const chapter = chapterFrom([marker, first, second, third + ' ' + fourth])
    chapter.sentence_offsets = [chapter.content.indexOf(fourth)]
    const pages = typesetIllustrationPages(chapter, illustrationProfile(8, '추리'))
    expect(pages.map((page) => page.words)).toEqual([587, 525, 242])
    expect(normalized(pages.map((page) => page.text).join(' '))).toBe(normalized([first, second, third, fourth].join(' ')))
    expect(pages.every((page) => page.text === chapter.content.slice(page.start, page.end))).toBe(true)
  })

  it('운문은 문장 수가 많아도 한 연을 자르지 않는다', () => {
    const body = block('verse', 400) + '\n' + block('verseEnd', 300)
    const chapter = chapterFrom([body])
    chapter.sentence_offsets = [body.indexOf('\n') + 1]
    expect(typesetIllustrationPages(chapter, illustrationProfile(8, '운문'))).toMatchObject([{ text: body, words: 700 }])
  })

  it('동일 원문에서 검수한 이전 조판을 재사용하고 표시·내보내기 범위를 맞춘다', () => {
    const chapter = chapterFrom([block('a', 330), block('b', 330), block('c', 330), block('d', 330)])
    const empty = blankIllustrationCheckpoint(book.id)
    const original = typesetIllustrationPages(chapter, illustrationProfile(8, '추리', [], 'original'))
    const current = illustrationTypesetLayout(book, chapter, empty)
    expect(current).toMatchObject({ preserved: false, profile: { target: 620 } })
    expect(current.pages.map(({ words }) => words)).toEqual([660, 660])
    expect(original.map(({ words }) => words)).toEqual([330, 330, 330, 330])
    const checkpoint = { ...empty, reviewed: [{ key: illustrationPageKey(chapter, original[0]!, 0), asset: 'assets/first.webp' }] }
    const restored = parseIllustrationCheckpoint(JSON.stringify(checkpoint), book.id)
    const layout = illustrationTypesetLayout(book, chapter, restored)
    expect(layout).toMatchObject({ preserved: true, profile: { target: 580 }, pages: original })
    const batch = createIllustrationBatch(book, chapter, layout.pages, restored, true)
    expect(batch.profile).toEqual(layout.profile)
    expect(batch.jobs.map(({ start, end, sourceText, words }) => ({ start, end, text: sourceText, words })))
      .toEqual(layout.pages.slice(1).map(({ start, end, text, words }) => ({ start, end, text, words })))
    expect(illustrationTypesetLayout(book, { ...chapter, content_hash: 'b'.repeat(64) }, restored).preserved).toBe(false)
    expect(illustrationTypesetLayout(book, { ...chapter, chapter_idx: 2 }, restored).preserved).toBe(false)
    const printReview = { ...empty, reviewed: [{ key: illustrationPageKey(chapter, { ...original[0]!, kind: 'print' }, 0), asset: 'assets/print.webp' }] }
    expect(illustrationTypesetLayout(book, chapter, printReview).preserved).toBe(false)
    const currentReview = { ...empty, reviewed: [{ key: illustrationPageKey(chapter, current.pages[0]!, 0), asset: 'assets/current.webp' }] }
    expect(illustrationTypesetLayout(book, chapter, currentReview).preserved).toBe(false)
  })

  it('인쇄 쪽은 다른 버전에서 복원하지 않고 한 판 안의 겹치는 쪽을 거절한다', () => {
    const chapter = chapterFrom(['Opening phrase continues along the corridor. Closing phrase after the corridor.'])
    const page = printedIllustrationPage(chapter, '14쪽', 'Opening phrase', 'along the corridor.')
    const saved = savePrintedIllustrationPage(blankIllustrationCheckpoint(book.id), chapter, page)
    expect(savedPrintedIllustrationPages(saved, chapter)).toEqual([page])
    expect(savedPrintedIllustrationPages(saved, { ...chapter, content_hash: 'b'.repeat(64) })).toEqual([])
    expect(() => savePrintedIllustrationPage(saved, chapter, { ...page, label: '15쪽' })).toThrow('겹칩니다')
  })

  it('작업 기록은 도서에 묶이고 기준 경로와 필요한 필드만 복원한다', () => {
    const saved = saveIllustrationCharacter(blankIllustrationCheckpoint(book.id), cast)
    const json = JSON.stringify({ ...saved, cast: [{ ...cast, sourceText: 'discard this' }] })
    expect(parseIllustrationCheckpoint(json, book.id)).toEqual(saved)
    expect(() => parseIllustrationCheckpoint(json, 'different')).toThrow('일치하지 않습니다')
    expect(() => saveIllustrationCharacter(saved, { ...cast, reference: '../.env.local.png' })).toThrow('경로')
    expect(saveIllustrationCharacter(saved, cast)).toBe(saved)
    expect(saveIllustrationCharacter(saved, { ...cast, wardrobe: '2장 긴 코트' }).castVersion).toBe(saved.castVersion + 1)
  })

  it('완료 쪽은 건너뛰고 원문·인물 기준이 바뀌면 다시 작업 대상으로 둔다', () => {
    const chapter = chapterFrom(['The first page finishes here.', 'The next page finishes here.'])
    const first = printedIllustrationPage(chapter, '1쪽', 'The first page', 'first page finishes here.')
    const next = printedIllustrationPage(chapter, '2쪽', 'The next page', 'next page finishes here.')
    const saved = saveIllustrationCharacter(blankIllustrationCheckpoint(book.id), cast)
    const reviewed = { ...saved, reviewed: [{ key: illustrationPageKey(chapter, first, saved.castVersion), asset: 'assets/first.webp' }] }
    const batch = createIllustrationBatch(book, chapter, [first, next], reviewed, false)
    expect(batch.cast).toEqual([cast])
    expect(batch.jobs).toMatchObject([{ page: '2쪽', sourceText: next.text }])
    expect(batch.layout).toEqual({ left: 'full-page-illustration', right: 'unchanged-source-text' })
    const revised = saveIllustrationCharacter(reviewed, { ...cast, wardrobe: '새로운 복장' })
    expect(createIllustrationBatch(book, chapter, [first], revised, false).jobs).toHaveLength(1)
    expect(createIllustrationBatch(book, { ...chapter, content_hash: 'b'.repeat(64) }, [first], reviewed, false).jobs).toHaveLength(1)
  })

  it('내보내기는 최대 6쪽이며 참조가 필요한 소설에서 기준 없는 실행을 막는다', () => {
    const chapter = chapterFrom(['Opening words followed by closing words.'])
    const page = printedIllustrationPage(chapter, '1쪽', 'Opening words', 'closing words.')
    const empty = blankIllustrationCheckpoint(book.id)
    expect(() => createIllustrationBatch(book, chapter, [page], empty, false)).toThrow('반복 인물')
    expect(() => createIllustrationBatch(book, chapter, Array.from({ length: 7 }, () => page), empty, true)).toThrow('1–6')
    const diagram = createIllustrationBatch({ ...book, genre: '교과서' }, chapter, [page], empty, false)
    expect(diagram.output.tool).toBe('SVG')
    expect(diagram.instructions.join(' ')).not.toContain('현대 회화')
    expect(() => createIllustrationBatch({ ...book, genre: '동화' }, chapter, [page], empty, true)).toThrow('제외')
  })

  it('같은 인물의 시점별 참조를 백업과 신규 작업에 전달하고 기존 검수를 보존한다', () => {
    const chapter = chapterFrom(['The first page finishes here.', 'The next page finishes here.'])
    const first = printedIllustrationPage(chapter, '1쪽', 'The first page', 'first page finishes here.')
    const next = printedIllustrationPage(chapter, '2쪽', 'The next page', 'next page finishes here.')
    const saved = saveIllustrationCharacter(blankIllustrationCheckpoint(book.id), cast)
    const existing = { ...saved, reviewed: [{ key: illustrationPageKey(chapter, first, saved.castVersion), asset: 'assets/first.webp', review: { criteriaVersion: 'vocaflow/illustration-quality@1', readerValue: '표정으로 긴장을 전달한다.' } }] }
    const variant = { stage: '어린 시절 · 10대', sourceBasis: '1장 어린 시절 회상, 나이 추정', reference: 'assets/childhood.webp' }
    const updated = saveIllustrationCharacter(existing, { ...cast, ageReferences: [variant] })
    expect(updated.castVersion).toBe(existing.castVersion)
    expect(updated.reviewed).toEqual(existing.reviewed)
    expect(saveIllustrationCharacter(updated, updated.cast[0]!)).toBe(updated)
    const restored = parseIllustrationCheckpoint(JSON.stringify(updated), book.id)
    const batch = createIllustrationBatch(book, chapter, [first, next], restored, false)
    expect(batch.cast).toEqual([{ ...cast, ageReferences: [variant] }])
    expect(batch.jobs.map(({ page }) => page)).toEqual(['2쪽'])
    expect(() => saveIllustrationCharacter(saved, { ...cast, ageReferences: [variant, variant] })).toThrow('중복되지 않는')
    expect(() => saveIllustrationCharacter(saved, { ...cast, ageReferences: [{ ...variant, reference: '../childhood.webp' }] })).toThrow('이미지 경로')
  })

  it('회화 작업 파일에 독립적인 시대 고증·미감 기준과 도서 내 스타일 일관성을 전달한다', () => {
    const chapter = chapterFrom(['Opening words followed by closing words.'])
    const page = printedIllustrationPage(chapter, '1쪽', 'Opening words', 'closing words.')
    const batch = createIllustrationBatch(book, chapter, [page], blankIllustrationCheckpoint(book.id), true)
    expect(batch.instructions.join(' ')).toContain('복식·건축·소품·생활상')
    expect(batch.instructions.join(' ')).toContain('시각 초점')
    expect(batch.instructions.join(' ')).toContain('매체·팔레트·형태')
    expect(batch.instructions.join(' ')).toContain('근거 문장 하나')
    expect(batch.instructions.join(' ')).toContain('짧은 장면 지시')
    expect(batch.instructions.join(' ')).toContain('기본 한 번 생성')
    expect(batch.output).toMatchObject({ assetsPerPage: 1, width: 720, targetKiB: 100, smallWidth: 480, smallTargetKiB: 52 })
  })

  it('새 회화 작업은 최초 공개일 기준으로 OTT를 포함하고 기존 판본과 도표는 각 제작 기준을 사용한다', () => {
    const chapter = chapterFrom(['Opening words followed by closing words.'])
    const page = printedIllustrationPage(chapter, '1쪽', 'Opening words', 'closing words.')
    const fresh = blankIllustrationCheckpoint(book.id)
    const restored = parseIllustrationCheckpoint(JSON.stringify(fresh), book.id)
    const freshBatch = createIllustrationBatch(book, chapter, [page], restored, true)
    const direction = illustrationFilmDirection(restored)
    expect(direction).toContain('극장 영화와 OTT 영화·시리즈')
    expect(direction).toContain('최근 40년 이내에 처음 공개된 가장 최근 작품')
    expect(direction).toContain('플랫폼 재등록·재방영')
    expect(freshBatch.qualityStandard.filmDirection).toBe(direction)
    expect(freshBatch.instructions).toContain(direction)
    expect(() => parseIllustrationCheckpoint(JSON.stringify({ ...fresh, filmReference: 'unknown' }), book.id)).toThrow('작업 기록 형식')

    const prior = { ...fresh }
    delete prior.filmReference
    const old = parseIllustrationCheckpoint(JSON.stringify(prior), book.id)
    const oldBatch = createIllustrationBatch(book, chapter, [page], old, true)
    expect(oldBatch.qualityStandard).not.toHaveProperty('filmDirection')
    expect(oldBatch.instructions).toContain(illustrationFilmDirection(old))
    expect(illustrationFilmDirection(old)).toContain('기준 얼굴을 이어 사용')

    const existingId = '84a04c2d-d9aa-411c-af6f-a627fc94c20f'
    expect(blankIllustrationCheckpoint(existingId)).not.toHaveProperty('filmReference')
    const imported = parseIllustrationCheckpoint(JSON.stringify({ ...fresh, bookId: existingId }), existingId)
    expect(illustrationFilmDirection(imported)).toBe(illustrationFilmDirection(old))

    const diagram = createIllustrationBatch({ ...book, genre: '교과서' }, chapter, [page], fresh, true)
    expect(diagram.qualityStandard).not.toHaveProperty('filmDirection')
    expect(diagram.instructions).not.toContain(direction)
  })

  it('생성 파일에 매력·인물·원문·핵심 보정 기준과 원문 GET 복구 지시를 함께 전달한다', () => {
    const chapter = chapterFrom(['Opening words followed by closing words.'])
    const page = printedIllustrationPage(chapter, '1쪽', 'Opening words', 'closing words.')
    for (const genre of ['추리', '과학기술']) {
      const batch = createIllustrationBatch({ ...book, genre }, chapter, [page], blankIllustrationCheckpoint(book.id), true)
      expect(batch.qualityStandard.criteria.map(criterion => criterion.id)).toEqual(['reader-value', 'character-continuity', 'book-era', 'source-and-scene', 'material-revision'])
      expect(batch.qualityStandard.goal).toContain('매력과 재미')
      expect(batch.qualityStandard.criteria.find(criterion => criterion.id === 'character-continuity')?.direction).toContain('나이대별 참조')
      expect(batch.qualityStandard.criteria.find(criterion => criterion.id === 'book-era')?.direction).toContain('원문 전권')
      expect(batch.instructions).toContain(batch.qualityStandard.sourceRecovery)
      expect(batch.instructions).toContain(batch.qualityStandard.workflow)
      expect(batch.jobs[0]!.sourceText).toBe(page.text)
      expect(batch.book.id).toBe(book.id)
    }
  })

  it('새 검수는 그림의 독자 가치가 있어야 저장되며 기준 버전과 함께 백업에서 복원된다', () => {
    const chapter = chapterFrom(['Opening words followed by closing words.'])
    const page = printedIllustrationPage(chapter, '1쪽', 'Opening words', 'closing words.')
    const checkpoint = saveIllustrationCharacter(blankIllustrationCheckpoint(book.id), cast)
    expect(() => saveIllustrationReview(checkpoint, chapter, page, 'assets/scene.webp', '  ')).toThrow('매력·재미')
    expect(() => saveIllustrationReview(checkpoint, chapter, page, '../scene.webp', '둘의 엇갈린 시선이 대화의 속뜻을 궁금하게 한다.')).toThrow('경로')
    const note = '둘의 엇갈린 시선이 대화의 속뜻을 궁금하게 한다.'
    const reviewed = saveIllustrationReview(checkpoint, chapter, page, ' assets/scene.webp ', ` ${note} `)
    expect(reviewed.reviewed).toEqual([{ key: illustrationPageKey(chapter, page, checkpoint.castVersion), asset: 'assets/scene.webp', review: { criteriaVersion: ILLUSTRATION_QUALITY_STANDARD.version, readerValue: note } }])
    expect(parseIllustrationCheckpoint(JSON.stringify(reviewed), book.id)).toEqual(reviewed)
    const updated = saveIllustrationReview(reviewed, chapter, page, 'assets/scene-final.webp', note)
    expect(updated.reviewed).toHaveLength(1)
    expect(updated.reviewed[0]!.asset).toBe('assets/scene-final.webp')
  })

  it('새 기준을 추가해도 메모 없는 기존 완료 쪽을 다시 생성하지 않고 다른 책 기록을 거절한다', () => {
    const chapter = chapterFrom(['The first page finishes here.', 'The next page finishes here.'])
    const first = printedIllustrationPage(chapter, '1쪽', 'The first page', 'first page finishes here.')
    const next = printedIllustrationPage(chapter, '2쪽', 'The next page', 'next page finishes here.')
    const legacy = { ...blankIllustrationCheckpoint(book.id), reviewed: [{ key: illustrationPageKey(chapter, first, 0), asset: 'assets/first.webp' }] }
    const checkpoint = parseIllustrationCheckpoint(JSON.stringify(legacy), book.id)
    expect(checkpoint).toEqual(legacy)
    expect(createIllustrationBatch(book, chapter, [first, next], checkpoint, true).jobs.map(job => job.page)).toEqual(['2쪽'])
    expect(() => createIllustrationBatch({ ...book, id: 'another-book' }, chapter, [next], checkpoint, true)).toThrow('다른 책')
    for (const review of [{ criteriaVersion: '', readerValue: '장면의 대조' }, { criteriaVersion: ILLUSTRATION_QUALITY_STANDARD.version, readerValue: 'x'.repeat(401) }]) {
      expect(() => parseIllustrationCheckpoint(JSON.stringify({ ...legacy, reviewed: [{ ...legacy.reviewed[0], review }] }), book.id)).toThrow('형식')
    }
  })
})
