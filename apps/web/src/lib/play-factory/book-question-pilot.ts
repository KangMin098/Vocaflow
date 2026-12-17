// apps/web/src/lib/play-factory/book-question-pilot.ts
import lines from '../../../../../scripts/kids/voice/book-question-lines.json'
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
  for (const line of lines.clips.filter(c => c.bookId === book.id)) {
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
