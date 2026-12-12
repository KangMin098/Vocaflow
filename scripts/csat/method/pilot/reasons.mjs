// scripts/csat/method/pilot/reasons.mjs
//
// 시범 화면(/csat/pilot)의 거른 이유 7개(쉬운 말) → 원장 오답 갈래(ledger/lure-names.json branches).
// 화면 목록의 정본은 apps/web/src/lib/csat/pilot/forms.ts PILOT_REASONS — 문자열 · 순서를 같이 고친다(테스트가 대조한다).
// null = 갈래 없음(느낌상) — 대조에서 「느낌상 고름」으로만 센다.
export const REASON_TO_BRANCH = Object.freeze({
  '지문과 방향이 반대': '방향·극성 뒤집기',
  '지문에 없는 말이 붙음': '없는 서술 얹기',
  '지문 밖 이야기': '지문 밖에서 끌어오기',
  '한 부분을 전체처럼 말함': '부분을 전체로 올리기',
  '누가 · 무엇이 바뀜': '한 성분 바꾸기',
  '낱말만 같고 뜻이 다름': '겉모양으로 낚기',
  '느낌상 아닌 것 같아서': null,
})

/** 이유 7개가 닿는 원장 갈래 — 이 밖의 갈래를 가진 선지는 「목록 밖」. */
export const REASON_BRANCHES = new Set(Object.values(REASON_TO_BRANCH).filter(Boolean))
