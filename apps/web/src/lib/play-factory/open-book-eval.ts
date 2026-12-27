// apps/web/src/lib/play-factory/open-book-eval.ts
// 읽어 줄 책·그림 산책 관문 입력 만들기(계약 판 11) — 꾸러미 elements·책 행·쓰임 판정에서 open-book-gate 입력을 모아 판정한다.
// 재고(band-stock-server)·개발 발행(dev-release-server)·스크립트가 같이 쓴다. 쓰기·네트워크 없음(파일 해시는 부르는 쪽이 넘긴다).
import { readWordCount, type WordCountBasis } from './book-bundle'
import { narrationStateOf } from './band-stock'
import { readAloudGate, readReadAloudLayer, readSoloReadLayer, readWalkLayer, soloReadGate, walkGate, type GatePage, type OpenBookKind, type OpenGateResult } from './open-book-gate'
import { bookPagesSha, readAloudQuestionsSha, walkLayerSha } from './open-book-sha'
import { readPremeet } from './story-words'
import { readNarrationV2 } from '@/lib/play-content/narration'
import { wordClipSrc } from '@/lib/play-content/voice'

export interface OpenBookRow { license_ok: boolean; age_band: string | null; illustrations: unknown }
export interface Ill { url?: string; alt?: string; idx?: number }

/** 삽화 차례(idx)대로. */
export function sortedIlls(illustrations: unknown): Ill[] {
  return (Array.isArray(illustrations) ? (illustrations as Ill[]) : []).slice().sort((a, b) => (a.idx ?? 0) - (b.idx ?? 0))
}

/** 글 없는 책인가 — word_count 0 또는 wordless 층. 그림 산책 관문을 쓴다. */
export function isWalkBundle(elements: unknown): boolean {
  return readWordCount(elements) === 0 || !!(elements as { wordless?: unknown } | null)?.wordless
}

const clean = (s: string) => s.trim().replace(/\s+/g, ' ')

/**
 * 낭독 문장 글 ↔ 쪽 글 대조 — 앱(guide-server bundleToGuideBook)과 같은 쪽 번호(글 있는 삽화만 1부터).
 * 쪽 글과 그 쪽 문장을 이은 글이 다르면 그 쪽 문장 id 전부, 글 있는 쪽에 문장이 없으면 'page:N'.
 */
export function narrationTextMismatch(elements: unknown, ills: readonly Ill[]): string[] {
  const v2 = readNarrationV2(elements)
  if (!v2) return []
  const textPages = ills.filter((i) => (i.alt ?? '').trim())
  const out: string[] = []
  textPages.forEach((ill, i) => {
    const mine = v2.sentences.filter((s) => s.page === i + 1)
    if (!mine.length) { out.push(`page:${i + 1}`); return }
    if (clean(mine.map((s) => s.text).join(' ')) !== clean(ill.alt ?? '')) out.push(...mine.map((s) => s.id))
  })
  return out
}

/** 또렷한 벌 클립(되풀이 문장 포함, 주소별 하나) — 파일 해시 대조용. */
export function clearClips(elements: unknown): { id: string; url: string; sha256: string }[] {
  const v2 = readNarrationV2(elements)
  const seen = new Map<string, { id: string; url: string; sha256: string }>()
  for (const s of v2?.sentences ?? []) if (s.clear && !seen.has(s.clear.url)) seen.set(s.clear.url, { id: s.id, url: s.clear.url, sha256: s.clear.sha256 })
  return [...seen.values()]
}

export interface OpenBookEval extends OpenGateResult { kind: OpenBookKind }

/**
 * 관문 판정 — 글 없는 책은 그림 산책, 그 밖은 읽어 줄 책. clipFileMismatch 를 주면 파일 해시까지 본다.
 * 계약 판 19 §46: 읽어 줄 책 관문을 못 넘고 혼자 읽기 층(elements.solo_read)이 있으면 혼자 읽기 관문 결과를 낸다(읽어 줄 책이 통과하면 그것이 먼저).
 */
export function evalOpenBook(elements: Record<string, unknown>, book: OpenBookRow, usageDevOk: boolean, opts: { clipFileMismatch?: string[]; wordClip?: (id: string | undefined) => string | null } = {}): OpenBookEval {
  const ills = sortedIlls(book.illustrations)
  const pages: GatePage[] = ills.map((i) => ({ text: (i.alt ?? '').trim(), image: typeof i.url === 'string' && /^https?:\/\//.test(i.url) }))
  const basis = (elements as { word_count_basis?: WordCountBasis }).word_count_basis
  const excluded = Array.isArray(basis?.excluded) ? basis!.excluded : []
  const common = { kidsRightsOk: book.age_band === 'kids' && book.license_ok, usageDevOk, pages, excluded }
  if (isWalkBundle(elements)) {
    const layer = readWalkLayer(elements)
    return { kind: 'picture_walk', ...walkGate({ ...common, layer, walkSha: layer ? walkLayerSha(layer) : null }) }
  }
  const layer = readReadAloudLayer(elements)
  const premeet = readPremeet(elements).words
  const clip = opts.wordClip ?? ((id) => wordClipSrc(id))
  const pagesSha = bookPagesSha(ills.map((i) => ({ text: i.alt ?? '', url: i.url ?? '' })))
  const aloud = readAloudGate({
    ...common,
    narration: narrationStateOf(elements),
    narrationTextMismatch: narrationTextMismatch(elements, ills),
    ...(opts.clipFileMismatch ? { clipFileMismatch: opts.clipFileMismatch } : {}),
    layer,
    questionsSha: layer ? readAloudQuestionsSha(layer.questions) : null,
    pagesSha,
    premeetWords: premeet.map((w) => w.word),
    premeetWithClip: premeet.filter((w) => clip(w.clips?.[0]) || clip(w.clips?.[1])).map((w) => w.word),
  })
  const solo = aloud.ok ? null : readSoloReadLayer(elements)
  if (solo) {
    return {
      kind: 'solo_read',
      ...soloReadGate({ kidsRightsOk: common.kidsRightsOk, pages, excluded, layer: solo, questionsSha: readAloudQuestionsSha(solo.questions), pagesSha, premeetWords: premeet.map((w) => w.word) }),
    }
  }
  return { kind: 'read_aloud', ...aloud }
}

/**
 * 쓰임 판정(play_usage)을 읽을 메타 — 카탈로그 행(library_seed_catalog.curation_meta)이 정본.
 * 카탈로그가 받지 않는 자체 이야기(source manual — 카탈로그 source 검사 제약 밖)만 책 행 curation_metadata 에서 읽는다.
 */
export function usageMetaOf(catalogMeta: unknown, book: { source?: string | null; curation_metadata?: unknown }): unknown {
  if (catalogMeta != null) return catalogMeta
  return book.source === 'manual' ? book.curation_metadata ?? null : null
}
