// apps/web/src/lib/play-content/reviewed-phonics-pictures.ts
// Display-only reuse of independently accepted pictures for exact empty bindings.
import approved from './reviewed-phonics-pictures.generated.json'
import additions from './reviewed-phonics-pictures-r34.generated.json'

export type DisplayPicture = { src: string; x: number; y: number; columns: number; rows: number }
type PictureWord = { word: string; ko?: string; picture?: DisplayPicture }
type Binding = { word: string; meanings: readonly string[]; original: DisplayPicture; picture: DisplayPicture }
const bindings = [...approved, ...additions] as readonly Binding[]
const byWord = new Map(bindings.map(binding => [binding.word, binding]))

/** Never guess by word alone, change authored answers, or override another sense. */
export function reviewedPhonicsWordPicture<T extends PictureWord>(word: T): Omit<T, 'picture'> & { picture?: DisplayPicture } {
  const item = byWord.get(word.word), pic = word.picture
  if (!item || !pic || !word.ko || !item.meanings.includes(word.ko)) return word
  const original = item.original
  if (pic.src !== original.src || pic.x !== original.x || pic.y !== original.y || pic.columns !== original.columns || pic.rows !== original.rows) return word
  return { ...word, picture: item.picture }
}
