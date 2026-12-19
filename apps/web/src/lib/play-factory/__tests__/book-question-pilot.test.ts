// apps/web/src/lib/play-factory/__tests__/book-question-pilot.test.ts
import { expect, it } from 'vitest'
import { hasSupersededAudio, proposedBookQuestions } from '../book-question-pilot'

it('matches narration pages to illustrations after a blank insert and rejects changed evidence', () => {
  const pages = ['', 'Bird', 'Egret', 'Cow', 'Elephant', 'Cicada', 'Firefly', 'Spider', 'Octopus'].map((text,i) => ({ text, image: '/picture/' + i }))
  const book = { id: 'd2955483-4c51-4176-89bd-f1f1feaae2d8', pages }
  const questions = proposedBookQuestions(book)
  expect(questions?.map(q => q.answer)).toEqual(['/picture/5', '/picture/4', '/picture/7'])
  expect(questions?.every(q => q.promptAudio.endsWith('.wav'))).toBe(true)
  pages[5].text = 'Other animal'
  expect(proposedBookQuestions(book)).toBeUndefined()
})

it('holds the rejected drone audio only for the affected title and take', () => {
  const id = '6e8b3442-1404-4172-865b-3dcd6c5848d9'
  const question = (take: string) => ({ promptAudio: '/kids/media/voice-g1/book-questions/' + id + '-q1' + take + '.wav', choices: [], answer: '' })
  expect(hasSupersededAudio(id, [question('')])).toBe(true)
  expect(hasSupersededAudio(id, [question('-v2')])).toBe(false)
  expect(hasSupersededAudio('other', [question('')])).toBe(false)
  const third = (take: string) => ({ ...question(''), promptAudio: '/kids/media/voice-g1/book-questions/' + id + '-q3' + take + '.wav' })
  expect(hasSupersededAudio(id, [third('-clean')])).toBe(true)
  expect(hasSupersededAudio(id, [third('-v2-clean')])).toBe(false)
  expect(hasSupersededAudio(id, [question('-v2-clean'), third('')])).toBe(true)
})
