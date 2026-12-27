// apps/web/src/lib/play-content/__tests__/today-book-shelf.test.ts
import { describe, expect, it } from 'vitest'
import { bundleToTodayBook, meetDisplayWord, todayBookShelf, type ShelfBook, type ShelfBundleRow } from '../today-book-shelf'
import { pickTodayBook } from '../book-reads'
import spreads from '../biryani-spreads.json'

const q = (answer: string) => ({ promptAudio: '/a/q.wav', prompt: 'Which?', choices: [{ image: answer, imageAlt: 'a' }, { image: '/x/other.webp', imageAlt: 'b' }], answer })
const elements = (over: Record<string, unknown> = {}) => ({
  level: 3,
  narration: [{ page: 1, audio: '/a/p1.wav' }, { page: 2, audio: '/a/p2.wav' }],
  page_words: [{ page: 2, text: 'The cat runs.', words: ['cat'] }, { page: 1, text: 'A cat.', words: ['cat'] }],
  motto_questions: [q('/i/1.webp'), q('/i/2.webp'), q('/i/1.webp')],
  ...over,
})
const book: ShelfBook = { id: 'b1', title: 'Cat Book', illustrations: [{ idx: 1, url: '/i/2.webp', alt: 'cat running' }, { idx: 0, url: '/i/1.webp', alt: 'a cat' }] }
const row = (over: Partial<ShelfBundleRow> = {}): ShelfBundleRow => ({ book_id: 'b1', status: 'approved', elements: elements(), ...over })
const NOW = new Date('2026-12-14T00:00:00Z')

describe('reviewed V2 picture mappings', () => {
  const narration_v2 = { schema: 'vocaflow/play-narration@2', direction: {}, sentences: [] }
  it('pairs each Biryani text page with its facing illustration only for the reviewed edition', () => {
    const b = { ...book, id: spreads.bookId, illustrations: spreads.files.map((file, idx) =>
      ({ idx, url: '/art/' + file, alt: idx === 0 || idx % 2 ? 'story' : '' })) }
    const r = row({ book_id: b.id, elements: elements({ narration_v2 }) })
    expect(bundleToTodayBook(r, b)?.pages.map(p => p.image)).toEqual([b.illustrations[0].url, b.illustrations[2].url])
    b.illustrations[2].url = '/new.jpg'
    expect(bundleToTodayBook(r, b)).toBeNull()
  })
  it('binds wordless narration to reviewed scenes and refuses mismatched descriptions', () => {
    const b = { ...book, illustrations: [0, 1, 2, 3, 4].map(idx => ({ idx, url: '/art/' + idx })) }
    const scenes = [2, 3, 4].map((illustration, i) => ({ illustration, words: ['cat'], describe_en: ['A cat.', 'The cat runs.', 'The cat rests.'][i] }))
    const r = row({ elements: elements({ narration_v2,
      wordless: { version: 1, scenes, judged: { kind: 'human', at: NOW.toISOString(), images_viewed: true } },
      narration: scenes.map((_, i) => ({ page: i + 1, audio: '/a/voice.wav' })),
      page_words: scenes.map((s, i) => ({ page: i + 1, text: s.describe_en, words: s.words })),
    }) })
    expect(bundleToTodayBook(r, b)?.pages.map(p => p.image)).toEqual(['/art/2', '/art/3', '/art/4'])
    scenes[0].describe_en = 'Another cat.'
    expect(bundleToTodayBook(r, b)).toBeNull()
  })
})

