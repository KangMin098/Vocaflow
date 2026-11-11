// packages/library-pipeline/src/rights/translation-rights.ts
// 번역 저작물 권리 분류 — copyright_safe_in_kr 는 **저자** 사망연도·license 만 본다(DB 트리거).
// 번역본은 번역자에게 별도 저작권이 있어 저자 사후 70년만으로 KR 안전을 말할 수 없다
// (docs/final/review/J08-rights-decision-20261112.md · FINAL_LEDGER B03).
//
// 이 모듈은 순수 함수만 둔다 — DB·네트워크 없음, 시각은 `nowYear` 로 주입.
// node 24 의 타입 제거로 scripts/*.mjs 가 직접 import 하므로 erasable 문법만 쓴다(enum 금지).

export type TranslationRightsStatus = 'original' | 'translation_verified' | 'translation_unverified'

export interface TranslationRightsMeta {
  source?: string | null
  source_id?: string | null
  author?: string | null
  /** 본문 언어 (library_books.language) */
  language?: string | null
  /** 원작 언어 — 원천이 알려 줄 때만 */
  original_language?: string | null
  /** 번역자 이름 (Gutenberg RDF marcrel:trl · Gutendex translators · SE 기여자) */
  translators?: ReadonlyArray<string> | null
  /** 삽화가 이름 (SE "Illustrated by") — SE 경로 기여자 조각이 삽화가면 번역 신호에서 뺀다 */
  illustrators?: ReadonlyArray<string> | null
  /** 확인된 번역자 사망연도 (모든 번역자 중 가장 늦은 해) */
  translator_death_year?: number | null
  /** 본문 앞부분 (Gutenberg 헤더의 "Translator:" 줄 감지용) */
  raw_header?: string | null
  /** library_books.curation_metadata — 사람이 남긴 translation_rights 기록을 읽는다 */
  curation_metadata?: unknown
}

export interface TranslationRightsResult {
  status: TranslationRightsStatus
  /** 번역으로 판단한 근거 (original 이면 빈 배열) */
  signals: string[]
  /** 검증됐다면 그 근거 */
  verified_by: 'human_record' | 'translator_death_year' | null
}

/** 한국 저작권 보호기간 — 사후 70년(사망 다음 해 1월 1일부터 기산). */
export const KR_TERM_YEARS = 70

/**
 * 영어로 쓰지 않은 것이 확실한 저자 — 메타에 번역자·원작 언어가 없을 때의 보수적 감지.
 * 소문자 성(family name) 또는 전체 이름 일부로 매칭한다. 빠진 저자는 감지 누락이 될 뿐
 * 잘못된 발행 허용이 아니라 기존 동작(저자 기준)으로 남는다.
 */
export const KNOWN_NON_ENGLISH_AUTHORS: ReadonlyArray<string> = [
  'alexandre dumas', 'jules verne', 'victor hugo', 'gustave flaubert', 'honoré de balzac', 'honore de balzac',
  'émile zola', 'emile zola', 'guy de maupassant', 'voltaire', 'molière', 'moliere', 'stendhal', 'marcel proust',
  'gaston leroux', 'maurice leblanc', 'antoine de saint-exupéry', 'jean-jacques rousseau', 'alexandre dumas fils',
  'leo tolstoy', 'fyodor dostoyevsky', 'fyodor dostoevsky', 'anton chekhov', 'ivan turgenev', 'nikolai gogol',
  'alexander pushkin', 'maxim gorky', 'mikhail lermontov', 'ivan goncharov',
  'franz kafka', 'johann wolfgang von goethe', 'friedrich schiller', 'thomas mann', 'hermann hesse',
  'jacob grimm', 'wilhelm grimm', 'brothers grimm', 'e. t. a. hoffmann', 'johanna spyri', 'friedrich nietzsche',
  'hans christian andersen', 'henrik ibsen', 'august strindberg', 'selma lagerlöf', 'selma lagerlof',
  'miguel de cervantes', 'benito pérez galdós', 'carlo collodi', 'dante alighieri', 'giovanni boccaccio',
  'niccolò machiavelli', 'niccolo machiavelli', 'alessandro manzoni', 'edmondo de amicis',
  'homer', 'virgil', 'ovid', 'plato', 'aristotle', 'sophocles', 'euripides', 'aeschylus', 'marcus aurelius',
  'aesop', 'lao tzu', 'confucius', 'sun tzu', 'murasaki shikibu', 'rabindranath tagore', 'henryk sienkiewicz',
  'jaroslav hašek', 'karel čapek', 'karel capek',
]

function normName(s: string): string {
  return s.toLowerCase().normalize('NFC').replace(/\s+/g, ' ').trim()
}

/** "Tolstoy, Leo" → "leo tolstoy" (Gutenberg 저자 표기) */
function nameVariants(author: string): string[] {
  const n = normName(author.replace(/\(.*?\)/g, ''))
  const out = [n]
  const comma = n.split(',').map((p) => p.trim()).filter(Boolean)
  if (comma.length >= 2) out.push(`${comma.slice(1).join(' ')} ${comma[0]}`.trim())
  return out
}

export function isKnownNonEnglishAuthor(author: string | null | undefined): boolean {
  if (!author) return false
  const vs = nameVariants(author)
  return KNOWN_NON_ENGLISH_AUTHORS.some((k) =>
    vs.some((v) => v === k || (k.includes(' ') && v.includes(k))),
  )
}

