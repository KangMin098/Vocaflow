// packages/library-pipeline/src/textbook/passage-gate.ts
//
// **교재 은행 — 지문 관문(S34)의 판단 · 꼴 검사. 순수 함수만.** DB 는 scripts/textbook/bank-passage-gate.mjs 가 읽고 쓴다.
// 표: bank_passage_review(20261117213000) · 판정자: 문항을 쓰는 모델과 다른 모델(Codex) · 지문만 읽는다.
//
// 판정 셋:
//   pass       교재에 실어도 된다
//   light_fix  가볍게 고치면 된다(fix 에 무엇을) — 이번에는 이 판정의 지문으로 문항을 만들지 않는다(지문을 고치면 원장 대조가 깨진다)
//   reject     탈락(reasons 에 이유)
// 이유의 갈래(reasons[].kind) — 닫힌 값: 사실 오류 · 결론 비약 · 앞뒤 충돌 · 깨진 문장 · 문법 · 그 밖

export const GATE_VERDICTS = ['pass', 'light_fix', 'reject'] as const
export type GateVerdict = (typeof GATE_VERDICTS)[number]
export const GATE_REASON_KINDS = ['fact', 'unsupported_conclusion', 'contradiction', 'broken_sentence', 'grammar', 'other'] as const
export type GateReasonKind = (typeof GATE_REASON_KINDS)[number]
export const GATE_REASON_LABEL: Record<GateReasonKind, string> = {
  fact: '사실 오류',
  unsupported_conclusion: '결론이 근거에서 안 나옴',
  contradiction: '앞뒤 충돌',
  broken_sentence: '깨진 문장',
  grammar: '문법',
  other: '그 밖',
}

export const EMPTY_VERDICT = { verdict: '', reasons: [] as unknown[], fix: '', checked: [] as unknown[] }

export interface GateReason {
  kind: string
  quote?: string
  note_ko: string
}
export interface GateItem {
  key?: unknown
  verdict?: unknown
  reasons?: unknown
  fix?: unknown
  checked?: unknown
}

const hasHangul = (s: string) => [...s].some((c) => c >= '가' && c <= '힣')
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

/** 판정 파일 머리 — 모델 · 세션. 빈 배열이면 통과. */
export function checkGateHead(file: unknown): string[] {
  if (!isObj(file)) return ['판정 파일이 객체가 아니다']
  const why: string[] = []
  if (!String(file.reviewer_model ?? '').trim()) why.push('reviewer_model 이 비었다')
  if (!String(file.reviewer_session ?? '').trim()) why.push('reviewer_session 이 비었다')
  if (!Array.isArray(file.items)) why.push('items 가 없다')
  return why
}

/** 지문 하나의 판정 — 꼴이 맞는가. 빈 배열이면 통과. */
export function checkGateVerdict(item: GateItem): string[] {
  const why: string[] = []
  if (typeof item.key !== 'string' || !/^[0-9a-f]{64}$/.test(item.key)) why.push('key 가 지문 해시가 아니다')
  const v = item.verdict
  if (typeof v !== 'string' || !(GATE_VERDICTS as readonly string[]).includes(v)) {
    why.push('verdict 가 pass · light_fix · reject 가 아니다')
    return why
  }
  const reasons = Array.isArray(item.reasons) ? item.reasons : null
  if (!reasons) why.push('reasons 가 배열이 아니다')
  else {
    for (const r of reasons) {
      if (!isObj(r)) { why.push('이유가 객체가 아니다'); continue }
      if (!(GATE_REASON_KINDS as readonly string[]).includes(String(r.kind))) why.push(`이유의 갈래(kind)가 정해진 값이 아니다: ${String(r.kind)}`)
      if (!hasHangul(String(r.note_ko ?? ''))) why.push('이유 설명(note_ko)에 한글이 없다')
    }
    if (v !== 'pass' && reasons.length === 0) why.push('pass 가 아닌데 이유가 없다')
  }
  // 고칠 것은 영어 바꿈표("A" → "B")만으로도 충분하다 — 깨진 한글은 이유 설명 · 확인 기록이 잡는다(S35: 바꿈표만 쓴 판정 5건을 거르던 것을 고침).
  if (v === 'light_fix' && !String(item.fix ?? '').trim()) why.push('light_fix 인데 고칠 것(fix)이 비었다')
  const checked = Array.isArray(item.checked) ? item.checked : null
  if (!checked || !checked.some((c) => hasHangul(String(c)))) why.push('확인 기록(checked)이 비었거나 한글이 없다')
  return why
}

/** 지문의 지금 판정 — 같은 지문의 행 가운데 가장 늦은 것. 없으면 null. */
export function latestGate<T extends { passage_sha256: string; created_at: string; verdict: string }>(rows: readonly T[], passageSha: string): T | null {
  let best: T | null = null
  for (const r of rows) if (r.passage_sha256 === passageSha && (!best || r.created_at > best.created_at)) best = r
  return best
}

