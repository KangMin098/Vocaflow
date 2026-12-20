// packages/library-pipeline/src/story/classic-rewrite.ts
// 서버 전용. 등록 · 권리 확인 · 검수 · 발행은 기존 LCP Story 절차에서 별도로 수행한다.

import { z } from 'zod'

import { LIBRARY_BOOK_SOURCES, PLACEHOLDER_RE, SHA256_RE, type EditionArtifact, type EditorialPolicy, type SourceSnapshot } from './schema'
import { normalizeSourceText, sourceTextSha256, TEXT_NORMALIZATION } from './text'
import { parseSchema, validateEdition, validatePolicy, validateSnapshot, type Issue } from './validate'

const text = z.string().trim().min(1).refine((value) => !PLACEHOLDER_RE.test(value) && !value.includes('\u0000'))
// 원문은 로마 숫자 장 제목(XXX)도 포함한다. 초안에만 미작성 표시 검사를 적용한다.
const paragraph = z.string().transform(normalizeSourceText).refine(
  (value) => value.length > 0 && !value.includes('\n\n'),
  '배열의 한 항목에는 문단 한 개만 넣어 주세요.',
)
const bookSchema = z.object({
  bookId: z.string().uuid(),
  source: z.enum(LIBRARY_BOOK_SOURCES),
  sourceId: text,
  sourceUrl: z.string().url().nullable(),
  title: text,
  author: text.nullable(),
  revision: text,
  paragraphs: z.array(paragraph).min(1),
  originalLanguage: text,
  translator: text.nullable(),
}).strict()

const unitSchema = z.object({
  first_paragraph: z.number().int().nonnegative(),
  last_paragraph: z.number().int().nonnegative(),
  title: text.optional(),
  paragraphs: z.array(paragraph.refine((value) => /[a-z]/i.test(value), '영문 단락을 입력해 주세요.')).min(1),
  observation: text,
  rationale: text,
  reader_expectation: text,
  motivation: text.optional(),
}).strict()

// 서버가 원서에서 확인한 파일 정보와 별도로 수집한 그림별 검토 기록만 전달한다.
const illustrationSchema = z.object({
  unit: z.number().int().nonnegative(),
  after: z.number().int().nonnegative(),
  sha256: z.string().regex(SHA256_RE),
  alt: text,
  width: z.number().int(),
  height: z.number().int(),
  evidenceRef: text.optional(),
  alignmentVerified: z.boolean().optional(),
}).strict()

const inputSchema = z.object({
  book: bookSchema,
  title: text,
  hook: text,
  entryEnd: z.number().int().nonnegative().optional(),
  units: z.array(unitSchema).min(1),
  illustrations: z.array(illustrationSchema).optional(),
  staffId: text,
  now: z.date(),
}).strict()

export type ClassicRewriteBook = Omit<z.input<typeof bookSchema>, 'source'> & { source: string }
/** 원문 문단 번호는 0부터 시작하며 양 끝을 포함한다. */
export type ClassicRewriteUnit = z.input<typeof unitSchema>
/** unit과 after는 각각 장면 및 장면 내 각색 문단의 0 기반 번호다. */
export type ClassicRewriteIllustration = z.input<typeof illustrationSchema>
export type ClassicRewriteInput = Omit<z.input<typeof inputSchema>, 'book'> & { book: ClassicRewriteBook }
export type ClassicRewriteResult =
  | { ok: true; source: SourceSnapshot; policy: EditorialPolicy; edition: EditionArtifact }
  | { ok: false; issues: Issue[] }

const key = 'easy-b1'

function unverified(asset: 'source_text' | 'translation' | 'illustration'): SourceSnapshot['rights'][number] {
  return {
    asset, status: 'unverified', basis: '작품과 판본별 이용 권리 확인이 필요합니다.',
    evidence_ref: null, checked_by: null, checked_at: null,
  }
}

