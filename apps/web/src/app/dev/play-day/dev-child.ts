// apps/web/src/app/dev/play-day/dev-child.ts
// 개발 하루 화면의 아이 이름(게시판 §82) — 자란 만큼(그 섬까지 자란 주인공)을 셈하는 데만 쓴다. 저장 · 서버로 가지 않는다(입구는 가짜 · 코스 데이터의 childId 는 비운 채).
export const DEV_CHILD = 'dev-play-day'
/** ?child= 값(영문 · 숫자 · - · _ 64자까지) 또는 기본 이름 */
export const devChildOf = (v: string | undefined): string => (v && /^[\w-]{1,64}$/.test(v) ? v : DEV_CHILD)
