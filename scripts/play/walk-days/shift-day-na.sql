-- 9차(사용자 승인 2026-12-22): 검사 아이 나(777b3f51…) 한 아이의 행만 하루 — shift-day.sql 과 같고 대상만 한 아이.
-- 검사용 아이 셋(5146a57f… 가 · 777b3f51… 나 · eae65f0b… 다)의 기록 시각을 하루 앞으로 당긴다. 그 세 아이 행만.
-- 배치 평가 기록(play_assessment_receipts)·배치 결과(play_level_assignments)·보호자 연결(learner_child_links)은 건드리지 않는다.
begin;
create temp table vf_kids(id uuid) on commit drop;
insert into vf_kids values ('777b3f51-555e-4590-8bcf-2f905f2cca0e');
-- 하루 한 번 완료(kids_curriculum_one_completion_per_kst_day)가 행마다 검사되므로 이른 것부터 하나씩 당긴다.
do $$ declare r record; begin
  for r in select child_id, course_id from kids_curriculum_progress where child_id in (select id from vf_kids) and completed_at is not null order by completed_at asc loop
    update kids_curriculum_progress set completed_at = completed_at - interval '1 day' where child_id = r.child_id and course_id = r.course_id;
  end loop;
end $$;
update kids_course_starts set started_at = started_at - interval '1 day' where child_id in (select id from vf_kids);
update kids_book_reads set opened_at = opened_at - interval '1 day', completed_at = completed_at - interval '1 day',
  page_receipts = (select coalesce(jsonb_agg(jsonb_set(p, '{at}', to_jsonb(to_char(((p->>'at')::timestamptz - interval '1 day') at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"+00:00"'))) order by ord), '[]'::jsonb)
                   from jsonb_array_elements(page_receipts) with ordinality as e(p, ord))
  where child_id in (select id from vf_kids);
update kids_usage_sessions set started_at = started_at - interval '1 day' where child_id in (select id from vf_kids);
update kids_usage_receipts set received_at = received_at - interval '1 day', interval_start = interval_start - interval '1 day', interval_end = interval_end - interval '1 day' where child_id in (select id from vf_kids);
update play_activity_receipts set created_at = created_at - interval '1 day' where child_id in (select id from vf_kids);
update play_book_reads set read_at = read_at - interval '1 day' where child_id in (select id from vf_kids);
update play_unit_checks set checked_at = checked_at - interval '1 day' where child_id in (select id from vf_kids);
update play_review_receipts set created_at = created_at - interval '1 day' where child_id in (select id from vf_kids);
update play_guide_moments set read_at = read_at - interval '1 day', updated_at = updated_at - interval '1 day' where child_id in (select id from vf_kids);
update play_output_confirmations set confirmed_at = confirmed_at - interval '1 day' where child_id in (select id from vf_kids);
update kids_curriculum_quiz_receipts set submitted_at = submitted_at - interval '1 day', support_completed_at = support_completed_at - interval '1 day' where child_id in (select id from vf_kids);
update kids_room_purchases set purchased_at = purchased_at - interval '1 day' where child_id in (select id from vf_kids);
commit;