/** 본문 해시와 원천 판본 정체를 다시 계산한다. 그림별 검토 기록으로 원천 권리를 승인하지 않는다. */
export function buildClassicRewrite(input: ClassicRewriteInput): ClassicRewriteResult {
  const parsed = parseSchema(inputSchema, input, 'classic')
  if (!parsed.value) return { ok: false, issues: parsed.errors }
  const { book, title, hook, units, illustrations = [], now, staffId } = parsed.value
  const last = book.paragraphs.length - 1
  const issues: Issue[] = []
  const entryEnd = parsed.value.entryEnd ?? 0
  if (entryEnd > units[0]!.last_paragraph) {
    issues.push({ code: 'classic_range_invalid', path: 'classic.entryEnd', message: '도입 근거는 첫 장면 안에 있어야 합니다.' })
  }
  let next = 0
  units.forEach((unit, index) => {
    if (unit.first_paragraph !== next || unit.last_paragraph < unit.first_paragraph || unit.last_paragraph > last) {
      issues.push({
        code: 'classic_range_invalid', path: `classic.units[${index}]`,
        message: `원문 ${next}번 문단부터 순서대로 연결하세요. 마지막 문단은 ${last}번입니다.`,
      })
    }
    next = unit.last_paragraph + 1
  })
  if (next !== last + 1) {
    issues.push({ code: 'alignment_gap', path: 'classic.units', message: '마지막 원문 문단까지 연결하세요.' })
  }
  illustrations.forEach(({ unit, after }, i) => {
    const previous = illustrations[i - 1]
    const path = `classic.illustrations[${i}]`
    if (!units[unit]?.paragraphs[after]) {
      issues.push({ code: 'asset_position_invalid', path, message: '그림을 표시할 장면과 각색 문단을 확인하세요.' })
    } else if (previous && (unit < previous.unit || (unit === previous.unit && after <= previous.after))) {
      issues.push({ code: 'asset_order_invalid', path, message: '장면과 문단 순서대로 한 문단에 한 점씩 연결하세요.' })
    }
  })
  if (issues.length) return { ok: false, issues }

  const sourceText = book.paragraphs.join('\n\n')
  const workKey = `classic-${book.bookId.toLowerCase()}`
  const timestamp = now.toISOString()
  const snapshot: SourceSnapshot = {
    schema: 'lcp-story/source-snapshot@1',
    snapshot_id: workKey,
    synthetic: false,
    work: { work_key: workKey, title: book.title, author: book.author, original_language: book.originalLanguage },
    edition: {
      source_kind: 'library_book', library_book_id: book.bookId, source: book.source, source_id: book.sourceId,
      source_url: book.sourceUrl, edition_label: book.title, revision: book.revision,
      text_language: 'en', translator: book.translator,
    },
    captured_at: timestamp,
    normalization: TEXT_NORMALIZATION,
    coverage: 'excerpt',
    coverage_note: '서가에서 불러온 원문 문단 전체를 사용했습니다. 원작 전권 수록 여부는 별도로 확인합니다.',
    text: sourceText,
    text_sha256: sourceTextSha256(sourceText),
    rights: [
      unverified('source_text'),
      ...(book.originalLanguage === 'en' ? [] : [unverified('translation')]),
      ...(illustrations.length ? [unverified('illustration')] : []),
    ],
  }
  const checkedSource = validateSnapshot(snapshot, now)
  if (!checkedSource.value) return { ok: false, issues: checkedSource.errors }
  const source = checkedSource.value
  const anchors = source.paragraphs.map(({ index, start, end }) => ({
    source_sha256: source.sha256, paragraph: index, start, end, quote: source.text.slice(start, end),
  }))
  const scenes = units.map((unit, i) => ({
    unit_id: `scene-${i + 1}`, order: i + 1, title: unit.title ?? null, text: unit.paragraphs.join('\n\n'),
    source_anchors: anchors.slice(unit.first_paragraph, unit.last_paragraph + 1),
    preserves: [`event-${i + 1}`, `motive-${i + 1}`],
  }))
  // 전체 대응은 판본 단위에 한 번만 둔다. 편집 기준과 변경 기록에는 그 구간의 양끝을 결속한다.
  const boundaries = units.map(({ first_paragraph: first, last_paragraph: last }) =>
    first === last ? [anchors[first]!] : [anchors[first]!, anchors[last]!],
  )
  const policy: EditorialPolicy = {
    schema: 'lcp-story/editorial-policy@1',
    policy_id: `${workKey}-b1`,
    policy_version: 1,
    work_key: workKey,
    source_sha256: source.sha256,
    reason_to_read: hook,
    preserve: {
      events: units.map((u, i) => ({
        id: `event-${i + 1}`, description: u.observation, anchors: boundaries[i]!, required_in: ['easy_reader'],
      })),
      motivations: units.map((u, i) => ({
        id: `motive-${i + 1}`, anchors: boundaries[i]!, required_in: ['easy_reader'],
        description: u.motivation ?? `원작 인물이 행동한 이유를 그대로 유지한다. ${u.observation}`,
      })),
      causality: [], foreshadowing: [], tone_devices: [],
    },
    changeable: ['원작의 사건 순서와 동기를 유지하며 어휘와 문장 구조를 조정한다.'],
    sensitive_content: [],
    entry_scene: { anchors: anchors.slice(0, entryEnd + 1), spoiler_free: true, rationale: units[0]!.rationale },
    review_concerns: [
      '첫 문단을 넘어서는 정보가 도입에 노출되는지, 인물의 동기와 민감한 표현이 달라졌는지 대조한다.',
      ...units.map((u, i) => `${i + 1}번째 장면의 독자 기대 — ${u.reader_expectation}`),
    ],
    production: [{
      edition_key: key, kind: 'easy_reader', transformation: 'level_adaptation', coverage: 'excerpt',
      scope: { first_paragraph: 0, last_paragraph: last }, activities: [],
      target: {
        language: { cefr: 'B1', v_level_min: 5, v_level_max: 6, basis: 'editorial_target' },
        cognitive: { demand: 'moderate', basis: 'editorial_judgment', note: '사건의 원인과 인물의 선택을 연결한다.' },
        background_knowledge: { load: 'moderate', supports: [] },
        emotional_suitability: { note: '원문과 각색을 대조하여 장면별 정서적 부담을 검수한다.', cautions: [] },
        goals: ['주인공의 선택이 다음 사건을 어떻게 일으키는지 읽기'],
      },
    }],
  }
  const checkedPolicy = validatePolicy(policy, source)
  if (!checkedPolicy.value) return { ok: false, issues: checkedPolicy.errors }
  const context = checkedPolicy.value
  const taskId = `${workKey}:${key}`
  const edition: EditionArtifact = {
    schema: 'lcp-story/edition@1', review_profile: 'reader-interest-v1', task_id: taskId,
    binding: {
      source_sha256: source.sha256, source_identity_sha256: source.identity_sha256,
      policy_sha256: context.policy_sha256, target_sha256: context.items.get(key)!.target_sha256,
    },
    edition_key: key, kind: 'easy_reader',
    produced_by: { agent: staffId, session_id: timestamp, provenance: 'ai_generated' },
    title, hook: { text: hook, source_anchors: policy.entry_scene.anchors, spoiler_free: true },
    units: scenes,
    change_log: units.map((u, i) => ({
      change_id: `rewrite-${i + 1}`, type: 'level_adaptation', operation: 'rewrite',
      unit_ids: [scenes[i]!.unit_id], source_anchors: boundaries[i]!,
      rationale: u.rationale, sensitive_ref: null, learner_note: null,
    })),
    activities: [],
    assets: illustrations.map(({ unit, after, sha256, alt, width, height, evidenceRef, alignmentVerified }, i) => ({
      asset_id: `illustration-${i + 1}`,
      kind: 'illustration',
      origin: 'inherited_from_source',
      unit_ids: [scenes[unit]!.unit_id],
      rights_status: evidenceRef ? 'confirmed' : 'unverified',
      rights_evidence_ref: evidenceRef ?? null,
      alignment: alignmentVerified === true ? 'verified' : 'unverified',
      illustration: {
        url: `/reading-illustrations/${sha256}.webp`, sha256, alt_ko: alt, width, height,
        role: 'scene', after_paragraph: after, character_ids: [], stage: scenes[unit]!.unit_id,
      },
    })),
  }
  const checked = validateEdition(edition, { source, policy: context, task_id: taskId, edition_key: key })
  if (!checked.value) return { ok: false, issues: checked.errors }
  return { ok: true, source: source.snapshot, policy: context.policy, edition: checked.value.edition }
}