/** 문항을 만들어도 되는 지문인가 — 지금 판정이 pass 일 때만(판정이 없으면 안 된다). */
export const gateAllowsItems = (latest: { verdict: string } | null): boolean => latest?.verdict === 'pass'

/** Codex 에 넘길 판정 지시(지문 폴더 안에서만 읽고 쓴다 · 기준은 지시에 다 적는다). */
export function gatePrompt(input: string, output: string, session: string): string {
  return [
    '너는 고등학생 영어 독해 교재의 지문 검수자다. 문항이 아니라 **지문만** 본다. 이 지문으로 수능형 문항을 만들어 학생에게 내도 되는지 판정한다.',
    `이 폴더의 파일 하나만 읽는다: ${input}. 이 폴더 밖의 파일은 열지 않는다(다른 폴더를 찾아보지 않는다).`,
    '지문마다 다섯 가지를 본다: ① 사실 오류(fact — 세상 사실 · 과학 · 역사 · 기계 원리가 틀림) ② 결론이 근거에서 안 나옴(unsupported_conclusion — 사례 · 근거가 결론을 받치지 못함 · 지나친 일반화)',
    '③ 앞뒤 충돌(contradiction — 앞 문장과 뒤 문장이 서로 부딪힘 · 같은 대상을 다르게 부름) ④ 깨진 문장(broken_sentence — 낱말이 겹치거나 빠짐 · 문장이 성립하지 않음) ⑤ 문법(grammar — 수 일치 · 시제 · 어법 오류) · 그 밖(other).',
    '판정: `pass` = 그대로 교재에 실어도 된다. `light_fix` = 낱말 몇 개를 고치면 된다(무엇을 어떻게 — `fix` 에 한국어로, 고칠 영어를 따옴표로). `reject` = 고치려면 문장을 새로 써야 하거나 논지 자체가 흔들린다.',
    '흠이 없으면 pass 다 — 문체가 마음에 들지 않는 것 · 더 좋게 쓸 수 있는 것은 흠이 아니다. 흠을 지어내지 않는다. 확실하지 않은 사실은 흠으로 치지 않는다.',
    '`reasons` 는 [{ "kind": 위 영어 갈래, "quote": 문제의 영어를 지문에서 그대로, "note_ko": 무엇이 왜 문제인지 한국어 한두 문장 }] 이다(pass 면 빈 배열).',
    '`checked` 에는 무엇을 확인했는지 한국어로 한두 줄(pass 여도 반드시).',
    `파일 머리의 reviewer_model 은 "codex", reviewer_session 은 "${session}" 으로 적는다. key 와 passage 는 고치지 않는다.`,
    `결과를 ${output} 한 파일로만 저장한다(입력과 같은 꼴의 JSON). DB · 네트워크 · 다른 파일 쓰기는 하지 않는다.`,
  ].join('\n')
}

// ── 두 모델 교차(S35) ───────────────────────────────────────────────────────
// 모델마다 그 지문의 가장 늦은 판정을 하나씩 잡고 합친다:
//   두 모델 모두 reject → reject · 두 모델 모두 pass → pass · 그 밖(한쪽만 걸거나 둘 다 light_fix) → light_fix
//   한 모델만 판정했으면 그 판정 그대로(교차가 아직 없는 지문).
// 판정 행은 추가만 한다 — 이 함수는 행을 읽어 「지금 판정」 을 계산할 뿐이다.

export interface GateRow {
  passage_sha256: string
  created_at: string
  verdict: string
  reviewer_model: string
}

export interface CurrentGate {
  verdict: GateVerdict
  /** 모델별 가장 늦은 판정. */
  byModel: Record<string, string>
  crossed: boolean
}

export function currentGate(rows: readonly GateRow[], passageSha: string): CurrentGate | null {
  const latest = new Map<string, GateRow>()
  for (const r of rows) {
    if (r.passage_sha256 !== passageSha) continue
    const model = String(r.reviewer_model).toLowerCase()
    const prev = latest.get(model)
    if (!prev || r.created_at > prev.created_at) latest.set(model, r)
  }
  if (!latest.size) return null
  const byModel = Object.fromEntries([...latest].map(([m, r]) => [m, r.verdict]))
  const verdicts = Object.values(byModel)
  if (verdicts.length === 1) return { verdict: verdicts[0] as GateVerdict, byModel, crossed: false }
  const verdict: GateVerdict = verdicts.every((v) => v === 'reject') ? 'reject' : verdicts.every((v) => v === 'pass') ? 'pass' : 'light_fix'
  return { verdict, byModel, crossed: true }
}
