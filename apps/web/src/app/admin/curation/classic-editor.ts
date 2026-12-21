// apps/web/src/app/admin/curation/classic-editor.ts
import type { ClassicRewriteUnit } from '@vocaflow/library-pipeline/story'
import type { ClassicSource } from '@/lib/library/story/classic-source'

export const CAROL_ID = '66b084a0-72a1-414a-98ea-3c27308772fc'
export type ClassicDraft = {
  schema: 'classic-draft@1'
  bookId: string
  sourceHash: string
  originalLanguage: string
  translator: string | null
  title: string
  hook: string
  entryEnd?: number
  units: ClassicRewriteUnit[]
  placements: { chapterIndex: number; pageNumber: number; unit: number; after: number; reveal: string }[]
}

/** 그림의 단서 위치는 장 안에서 센다. 실제 원문의 앞뒤 발화를 함께 확인한다. */
export function illustrationContext(source: ClassicSource, chapterIndex: number, pageNumber: number) {
  const pic = source.illustrations.find(p => p.chapterIndex === chapterIndex && p.pageNumber === pageNumber)
  if (!pic) return null
  let offset = 0
  for (const chapter of source.chapters) {
    if (chapter.chapterIndex === chapterIndex) {
      const at = pic.clueParagraph
      if (!Number.isSafeInteger(at) || at < 0 || at >= chapter.paragraphs.length) return null
      const start = Math.max(0, at - 1)
      return chapter.paragraphs.slice(start, at + 2).map((text, i) => ({
        number: offset + start + i, text, clue: start + i === at,
      }))
    }
    offset += chapter.paragraphs.length
  }
  return null
}

export function classicTemplate(source: ClassicSource): ClassicDraft {
  let offset = 0
  const placements: ClassicDraft['placements'] = []
  const units = source.chapters.map((ch, unit) => {
    const first = offset
    offset += ch.paragraphs.length
    const pictures = source.illustrations.filter(p => p.chapterIndex === ch.chapterIndex)
    pictures.forEach(({ chapterIndex, pageNumber }, after) =>
      placements.push({ chapterIndex, pageNumber, unit, after, reveal: '' }))
    return {
      first_paragraph: first, last_paragraph: offset - 1, title: ch.title ?? String(ch.chapterIndex),
      paragraphs: Array.from({ length: pictures.length || 1 }, () => ''),
      observation: '', rationale: '', reader_expectation: '',
    }
  })
  return { schema: 'classic-draft@1', bookId: source.bookId, sourceHash: source.sourceHash,
    originalLanguage: '', translator: null, title: source.title, hook: '', units, placements }
}

// 본문과 문단 범위는 buildClassicRewrite에서 검사한다. 임의 URL, 대체 텍스트, 그림 교체를 받지 않는다.
export function placementError(source: ClassicSource, draft: ClassicDraft): string | null {
  if (draft?.schema !== 'classic-draft@1' || draft.bookId !== source.bookId || draft.sourceHash !== source.sourceHash)
    return '도서 또는 원문·삽화 버전이 다릅니다. 도서를 다시 열고 변경된 장면을 대조하세요.'
  if (!Array.isArray(draft.units) || !Array.isArray(draft.placements) ||
    draft.placements.length !== source.illustrations.length) return '원서 삽화를 순서대로 한 번씩 연결하세요.'
  const starts = new Map<number, number>()
  const lengths = new Map<number, number>()
  let offset = 0
  for (const ch of source.chapters) {
    starts.set(ch.chapterIndex, offset)
    lengths.set(ch.chapterIndex, ch.paragraphs.length)
    offset += ch.paragraphs.length
  }
  let lastUnit = -1
  let lastAfter = -1
  for (const [i, pic] of source.illustrations.entries()) {
    if (!Number.isSafeInteger(pic.clueParagraph) || pic.clueParagraph < 0 ||
        pic.clueParagraph >= (lengths.get(pic.chapterIndex) ?? 0))
      return `${pic.chapterIndex}장 ${pic.pageNumber}쪽의 삽화 단서가 해당 장의 범위를 벗어났습니다.`
    const p = draft.placements[i]
    const scene = p && draft.units[p.unit]
    const clue = starts.get(pic.chapterIndex)! + pic.clueParagraph
    if (!p || p.chapterIndex !== pic.chapterIndex || p.pageNumber !== pic.pageNumber ||
      Object.keys(p).some(k => !['chapterIndex', 'pageNumber', 'unit', 'after', 'reveal'].includes(k)) ||
      !Number.isSafeInteger(p.unit) || !Number.isSafeInteger(p.after) || p.unit < lastUnit ||
      (p.unit === lastUnit && p.after <= lastAfter) || !scene || !Array.isArray(scene.paragraphs) ||
      clue < scene.first_paragraph || clue > scene.last_paragraph ||
      typeof p.reveal !== 'string' || p.reveal.trim().length < 3 ||
      typeof scene.paragraphs[p.after] !== 'string' || !scene.paragraphs[p.after]!.includes(p.reveal))
      return `${pic.chapterIndex}장 ${pic.pageNumber}쪽의 순서와 원문 단서, 각색 문단에 실제로 있는 공개 문구를 확인하세요.`
    lastUnit = p.unit
    lastAfter = p.after
  }
  return null
}