describe('bundleToTodayBook', () => {
  it('carries only the matching, hash-bound sentence audio and protects early clear playback', () => {
    const clip = { url: 'https://example.org/story.wav', sha256: 'b'.repeat(64), seconds: 1, privateNote: 'hidden' }
    const s1 = { id: '1', page: 1, text: 'A cat.', story: clip, clear: { ...clip, url: 'https://example.org/clear.wav' } }
    const s2 = { ...s1, id: '2', page: 2, text: 'The cat runs.' }
    const make = (sentences: unknown[], level = 3) => bundleToTodayBook(row({ elements: elements({
      level, narration_v2: { schema: 'vocaflow/play-narration@2', direction: { note: 'private' }, sentences },
    }) }), book)
    const both = make([s1, s2])
    expect(both?.pages[0].voice?.[0].clear?.url).toBe(s1.clear.url)
    expect(JSON.stringify(both?.pages)).not.toMatch(/private|hidden/)
    expect(make([{ ...s1, text: 'Different.' }, s2])?.pages[0].voice).toBeUndefined()
    expect(make([{ ...s1, clear: null }, s2], 1)).toBeNull()
    expect(make([s1, s2], 1)?.pages[0].voice).toHaveLength(1)
  })
  it('skips textless inserts only for V2 narration page numbers', () => {
    const inserted = { ...book, illustrations: [...book.illustrations, { idx: 0.5, url: '/insert' }] }
    const v2 = { schema: 'vocaflow/play-narration@2', direction: {}, sentences: [] }
    expect(bundleToTodayBook(row({ elements: elements({ narration_v2: v2 }) }), inserted)?.pages[1].image).toBe('/i/2.webp')
    expect(bundleToTodayBook(row(), inserted)?.pages[1].image).toBe('/insert')
  })
  it('builds pages in page order with illustrations and narration', () => {
    const today = bundleToTodayBook(row(), book)!
    expect(today).toMatchObject({ id: 'b1', title: 'Cat Book', level: 3, cover: '/i/1.webp' })
    expect(today.pages.map(page => [page.image, page.text, page.audio])).toEqual([['/i/1.webp', 'A cat.', '/a/p1.wav'], ['/i/2.webp', 'The cat runs.', '/a/p2.wav']])
    expect(today.pictureLed).toBeUndefined()
  })
  it('rejects unapproved, unleveled, incomplete or picture-less bundles', () => {
    expect(bundleToTodayBook(row({ status: 'in_review' }), book)).toBeNull()
    expect(bundleToTodayBook(row({ elements: elements({ level: undefined }) }), book)).toBeNull()
    expect(bundleToTodayBook(row({ elements: elements({ narration: undefined }) }), book)).toBeNull()
    expect(bundleToTodayBook(row({ elements: elements({ motto_questions: [q('/i/1.webp')] }) }), book)).toBeNull()
    expect(bundleToTodayBook(row(), { ...book, illustrations: [book.illustrations[1]] })).toBeNull()
    expect(bundleToTodayBook(row(), undefined)).toBeNull()
  })
  it('keeps one book per id and carries the picture-led flag', () => {
    const shelf = todayBookShelf([row({ elements: elements({ level: 1, picture_led: true }) }), row()], [book])
    expect(shelf).toHaveLength(1)
    expect(shelf[0].pictureLed).toBe(true)
  })
})

describe('pickTodayBook on islands 1–2 (§8.3 picture-led)', () => {
  const shelf = todayBookShelf([row({ elements: elements({ level: 1, picture_led: true }) })], [book])
  it('gives a picture-led book read aloud with no word-ratio shortage', () => {
    // 읽어 줄 책은 뜻 낱말을 아는 아이에게만(보완 2026-12-22 — 첫 걷기 §1) — 책의 낱말을 모두 배운 아이
    const learned = shelf[0].pages.flatMap(p => p.text.toLowerCase().match(/[a-z]+/g) ?? [])
    expect(pickTodayBook(shelf, { learnedWords: learned, readBookIds: [], now: NOW, island: 1 })).toMatchObject({ mode: 'aloud', independentEligible: false, levelShortage: false, book: { id: 'b1' } })
  })
  it('does not read aloud a picture-led book whose meaning words are unknown (no fallback)', () => {
    expect(pickTodayBook(shelf, { learnedWords: [], readBookIds: [], now: NOW, island: 1 })).toBeNull()
  })
  it('returns null (skip the slot) when no picture-led book is left', () => {
    expect(pickTodayBook(shelf, { learnedWords: [], readBookIds: ['b1'], now: NOW, island: 2 })).toBeNull()
    expect(pickTodayBook(todayBookShelf([row()], [book]), { learnedWords: [], readBookIds: [], now: NOW, island: 1 })).toBeNull()
  })
})

