# 8막 — 배치(/start) 낱말 문항 점검 · 추가형 채움 (2026-12-05)

## 점검
- 문항 은행 `vrl_diagnostic_questions`(test `36b70feb…`)을 `/start` 거르기(`filterPlacementItems`)에 통과시키면 낮은 칸이 비었다: V0=0 · V1=0 · V2=2 (survive.json `before`).
- 원인 둘: ① 원래 낮은 칸 문항이 거의 없다 ② `regularStems` 오탐 — bed·red 가 be·re 의 굴절로 빠졌다 → f9dc9c1bc 로 수정(테스트 포함).

## 채움 초안
- draft.json 36행(V0 10 · V1 10 · V2 10 · V3 6), 출처 coverage_kid_core 등 · 사전 뜻 있음 · 부적절 낱말 없음(measure.json).
- 채운 뒤 거르기 생존 예상: V0 8 · V1 10 · V2 12 · V3 10 · V4 4.

## 적용 — 승인 대기
- insert.sql: 추가형 INSERT 36행(기존 행 수정·삭제 없음 · 같은 test·낱말이 있으면 건너뜀). 되돌리기 DELETE 는 파일 머리에.
- DB 쓰기라 사용자 대화 승인 뒤 적용한다(19:38 승인 범위는 글 발행·초안 본문이라 문항 표는 밖). 적용 뒤 survive.mjs 로 재확인.
