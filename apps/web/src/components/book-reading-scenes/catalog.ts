// apps/web/src/components/book-reading-scenes/catalog.ts
import aliceLesson from './lessons/alice-hole.json'
import scarletLesson from './lessons/scarlet-halves.json'
import aliceScene from './data/a02.json'
import scarletScene from './data/s30.json'

const entries = [
  { id: 'alice-hole', bookId: '082c6916-c69d-4c80-bdd0-8e4015018799', start: 'but when the Rabbit actually', end: 'large rabbit-hole under the hedge', lesson: aliceLesson, scene: aliceScene },
  { id: 'scarlet-halves', bookId: 'b7706416-107f-4758-9402-f90603c7310c', start: 'He was bemoaning himself', end: 'I am the very man for him', lesson: scarletLesson, scene: scarletScene },
] as const

/** Only existing authorized chapter content is eligible. No fallback content or access bypass. */
export function resolveReadingScene(bookId: string | null, chapter: number | null, content: string, enabled: boolean) {
  if (!enabled || chapter !== 1) return null
  const entry = entries.find(item => item.bookId === bookId)
  if (!entry) return null
  const text = content.replace(/\s+/g, ' ')
  const from = text.indexOf(entry.start)
  const end = text.indexOf(entry.end, from)
  if (from < 0 || end < from || text.indexOf(entry.start, from + 1) >= 0) return null
  const excerpt = text.slice(from, end + entry.end.length)
  if (entry.lesson.cues.some(cue => excerpt.indexOf(cue.phrase) < 0 || excerpt.indexOf(cue.phrase) !== excerpt.lastIndexOf(cue.phrase))) return null
  if (!excerpt.includes(entry.lesson.anchor)) return null
  // The client artwork templates contain no chapter body. Only the authorized current reader
  // (or the exact server-gated development fixture) supplies text for source cue resolution.
  return { ...entry, scene: { ...entry.scene, text: excerpt }, excerpt }
}

/** Locate a phrase across the reader's word spans, excluding the scene controls themselves. */
export function sourceRange(root: HTMLElement, start: string, phrase: string): Range | null {
  const doc = root.ownerDocument
  const walker = doc.createTreeWalker(root, 4)
  const nodes: Text[] = []
  let node: Node | null
  while ((node = walker.nextNode())) {
    if (node.parentElement?.closest('[data-book-reading-scene],script,style,button,nav')) continue
    nodes.push(node as Text)
  }
  const text = nodes.map(item => item.data).join('')
  // Map normalized whitespace positions back to the actual DOM text offsets.
  const normalized: string[] = [], offsets: number[] = []
  for (let i = 0; i < text.length; i++) {
    const char = /\s/.test(text[i]!) ? ' ' : text[i]!
    if (char === ' ' && normalized.at(-1) === ' ') continue
    normalized.push(char); offsets.push(i)
  }
  const joined = normalized.join(''), scope = joined.indexOf(start)
  if (scope < 0 || joined.indexOf(start, scope + 1) >= 0) return null
  const at = joined.indexOf(phrase, scope)
  if (at < 0) return null
  const begin = offsets[at]!, finish = offsets[at + phrase.length - 1]! + 1
  const range = doc.createRange(); let cursor = 0, began = false
  for (const item of nodes) {
    const next = cursor + item.length
    if (!began && begin >= cursor && begin < next) { range.setStart(item, begin - cursor); began = true }
    if (began && finish <= next) { range.setEnd(item, finish - cursor); return range }
    cursor = next
  }
  return null
}
