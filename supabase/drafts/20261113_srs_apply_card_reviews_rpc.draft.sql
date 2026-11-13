-- supabase/drafts/20261113_srs_apply_card_reviews_rpc.draft.sql
-- DRAFT — 적용하지 않음(사용자 승인 필요). 독립 리뷰 P1-1·P1-2 의 근본 수정.
-- 카드 1장 단위 원자 적용: 카드 행을 FOR UPDATE 로 잠그고, 기록은 ON CONFLICT DO NOTHING 으로 넣은 뒤
-- 실제로 들어간 기록만 반환한다. D/S 계산은 클라이언트(서버 액션)가 잠근 카드 값으로 다시 해야 하므로,
-- 이 RPC 는 "기대 review_count 가 다르면 아무것도 쓰지 않고 conflict 반환" 계약을 둔다.
create or replace function public.srs_apply_card_reviews(
  p_vocabulary_id uuid,
  p_expected_review_count int,
  p_card jsonb,          -- difficulty, stability, last_review_at, next_review_at, module_history, review_count
  p_records jsonb        -- [{module, rating, is_correct, attempted_at, context?}]
) returns jsonb
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_rc int;
  v_inserted jsonb;
begin
  if v_uid is null then raise exception 'not authenticated' using errcode = '28000'; end if;
  select review_count into v_rc from vocabularies
   where id = p_vocabulary_id and user_id = v_uid for update;
  if not found then return jsonb_build_object('status', 'missing'); end if;
  if v_rc is distinct from p_expected_review_count then
    return jsonb_build_object('status', 'conflict', 'review_count', v_rc);
  end if;
  with ins as (
    insert into learning_records (user_id, vocabulary_id, module, rating, is_correct, attempted_at, context)
    select v_uid, p_vocabulary_id, (r->>'module')::module_id, (r->>'rating')::int, (r->>'is_correct')::boolean,
           (r->>'attempted_at')::timestamptz, r->'context'
      from jsonb_array_elements(p_records) r
    on conflict (user_id, vocabulary_id, attempted_at) do nothing
    returning attempted_at
  )
  select coalesce(jsonb_agg(attempted_at), '[]'::jsonb) into v_inserted from ins;
  if jsonb_array_length(v_inserted) <> jsonb_array_length(p_records) then
    -- 일부가 이미 있었다 = 카드 계산 기준이 틀렸다 → 전부 되돌리고 재시도 신호
    raise exception 'srs_apply_card_reviews: partial duplicate' using errcode = '40001';
  end if;
  update vocabularies set
    difficulty = (p_card->>'difficulty')::real,
    stability = (p_card->>'stability')::real,
    last_review_at = (p_card->>'last_review_at')::timestamptz,
    next_review_at = (p_card->>'next_review_at')::timestamptz,
    module_history = array(select jsonb_array_elements_text(p_card->'module_history')),
    review_count = (p_card->>'review_count')::int
   where id = p_vocabulary_id and user_id = v_uid;
  return jsonb_build_object('status', 'applied', 'inserted', v_inserted);
end $$;
revoke all on function public.srs_apply_card_reviews(uuid, int, jsonb, jsonb) from public, anon;
grant execute on function public.srs_apply_card_reviews(uuid, int, jsonb, jsonb) to authenticated;
-- 복구: drop function public.srs_apply_card_reviews(uuid, int, jsonb, jsonb);
-- 적용 전 확인: learning_records.context 컬럼 · difficulty/stability 타입 · module enum 이름(module_id)을 to_regclass/information_schema 로 대조.
