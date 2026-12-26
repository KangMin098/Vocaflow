// apps/web/src/lib/csat/lecture/caption-text.ts
//
// 자막 글자 — 강의 원고는 **소리대로** 적는다(speakable.ts: 「씨 단락」 · 「오 번」). 그대로 띄우면 눈으로는 읽기 어렵다.
// 소리에 보낼 글자(text)는 건드리지 않고, 화면에 보일 글자(show)만 시험지 표기로 되돌린다.
//   · 선지 번호 — 「오 번」 → 「5번」(「이번」 · 「한 번」 은 붙여 쓰거나 고유어라 걸리지 않는다)
//   · 단락 · 칸 이름 — 「씨 단락」 → 「(C) 단락」. (A)~(D) 가 나오는 유형에서만(다른 유형의 「비」 · 「씨」 는 비와 사람이다)

const NO: Record<string, string> = { 일: '1', 이: '2', 삼: '3', 사: '4', 오: '5' }
const NAME: Record<string, string> = { 에이: '(A)', 비: '(B)', 씨: '(C)', 디: '(D)' }
const JOSA = '은|는|이|가|을|를|의|에|도|만|로|와|과|보다|에서|부터|까지|에는|에도|에서요|예요|네|다|랑|부터네'
// 「비가 오지만 경기는 열린다」 는 요약 유형 강의의 예문 — 진짜 비다
const LETTER = new RegExp(`(?<![가-힣])(에이|비|씨|디)(?=(?:${JOSA})?(?:[^가-힣]|$))(?!가 오지만)`, 'g')
const CHOICE = /(?<![가-힣])([일이삼사오]) 번(?!째)/g

/** 지문이 (A)~(D) 로 나뉘거나 요약문 칸이 (A)(B) 인 유형 */
export const LETTER_TYPES: ReadonlySet<string> = new Set(['R-ORDER', 'X-ORDER', 'R-SUMMARY'])

export function captionText(spoken: string, typeId?: string | null): string {
  const s = spoken.replace(CHOICE, (_, n: string) => `${NO[n]}번`)
  return typeId && LETTER_TYPES.has(typeId) ? s.replace(LETTER, (_, l: string) => NAME[l]!) : s
}
