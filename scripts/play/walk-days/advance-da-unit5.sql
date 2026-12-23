-- 15차(사용자 승인 2026-12-24 · 한 번): 검사 아이 다(eae65f0b…, 진행 0) 한 아이를 섬 1 유닛 5(my-room) 첫날까지 앞당긴다.
-- 넣는 것: 코스 완료 20행(kids_curriculum_progress, 유닛 1~4 = 코스 1~20) · 유닛 1~4 단원 확인 통과 4행(kids_curriculum_quiz_receipts).
--   배운 낱말은 따로 저장하지 않는다 — 앱이 끝낸 코스의 낱말로 센다(today-book-server learnedWordsOf). 그래서 「배운 낱말 행」= 코스 완료 행이다.
--   단원 확인 통과 행이 없으면 코스 20 뒤에 단원 확인 화면에 멈춘다(projectCurriculum) — 유닛을 끝낸 기록이라 같이 넣는다.
-- 넣지 않는 것: 배치 평가(play_assessment_receipts)·배치 결과(play_level_assignments)·활동·읽기·사용 시간 등 다른 표, 다른 아이.
-- 날짜: KST 2026-12-03 ~ 12-22 하루 하나(하루 한 번 완료 제약) · 19:00 KST. 단원 확인은 그 유닛 마지막 코스 10분 뒤 · 5/5 정답.
-- 퀴즈 정답은 발행 꾸러미(colors-race-01-release rev 1)의 문항 answer 그대로.
begin;
do $$ begin
  if (select count(*) from kids_curriculum_progress where child_id = 'eae65f0b-c39d-4b0b-81b7-27dbfbcf2381') <> 0
     or (select count(*) from kids_curriculum_quiz_receipts where child_id = 'eae65f0b-c39d-4b0b-81b7-27dbfbcf2381') <> 0
  then raise exception '다 에 이미 코스·단원 확인 행이 있다 — 멈춤'; end if;
end $$;
insert into kids_curriculum_progress (child_id, guardian_id, ordinal, course_id, revision, activity_index, activity_count, completed_at, origin)
select 'eae65f0b-c39d-4b0b-81b7-27dbfbcf2381', '4820844c-7887-4209-9d0f-e66be804a8c5', c.ord - 1, c.id, '1', 5, 5,
       (timestamp '2026-12-03 19:00:00' + (c.ord - 1) * interval '1 day') at time zone 'Asia/Seoul', 'curriculum'
from unnest(array[
  'sun-moon-v0-01','sky-things-v0-02','sky-things-v0-03','sky-things-v0-04','sky-things-v0-05',
  'colors-v0-01','colors-v0-02','colors-v0-03','colors-v0-04','colors-v0-05',
  'numbers-v0-01','numbers-v0-02','numbers-v0-03','numbers-v0-04','numbers-v0-05',
  'animals-v0-01','animals-v0-02','animals-v0-03','animals-v0-04','animals-v0-05'
]) with ordinality as c(id, ord);
insert into kids_curriculum_quiz_receipts (id, child_id, guardian_id, unit_id, revision, attempt_no, answers, score, assisted, submitted_at, support_answers, support_completed_at)
select q.id::uuid, 'eae65f0b-c39d-4b0b-81b7-27dbfbcf2381', '4820844c-7887-4209-9d0f-e66be804a8c5', q.unit, '1', 1, q.answers::jsonb, 5, false,
       (timestamp '2026-12-03 19:10:00' + (q.n * 5 - 1) * interval '1 day') at time zone 'Asia/Seoul', '[]'::jsonb, null
from (values
  ('a15da000-0000-4000-8000-000000000001', 'sky-things', 1, '[{"questionId":"sky-things-check-1","choiceWord":"moon"},{"questionId":"sky-things-check-2","choiceWord":"rain"},{"questionId":"sky-things-check-3","choiceWord":"cup"},{"questionId":"sky-things-check-4","choiceWord":"egg"},{"questionId":"sky-things-check-5","choiceWord":"blue"}]'),
  ('a15da000-0000-4000-8000-000000000002', 'colors', 2, '[{"questionId":"colors-check-1","choiceWord":"pink"},{"questionId":"colors-check-2","choiceWord":"brown"},{"questionId":"colors-check-3","choiceWord":"yellow"},{"questionId":"colors-check-4","choiceWord":"black"},{"questionId":"colors-check-5","choiceWord":"green"}]'),
  ('a15da000-0000-4000-8000-000000000003', 'numbers', 3, '[{"questionId":"numbers-check-1","choiceWord":"two"},{"questionId":"numbers-check-2","choiceWord":"four"},{"questionId":"numbers-check-3","choiceWord":"six"},{"questionId":"numbers-check-4","choiceWord":"eight"},{"questionId":"numbers-check-5","choiceWord":"ten"}]'),
  ('a15da000-0000-4000-8000-000000000004', 'animals', 4, '[{"questionId":"animals-check-1","choiceWord":"bird"},{"questionId":"animals-check-2","choiceWord":"cow"},{"questionId":"animals-check-3","choiceWord":"dog"},{"questionId":"animals-check-4","choiceWord":"fish"},{"questionId":"animals-check-5","choiceWord":"bear"}]')
) as q(id, unit, n, answers);
commit;
