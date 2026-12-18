// apps/web/src/components/kids/guide/reader-seek.ts
import { splitSentences } from '@/lib/play-content/sentences'
import type { GuideBook } from './guide-types'

type Page = GuideBook['pages'][number]

export function pageSegments(page: Page | undefined, cuts: number[] = []) {
  const text = page?.text ?? ''
  const sentences = splitSentences(text)
  const aligned = !!page?.voice?.length && page.voice.length === sentences.length &&
    page.voice.every((v, i) => v.text.trim().replace(/\s+/g, ' ') === sentences[i])
  // 문장 번호가 원문과 일치하는 빈 줄만 문단 경계로 사용한다.
  const blocks = text.split(/\r?\n\s*\r?\n/).map(splitSentences).filter(block => block.length)
  const lines = blocks.flat()
  let start = 0
  const paragraphs = blocks.length > 1 && lines.length === sentences.length && lines.every((line, i) => line === sentences[i])
    ? blocks.map(block => {
      const from = start
      start += block.length
      return { from, to: start }
    }) : []
  // 글을 나누는 데는 소리가 필요 없다. 재생은 원문과 맞는 음성이 있을 때만 허용한다.
  const editable = !paragraphs.length && sentences.length > 1
  const boundaries = editable ? Array.from(new Set(cuts.filter(n => Number.isInteger(n) && n > 0 && n < sentences.length))).sort((a, b) => a - b) : []
  if (boundaries.length) {
    const ends = [...boundaries, sentences.length]
    ends.forEach((to, i) => paragraphs.push({ from: ends[i - 1] ?? 0, to }))
  }
  return { sentences, aligned, paragraphs, editable, boundaries, unit: boundaries.length ? '내 구간' : '문단' }
}

export function narrationSteps(pages: GuideBook['pages'], page: number, index: number, byParagraph: boolean, segments: ReturnType<typeof pageSegments>, previousCuts?: number[]) {
  const { aligned, paragraphs, sentences } = segments
  const grouped = aligned && byParagraph && paragraphs.length > 0
  const position = grouped ? paragraphs.findIndex(p => index < p.to) : aligned ? index : page
  const count = grouped ? paragraphs.length : aligned ? sentences.length : pages.length
  function target(direction: -1 | 1) {
    const step = position + direction
    if (aligned && step >= 0 && step < count) {
      return { page, sentence: grouped ? paragraphs[step].from : step }
    }
    const next = page + direction
    const scene = pages[next]
    if (!scene || (!scene.voice?.length && !scene.audio)) return null
    if (direction === 1 || !aligned) return { page: next, sentence: 0 }
    const previous = pageSegments(scene, previousCuts)
    const sentence = !previous.aligned ? 0 : grouped ? previous.paragraphs.at(-1)?.from ?? 0 : previous.sentences.length - 1
    return { page: next, sentence }
  }
  return { position, count, grouped, unit: grouped ? segments.unit : aligned ? '문장' : '쪽', previous: target(-1), next: target(1) }
}
