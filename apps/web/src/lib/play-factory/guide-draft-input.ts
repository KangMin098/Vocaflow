// apps/web/src/lib/play-factory/guide-draft-input.ts
// 이끎 초안(L2) — 생성 입력을 조립하는 단 한 곳과, 초안 규칙(근거 쪽·섬 1~3) 적용.
// 정본 PLAY_GUIDE_PACK_CURATION_DESIGN §5 · 지시문 §2.
// 허용 목록 밖의 값(수업안·교사 안내 문장, usage_en 등)이 들어오면 조립 단계에서 실패한다.
// 상대 경로만 쓴다 — scripts/play/guide 의 드레인이 tsx 로 그대로 불러 쓴다.

import { ABILITY_TAGS, ACTIVITY_KINDS, type AbilityTag, type ActivityKind, type PlayGuidePack } from './guide-pack'

export interface DraftPage {
  page: number // 0부터 — 꾸러미 쪽 번호와 같다
  text: string // 책 본문
  alt: string // 그 쪽 그림 설명(대체 글)
}

export interface GuideDraftInput {
  bookId: string
  island: number
  topic: string
  pages: DraftPage[]
  islandWords: string[]
  activityKinds: ActivityKind[]
  abilityTags: AbilityTag[]
}

/** 허용 키. 식별자(bookId·island) 외에는 설계서 §5 의 여섯 입력뿐이다. */
export const DRAFT_INPUT_KEYS = ['bookId', 'island', 'topic', 'pages', 'islandWords', 'activityKinds', 'abilityTags'] as const
const PAGE_KEYS = ['page', 'text', 'alt'] as const

export class DraftInputError extends Error {}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const str = (v: unknown, name: string, allowEmpty = false): string => {
  if (typeof v !== 'string' || (!allowEmpty && !v.trim())) throw new DraftInputError(`${name}: 문자열이 아닙니다`)
  return v
}
function onlyKeys(o: Record<string, unknown>, allowed: readonly string[], where: string) {
  const extra = Object.keys(o).filter((k) => !allowed.includes(k))
  if (extra.length) throw new DraftInputError(`${where}: 허용 목록 밖의 값 — ${extra.join(', ')}`)
}

/** 생성 입력 조립. 모르는 키·잘못된 후보가 있으면 던진다. 결과는 새 객체(원본 참조 없음). */
export function buildGuideDraftInput(raw: unknown): GuideDraftInput {
  if (!isObj(raw)) throw new DraftInputError('입력이 객체가 아닙니다')
  onlyKeys(raw, DRAFT_INPUT_KEYS, 'input')
  const island = raw.island
  if (typeof island !== 'number' || !Number.isInteger(island) || island < 1 || island > 6) throw new DraftInputError('island: 1~6')
  if (!Array.isArray(raw.pages) || raw.pages.length === 0) throw new DraftInputError('pages: 비었습니다')
  const pages = raw.pages.map((p, i): DraftPage => {
    if (!isObj(p)) throw new DraftInputError(`pages[${i}]: 객체가 아닙니다`)
    onlyKeys(p, PAGE_KEYS, `pages[${i}]`)
    if (typeof p.page !== 'number' || !Number.isInteger(p.page) || p.page < 0) throw new DraftInputError(`pages[${i}].page`)
    return { page: p.page, text: str(p.text, `pages[${i}].text`, true), alt: str(p.alt, `pages[${i}].alt`, true) }
  })
  const list = (v: unknown, name: string): string[] => {
    if (!Array.isArray(v)) throw new DraftInputError(`${name}: 배열이 아닙니다`)
    return v.map((x, i) => str(x, `${name}[${i}]`))
  }
  const kinds = list(raw.activityKinds, 'activityKinds')
  const badK = kinds.filter((k) => !(ACTIVITY_KINDS as readonly string[]).includes(k))
  if (badK.length) throw new DraftInputError(`activityKinds: 모르는 유형 — ${badK.join(', ')}`)
  const tags = list(raw.abilityTags, 'abilityTags')
  const badT = tags.filter((k) => !(ABILITY_TAGS as readonly string[]).includes(k))
  if (badT.length) throw new DraftInputError(`abilityTags: 모르는 표시 — ${badT.join(', ')}`)
  return {
    bookId: str(raw.bookId, 'bookId'),
    island,
    topic: str(raw.topic, 'topic'),
    pages,
    islandWords: list(raw.islandWords, 'islandWords'),
    activityKinds: kinds as ActivityKind[],
    abilityTags: tags as AbilityTag[],
  }
}

export interface DraftRulesResult {
  guide: PlayGuidePack
  /** 버린 재료와 고친 규칙 — 「초안에서 버려진 비율」 집계용. */
  dropped: string[]
  /** 근거 검사 대상이었던 재료 수(질문·헷갈리는 생각). */
  candidates: number
}

/**
 * 초안 규칙: 근거 쪽이 없거나 책 범위 밖인 질문·헷갈리는 생각은 버린다.
 * 섬 1~3 은 생각 바꾸기를 요구하지 않는다 — 헷갈리는 생각을 버리고 짚기를 열기 그림 다시 찾기로 맞춘다.
 * 원본은 바꾸지 않는다.
 */
export function applyDraftRules(draft: PlayGuidePack, opts: { pageCount: number }): DraftRulesResult {
  const guide: PlayGuidePack = structuredClone(draft)
  const dropped: string[] = []
  let candidates = 0
  const inPage = (p: unknown) => typeof p === 'number' && Number.isInteger(p) && p >= 0 && p < opts.pageCount
  const validEvidence = (ev: unknown) => Array.isArray(ev) && ev.length > 0 && ev.every(inPage)

  if (guide.question) {
    candidates++
    const q = guide.question
    if (!validEvidence(q.evidencePages)) { dropped.push('question.no_evidence'); delete guide.question }
    else if (!Array.isArray(q.pictures) || !q.pictures.every(inPage) || !q.pictures.includes(q.answer)) { dropped.push('question.bad_pictures'); delete guide.question }
  }
  if (guide.misconception) {
    candidates++
    if (guide.island <= 3) { dropped.push('misconception.island_rule'); delete guide.misconception }
    else if (!validEvidence(guide.misconception.evidencePages)) { dropped.push('misconception.no_evidence'); delete guide.misconception }
  }
  if (guide.island <= 3) {
    const open = guide.moments?.open?.answer
    const point = guide.moments?.point
    if (point && open?.kind === 'pick') {
      const same = point.answer?.kind === 'pick' && point.answer.pictures.length === open.pictures.length && point.answer.pictures.every((p, i) => p === open.pictures[i])
      if (!same) { point.answer = { kind: 'pick', pictures: [...open.pictures] }; dropped.push('point.find_again') }
    }
  }
  return { guide, dropped, candidates }
}
