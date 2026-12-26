// apps/web/src/lib/play-factory/book-workbench.ts
//
// **책 작업대 — 판 초안 만들기(순수 함수).**
//
// 판 JSON 을 손으로 쓰던 것을 대신해, 원문 쪽마다 Play 범위 안의 「가리킬 낱말」 후보를 뽑고
// 그 낱말로 짧은 초안 문장을 만든다. 초안은 출발점일 뿐이다 — 범위 검사·검수 대기·다른 계정 검수는
// 기존 판 관문(checkPlayEdition · play_book_edition_submit)이 그대로 한다.
// 원문 문장을 옮기지 않는다(판 본문은 우리가 새로 쓴 글). 낱말만 원문 쪽에서 고른다.

import type { PlayEditionArtifact, PlayEditionKind } from '@vocaflow/library-pipeline/story'
import { knowledgeWords } from '../play-content/word-tokens'

/** 가리킬 수 없는 기능어 — 그림에서 짚을 물건·동작이 아니다. */
export const FUNCTION_WORDS: ReadonlySet<string> = new Set(('a an the and or but so if of to in on at by for with from up down out off over under into onto is am are was were be been being do does did have has had ' +
  'i you he she it we they me him her us them my your his its our their this that these those there here what who where when why how ' +
  'not no yes very too also just then than can could will would shall should may might must let lets oh ok okay all some any one two').split(' '))

/** 쪽 글에서 낱말 후보(원형 추정 포함) — playAllowedWords 와 같은 접미사 규칙. */
export function wordForms(raw: string): string[] {
  const w = raw.toLowerCase().replace(/[’']s$/, '')
  const out = [w]
  if (w.endsWith('ies')) out.push(w.slice(0, -3) + 'y')
  if (w.endsWith('es')) out.push(w.slice(0, -2))
  if (w.endsWith('s')) out.push(w.slice(0, -1))
  if (w.endsWith('ed')) out.push(w.slice(0, -2), w.slice(0, -1))
  if (w.endsWith('ing')) out.push(w.slice(0, -3), w.slice(0, -3) + 'e')
  return out
}

/**
 * 쪽 하나의 가리킬 낱말 후보 — Play 범위(allowed) 안, 기능어 아님, 3자 이상.
 * 유닛 낱말이 앞, 그다음 쪽에 나온 순서. 원형으로 돌려준다.
 */
export function pointCandidates(pageText: string, allowed: ReadonlySet<string>, unitWords: readonly string[]): string[] {
  const unit = new Set(unitWords.map(w => w.toLowerCase()))
  const seen = new Set<string>()
  const found: string[] = []
  // 앎 판정(knowledgeWords) — Play 범위 안 낱말 고르기: 줄임꼴은 풀어 부분마다(it's → it·is), 굽은 따옴표도 같게.
  for (const raw of knowledgeWords(pageText)) {
    const base = wordForms(raw).find(f => allowed.has(f))
    if (!base || base.length < 3 || FUNCTION_WORDS.has(base) || seen.has(base)) continue
    seen.add(base)
    found.push(base)
  }
  return [...found.filter(w => unit.has(w)), ...found.filter(w => !unit.has(w))]
}

export interface DraftPage { illustration: number; candidates: string[] }

/** 초안 문장 — 그림 산책은 묻기, Play 판은 보이는 것 말하기. 낱말은 모두 후보에서만. */
export function draftLine(kind: PlayEditionKind, point: readonly string[]): string {
  if (point.length === 0) return ''
  if (kind === 'picture_walk') return `Where is the ${point[0]}?`
  return point.length > 1 ? `I see a ${point[0]} and a ${point[1]}.` : `I see a ${point[0]}.`
}

/**
 * 판 초안. 후보가 없는 쪽은 넣지 않는다(그림 산책은 쪽을 건너뛸 수 있다 — 삽화 번호는 원문 그대로).
 * maxPages 로 길이를 줄인다(V0 아이 집중 시간 · 기본 8쪽).
 */
export function draftEdition(input: { bookId: string; title: string; unit: string; kind: PlayEditionKind; pages: readonly DraftPage[]; maxPages?: number }): PlayEditionArtifact {
  const pick = input.kind === 'picture_walk' ? 1 : 2
  const pages = input.pages
    .filter(p => p.candidates.length > 0)
    .slice(0, input.maxPages ?? 8)
    .map(p => {
      const point = p.candidates.slice(0, pick)
      return { illustration: p.illustration, text: draftLine(input.kind, point), point }
    })
  return { schema: 'vocaflow/play-edition@1', kind: input.kind, book_id: input.bookId, target_unit: input.unit, title: input.title, pages }
}
