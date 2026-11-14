// apps/web/src/lib/csat/attempts/contrast-order.ts
//
// 대조 화면의 블록 순서(설계서 §3-2) — 순수 함수. 입력은 내 선택 · 정오 · 정답 · 가장 많이 고른 오답 · 건너뜀뿐이다.
//   틀렸을 때 : 내가 고른 선지 → 정답 근거 → 가장 많이 고른 오답(내 선택과 같으면 생략) → 나머지 접음
//   맞혔을 때 : 내가 짚은 문장과 정답 근거의 일치 여부 → 가장 많이 고른 오답 → 나머지 접음
//   건너뛰었을 때: 정답 근거 → 가장 많이 고른 오답 → 나머지 접음
// 선택률 숫자는 받지도 내보내지도 않는다 — 「많이 고른 선지」 는 번호 하나다.

export type ContrastBlock =
  /** 내가 고른 오답(왜 끌리나 · 어떻게 걸러내나) */
  | { kind: 'mine'; n: number }
  /** 정답 근거 */
  | { kind: 'answer'; n: number }
  /** 맞혔을 때 — 내가 짚은 문장과 정답 근거의 일치 여부(n = 정답) */
  | { kind: 'evidence'; n: number }
  /** 응시자가 가장 많이 고른 오답 */
  | { kind: 'main'; n: number }

export interface ContrastOrder {
  /** 펼쳐서 보이는 블록(순서대로) */
  open: ContrastBlock[]
  /** 접어 두는 나머지 오답 번호(오름차순) */
  folded: number[]
}

export interface ContrastInput {
  /** 판단 없이 해설을 열었다 */
  skipped: boolean
  choice: number | null
  correct: boolean | null
  answer: number | null
  mainDistractor: number | null
}

const valid = (n: number | null): n is number => n != null && Number.isInteger(n) && n >= 1 && n <= 5

export function contrastOrder(i: ContrastInput): ContrastOrder {
  if (!valid(i.answer)) return { open: [], folded: [] }
  const answer = i.answer
  const main = valid(i.mainDistractor) && i.mainDistractor !== answer ? i.mainDistractor : null
  const judged = !i.skipped && valid(i.choice) && i.correct != null
  const open: ContrastBlock[] = []
  if (judged && i.correct === false && i.choice !== answer) {
    open.push({ kind: 'mine', n: i.choice as number }, { kind: 'answer', n: answer })
    if (main != null && main !== i.choice) open.push({ kind: 'main', n: main })
  } else if (judged && i.correct === true) {
    open.push({ kind: 'evidence', n: answer })
    if (main != null) open.push({ kind: 'main', n: main })
  } else {
    open.push({ kind: 'answer', n: answer })
    if (main != null) open.push({ kind: 'main', n: main })
  }
  const shown = new Set(open.map((b) => b.n))
  const folded = [1, 2, 3, 4, 5].filter((n) => n !== answer && !shown.has(n))
  return { open, folded }
}
