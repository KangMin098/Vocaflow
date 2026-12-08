// packages/library-pipeline/src/story/play-profiles.ts
//
// LCP Story — everyEn Play 판 프로필 2종(StoryWeaver × Play 설계 §3.3).
//   play_edition  : 원문 이야기를 Play 낱말 범위 안의 짧은 문장으로 다시 쓴 판(쪽마다 원래 삽화 그대로)
//   picture_walk  : 글을 거의 빼고 그림을 보며 묻고 가리키는 판(쪽마다 질문 한 줄 + 가리킬 낱말)
// 낱말 범위는 coverage-gate 와 같은 토큰화(editionSurfaceFrequencies)로 잰다 — 다른 셈법을 만들지 않는다.
// 범위 밖 낱말이 하나라도 있으면 실패. 개작은 CC BY 책만(SA·ND·NC 는 배정 금지).
// 판 본문은 우리가 새로 쓴 글이다 — 원문 문장을 그대로 옮기는 판은 만들지 않는다(원문은 원문 판으로 읽는다).
import { sha256Canonical } from './canonical'
import { editionSurfaceFrequencies } from './coverage-gate'

export const PLAY_EDITION_SCHEMA = 'vocaflow/play-edition@1' as const
export type PlayEditionKind = 'play_edition' | 'picture_walk'

export interface PlayEditionProfile {
  kind: PlayEditionKind
  label: string
  /** 쪽당 최대 낱말 수 */
  maxWordsPerPage: number
  /** 쪽마다 글이 있어야 하는지(그림 산책은 질문 없이 그림만 넘기는 쪽을 허용) */
  textRequired: boolean
  /** 쪽마다 가리킬 낱말(핫스팟)이 최소 몇 개인지 */
  minPointWordsPerPage: number
}

export const PLAY_EDITION_PROFILES: Readonly<Record<PlayEditionKind, PlayEditionProfile>> = {
  play_edition: { kind: 'play_edition', label: 'Play 판', maxWordsPerPage: 14, textRequired: true, minPointWordsPerPage: 0 },
  picture_walk: { kind: 'picture_walk', label: '그림 산책', maxWordsPerPage: 8, textRequired: false, minPointWordsPerPage: 1 },
}

export interface PlayEditionPage {
  /** 원문 책 illustrations[].idx 와 같은 번호 — 그림은 원문 책의 자체 저장 삽화를 그대로 쓴다 */
  illustration: number
  text: string
  /** 이 쪽에서 가리킬 낱말(Play 낱말 범위 안) */
  point: string[]
}

export interface PlayEditionArtifact {
  schema: typeof PLAY_EDITION_SCHEMA
  kind: PlayEditionKind
  book_id: string
  target_unit: string
  title: string
  pages: PlayEditionPage[]
}

export interface PlayEditionCheck {
  passed: boolean
  issues: string[]
  outOfScope: string[]
  wordCount: number
}

/** 개작 가능한 라이선스 — CC BY 만. */
export function playAdaptationAllowed(license: string | null | undefined): boolean {
  return typeof license === 'string' && /^CC BY \d[\d.]*$/.test(license.trim())
}

/** 간단한 굴절 되돌리기 — 범위 낱말 집합과 대조할 후보형. */
function baseForms(word: string): string[] {
  const out = [word]
  if (word.endsWith('ies') && word.length > 4) out.push(word.slice(0, -3) + 'y')
  if (word.endsWith('es') && word.length > 3) out.push(word.slice(0, -2))
  if (word.endsWith('s') && word.length > 2) out.push(word.slice(0, -1))
  if (word.endsWith('ed') && word.length > 3) out.push(word.slice(0, -2), word.slice(0, -1))
  if (word.endsWith('ing') && word.length > 4) out.push(word.slice(0, -3), word.slice(0, -3) + 'e')
  return out
}

/**
 * 판 검사 — 형식·쪽 번호·쪽당 낱말 수·가리킬 낱말·낱말 범위·라이선스.
 * allowed: Play 핵심 낱말 + 그 레벨까지의 kid_safe 사전 낱말(기능어 포함) — 호출자가 DB 에서 만든다.
 */
export function checkPlayEdition(
  artifact: PlayEditionArtifact,
  ctx: { allowed: ReadonlySet<string>; pageCount: number; license: string | null; ageBand: string | null },
): PlayEditionCheck {
  const issues: string[] = []
  const profile = PLAY_EDITION_PROFILES[artifact.kind]
  if (artifact.schema !== PLAY_EDITION_SCHEMA) issues.push('schema')
  if (!profile) return { passed: false, issues: [...issues, `unknown kind ${String(artifact.kind)}`], outOfScope: [], wordCount: 0 }
  if (!playAdaptationAllowed(ctx.license)) issues.push(`license ${ctx.license ?? 'unknown'} does not allow adaptation`)
  if (ctx.ageBand !== 'kids') issues.push('book is not reviewed for kids')
  if (!artifact.title?.trim()) issues.push('title')
  if (!Array.isArray(artifact.pages) || artifact.pages.length === 0) issues.push('pages')
  const seen = new Set<number>()
  let wordCount = 0
  const allowedHas = (w: string) => baseForms(w).some((f) => ctx.allowed.has(f))
  for (const [i, page] of (artifact.pages ?? []).entries()) {
    if (!Number.isInteger(page.illustration) || page.illustration < 0 || page.illustration >= ctx.pageCount) issues.push(`page ${i + 1}: illustration ${page.illustration} out of range`)
    else if (seen.has(page.illustration)) issues.push(`page ${i + 1}: illustration ${page.illustration} repeated`)
    seen.add(page.illustration)
    const words = (page.text ?? '').match(/[A-Za-z']+/g) ?? []
    wordCount += words.length
    if (profile.textRequired && words.length === 0) issues.push(`page ${i + 1}: text required`)
    if (words.length > profile.maxWordsPerPage) issues.push(`page ${i + 1}: ${words.length} words > ${profile.maxWordsPerPage}`)
    const point = Array.isArray(page.point) ? page.point : []
    if (point.length < profile.minPointWordsPerPage) issues.push(`page ${i + 1}: point word required`)
    for (const p of point) if (!allowedHas(p.toLowerCase())) issues.push(`page ${i + 1}: point word "${p}" out of scope`)
  }
  const outOfScope = editionSurfaceFrequencies({ units: (artifact.pages ?? []).map((p) => ({ text: p.text ?? '' })) } as never)
    .map((f) => f.word)
    .filter((w) => !allowedHas(w))
  if (outOfScope.length) issues.push(`out of scope: ${outOfScope.join(', ')}`)
  return { passed: issues.length === 0, issues, outOfScope, wordCount }
}

/** 저장·검수에 묶는 해시 — 키 순서와 무관(canonical JSON). */
export function playEditionSha256(artifact: PlayEditionArtifact): string {
  return sha256Canonical(artifact)
}
