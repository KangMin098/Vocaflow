// apps/web/src/lib/play-content/stories.ts
import { PLAY_WORDS, EXPANSION_MEDIA } from './words'

/** An authored picture narrative, separate from word-card books and all mastery evidence. */
export const PLAY_PICNIC_STORY = {
  id: 'pip-picnic', image: `${EXPANSION_MEDIA}/story-picnic.webp`, columns: 2, rows: 2,
  scenes: [
    { id: 'sun-bag', x: 0, y: 0, motion: 'sun', description: '햇살 아래 핍이 가방을 들고 소풍을 떠나요.', caption: 'Sun. Bag.', words: [PLAY_WORDS.sun, PLAY_WORDS.bag], audio: `${EXPANSION_MEDIA}/story-picnic-1.wav` },
    { id: 'rain-tree', x: 1, y: 0, motion: 'rain', description: '비가 내려 핍이 나무 아래에서 잠시 쉬어요.', caption: 'Rain. Tree.', words: [PLAY_WORDS.rain, PLAY_WORDS.tree], audio: `${EXPANSION_MEDIA}/story-picnic-2.wav` },
    { id: 'family-door', x: 0, y: 1, motion: 'door', description: '핍이 문 앞에서 기다리는 가족을 만나요.', caption: 'Family. Door.', words: [PLAY_WORDS.family, PLAY_WORDS.door], audio: `${EXPANSION_MEDIA}/story-picnic-3.wav` },
    { id: 'happy-family', x: 1, y: 1, motion: 'together', description: '핍과 가족이 함께 모여 행복하게 소풍을 마쳐요.', caption: 'Happy. Family.', words: [PLAY_WORDS.happy, PLAY_WORDS.family], audio: `${EXPANSION_MEDIA}/story-picnic-4.wav` },
  ],
} as const
