-- docs/vocaflow-2.0/play-approval/r62-walk/advance-b60.sql
-- 62차 5 브라우저 걷기(상시 승인 · 넣기 · 고치기만 · 지우기 0): 새 검사 아이 검사62-섬1b(d37ac2b3-4ced-43de-8a26-19b4d716c05a) 한 아이만.
-- 1) 오늘(KST) 마친 코스 행이 있으면 그 completed_at 을 2026-01-01+ordinal 일 19:00 KST 로 옮긴다(하루 한 번 완료 제약 — 다음 코스를 브라우저로 걷기 위해).
-- 2) 섬 1(colors-race-01-release@1) 코스 ordinal 0..59 가운데 없는 행을 넣는다(마친 날 = 2026-01-01+ordinal 일).
-- 3) 다 마친 유닛의 단원 확인 통과(5/5, 발행 꾸러미 정답) 가운데 없는 행을 넣는다.
begin;
update kids_curriculum_progress set completed_at = (timestamp '2026-01-01 19:00' + ordinal * interval '1 day') at time zone 'Asia/Seoul'
 where child_id='d37ac2b3-4ced-43de-8a26-19b4d716c05a' and completed_at is not null and (completed_at at time zone 'Asia/Seoul')::date = (now() at time zone 'Asia/Seoul')::date;
