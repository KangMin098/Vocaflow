// apps/web/src/lib/play-factory/open-book-sha.ts
// 읽어 줄 책·그림 산책 관문(open-book-gate.ts)이 묶는 내용 해시 — 두 AI 판정은 이 값을 AiJudge.sha 로 남겨야 센다.
// 키 순서 무관(jsonb 가 키 순서를 바꾼다). 서버·스크립트 전용(node:crypto).
import { createHash } from 'node:crypto'
import type { ReadAloudQuestion, WalkLayer } from './open-book-gate'

function canon(v: unknown): unknown {
  return Array.isArray(v) ? v.map(canon) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v as object).sort().map((k) => [k, canon((v as Record<string, unknown>)[k])])) : v
}
const sha = (v: unknown) => createHash('sha256').update(JSON.stringify(canon(v))).digest('hex')

/** 내용 질문 해시 — 질문 글·선택지·정답·근거. */
export function readAloudQuestionsSha(questions: readonly ReadAloudQuestion[]): string {
  return sha(questions.map((q) => ({ prompt_ko: q.prompt_ko, choices: q.choices, answer: q.answer, evidence: q.evidence })))
}

/** 쪽 해시 — 삽화 차례대로 쪽 글(앞뒤 공백·연속 공백 정리)과 그림 주소. 글·그림이 바뀌면 대조 검수가 낡는다. */
export function bookPagesSha(pages: readonly { text: string; url: string }[]): string {
  return sha(pages.map((p) => ({ text: p.text.trim().replace(/\s+/g, ' '), url: p.url })))
}

/** 그림 산책 층 해시 — 「가리킬 것 없음」 쪽이 있으면 함께 묶는다(없으면 walkPointsSha 와 같아 앞서 발행한 판정이 그대로 산다). */
export function walkLayerSha(layer: Pick<WalkLayer, 'points' | 'no_point'>): string {
  const np = [...new Set(layer.no_point ?? [])].sort((a, b) => a - b)
  return np.length ? sha({ points: layer.points.map((p) => ({ illustration: p.illustration, word: p.word })), no_point: np }) : walkPointsSha(layer.points)
}

/** 가리킬 것 해시. */
export function walkPointsSha(points: WalkLayer['points']): string {
  return sha(points.map((p) => ({ illustration: p.illustration, word: p.word })))
}
