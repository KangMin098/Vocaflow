-- 15차: advance-da-unit5.sql 되돌리기 — 그 SQL 이 넣은 행만 지운다(다 한 아이).
-- 코스 완료: 다의 ordinal 0~19 · 그 20코스 id · origin curriculum 인 행. 단원 확인: 넣을 때 정한 id 4개.
-- 당기기 뒤 걷기에서 새로 생긴 행(유닛 5 이후 코스 · 다른 표)은 지우지 않는다. 그 행이 남으면 코스 기록이 이어지지 않으므로,
-- 걷기 뒤 되돌릴 때는 다의 ordinal 20 이상 행을 먼저 본다(있으면 멈춤 — 따로 판단).
-- 지우기라 적용 전 별도 명시 승인이 필요하다.
begin;
do $$ begin
  if exists (select 1 from kids_curriculum_progress where child_id = 'eae65f0b-c39d-4b0b-81b7-27dbfbcf2381' and ordinal >= 20)
  then raise exception '다 에 유닛 5 이후 코스 행이 있다 — 멈춤'; end if;
end $$;
delete from kids_curriculum_quiz_receipts where child_id = 'eae65f0b-c39d-4b0b-81b7-27dbfbcf2381'
  and id in ('a15da000-0000-4000-8000-000000000001','a15da000-0000-4000-8000-000000000002','a15da000-0000-4000-8000-000000000003','a15da000-0000-4000-8000-000000000004');
delete from kids_curriculum_progress where child_id = 'eae65f0b-c39d-4b0b-81b7-27dbfbcf2381' and ordinal between 0 and 19 and origin = 'curriculum'
  and course_id in ('sun-moon-v0-01','sky-things-v0-02','sky-things-v0-03','sky-things-v0-04','sky-things-v0-05',
    'colors-v0-01','colors-v0-02','colors-v0-03','colors-v0-04','colors-v0-05',
    'numbers-v0-01','numbers-v0-02','numbers-v0-03','numbers-v0-04','numbers-v0-05',
    'animals-v0-01','animals-v0-02','animals-v0-03','animals-v0-04','animals-v0-05');
commit;
