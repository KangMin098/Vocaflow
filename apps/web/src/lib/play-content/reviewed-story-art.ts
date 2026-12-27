// apps/web/src/lib/play-content/reviewed-story-art.ts
// Display-only local art. Published data, answer identity and media receipts remain untouched.
import reviewed from './reviewed-story-art.generated.json'

const table = reviewed as Readonly<Record<string, readonly { text: string; src: string }[]>>
const normalize = (text: string) => text.normalize('NFC').trim().replace(/\s+/g, ' ').replace(/[’‘]/g, "'")

/** A known own-story ID, exact page and unchanged sentence are all required. */
export function reviewedStoryImage(source: string, page: number, text: string): string {
  if (!Number.isInteger(page) || page < 0) return source
  const match = source.match(/\/(?:own-stories|papercut\/story)\/(unit-fit-[a-z0-9-]+)\//)
  const item = match ? table[match[1]]?.[page] : undefined
  return item && normalize(item.text) === normalize(text) ? item.src : source
}

/** Render a choice/cover from the same page without changing its answer value. */
export function reviewedBookImage(pages: readonly { image: string; text: string }[], source: string): string {
  const index = pages.findIndex(page => page.image === source)
  return index < 0 ? source : reviewedStoryImage(source, index, pages[index].text)
}