describe('withoutAnswers — 아이 화면으로 나가는 오늘의 책', () => {
  it('clears every question answer and keeps choices', async () => {
    const { withoutAnswers } = await import('../book-reads')
    const pick = { mode: 'aloud', book: { id: 'b', title: 't', level: 1, cover: 'c', pages: [], questions: [{ promptAudio: 'a', choices: [{ image: 'x', imageAlt: 'x' }, { image: 'y', imageAlt: 'y' }], answer: 'x' }] } } as never
    const out = withoutAnswers(pick) as { book: { questions: { answer: string; choices: unknown[] }[] } }
    expect(out.book.questions.every(q => q.answer === '')).toBe(true)
    expect(out.book.questions[0].choices).toHaveLength(2)
    expect(JSON.stringify(out)).not.toContain('"answer":"x"')
  })
  it('16차: 층 판정 값(layer)도 화면으로 나가지 않는다', async () => {
    const { withoutAnswers } = await import('../book-reads')
    const pick = { mode: 'aloud', book: { id: 'b', title: 't', level: 1, cover: 'c', pages: [], questions: [{ promptAudio: 'a', choices: [{ image: 'x', imageAlt: 'x' }, { image: 'y', imageAlt: 'y' }], answer: 'x', layer: { index: 0, choices: [3, 4] } }] } } as never
    const out = withoutAnswers(pick) as { book: { questions: Record<string, unknown>[] } }
    expect('layer' in out.book.questions[0]).toBe(false)
  })
})

describe('계약 판 8·9 꾸러미 값 — 낱말 수·묶음·듣기 벌', () => {
  const clip = (name: string) => ({ url: `https://example.org/${name}.wav`, sha256: 'c'.repeat(64), seconds: 1 })
  const sentences = (story: [boolean, boolean]) => [
    { id: '1', page: 1, text: 'A cat.', clear: clip('c1'), ...(story[0] ? { story: clip('s1') } : {}) },
    { id: '2', page: 2, text: 'The cat runs.', clear: clip('c2'), ...(story[1] ? { story: clip('s2') } : {}) },
  ]
  const make = (over: Record<string, unknown>) => bundleToTodayBook(row({ elements: elements(over) }), book)!
  const v2 = (story: [boolean, boolean]) => ({ schema: 'vocaflow/play-narration@2', direction: {}, sentences: sentences(story) })
  it('미리 만나기 낱말(premeet.words, 가르치는 여덟까지)을 소문자로 싣는다 — 없으면 칸이 없다', () => {
    expect(make({ premeet: { words: [{ word: 'Cat', page: 1 }, { word: 'runs', page: 2 }] } }).premeet).toEqual(['cat', 'runs'])
    expect(make({}).premeet).toBeUndefined()
  })
  it('계약 판 14 §34 — premeet.names 를 이름으로 싣는다(공백 뺌 · 같은 이름 한 번 · 칸 없거나 비면 없음)', () => {
    expect(make({ premeet: { words: [], names: [' Pip ', 'pip', 'Mo', '', 3] } }).names).toEqual(['Pip', 'Mo'])
    expect(make({ premeet: { words: [] } }).names).toBeUndefined()
    expect(make({}).names).toBeUndefined()
  })
  it('계약 판 14 §35 hasClear — 모든 쪽 모든 문장에 또렷한 벌이 있을 때만 clearComplete', () => {
    expect(make({ narration_v2: v2([true, true]) }).clearComplete).toBe(true)
    const missing = sentences([true, true]).map((s, i) => i === 1 ? { ...s, clear: null } : s)
    expect(make({ narration_v2: { schema: 'vocaflow/play-narration@2', direction: {}, sentences: missing } }).clearComplete).toBeUndefined()
    expect(make({}).clearComplete).toBeUndefined()
  })
  const urls =(b: ReturnType<typeof make>) => b.pages.flatMap(p => p.voice ?? []).map(v => [v.story?.url ?? null, v.clear?.url ?? null])

  it('word_count 는 readWordCount 로 — 0(글 없는 책)도 꾸러미 값, 꼴이 틀리면 없음', () => {
    expect(make({ word_count: 37 }).wordCount).toBe(37)
    expect(make({ word_count: 0 }).wordCount).toBe(0)
    expect(make({ word_count: -1 }).wordCount).toBeUndefined()
    expect(make({ word_count: 2.5 }).wordCount).toBeUndefined()
    expect(make({ word_count: '37' }).wordCount).toBeUndefined()
    expect(make({ word_count: 100001 }).wordCount).toBeUndefined()
  })
  it('series 는 readSeries 객체에서 id·차례만 — 옛 문자열 꼴·모양이 틀린 값은 없음', () => {
    const series = { id: 'hero:pip', kind: 'hero', order: 2, name: 'Pip', judged: [{ model: 'a', at: 'x' }, { model: 'b', at: 'y' }] }
    expect(make({ series }).series).toEqual({ id: 'hero:pip', order: 2 })
    expect(make({ series: 'Pip' }).series).toBeUndefined()
    expect(make({ series: { ...series, kind: 'genre' } }).series).toBeUndefined()
    expect(make({ series: { ...series, order: 0 } }).series).toBeUndefined()
  })
  it('이야기 벌이 모든 문장에 있으면 이야기 클립을 남긴다', () => {
    expect(urls(make({ narration_v2: v2([true, true]) }))).toEqual([[clip('s1').url, clip('c1').url], [clip('s2').url, clip('c2').url]])
  })
  it('이야기 벌이 일부 문장에만 있으면 듣기도 또렷한 벌 — 이야기 클립을 모두 뺀다(목소리를 섞지 않는다)', () => {
    expect(urls(make({ narration_v2: v2([true, false]) }))).toEqual([[null, clip('c1').url], [null, clip('c2').url]])
  })
  it('narration_sets 가 또렷한 벌만이면 이야기 클립이 다 있어도 쓰지 않는다 · 칸 없음은 다시 센 값', () => {
    expect(urls(make({ narration_v2: v2([true, true]), narration_sets: ['clear'] })).every(([story]) => story === null)).toBe(true)
    expect(urls(make({ narration_v2: v2([true, true]), narration_sets: ['clear', 'story'] })).every(([story]) => story !== null)).toBe(true)
  })
})

