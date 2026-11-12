-- docs/final/review/article-eligibility-refresh-20261112.sql
-- PROPOSAL ONLY — apply only after the user approves this file's exact SHA-256.
-- Purpose: re-bind csat_source_eligibility for 4 reviewed VOA practice articles after the
--   2026-11-11 07:29:55.700384+00 category_tags-only bulk update (bulk-content-tags 20261111,
--   forward sha 2751e957…) bumped library_articles.updated_at via trg_la_set_updated_at.
-- Re-judgment: scripts/textbook/source-policy-refresh.mjs --ids-file (policy v4) + --plan dry-run,
--   2026-11-12T05:21:30Z: changedFields = source_updated_at only (9c168596 also linked_items 3->5);
--   input/result semantically identical, grade usable, blockers []. content_hash and md5(content)
--   equal the pre-update snapshot (updated_at 2026-09-07) recorded in the tags bundle.
-- Scope: UPDATE 4 rows of public.csat_source_eligibility. No schema, no library_articles writes.
BEGIN;
SET LOCAL lock_timeout = '5s';
DO $elig$
DECLARE n integer;
BEGIN
  WITH proposed(article_id, old_source_updated_at, content_hash, content_md5, new_linked_items) AS (VALUES
    ('267ef969-2a3a-4dc9-b6b7-a85246df543f'::uuid, '2026-09-07 14:03:41.530044+00'::timestamptz, '20d247456f55e994d78a9a17ce55906cda1e84caaf7aca16fd2da02b9cf7bd22', '7cd3538d82d352fa770314eb1067434d', 7),
    ('62fd54db-ce5d-479a-b897-f0732c0da664'::uuid, '2026-09-07 14:03:29.569569+00'::timestamptz, 'c3e4c28be534dc77a3039fa91828c1281f31c75ee4866520e5c9e36cb1f7c88f', '9be1fc1f0a81cd520cd13565e7a5ba86', 5),
    ('9c168596-028f-4517-a2f1-e97c942590a9'::uuid, '2026-09-07 14:03:48.193551+00'::timestamptz, 'b5ec3803f2a5d6e713a285097608f84530482c0b4a2e8be6cade0191f60817f5', '8cb01d491be3a57bf91eaced4f7ae717', 5),
    ('9eb7e569-b9de-40ab-b45d-5e4eb1a77626'::uuid, '2026-09-07 14:02:56.868671+00'::timestamptz, '48fbd35abba76905b6ad5acd4d47bc059354f9fb6b186afb5b612ba7cf97942e', 'f4a47624407d0f0ebfbe756d1a390d02', 4)
  )
  UPDATE public.csat_source_eligibility e
     SET source_updated_at = a.updated_at,
         linked_items      = p.new_linked_items,
         measured_at       = now()
    FROM proposed p
    JOIN public.library_articles a ON a.id = p.article_id
   WHERE e.article_id = p.article_id
     AND e.policy_version = 4
     AND e.source_updated_at = p.old_source_updated_at
     AND jsonb_array_length(e.result->'blockers') = 0
     AND a.updated_at = '2026-11-11 07:29:55.700384+00'::timestamptz
     AND a.status IN ('ready','published')
     AND a.content_hash = p.content_hash
     AND md5(a.content) = p.content_md5
     AND (SELECT count(*) FROM public.csat_dcp_items i WHERE i.kind = 'article' AND i.ref_id = p.article_id) = p.new_linked_items;
  GET DIAGNOSTICS n = ROW_COUNT;
  IF n <> 4 THEN RAISE EXCEPTION 'expected 4 eligibility rows, updated %', n; END IF;
  SELECT count(*) INTO n FROM unnest(ARRAY[
    '267ef969-2a3a-4dc9-b6b7-a85246df543f','62fd54db-ce5d-479a-b897-f0732c0da664',
    '9c168596-028f-4517-a2f1-e97c942590a9','9eb7e569-b9de-40ab-b45d-5e4eb1a77626']::uuid[]) id
   WHERE public.csat_source_is_gradeable(id);
  IF n <> 4 THEN RAISE EXCEPTION 'expected 4 gradeable after refresh, got %', n; END IF;
END
$elig$;
COMMIT;

-- Post-check (read-only): SELECT count(*) FROM public.article_practice_availability();  -- expect the 4 back
--
-- ROLLBACK (2026-11-12 검토 F2 수정 — 옛 블록은 source_eligibility_freshness 트리거(23514)에 거부되어 실행 불가였다).
--   정확 복원 목표: 4행을 refresh 직전 값으로 — source_updated_at(2026-09-07) · linked_items · measured_at ·
--   source_input_hash = NULL(이력 csat_source_eligibility_history 실측: 직전 3개 판본 모두 NULL).
--   source_input_hash 를 NULL 로 되돌리지 않으면 csat_source_is_eligible 이 해시 일치로 계속 적격 판정한다.
--   freshness 트리거는 NEW.source_updated_at = 현재 원문 updated_at 만 허용하고 해시를 다시 쓰므로, 같은 트랜잭션
--   안에서 그 트리거 하나만 끄고 복원 후 다시 켠다(ALTER TABLE 은 트랜잭션 안이라 실패 시 함께 롤백 —
--   트리거가 꺼진 채 남지 않는다). 이력 트리거(source_eligibility_history)는 켜 둔다 → refresh 판본이 이력에 남는다.
--   소유자(postgres) 권한 필요 · 승인 대상 DB 쓰기.
-- BEGIN;
-- SET LOCAL lock_timeout = '5s';
-- ALTER TABLE public.csat_source_eligibility DISABLE TRIGGER source_eligibility_freshness;
-- DO $rb$
-- DECLARE n integer;
-- BEGIN
--   UPDATE public.csat_source_eligibility e
--      SET source_updated_at = r.s, linked_items = r.l, measured_at = r.m, source_input_hash = NULL
--     FROM (VALUES
--       ('267ef969-2a3a-4dc9-b6b7-a85246df543f'::uuid, '2026-09-07 14:03:41.530044+00'::timestamptz, 7, '2026-09-24 03:45:44.207+00'::timestamptz),
--       ('62fd54db-ce5d-479a-b897-f0732c0da664'::uuid, '2026-09-07 14:03:29.569569+00'::timestamptz, 5, '2026-09-24 03:46:45.584+00'::timestamptz),
--       ('9c168596-028f-4517-a2f1-e97c942590a9'::uuid, '2026-09-07 14:03:48.193551+00'::timestamptz, 3, '2026-09-24 03:47:48.194+00'::timestamptz),
--       ('9eb7e569-b9de-40ab-b45d-5e4eb1a77626'::uuid, '2026-09-07 14:02:56.868671+00'::timestamptz, 4, '2026-09-24 03:47:51.115+00'::timestamptz)
--     ) r(id, s, l, m)
--    WHERE e.article_id = r.id
--      AND e.policy_version = 4
--      AND e.source_updated_at = '2026-11-11 07:29:55.700384+00'::timestamptz;   -- refresh 결과 행만
--   GET DIAGNOSTICS n = ROW_COUNT;
--   IF n <> 4 THEN RAISE EXCEPTION 'expected 4 eligibility rows to restore, got %', n; END IF;
-- END
-- $rb$;
-- ALTER TABLE public.csat_source_eligibility ENABLE TRIGGER source_eligibility_freshness;
-- COMMIT;
-- 복원 후 확인(read-only): 4행 모두 csat_source_is_gradeable(id) = false(원문 updated_at 과 불일치 → 낡은 캐시로 판정).
