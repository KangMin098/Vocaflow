// apps/web/src/lib/play-content/stories.ts
import { PLAY_WORDS, EXPANSION_MEDIA } from './words'
import type { KidsWord } from '@/components/kids/contracts'

export interface PlayStory {
  id: string; title: string; image: string; columns: 2; rows: 2
  revision?: number; publicationHash?: string; captionWordPlayback?: boolean
  sourceWords?: readonly string[]
  scenes: readonly { id: string; x: number; y: number; motion: 'sun' | 'rain' | 'door' | 'together' | 'none'; description: string; caption: string; words: readonly KidsWord[]; audio: string }[]
}

/** Published scene audio never silently substitutes unrelated individual word recordings. */
export function playStoryWordsAllowed(story: PlayStory, allowed: ReadonlySet<string>): boolean {
  const words = story.sourceWords ?? story.scenes.flatMap(scene => scene.words.map(word => word.word))
  return words.length > 0 && words.every(word => allowed.has(word))
}

/** An authored picture narrative, separate from word-card books and all mastery evidence. */
export const PLAY_PICNIC_STORY = {
  id: 'pip-picnic', title: '핍의 소풍', image: `${EXPANSION_MEDIA}/story-picnic.webp`, columns: 2, rows: 2,
  scenes: [
    { id: 'sun-bag', x: 0, y: 0, motion: 'sun', description: '햇살 아래 핍이 가방을 들고 소풍을 떠나요.', caption: 'Sun. Bag.', words: [PLAY_WORDS.sun, PLAY_WORDS.bag], audio: `${EXPANSION_MEDIA}/story-picnic-1.wav` },
    { id: 'rain-tree', x: 1, y: 0, motion: 'rain', description: '비가 내려 핍이 나무 아래에서 잠시 쉬어요.', caption: 'Rain. Tree.', words: [PLAY_WORDS.rain, PLAY_WORDS.tree], audio: `${EXPANSION_MEDIA}/story-picnic-2.wav` },
    { id: 'family-door', x: 0, y: 1, motion: 'door', description: '핍이 문 앞에서 기다리는 가족을 만나요.', caption: 'Family. Door.', words: [PLAY_WORDS.family, PLAY_WORDS.door], audio: `${EXPANSION_MEDIA}/story-picnic-3.wav` },
    { id: 'happy-family', x: 1, y: 1, motion: 'together', description: '핍과 가족이 함께 모여 행복하게 소풍을 마쳐요.', caption: 'Happy. Family.', words: [PLAY_WORDS.happy, PLAY_WORDS.family], audio: `${EXPANSION_MEDIA}/story-picnic-4.wav` },
  ],
} as const

/** Shared bread and milk, heard as familiar words; never a comprehension grade. */
export const PLAY_SNACK_STORY = {
  id: 'pip-snack', title: '핍의 간식 나눔', image: `${EXPANSION_MEDIA}/story-snack-v1.webp`, columns: 2, rows: 2,
  scenes: [
    { id: 'bread-cup', x: 0, y: 0, motion: 'none', description: '핍이 탁자에 빵과 손잡이 컵을 준비해요.', caption: 'Bread. Cup.', words: [PLAY_WORDS.bread, PLAY_WORDS.cup], audio: `${EXPANSION_MEDIA}/story-snack-v1-1.wav` },
    { id: 'milk-cup', x: 1, y: 0, motion: 'none', description: '어른과 함께 흰 우유를 컵에 천천히 따라요.', caption: 'Milk. Cup.', words: [PLAY_WORDS.milk, PLAY_WORDS.cup], audio: `${EXPANSION_MEDIA}/story-snack-v1-2.wav` },
    { id: 'bread-family', x: 0, y: 1, motion: 'none', description: '핍과 가족이 빵 조각을 함께 나누며 웃어요.', caption: 'Bread. Family.', words: [PLAY_WORDS.bread, PLAY_WORDS.family], audio: `${EXPANSION_MEDIA}/story-snack-v1-3.wav` },
    { id: 'happy-family', x: 1, y: 1, motion: 'none', description: '핍과 가족이 컵을 들고 편안하게 웃으며 간식 시간을 마쳐요.', caption: 'Happy. Family.', words: [PLAY_WORDS.happy, PLAY_WORDS.family], audio: `${EXPANSION_MEDIA}/story-snack-v1-4.wav` },
  ],
} as const satisfies PlayStory

export const PLAY_STORIES: readonly PlayStory[] = [PLAY_PICNIC_STORY, PLAY_SNACK_STORY]