insert into kids_curriculum_progress (child_id, guardian_id, ordinal, course_id, revision, activity_index, activity_count, completed_at, origin)
select 'd37ac2b3-4ced-43de-8a26-19b4d716c05a','4820844c-7887-4209-9d0f-e66be804a8c5', v.ord, v.id, '1', v.n, v.n, (timestamp '2026-01-01 19:00' + v.ord * interval '1 day') at time zone 'Asia/Seoul', 'curriculum'
from (values
  ('sun-moon-v0-01',0,5),
  ('sky-things-v0-02',1,5),
  ('sky-things-v0-03',2,5),
  ('sky-things-v0-04',3,5),
  ('sky-things-v0-05',4,5),
  ('colors-v0-01',5,5),
  ('colors-v0-02',6,5),
  ('colors-v0-03',7,5),
  ('colors-v0-04',8,5),
  ('colors-v0-05',9,5),
  ('numbers-v0-01',10,5),
  ('numbers-v0-02',11,5),
  ('numbers-v0-03',12,5),
  ('numbers-v0-04',13,5),
  ('numbers-v0-05',14,5),
  ('animals-v0-01',15,5),
  ('animals-v0-02',16,5),
  ('animals-v0-03',17,5),
  ('animals-v0-04',18,5),
  ('animals-v0-05',19,5),
  ('my-room-day-1',20,6),
  ('my-room-day-2',21,6),
  ('my-room-day-3',22,6),
  ('my-room-day-4',23,6),
  ('my-room-day-5',24,6),
  ('first-picnic-day-1',25,6),
  ('first-picnic-day-2',26,6),
  ('first-picnic-day-3',27,6),
  ('first-picnic-day-4',28,6),
  ('first-picnic-day-5',29,6),
  ('body-friends-day-1',30,6),
  ('body-friends-day-2',31,6),
  ('body-friends-day-3',32,6),
  ('body-friends-day-4',33,6),
  ('body-friends-day-5',34,6),
  ('my-family-day-1',35,6),
  ('my-family-day-2',36,6),
  ('my-family-day-3',37,6),
  ('my-family-day-4',38,6),
  ('my-family-day-5',39,6),
  ('breakfast-day-1',40,6),
  ('breakfast-day-2',41,6),
  ('breakfast-day-3',42,6),
  ('breakfast-day-4',43,6),
  ('breakfast-day-5',44,6),
  ('move-together-day-1',45,6),
  ('move-together-day-2',46,6),
  ('move-together-day-3',47,6),
  ('move-together-day-4',48,6),
  ('move-together-day-5',49,6),
  ('big-small-day-1',50,6),
  ('big-small-day-2',51,6),
  ('big-small-day-3',52,6),
  ('big-small-day-4',53,6),
  ('big-small-day-5',54,6),
  ('everyday-review-day-1',55,6),
  ('everyday-review-day-2',56,6),
  ('everyday-review-day-3',57,6),
  ('everyday-review-day-4',58,6),
  ('everyday-review-day-5',59,6)
) as v(id, ord, n)
where not exists (select 1 from kids_curriculum_progress p where p.child_id='d37ac2b3-4ced-43de-8a26-19b4d716c05a' and (p.ordinal=v.ord or p.course_id=v.id));
insert into kids_curriculum_quiz_receipts (id, child_id, guardian_id, unit_id, revision, attempt_no, answers, score, assisted, submitted_at, support_answers, support_completed_at)
select gen_random_uuid(), 'd37ac2b3-4ced-43de-8a26-19b4d716c05a','4820844c-7887-4209-9d0f-e66be804a8c5', q.unit, '1', 1, q.answers::jsonb, 5, false, (timestamp '2026-01-01 19:10' + (q.n*5+4) * interval '1 day') at time zone 'Asia/Seoul', '[]'::jsonb, null
from (values
  ('sky-things','[{"questionId":"sky-things-check-1","choiceWord":"moon"},{"questionId":"sky-things-check-2","choiceWord":"rain"},{"questionId":"sky-things-check-3","choiceWord":"cup"},{"questionId":"sky-things-check-4","choiceWord":"egg"},{"questionId":"sky-things-check-5","choiceWord":"blue"}]',0),
  ('colors','[{"questionId":"colors-check-1","choiceWord":"pink"},{"questionId":"colors-check-2","choiceWord":"brown"},{"questionId":"colors-check-3","choiceWord":"yellow"},{"questionId":"colors-check-4","choiceWord":"black"},{"questionId":"colors-check-5","choiceWord":"green"}]',1),
  ('numbers','[{"questionId":"numbers-check-1","choiceWord":"two"},{"questionId":"numbers-check-2","choiceWord":"four"},{"questionId":"numbers-check-3","choiceWord":"six"},{"questionId":"numbers-check-4","choiceWord":"eight"},{"questionId":"numbers-check-5","choiceWord":"ten"}]',2),
  ('animals','[{"questionId":"animals-check-1","choiceWord":"bird"},{"questionId":"animals-check-2","choiceWord":"cow"},{"questionId":"animals-check-3","choiceWord":"dog"},{"questionId":"animals-check-4","choiceWord":"fish"},{"questionId":"animals-check-5","choiceWord":"bear"}]',3),
  ('my-room','[{"questionId":"my-room-check-1","choiceWord":"bag"},{"questionId":"my-room-check-2","choiceWord":"bed"},{"questionId":"my-room-check-3","choiceWord":"box"},{"questionId":"my-room-check-4","choiceWord":"door"},{"questionId":"my-room-check-5","choiceWord":"book"}]',4),
  ('first-picnic','[{"questionId":"first-picnic-check-1","choiceWord":"moon"},{"questionId":"first-picnic-check-2","choiceWord":"red"},{"questionId":"first-picnic-check-3","choiceWord":"one"},{"questionId":"first-picnic-check-4","choiceWord":"dog"},{"questionId":"first-picnic-check-5","choiceWord":"bag"}]',5),
  ('body-friends','[{"questionId":"body-friends-check-1","choiceWord":"hand"},{"questionId":"body-friends-check-2","choiceWord":"foot"},{"questionId":"body-friends-check-3","choiceWord":"ear"},{"questionId":"body-friends-check-4","choiceWord":"eye"},{"questionId":"body-friends-check-5","choiceWord":"head"}]',6),
  ('my-family','[{"questionId":"my-family-check-1","choiceWord":"mom"},{"questionId":"my-family-check-2","choiceWord":"dad"},{"questionId":"my-family-check-3","choiceWord":"brother"},{"questionId":"my-family-check-4","choiceWord":"sister"},{"questionId":"my-family-check-5","choiceWord":"baby"}]',7),
  ('breakfast','[{"questionId":"breakfast-check-1","choiceWord":"bread"},{"questionId":"breakfast-check-2","choiceWord":"rice"},{"questionId":"breakfast-check-3","choiceWord":"milk"},{"questionId":"breakfast-check-4","choiceWord":"water"},{"questionId":"breakfast-check-5","choiceWord":"egg"}]',8),
  ('move-together','[{"questionId":"move-together-check-1","choiceWord":"run"},{"questionId":"move-together-check-2","choiceWord":"sit"},{"questionId":"move-together-check-3","choiceWord":"eat"},{"questionId":"move-together-check-4","choiceWord":"sleep"},{"questionId":"move-together-check-5","choiceWord":"up"}]',9),
  ('big-small','[{"questionId":"big-small-check-1","choiceWord":"big"},{"questionId":"big-small-check-2","choiceWord":"small"},{"questionId":"big-small-check-3","choiceWord":"tree"},{"questionId":"big-small-check-4","choiceWord":"mouse"},{"questionId":"big-small-check-5","choiceWord":"horse"}]',10),
  ('everyday-review','[{"questionId":"everyday-review-check-1","choiceWord":"hand"},{"questionId":"everyday-review-check-2","choiceWord":"mom"},{"questionId":"everyday-review-check-3","choiceWord":"bread"},{"questionId":"everyday-review-check-4","choiceWord":"run"},{"questionId":"everyday-review-check-5","choiceWord":"big"}]',11)
) as q(unit, answers, n)
where not exists (select 1 from kids_curriculum_quiz_receipts r where r.child_id='d37ac2b3-4ced-43de-8a26-19b4d716c05a' and r.unit_id=q.unit);
commit;
