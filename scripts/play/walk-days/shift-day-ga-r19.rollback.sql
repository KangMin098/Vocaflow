-- scripts/play/walk-days/shift-day-ga-r19.rollback.sql
-- 19차 가 당기기 한 번 되돌리기 — 'CUTOFF' 는 적용 시각 - 1일(shift-log.txt). shift-day-ga.rollback.sql 과 같은 본문.
-- 되돌리기: 당기기 한 번을 되돌린다(+1일). 가 한 아이 행만.
-- CUTOFF = 그 당기기를 적용한 시각 - 1일(적용 때 기록 — shift-log.txt). 열마다 그 열 값이 CUTOFF 보다 이를 때만 되돌린다
-- (당기기 뒤 걷기에서 새로 채워진 열 — 예: 당기기 전에 열고 뒤에 끝낸 책의 completed_at — 은 그대로).
-- 당기기를 두 번 했으면 나중 것부터 하나씩(각자의 CUTOFF 로) 되돌린다. 적용 전 'CUTOFF' 를 실제 값으로 바꾼다.
begin;
create temp table vf_kids(id uuid) on commit drop;
insert into vf_kids values ('5146a57f-f1a9-4806-8ddc-8296e66c376c');
-- 하루 한 번 완료 제약(kids_curriculum_one_completion_per_kst_day) 때문에 늦은 것부터 하나씩 되돌린다.
do $$ declare r record; begin
  for r in select child_id, course_id from kids_curriculum_progress where child_id in (select id from vf_kids) and completed_at < 'CUTOFF' order by completed_at desc loop
    update kids_curriculum_progress set completed_at = completed_at + interval '1 day' where child_id = r.child_id and course_id = r.course_id;
  end loop;
end $$;
update kids_course_starts set started_at = started_at + interval '1 day' where child_id in (select id from vf_kids) and started_at < 'CUTOFF';
update kids_book_reads set
  opened_at = case when opened_at < 'CUTOFF' then opened_at + interval '1 day' else opened_at end,
  completed_at = case when completed_at < 'CUTOFF' then completed_at + interval '1 day' else completed_at end,
  page_receipts = (select coalesce(jsonb_agg(case when p ? 'at' and (p->>'at')::timestamptz < 'CUTOFF'
      then jsonb_set(p, '{at}', to_jsonb(to_char(((p->>'at')::timestamptz + interval '1 day') at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"+00:00"')))
      else p end order by ord), '[]'::jsonb)
    from jsonb_array_elements(page_receipts) with ordinality as e(p, ord))
  where child_id in (select id from vf_kids) and (opened_at < 'CUTOFF' or completed_at < 'CUTOFF');
update kids_usage_sessions set started_at = started_at + interval '1 day' where child_id in (select id from vf_kids) and started_at < 'CUTOFF';
-- 사용 영수증의 세 시각은 한 번에 받은 값이라 received_at 하나로 가른다(interval_end <= received_at 제약을 지킨다).
update kids_usage_receipts set received_at = received_at + interval '1 day', interval_start = interval_start + interval '1 day', interval_end = interval_end + interval '1 day' where child_id in (select id from vf_kids) and received_at < 'CUTOFF';
update play_activity_receipts set created_at = created_at + interval '1 day' where child_id in (select id from vf_kids) and created_at < 'CUTOFF';
update play_book_reads set read_at = read_at + interval '1 day' where child_id in (select id from vf_kids) and read_at < 'CUTOFF';
update play_unit_checks set checked_at = checked_at + interval '1 day' where child_id in (select id from vf_kids) and checked_at < 'CUTOFF';
update play_review_receipts set created_at = created_at + interval '1 day' where child_id in (select id from vf_kids) and created_at < 'CUTOFF';
update play_guide_moments set
  read_at = case when read_at < 'CUTOFF' then read_at + interval '1 day' else read_at end,
  updated_at = case when updated_at < 'CUTOFF' then updated_at + interval '1 day' else updated_at end
  where child_id in (select id from vf_kids) and (read_at < 'CUTOFF' or updated_at < 'CUTOFF');
update play_output_confirmations set confirmed_at = confirmed_at + interval '1 day' where child_id in (select id from vf_kids) and confirmed_at < 'CUTOFF';
update kids_curriculum_quiz_receipts set
  submitted_at = case when submitted_at < 'CUTOFF' then submitted_at + interval '1 day' else submitted_at end,
  support_completed_at = case when support_completed_at < 'CUTOFF' then support_completed_at + interval '1 day' else support_completed_at end
  where child_id in (select id from vf_kids) and (submitted_at < 'CUTOFF' or support_completed_at < 'CUTOFF');
update kids_room_purchases set purchased_at = purchased_at + interval '1 day' where child_id in (select id from vf_kids) and purchased_at < 'CUTOFF';
commit;
