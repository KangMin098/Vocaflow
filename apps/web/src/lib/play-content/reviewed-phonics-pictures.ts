// apps/web/src/lib/play-content/reviewed-phonics-pictures.ts
// Display-only reuse of independently accepted pictures for exact empty bindings.
import materials from './reviewed-phonics-material-r57.generated.json'
import approved from './reviewed-phonics-pictures.generated.json'
import additions from './reviewed-phonics-pictures-r34.generated.json'
import contextReuse from './reviewed-phonics-pictures-r35.generated.json'
import diagrams from './reviewed-phonics-pictures-r36.generated.json'
import scenes from './reviewed-phonics-pictures-r37.generated.json'
import unitScenes from './reviewed-phonics-pictures-r38.generated.json'
import contextScenes from './reviewed-phonics-pictures-r39.generated.json'
import repairedScenes from './reviewed-phonics-pictures-r40.generated.json'
import priority from './reviewed-phonics-pictures-r43.generated.json'
import lessonScenes from './reviewed-phonics-pictures-r44.generated.json'
import sentenceSources from './sentence-picture-sources.json'
import activityScenes from './reviewed-phonics-pictures-r45.generated.json'
import motionScenes from './reviewed-phonics-pictures-r46.generated.json'
import contextRepairs from './reviewed-phonics-pictures-r48.generated.json'
import finalScenes from './reviewed-phonics-pictures-r50.generated.json'
import companionArt from './reviewed-phonics-pictures-r56.generated.json'
import bookScenes from './reviewed-phonics-pictures-r54.generated.json'
import feltBlanks from './reviewed-phonics-pictures-r58.generated.json'
import restrictionReuse from './reviewed-phonics-restriction-reuse.generated.json'

export type DisplayPicture = { src: string; x: number; y: number; columns: number; rows: number }
export type PictureCue = 'payment' | 'route' | 'distance' | 'voice'
type PictureWord = { word: string; ko?: string; picture?: DisplayPicture }
type Binding = { word: string; meanings: readonly string[]; original: DisplayPicture; picture: DisplayPicture; pictureCue?: PictureCue; comparisonPicture?: DisplayPicture }
const bindings = [...approved, ...additions, ...contextReuse, ...diagrams, ...scenes, ...unitScenes, ...contextScenes, ...repairedScenes, ...restrictionReuse, ...priority, ...lessonScenes, ...activityScenes, ...motionScenes, ...contextRepairs, ...finalScenes, ...bookScenes, ...companionArt, ...feltBlanks] as readonly Binding[]
const materialByWord = new Map(materials.map(row => [row.word, row]))
const byWord = new Map(bindings.map(binding => [binding.word, binding]))
/** The binding the runtime uses for a word (later deliveries win) — for tests that check the shipped picture. */
export function reviewedPhonicsBinding(word: string): Binding | undefined { return byWord.get(word) }

/** Never guess by word alone, change authored answers, or override another sense. */
export function reviewedPhonicsWordPicture<T extends PictureWord>(word: T): Omit<T, 'picture'> & { picture?: DisplayPicture; pictureCue?: PictureCue; comparisonPicture?: DisplayPicture } {
  const item = byWord.get(word.word), pic = word.picture
  if (!item || !pic || !word.ko || !item.meanings.includes(word.ko)) return word
  const original = item.original
  if (pic.src !== original.src || pic.x !== original.x || pic.y !== original.y || pic.columns !== original.columns || pic.rows !== original.rows) return word
  const replacement = materialByWord.get(item.word)
  const picture = replacement?.source === item.picture.src && item.picture.columns === 1 && item.picture.rows === 1
    ? { ...item.picture, src: replacement.display }
    : item.picture
  return { ...word, picture, ...(item.pictureCue ? { pictureCue: item.pictureCue } : {}), ...(item.comparisonPicture ? { comparisonPicture: item.comparisonPicture } : {}) }
}

/** A sentence choice stores the original URL as its answer. Replace only its rendered image. */
export function sentenceChoiceDisplay(activityId: string, src: string, alt: string) {
  const source = sentenceSources.find(item => item.src === src && item.alt === alt && item.refs.includes(activityId))
  if (!source) return src
  if (source.sceneOnly) return source.display
  const binding = byWord.get(source.word)
  if (!binding || binding.picture.src !== source.display || binding.picture.columns !== 1 || binding.picture.rows !== 1) return src
  return binding.picture.src
}

/** The listening set teaches two names for one object. Never alias graded choices. */
export function chantPicture<T extends PictureWord>(word: T, words: readonly T[]): T {
  if (word.word !== 'telephone' || reviewedPhonicsWordPicture(word) === word) return word
  const peer = words.find(other => other.word === 'phone' && other.ko === word.ko)
  if (!peer) return word
  const displayed = reviewedPhonicsWordPicture(peer)
  return displayed === peer ? word : { ...word, picture: displayed.picture }
}
