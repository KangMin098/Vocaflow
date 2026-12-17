// apps/web/src/lib/play-factory/__tests__/slate-progress.test.ts
import { expect, it } from 'vitest'
import { slateProgress, type SlateBook } from '../slate-progress'

const question = { promptAudio: '/q.wav', choices: [{ image: '/a', imageAlt: 'bird' }, { image: '/b', imageAlt: 'cat' }], answer: '/a' }
const elements = {
  level: 1, page_words: [{ page: 1, text: 'Bird', words: ['bird'] }, { page: 2, text: 'Cat', words: ['cat'] }],
  narration: [{ page: 1, audio: '/1.wav' }, { page: 2, audio: '/2.wav' }],
  motto_questions: [question, question, question],
}
const row = { book_id: 'a', edition_id: null, revision: 1, status: 'approved', elements }
const book: SlateBook = { id: 'a', title: 'Animals', status: 'published', illustrations: [{ url: '/a' }, { url: '/b' }], slate: { stem: true }, bundles: [row] }

it('counts only active books and keeps source publication separate from approval', () => {
  expect(slateProgress([{ ...book, slate: { stem: true, excluded: false } }, { ...book, slate: null }, { ...book, bundles: [] }]))
    .toMatchObject([{ stem: true, published: true, approved: false, today: false }])
})
it('uses the latest original and counts each narrated page once', () => {
  const draft = { ...row, revision: 2, status: 'draft', elements: { ...elements, narration: [elements.narration[0], elements.narration[0]] } }
  expect(slateProgress([{ ...book, bundles: [row, draft, { ...row, revision: 3, edition_id: 'other' }] }]))
    .toMatchObject([{ draft: true, recorded: 1, complete: false, today: false }])
})
it('requires production approval, illustrations and real question audio fields', () => {
  const dev = { ...elements, release: 'dev' }
  const silent = { ...elements, motto_questions: [question, question, { ...question, promptAudio: '' }] }
  expect(slateProgress([book, { ...book, illustrations: [] }, { ...book, bundles: [{ ...row, elements: dev }] }, { ...book, bundles: [{ ...row, elements: silent }] }]))
    .toMatchObject([{ today: true }, { today: false }, { dev: true, today: false }, { questions: false, today: false }])
})
