// apps/web/src/lib/play-factory/__tests__/book-question-pilot.test.ts
import { expect, it } from 'vitest'
import { proposedBookQuestions } from '../book-question-pilot'

it('matches narration pages to illustrations after a blank insert and rejects changed evidence', () => {
  const pages = ['', 'Bird', 'Egret', 'Cow', 'Elephant', 'Cicada', 'Firefly', 'Spider', 'Octopus'].map((text,i) => ({ text, image: '/picture/' + i }))
  const book = { id: 'd2955483-4c51-4176-89bd-f1f1feaae2d8', pages }
  const questions = proposedBookQuestions(book)
  expect(questions?.map(q => q.answer)).toEqual(['/picture/5', '/picture/4', '/picture/8'])
  expect(questions?.every(q => q.promptAudio.endsWith('.wav'))).toBe(true)
  pages[5].text = 'Other animal'
  expect(proposedBookQuestions(book)).toBeUndefined()
})
