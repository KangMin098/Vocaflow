// apps/web/src/lib/echo/assemble-echo-sentences.ts
//
// T-0345 — EchoMatch 문장 목록 조립(순수). 예전 결과(id · 글 · 순서)는 바이트 그대로 두고,
// 믿을 수 있는 장 본문(참조 content_chunks 를 실제로 읽었고 offsets 가 그 본문에 맞음)일 때만
// 4자 미만이던 짧은 영어 줄(Go! · I!)을 원래 자리에 `${textId}-s${원래 offset 순번}` 로 끼운다.
// - 예전 id `${textId}-${n}` 의 n 은 4자 이상 조각만 센 순번 — 저장된 기록(sentence_id)이 이 id 를 가리키므로 다시 매기지 않는다.
// - 장 표식은 예전처럼 n=0 조각에서만 걷고, 걷은 뒤 빈 조각은 그 n 을 쓴 채 빠진다.
// - 믿을 수 없으면(본문 읽기 실패 · offsets 비정상) 아무것도 끼우지 않는다. offsets 없는 경로는 기존 분리기 결과 그대로.

import { stripLeadingChapterMarker } from '@/lib/reader/chapter-marker'

export interface AssembledEchoSentence {
  id: string
  text: string
  chapterIdx?: number
}

/** 이 본문에 대해 offsets 가 정수 · 0 이상 · 순증가 · 본문 길이 안인가 */
export function validOffsets(content: string, offsets: unknown): offsets is number[] {
  if (!Array.isArray(offsets) || offsets.length === 0) return false
  let prev = -1
  for (const o of offsets) {
    if (typeof o !== 'number' || !Number.isInteger(o) || o <= prev || o >= content.length) return false
    prev = o
  }
  return true
}

/** 연습할 만한 짧은 줄 — 1~3자이고 ASCII 영문자가 하나 이상(구두점 · 공백만은 아님) */
function isShortLine(text: string): boolean {
  return text.length >= 1 && text.length < 4 && /[A-Za-z]/.test(text)
}

/** 예전 page.tsx 의 sentence_offsets → 조각(4자 이상만) — 원래 offset 순번과 함께 */
function slices(content: string, offsets: number[]): { i: number; text: string }[] {
  return offsets.map((start, i) => ({ i, text: content.slice(start, i + 1 < offsets.length ? offsets[i + 1]! : content.length).trim() }))
}

export function assembleEchoSentences(input: {
  textId: string
  chapterIdx: number | null
  content: string | null
  offsets: number[] | null
  /** 참조한 content_chunks 행을 실제로 읽어 content 가 그 본문일 때만 true */
  trustedChunk: boolean
  /** offsets 가 없을 때 쓰는 기존 분리기 */
  split: (text: string) => string[]
}): AssembledEchoSentence[] {
  const { textId, content, offsets } = input
  const chapterIdx = input.chapterIdx ?? undefined
  if (!content) return []
  const inject = input.trustedChunk && validOffsets(content, offsets)

  // 예전 순서: offsets 우선, 없으면 분리기 — 4자 이상 조각에 n 순번
  type Row = { legacy: true; n: number; text: string } | { legacy: false; i: number; text: string }
  const rows: Row[] = []
  if (offsets && offsets.length > 0) {
    let n = 0
    for (const s of slices(content, offsets)) {
      if (s.text.length >= 4) rows.push({ legacy: true, n: n++, text: s.text })
      else if (inject && isShortLine(s.text)) rows.push({ legacy: false, i: s.i, text: s.text })
    }
  } else {
    input.split(content).forEach((text, n) => rows.push({ legacy: true, n, text }))
  }

  return rows
    .map((r) =>
      r.legacy
        ? { id: `${textId}-${r.n}`, text: r.n === 0 ? stripLeadingChapterMarker(r.text).text : r.text, chapterIdx }
        : { id: `${textId}-s${r.i}`, text: r.text, chapterIdx },
    )
    .filter((s) => s.text.trim().length > 0)
}
