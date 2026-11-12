-- docs/final/review/vocab-shelf-rights-20261112.rollback.sql
-- vocab-shelf-rights-20261112.sql 되돌리기. 표식 republish_marker='rights_republish_20261112' 인 새 판만 대상. 행 삭제 0.
-- 1) 새 판으로 옮긴 구독(republish_moved_subs)을 옛 판으로 되돌린다  2) 새 판 비공개  3) 옛 판의 superseded 표식 제거(옛 판은 원래대로 비공개 유지).
begin;
with n as (
  select id, (curation_query->>'republish_of')::uuid as old_id, curation_query->'republish_moved_subs' as moved
    from public.shared_word_sets where curation_query->>'republish_marker' = 'rights_republish_20261112'
)
update public.user_word_set_subscriptions s set set_id = n.old_id
  from n where s.set_id = n.id and n.moved ? s.user_id::text;

update public.shared_word_sets o set
  subscriber_count = o.subscriber_count + jsonb_array_length(coalesce(n.curation_query->'republish_moved_subs', '[]')),
  curation_query = o.curation_query - 'superseded_by' - 'superseded_marker'
  from public.shared_word_sets n
 where n.curation_query->>'republish_marker' = 'rights_republish_20261112'
   and o.id = (n.curation_query->>'republish_of')::uuid
   and o.curation_query->>'superseded_marker' = 'c7_republish_20261112';

update public.shared_word_sets set is_published = false, subscriber_count = 0
 where curation_query->>'republish_marker' = 'rights_republish_20261112';
commit;