/** Standard Ebooks 경로 '<author>/<title>/<translator>[/<illustrator>…]' — 세 번째 조각이 기여자 */
export function standardEbooksContributorSlugs(sourceId: string | null | undefined): string[] {
  if (!sourceId) return []
  const parts = sourceId.split('/').map((p) => p.trim()).filter(Boolean)
  return parts.slice(2)
}

/**
 * SE 경로는 기여자 **역할을 담지 않는다** — '<author>/<title>[/<translator>][/<illustrator>]'.
 * 번역이 아닌 영어 원작은 세 번째 조각이 곧 삽화가다(예: lewis-carroll/through-the-looking-glass/john-tenniel,
 * SE 페이지 "Illustrated by John Tenniel", 번역자 줄 없음). 역할은 SE 페이지·OPDS 의 기여자 역할로만 안다.
 * 여기 있는 슬러그는 SE 페이지에서 삽화가로 확인된 것만 둔다 — 빠진 삽화가는 보수적으로 번역 신호로 남는다.
 */
export const KNOWN_SE_ILLUSTRATOR_SLUGS: ReadonlyArray<string> = ['john-tenniel']

function slugify(name: string): string {
  return name.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
}

/** 삽화가로 확인되지 않은 SE 기여자 조각('_' 로 묶인 공동 기여자는 각각) */
export function standardEbooksUnresolvedContributorSlugs(
  sourceId: string | null | undefined,
  illustrators?: ReadonlyArray<string> | null,
): string[] {
  const known = new Set<string>([...KNOWN_SE_ILLUSTRATOR_SLUGS, ...(illustrators ?? []).map(slugify)])
  return standardEbooksContributorSlugs(sourceId)
    .flatMap((seg) => seg.split('_'))
    .filter((slug) => slug && !known.has(slug))
}

/** Gutenberg 본문 헤더의 "Translator: X" / "Translated by X" */
export function translatorFromGutenbergHeader(header: string | null | undefined): string | null {
  if (!header) return null
  const head = header.slice(0, 6000)
  const m = head.match(/^\s*Translators?:\s*(.+)$/im) ?? head.match(/^\s*Translated\s+(?:from\s+the\s+\w+\s+)?by\s+(.+)$/im)
  const name = m?.[1]?.trim()
  return name ? name : null
}

interface HumanRecord {
  status?: unknown
}

function humanVerified(cm: unknown): boolean {
  if (!cm || typeof cm !== 'object') return false
  const rec = (cm as { translation_rights?: HumanRecord }).translation_rights
  return !!rec && typeof rec === 'object' && rec.status === 'verified'
}

function baseLang(l: string | null | undefined): string | null {
  if (!l) return null
  const b = l.toLowerCase().split(/[-_]/)[0]?.trim()
  return b ? b : null
}

/**
 * 번역 여부와 번역 권리 검증 상태.
 * - 번역 신호가 하나도 없으면 'original'.
 * - 번역이면 사람 기록(curation_metadata.translation_rights.status='verified') 또는
 *   번역자 사망연도가 KR 보호기간을 넘었을 때만 'translation_verified'. 번역자 이름만으로는 검증이 아니다.
 */
export function classifyTranslationRights(meta: TranslationRightsMeta, nowYear: number): TranslationRightsResult {
  const signals: string[] = []
  const textLang = baseLang(meta.language) ?? 'en'
  const origLang = baseLang(meta.original_language)
  if (origLang && origLang !== textLang) signals.push(`original_language=${origLang}`)

  const translators = (meta.translators ?? []).map((t) => t.trim()).filter(Boolean)
  if (translators.length > 0) signals.push('translator_metadata')

  if (meta.source === 'standard_ebooks' && standardEbooksUnresolvedContributorSlugs(meta.source_id, meta.illustrators).length > 0) {
    signals.push('standard_ebooks_contributor_slug')
  }
  if (translatorFromGutenbergHeader(meta.raw_header)) signals.push('gutenberg_header_translator')
  if (isKnownNonEnglishAuthor(meta.author)) signals.push('known_non_english_author')

  if (signals.length === 0) return { status: 'original', signals, verified_by: null }

  if (humanVerified(meta.curation_metadata)) {
    return { status: 'translation_verified', signals, verified_by: 'human_record' }
  }
  const d = meta.translator_death_year
  if (typeof d === 'number' && Number.isFinite(d) && nowYear - d > KR_TERM_YEARS) {
    return { status: 'translation_verified', signals, verified_by: 'translator_death_year' }
  }
  return { status: 'translation_unverified', signals, verified_by: null }
}

/** 단축형 — 상태만 */
export function translationRightsStatus(meta: TranslationRightsMeta, nowYear: number): TranslationRightsStatus {
  return classifyTranslationRights(meta, nowYear).status
}

export const TRANSLATION_RIGHTS_BLOCK_MESSAGE =
  '번역본 권리 미확인 — 저자 사망연도만으로는 번역자 권리를 판단할 수 없다. ' +
  '번역자와 그 사망연도(사후 70년 경과)를 확인해 curation_metadata.translation_rights 에 사람 결정으로 기록한 뒤 게시한다.'
