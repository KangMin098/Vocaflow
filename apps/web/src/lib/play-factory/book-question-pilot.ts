// apps/web/src/lib/play-factory/book-question-pilot.ts
import lines from '../../../../../scripts/kids/voice/book-question-lines.json'
import corrections from '../../../../../scripts/kids/voice/book-question-corrections.json'
import stem from '../../../../../scripts/kids/voice/book-question-stem.json'
import index from '../../../../../scripts/kids/voice/book-question-index.json'
import type { BookQuestion } from '../play-content/motto'
import { checkBookMaterials } from './book-bundle'

type Page = { text: string; image: string }

/** 영어 질문은 낭독 순번을 쓴다. 대본·정답 근거·세 음원이 모두 일치할 때만 제안한다. */
export function proposedBookQuestions(book: { id: string; pages: Page[] }): BookQuestion[] | undefined {
  const pages = book.pages.filter(p => p.text.trim())
  const audio: Record<string, string> = index.guide
  const clips: Record<string, { text: string }> = index.clips
  const questions: BookQuestion[] = []
  for (const original of [...lines.clips, ...stem.clips].filter(c => c.bookId === book.id)) {
    const line = corrections.clips.find(c => c.id === original.id || c.id === original.id + '-v2') ?? original
    const key = 'book-questions/' + line.id
    const answer = pages[line.answerPage - 1]
    if (!audio[key] || clips[key]?.text !== line.text || !answer?.text.includes(line.evidence)) return
    const choices = line.pages.map(n => pages[n - 1])
    if (choices.some(p => !p?.image) || new Set(choices.map(p => p.image)).size !== choices.length) return
    questions.push({
      prompt: line.text, promptAudio: audio[key], answer: answer.image,
      choices: choices.map(p => ({ image: p.image, imageAlt: p.text.trim().slice(0, 80) })),
    })
  }
  if (!checkBookMaterials({ motto_questions: questions }, pages.length).length) return questions
}

/** 독립 검수로 교체한 녹음이 기존 초안에 남았는지 확인한다. */
export function hasSupersededAudio(bookId: string, questions: readonly BookQuestion[] = []): boolean {
  return corrections.clips.some(c => c.bookId === bookId && c.id.endsWith('-v2') &&
    questions.some(q => {
      const original = '/kids/media/voice-g1/book-questions/' + c.id.slice(0, -3)
      return q.promptAudio === original + '.wav' || q.promptAudio === original + '-clean.wav'
    }))
}
