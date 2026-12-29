// apps/web/src/components/kids/activities/titles.ts
// 아이 화면에 보이는·읽히는 활동 이름(영어, R9). 보호자 화면의 한국어 이름은 registry 의 name 이 맡는다.
import type { KidsActivity } from '../contracts'

export const ACTIVITY_TITLES: Record<KidsActivity['kind'], string> = {
  listen: 'Listen', trace: 'Trace', initial: 'First sound', final: 'Last sound', 'case-match': 'Letter pairs',
  repeat: 'Repeat', book: 'Read', 'listen-order': 'Listen & order', 'listen-color': 'Colour', 'listen-find': 'Find it',
  'sound-compare': 'Compare', 'listen-move': 'Move', 'picture-card': 'Pictures', 'picture-match': 'Match',
  'word-find': 'Find words', 'word-bingo': 'Bingo', chant: 'Chant', 'missing-letter': 'Fill in', 'letter-tiles': 'Letters',
  'spell-pick': 'Spell', 'sentence-picture': 'Pick a picture', 'sight-pop': 'Word pop', 'word-sort': 'Sort',
  'word-change': 'Change', 'sentence-build': 'Build', 'read-match': 'Read & match', 'odd-one-out': 'Odd one out',
  'rhyme-match': 'Rhyme', 'read-pick': 'Read & pick', 'scene-order': 'Order', 'sentence-blank': 'Fill in',
  'listen-story': 'Story time', 'read-alone': 'Read alone', 'say-picture': 'Describe', 'say-frame': 'Speak',
  'write-picture': 'Write', 'write-frame': 'Write',
}
