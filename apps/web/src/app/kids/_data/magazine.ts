// apps/web/src/app/kids/_data/magazine.ts
import type { PlayLibraryBook } from '@/components/kids/PlayLibrary'
import type { KidsWord } from '@/components/kids/contracts'
import { PLAY_STORIES, playStoryWordsAllowed, type PlayStory } from '@/lib/play-content/stories'
import { kstDate } from './curriculum'
import type { PlayWorksheetState } from './worksheets-server'

const themes = [
  { id: 'sky', title: '하늘을 만나요', words: ['sun', 'moon', 'star', 'rain'] },
  { id: 'family', title: '함께 떠나는 소풍', words: ['family', 'happy', 'bag', 'door'] },
  { id: 'colors', title: '알록달록 그림 여행', words: ['red', 'blue', 'yellow', 'green'] },
  { id: 'nature', title: '나무 아래에서', words: ['tree', 'sun', 'rain', 'water'] },
] as const
export type PlayMagazine = { available: false } | {
  available: true; id: string; from: string; to: string; theme: string; title: string
  guideAudio: string; words: KidsWord[]; story: boolean; storyId: string | null
  books: { courseId: string; revision: string }[]
  worksheet: { id: string; title: string } | null
  worksheetStatus: 'ready' | 'preparing' | 'unavailable'
}

/** Weekly selection of already vetted source references, not new authored issues or learning evidence. */
export function projectPlayMagazine(books: readonly PlayLibraryBook[], vettedWords: readonly KidsWord[], worksheets: PlayWorksheetState | undefined, now: Date, storySources: readonly PlayStory[] = PLAY_STORIES): PlayMagazine {
  if (!Number.isFinite(now.getTime())) return { available: false }
  const today = kstDate(now), local = Date.parse(`${today}T00:00:00+09:00`)
  const monday = local - ((new Date(local + 9 * 3600000).getUTCDay() + 6) % 7) * 86400000
  const week = Math.floor((monday - Date.parse('2026-01-05T00:00:00+09:00')) / (7 * 86400000))
  const index = ((week % themes.length) + themes.length) % themes.length, theme = themes[index]
  const uniqueWords = [...new Map(vettedWords.map(word => [word.word, word])).values()]
  const allowed = new Set(uniqueWords.map(word => word.word))
  const words = [...uniqueWords.filter(word => theme.words.some(value => value === word.word)), ...uniqueWords.filter(word => !theme.words.some(value => value === word.word))].slice(0, 4)
  const seen = new Set<string>()
  const candidates = books.filter(book => {
    const key = JSON.stringify(book.activity.pages.map(page => [page.image, page.words.map(word => word.word)]))
    if (seen.has(key) || !book.activity.pages.length || !book.activity.pages.every(page => page.words.length && page.words.every(word => allowed.has(word.word)))) return false
    seen.add(key); return true
  }).sort((a, b) => `${a.courseId}:${a.revision}`.localeCompare(`${b.courseId}:${b.revision}`, 'en'))
  const offset = candidates.length ? ((week % candidates.length) + candidates.length) % candidates.length : 0
  const rotated = [...candidates.slice(offset), ...candidates.slice(0, offset)]
  const score = (book: PlayLibraryBook) => new Set(book.activity.pages.flatMap(page => page.words.map(word => word.word)).filter(word => theme.words.some(value => value === word))).size
  const selected = rotated.sort((a, b) => score(b) - score(a)).slice(0, 2)
  if (selected.length < 2 || words.length < 2) return { available: false }
  const worksheet = worksheets?.available ? worksheets.units[0] : undefined
  // Rotate only complete, currently vetted stories. A missing word never gets a fallback.
  const stories = storySources.filter(story => playStoryWordsAllowed(story, allowed))
  const story = stories.length ? stories[((week % stories.length) + stories.length) % stories.length] : undefined
  return {
    available: true, id: `weekly-${kstDate(new Date(monday))}`, from: kstDate(new Date(monday)), to: kstDate(new Date(monday + 6 * 86400000)), theme: theme.id, title: theme.title,
    guideAudio: `/kids/media/expansion/magazine-${theme.id}-v1.wav`, words,
    story: Boolean(story), storyId: story?.id ?? null,
    books: selected.map(book => ({ courseId: book.courseId, revision: book.revision })),
    worksheet: worksheet ? { id: worksheet.id, title: worksheet.title } : null,
    worksheetStatus: !worksheets?.available ? 'unavailable' : worksheet ? 'ready' : 'preparing',
  }
}
