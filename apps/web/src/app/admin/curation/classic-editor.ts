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
  checks?: Record<number, SceneCheck>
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

/** 원화가 포괄하는 원문 전체. 단서 앞뒤 한 문장만 보면 다른 사건으로 오인할 수 있다. */
export function picturePassage(source: ClassicSource, chapterIndex: number, pageNumber: number) {
  const pic = source.illustrations.find(p => p.chapterIndex === chapterIndex && p.pageNumber === pageNumber)
  const chapter = source.chapters.find(ch => ch.chapterIndex === chapterIndex)
  if (!pic || !chapter || !Number.isSafeInteger(pic.startParagraph) || !Number.isSafeInteger(pic.endParagraph)
    || pic.startParagraph < 0 || pic.endParagraph >= chapter.paragraphs.length
    || pic.startParagraph > pic.clueParagraph || pic.clueParagraph > pic.endParagraph) return []
  const offset = source.chapters.slice(0, source.chapters.indexOf(chapter)).reduce((n, ch) => n + ch.paragraphs.length, 0)
  return chapter.paragraphs.slice(pic.startParagraph, pic.endParagraph + 1).map((text, n) => ({
    number: offset + pic.startParagraph + n, text, clue: pic.startParagraph + n === pic.clueParagraph,
  }))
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

export type SceneCheck = {
  quote: string
  speaker: string
  cause: string
  suspense: string
  pictures: Record<number, string>
  conflict: boolean
  confirmed?: string
}

export function sceneNotes(d: ClassicDraft, i: number): SceneCheck {
  const c = d.checks?.[i]
  const text = (s: unknown) => typeof s === 'string' ? s : ''
  return {
    quote: text(c?.quote), speaker: text(c?.speaker), cause: text(c?.cause), suspense: text(c?.suspense),
    pictures: Object.fromEntries(d.units[i]!.paragraphs.map((_, n) => [n, text(c?.pictures?.[n])])),
    conflict: c?.conflict !== false, confirmed: text(c?.confirmed),
  }
}

export function sceneIssue(original: string[], d: ClassicDraft, i: number): string | null {
  const u = d.units[i]!
  const c = sceneNotes(d, i)
  const quote = c.quote.trim()
  if (quote.length < 3 || !original.slice(u.first_paragraph, u.last_paragraph + 1).some(p => p.includes(quote)))
    return '이 회차 원문에서 화자나 행동을 확인할 수 있는 구절을 그대로 옮기세요.'
  const notes = [c.speaker, c.cause, c.suspense].map(s => s.trim())
  if (notes.some(s => !s) || new Set(notes).size !== notes.length)
    return '화자와 시점, 행동의 이유, 다음 장면을 궁금하게 하는 단서를 각각 적으세요.'
  for (const p of d.placements.filter(p => p.unit === i)) {
    if (!c.pictures[p.after]?.trim()) return (p.after + 1) + '번째 문단의 실제 그림에서 인물·동작이나 사물을 확인하세요.'
    if (!p.reveal?.trim() || !u.paragraphs[p.after]?.includes(p.reveal))
      return (p.after + 1) + '번째 문단에 있는 공개 문구를 지정하세요.'
  }
  if (!u.paragraphs.length || u.paragraphs.some(p => !p.trim())) return '빈 영문 문단을 먼저 작성하세요.'
  if (c.conflict) return '원작과 그림, 제목, 앞뒤 장면이 일치하는지 확인하세요.'
  return null
}

// 편집 확인의 유효 범위. 독립 승인이나 권리 판정을 대신하지 않는다.
export async function sceneStamp(d: ClassicDraft, i: number): Promise<string> {
  const c = sceneNotes(d, i)
  const payload = [d.bookId, d.sourceHash, d.title, d.hook, d.entryEnd, i, d.units[i],
    d.units[i - 1]?.paragraphs.at(-1), d.units[i + 1]?.paragraphs[0],
    d.placements.filter(p => p.unit === i), { ...c, confirmed: undefined }]
  const bytes = new TextEncoder().encode(JSON.stringify(payload))
  const digest = await crypto.subtle.digest('SHA-256', bytes)
  return Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('')
}

export async function pendingScenes(source: ClassicSource, d: ClassicDraft) {
  const original = source.chapters.flatMap(ch => ch.paragraphs)
  const issues = await Promise.all(d.units.map(async (_, i) => {
    const issue = sceneIssue(original, d, i)
    if (issue) return issue
    return d.checks?.[i]?.confirmed === await sceneStamp(d, i) ? null : '현재 본문과 앞뒤 장면을 다시 확인하세요.'
  }))
  return issues.flatMap((issue, index) => issue ? [{ index, issue }] : [])
}