describe('읽어 주기 층(계약 판 11 §29) — 섬 1 읽어 줄 책(9차)', () => {
  const clip = (name: string) => ({ url: `https://example.org/${name}.wav`, sha256: 'c'.repeat(64), seconds: 1 })
  const v2 = { schema: 'vocaflow/play-narration@2', direction: {}, sentences: [
    { id: '1', page: 1, text: 'A cat.', speaker: 'n', clear: clip('c1') },
    { id: '2', page: 2, text: 'The cat runs.', speaker: 'n', clear: clip('c2') },
  ] }
  const layer = { version: 1, question_judges: [], text_picture_judges: [], questions: [{ prompt_ko: '고양이가 달리는 그림은?', choices: [0, 1], answer: 1, evidence: { illustration: 1, basis: 'text', quote: 'The cat runs.' } }] }
  const own = (over: Record<string, unknown> = {}) => row({ status: 'draft', elements: elements({ level: 1, motto_questions: undefined, narration: [{ page: 1, audio: '/a/p1.wav' }], narration_v2: v2, read_aloud: layer, ...over }) })
  const devOpen = new Set(['b1'])
  it('내용 질문 셋이 없어도 개발 열림 책은 층 질문으로 오른다 — 근거 문장의 또렷한 클립을 듣고 그림을 고른다', () => {
    const b = bundleToTodayBook(own(), book, { devOpen })!
    expect(b.questions).toEqual([{ promptAudio: clip('c2').url, choices: [{ image: '/i/1.webp', imageAlt: 'a cat' }, { image: '/i/2.webp', imageAlt: 'cat running' }], answer: '/i/2.webp', layer: { index: 0, choices: [0, 1] } }])
    expect(b.pictureLed).toBe(true)
    // 층 질문 표시 — 기록은 서버 함수가 read_aloud.questions 로 판정(16차)
    expect(b.layerQuestions).toBe(true)
  })
  it('16차: 앱이 뺀 층 질문 뒤의 질문은 층 위치를 그대로 싣는다(앱 번호 ≠ 층 위치)', () => {
    const dropped = { ...layer.questions[0], evidence: { illustration: 1, basis: 'picture' } }
    const b = bundleToTodayBook(own({ read_aloud: { ...layer, questions: [dropped, layer.questions[0]] } }), book, { devOpen })!
    expect(b.questions).toHaveLength(1)
    expect(b.questions[0].layer).toEqual({ index: 1, choices: [0, 1] })
  })
  it('쪽 낭독(옛 칸)이 빠진 쪽은 그 쪽 문장 낭독이 글을 다 덮으면 첫 문장 클립을 쪽 소리로 쓴다', () => {
    expect(bundleToTodayBook(own(), book, { devOpen })!.pages[1].audio).toBe(clip('c2').url)
  })
  it('개발 열림이 아니거나 근거 문장 클립이 없으면 오르지 않는다', () => {
    expect(bundleToTodayBook(own(), book)).toBeNull()
    expect(bundleToTodayBook(own({ read_aloud: { ...layer, questions: [{ ...layer.questions[0], evidence: { illustration: 1, basis: 'picture' } }] } }), book, { devOpen })).toBeNull()
  })
  it('문장 낭독이 쪽 글과 다르면(낭독 없는 쪽) 오르지 않는다', () => {
    expect(bundleToTodayBook(own({ narration_v2: { ...v2, sentences: [v2.sentences[0]] } }), book, { devOpen })).toBeNull()
  })
})

