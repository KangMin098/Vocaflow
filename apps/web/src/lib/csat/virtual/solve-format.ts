// apps/web/src/lib/csat/virtual/solve-format.ts
//
// 가상 학습자(V1) 풀이 실행기의 지시문 조립 · 응답 검사 — 순수 함수. 실행기(scripts/csat-virtual/solve-run.mts)가 쓴다.
// 입출력 형식의 정본은 공유 폴더 `_v/io-format.md`(vl-in-1 · vl-out-1 · 주인 트랙 B)다 — 여기서 형식을 새로 정하지 않는다.
// 두 풀이자 계열(Claude Code · Codex)이 글자 그대로 같은 지시를 받고 같은 형식으로 답한다.

export interface SheetItem {
  item_id: string
  no: number
  stem: string
  passage: string
  choices: string[]
}
export interface Sheet {
  format: 'vl-in-1'
  sheet_id: string
  exam_id: string
  profile_rev?: string
  instructions: string
  items: SheetItem[]
  timeouts?: string[]
}
export interface OutAnswer {
  item_id: string
  choice: number
  confidence: number
  evidence: string
  tempted: { choice: number; why: string } | null
  guessed: boolean
}

/** 입력 파일 검사 — 문제 목록(비면 통과) */
export function sheetProblems(s: unknown): string[] {
  const x = s as Partial<Sheet> | null
  const p: string[] = []
  if (!x || x.format !== 'vl-in-1') return ['format 이 vl-in-1 이 아니다']
  if (typeof x.sheet_id !== 'string' || !x.sheet_id) p.push('sheet_id')
  if (typeof x.instructions !== 'string' || !x.instructions.trim()) p.push('instructions')
  if (!Array.isArray(x.items)) return [...p, 'items']
  const seen = new Set<string>()
  for (const it of x.items) {
    if (typeof it?.item_id !== 'string' || typeof it.stem !== 'string' || typeof it.passage !== 'string' || !Array.isArray(it.choices) || it.choices.length < 2) p.push(`item ${it?.item_id ?? '?'}`)
    else if (seen.has(it.item_id)) p.push(`중복 ${it.item_id}`)
    else seen.add(it.item_id)
  }
  return p
}

/** 풀이자에게 가는 글 — 입력의 instructions 를 그대로 앞에 두고, 출력 형식과 문항만 붙인다 */
export function buildPrompt(instructions: string, items: SheetItem[]): string {
  return [
    instructions.trim(),
    '',
    '출력: JSON 배열 **하나만**(설명 · 코드 울타리 없이). 아래 문항 순서대로 문항마다 한 객체, 필드는 정확히 다음 여섯 개:',
    '{"item_id": 문항의 item_id 그대로, "choice": 1~5 정수, "confidence": 0~1, "evidence": 근거 한 줄(보이는 글에서 · 없으면 ""), "tempted": 끌린 오답이 있으면 {"choice": 1~5, "why": 이유 한 줄} 없으면 null, "guessed": 근거 없이 찍었으면 true 아니면 false}',
    '',
    '문항:',
    JSON.stringify(items.map((it) => ({ item_id: it.item_id, no: it.no, stem: it.stem, passage: it.passage, choices: it.choices }))),
  ].join('\n')
}

/** 모델 응답에서 JSON 배열을 꺼내 vl-out-1 의 answers 로 검사한다 — 통과한 답과 문제 목록 */
export function parseAnswers(text: string, items: SheetItem[]): { ok: OutAnswer[]; problems: string[] } {
  const s = text.indexOf('[')
  const e = text.lastIndexOf(']')
  if (s < 0 || e <= s) return { ok: [], problems: ['JSON 배열 없음'] }
  let arr: unknown
  try {
    arr = JSON.parse(text.slice(s, e + 1))
  } catch {
    return { ok: [], problems: ['JSON 파싱 실패'] }
  }
  if (!Array.isArray(arr)) return { ok: [], problems: ['배열 아님'] }
  const problems: string[] = []
  const want = new Map(items.map((t) => [t.item_id, t]))
  const seen = new Set<string>()
  const ok: OutAnswer[] = []
  for (const raw of arr as Record<string, unknown>[]) {
    const id = typeof raw?.item_id === 'string' ? raw.item_id : ''
    const t = want.get(id)
    if (!t) { problems.push(`모르는 item_id ${id || '(없음)'}`); continue }
    if (seen.has(id)) { problems.push(`중복 ${id}`); continue }
    const n = t.choices.length
    const choice = Number(raw.choice)
    const confidence = Number(raw.confidence)
    if (!Number.isInteger(choice) || choice < 1 || choice > n) { problems.push(`choice ${id}`); continue }
    if (typeof raw.confidence !== 'number' || !(confidence >= 0 && confidence <= 1)) { problems.push(`confidence ${id}`); continue }
    let tempted: OutAnswer['tempted'] = null
    if (raw.tempted != null) {
      const tm = raw.tempted as { choice?: unknown; why?: unknown }
      const tc = Number(tm.choice)
      if (!Number.isInteger(tc) || tc < 1 || tc > n || tc === choice) { problems.push(`tempted ${id}`); continue }
      tempted = { choice: tc, why: typeof tm.why === 'string' ? tm.why.trim() : '' }
    }
    seen.add(id)
    ok.push({ item_id: id, choice, confidence, evidence: typeof raw.evidence === 'string' ? raw.evidence.trim() : '', tempted, guessed: raw.guessed === true })
  }
  for (const t of items) if (!seen.has(t.item_id)) problems.push(`누락 ${t.item_id}`)
  return { ok, problems }
}
