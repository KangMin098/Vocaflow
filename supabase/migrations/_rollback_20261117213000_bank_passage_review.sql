-- 되돌리기: 20261117213000_bank_passage_review.sql
-- ⚠️ 판정 행이 함께 지워진다 — 데이터 삭제이므로 따로 명시 승인을 받은 뒤에만 실행한다.
-- 실행 전 확인: 이 표를 가리키는 다른 표의 외래 키 · 뷰 · 함수가 0 인지.
begin;
drop table public.bank_passage_review;
commit;