describe('미리 만나기 낱말 꼴(15차)', () => {
  const texts = ['I see the sun.', 'Here is Pip with a yellow bag.', 'Pip can see the rain.', 'One, two, three, four, and one yellow bag!']
  it('문장 중간에도 대문자로 나오는 이름은 그 꼴로 보인다', () => {
    expect(meetDisplayWord('pip', texts)).toBe('Pip')
    expect(meetDisplayWord('PIP', texts)).toBe('Pip')
  })
  it('문장 첫머리에서만 대문자인 낱말·소문자로도 나오는 낱말은 소문자(늘 대문자인 I 는 I)', () => {
    expect(meetDisplayWord('One', texts)).toBe('one')
    expect(meetDisplayWord('bag', texts)).toBe('bag')
    expect(meetDisplayWord('I', ['I see. Then I run.'])).toBe('I')
  })
  it('쪽 글에 없는 낱말은 소문자', () => {
    expect(meetDisplayWord('Moon', texts)).toBe('moon')
  })
})

describe('56차 §69 — 혼자 읽기 관문 개발 책은 소리 없는 오늘의 책', () => {
  const ills = [{ idx: 0, url: 'https://s/0.webp', alt: 'Help Me Find a Crayon' }, { idx: 1, url: 'https://s/1.webp', alt: 'I see a bag.' }, { idx: 2, url: 'https://s/2.webp', alt: 'I see a red crayon.' }]
  const sb: ShelfBook = { id: 'u1', title: 'Help Me Find a Crayon', illustrations: ills }
  const solo_read = { version: 1, bands: ['3-4'], questions: [{ prompt_ko: '가방은 어느 그림에 있었나요?', choices: [0, 1, 2], answer: 1, evidence: { basis: 'text', quote: 'I see a bag.', illustration: 1 } }], question_judges: [], text_picture_judges: [], usage_judges: [], point_only: [], sound: 'waiting' }
  const silentRow = (over: Record<string, unknown> = {}): ShelfBundleRow => ({ book_id: 'u1', status: 'draft', revision: 3, elements: { level: 4, word_count_basis: { excluded: [0] }, solo_read, ...over } as never })
  it('개발 열림이면 글 있는 쪽 · 소리 없음 · 물음 글은 영어 근거 문장', () => {
    const b = bundleToTodayBook(silentRow(), sb, { devOpen: new Set(['u1']) })!
    expect(b).toMatchObject({ id: 'u1', level: 4, silent: true, layerQuestions: true })
    expect(b.pages.map(p => [p.text, p.audio])).toEqual([['I see a bag.', ''], ['I see a red crayon.', '']])
    expect(b.questions).toEqual([{ promptAudio: '', prompt: 'I see a bag.', choices: ills.map((ill, i) => ({ image: ill.url, imageAlt: `picture ${i + 1}` })), answer: 'https://s/1.webp', layer: { index: 0, choices: [0, 1, 2] } }])
    expect(JSON.stringify(b)).not.toMatch(/[가-힣]/)
  })
  it('옛 낭독 칸이 남아도 혼자 읽기 관문만으로 개발 발행된 책은 소리 없는 쪽(열린 바다 21권)', () => {
    const row = silentRow({ narration: [{ page: 1, audio: 'https://a/1.mp3' }], release: 'dev', dev_gates: ['solo_read'], solo_read: { ...solo_read, bands: ['open'] } })
    expect(bundleToTodayBook(row, sb, { devOpen: new Set(['u1']), sea: true })).toMatchObject({ silent: true })
    // 읽어 주기 관문도 지난 책은 소리 길 그대로(혼자 읽기로 내리지 않는다)
    expect(bundleToTodayBook(silentRow({ narration: [{ page: 1, audio: 'https://a/1.mp3' }], release: 'dev', dev_gates: ['read_aloud', 'solo_read'], solo_read: { ...solo_read, bands: ['open'] } }), sb, { devOpen: new Set(['u1']), sea: true })?.silent).toBeUndefined()
  })
  it('개발 열림이 아니면(운영) 열리지 않는다', () => {
    expect(bundleToTodayBook(silentRow(), sb)).toBeNull()
    expect(bundleToTodayBook(silentRow(), sb, { devOpen: new Set() })).toBeNull()
  })
  it('근거 문장이 쪽 글에 없거나 그림이 http 가 아니면 내지 않는다', () => {
    const q = { ...solo_read.questions[0], evidence: { ...solo_read.questions[0].evidence, quote: 'I see a dog.' } }
    expect(bundleToTodayBook(silentRow({ solo_read: { ...solo_read, questions: [q] } }), sb, { devOpen: new Set(['u1']) })).toBeNull()
    expect(bundleToTodayBook(silentRow(), { ...sb, illustrations: [...ills.slice(0, 2), { idx: 2, url: '/local.webp', alt: 'x' }] }, { devOpen: new Set(['u1']) })).toBeNull()
  })
})

