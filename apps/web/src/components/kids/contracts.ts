// apps/web/src/components/kids/contracts.ts
import type { KidWord } from '@/lib/play-kid/drawables'

/** Content is published only after dictionary, illustration and recorded voice review. */
export type KidsWord = KidWord & { audio: string }
type ActivityBase = { id: string; instruction: string; instructionAudio: string }
export type KidsActivity =
  | (ActivityBase & { kind: 'listen'; target: KidsWord; choices: KidsWord[] })
  | (ActivityBase & { kind: 'trace'; letter: string; letterAudio: string })
  | (ActivityBase & { kind: 'initial'; target: KidsWord; choices: { letter: string; audio: string }[]; answer: string })
  | (ActivityBase & { kind: 'repeat'; target: KidsWord })
  | (ActivityBase & { kind: 'book'; pages: { image: string; imageAlt: string; audio: string; words: KidsWord[]; hotspots: { wordIndex: number; x: number; y: number }[] }[] })

export interface KidsCourse {
  id: string
  revision: string
  title: string
  welcomeAudio: string
  completeAudio: string
  activities: KidsActivity[]
}

export interface KidsProfile { id: string; name: string; avatar: 'seed' | 'shell' | 'leaf' }
export type KidsAvailability = { course: KidsCourse | null; reason: 'ready' | 'content_pending' | 'source_unavailable' }
export type KidsAttempt = { activityId: string; kind: KidsActivity['kind']; firstCorrect: boolean | null; assisted: boolean }

export function activityWords(activity: KidsActivity): KidsWord[] {
  if (activity.kind === 'listen') return [activity.target, ...activity.choices]
  if (activity.kind === 'initial' || activity.kind === 'repeat') return [activity.target]
  if (activity.kind === 'book') return activity.pages.flatMap(page => page.words)
  return []
}

/** Asset URLs are same-origin reviewed files, never arbitrary child-facing remote embeds. */
export function isKidsAsset(value: string): boolean {
  return /^\/kids\/media\/[a-zA-Z0-9/_-]+\.(mp3|m4a|mp4|wav|webp|png|svg)$/.test(value)
}

export function courseAssets(course: KidsCourse): string[] {
  return [...new Set([course.welcomeAudio, course.completeAudio, ...course.activities.flatMap(activity => [activity.instructionAudio, ...activityWords(activity).map(word => word.audio), ...(activity.kind === 'trace' ? [activity.letterAudio] : activity.kind === 'initial' ? activity.choices.map(choice => choice.audio) : activity.kind === 'book' ? activity.pages.flatMap(page => [page.image, page.audio]) : [])])])]
}

export function isCourseReady(course: KidsCourse, safeWords: ReadonlySet<string>): boolean {
  if (!course.id || !course.revision || course.activities.length !== 5) return false
  const kinds = new Set(course.activities.map(activity => activity.kind))
  if (kinds.size !== 5 || !isKidsAsset(course.welcomeAudio) || !isKidsAsset(course.completeAudio)) return false
  return course.activities.every(activity => {
    if (!isKidsAsset(activity.instructionAudio)) return false
    if (!activityWords(activity).every(word => safeWords.has(word.word) && isKidsAsset(word.audio))) return false
    switch (activity.kind) {
      case 'listen': return activity.choices.length >= 2 && activity.choices.length <= 4 && new Set(activity.choices.map(word => word.word)).size === activity.choices.length && activity.choices.some(word => word.word === activity.target.word)
      case 'trace': return /^[A-Z]$/.test(activity.letter) && isKidsAsset(activity.letterAudio)
      case 'initial': return activity.choices.length >= 2 && activity.choices.length <= 4 && activity.answer === activity.target.word[0]?.toUpperCase() && new Set(activity.choices.map(choice => choice.letter)).size === activity.choices.length && activity.choices.some(choice => choice.letter === activity.answer) && activity.choices.every(choice => /^[A-Z]$/.test(choice.letter) && isKidsAsset(choice.audio))
      case 'repeat': return true
      case 'book': return activity.pages.length > 0 && activity.pages.every(page => page.words.length > 0 && isKidsAsset(page.image) && isKidsAsset(page.audio) && page.hotspots.length > 0 && page.hotspots.every(spot => Number.isInteger(spot.wordIndex) && spot.wordIndex >= 0 && spot.wordIndex < page.words.length && Number.isFinite(spot.x) && Number.isFinite(spot.y) && spot.x >= 10 && spot.x <= 90 && spot.y >= 10 && spot.y <= 90))
    }
  })
}
