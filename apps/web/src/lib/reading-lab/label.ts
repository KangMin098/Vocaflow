// apps/web/src/lib/reading-lab/label.ts
//
// 구문독해 머리 문장 — 글 수가 「어느 범위의 글」인지 밝힌다(act6 #13).
// /start 의 「이 칸에서 지금 열린 것」은 그 칸(readable_from_v = 칸) 하나의 발행 글 수이고,
// 이 판의 수는 칸 이하(1..칸)에서 읽히는 미성년 대상(kids·all) 발행 글 누적이다.
// 같은 「V4」 옆에 정의가 다른 두 수가 범위 없이 놓이면 학습자는 어느 쪽이 틀렸다고 읽는다.

export function readingLabSourceLine(rung: number, diagnosed: boolean, articleCount: number): string {
  const range = rung <= 1 ? `V${rung}` : `V1~V${rung}`
  const mine = diagnosed ? '내 칸 ' : ''
  // 「V1~V4 누적」 — /start 의 「V4 칸 짧은 글 38」(그 칸 하나)과 다른 정의임을 말 자체로(6막 3차 #13)
  const scope = rung <= 1 ? `V${rung} 칸` : `${range} 누적`
  return `${mine}${scope} 발행 글 ${articleCount.toLocaleString('ko-KR')}편에서 가져온 문장`
}