describe('56차 — 소리 없는 책의 쓰임 구간(섬 오늘의 책 · 열린 바다 책장)', () => {
  const ills = [{ idx: 0, url: 'https://s/0.webp', alt: 'I see a bag.' }, { idx: 1, url: 'https://s/1.webp', alt: 'I see a cup.' }]
  const sb: ShelfBook = { id: 's1', title: 'Bag', illustrations: ills }
  const layer = (bands: string[]) => ({ version: 1, bands, questions: [{ prompt_ko: '?', choices: [0, 1], answer: 0, evidence: { basis: 'text', quote: 'I see a bag.', illustration: 0 } }], question_judges: [], text_picture_judges: [], usage_judges: [], point_only: [], sound: 'waiting' })
  const r = (level: number, bands: string[]): ShelfBundleRow => ({ book_id: 's1', status: 'draft', elements: { level, solo_read: layer(bands) } as never })
  const dev = new Set(['s1'])
  it('열린 바다만 쓰는 책은 섬 오늘의 책에 들지 않고 열린 바다 책장에만 든다', () => {
    expect(bundleToTodayBook(r(3, ['open']), sb, { devOpen: dev })).toBeNull()
    expect(bundleToTodayBook(r(3, ['open']), sb, { devOpen: dev, sea: true })?.silent).toBe(true)
  })
  it('섬 구간 책은 그 단계(level)의 구간이 맞을 때만 섬 오늘의 책 · 열린 바다 책장에는 들지 않는다', () => {
    expect(bundleToTodayBook(r(5, ['5-6']), sb, { devOpen: dev })?.silent).toBe(true)
    expect(bundleToTodayBook(r(4, ['5-6']), sb, { devOpen: dev })).toBeNull()
    expect(bundleToTodayBook(r(5, ['5-6']), sb, { devOpen: dev, sea: true })).toBeNull()
  })
})
