-- supabase/migrations/20261205290000_original_gates_trigger.sql
--
-- 교재 원작 게이트 O1~O6 — trg_la_require_compose_gates 의 함수 trg_require_compose_gates 수정.
--   판정: docs/proposals/segment-design.inbox.md 「판정 — SQL 적용 · 교재 원작 게이트 (2026-12-05 18:10)」 2.
--   정의: docs/curriculum/ORIGINAL_GATES.md · 실행기: scripts/compose/original-gates.mjs
--
-- ⚠ 적용하지 않았다(승인 대기). 사용자가 대화에서 승인하면 apply_migration 으로 적용한다.
--
-- 바꾸는 것
--   1. article_compose_gates.verdict CHECK 에 'NA' 추가(O2 「해당 없음」 — 사유는 detail). 추가형.
--      트리거는 verdict='FAIL' 만 차단하므로 NA 는 차단하지 않는다(I 묶음 행은 NA 를 쓰지 않는다).
--   2. 함수에 교재 원작 분기 추가: source='original' · adapted_from_id 없음 ·
--      composed_spec.written_by='claude_code_drain' · compose_batch_id 있음 · 그 묶음에 취재 소스
--      (article_compose_sources)와 사실 원장(article_fact_ledger)이 모두 0 → O1~O6 이 현재 해시로
--      다 있어야 하고(6/6), stale 0, critical FAIL 0. 그 밖의 원작·적응 글은 지금의 I 묶음 조건 그대로.
--      (claude_code_seed_rewrite 등 다른 생성 경로는 O 분기에 들어가지 않는다 — 조건을 느슨하게 하지 않는다.)
--   대상 실측(2026-12-05 SELECT): O 분기에 드는 글 655편(ready csat_korean 625 · low_rung_reading 30) ·
--      게이트 행 0. 소스·사실 원장이 있는 원작 6편과 seed_rewrite 19편·work_e 3,649편은 I 묶음 그대로.
--
-- 전후 비교 — 재저작(I 묶음) 경로가 한 글자도 바뀌지 않음
--   살아 있는 정의(pg_get_functiondef, 2026-12-05)를 old.sql, 이 파일의 함수를 new.sql 로 두고 diff:
--   변경은 `a`(추가) 두 묶음뿐이고 `c`(변경)·`d`(삭제)는 0 이다.
--     · 7a8 — declare 에 변수 두 개 추가
--     · 14a16,48 — 상태 검사 바로 뒤에 교재 원작 분기(그 안에서 return) 추가
--   분기 밖으로 나온 글은 기존 문장을 처음부터 끝까지 같은 순서로 실행한다. diff 원문:
-- 7a8
-- >   v_textbook boolean; v_o_present int;
-- 14a16,48
-- >     return new;
-- >   end if;
-- >
-- >   -- 교재 원작(O 묶음) — docs/curriculum/ORIGINAL_GATES.md. 취재 소스·사실 원장이 하나라도 있으면
-- >   --   재저작이다(아래 I 묶음 경로 그대로).
-- >   v_textbook := not v_adapted
-- >     and new.source = 'original'
-- >     and new.composed_spec->>'written_by' = 'claude_code_drain'
-- >     and new.compose_batch_id is not null
-- >     and not exists (select 1 from public.article_compose_sources s where s.batch_id = new.compose_batch_id)
-- >     and not exists (select 1 from public.article_fact_ledger f where f.batch_id = new.compose_batch_id);
-- >   if v_textbook then
-- >     select count(*),
-- >            count(*) filter (where severity = 'critical' and verdict = 'FAIL'),
-- >            count(*) filter (where content_hash is distinct from new.content_hash),
-- >            count(distinct left(invariant, 2)) filter (
-- >              where left(invariant, 2) in ('O1','O2','O3','O4','O5','O6')
-- >                and content_hash = new.content_hash)
-- >       into v_total, v_failed, v_stale, v_o_present
-- >     from public.article_compose_gates
-- >     where article_id = new.id;
-- >     if v_o_present < 6 then
-- >       raise exception '교재 원작에 O1~O6 판정이 다 있지 않다 (article_id=%, 있음=%). original-gates.mjs 를 먼저 실행할 것', new.id, v_o_present
-- >         using errcode = 'check_violation';
-- >     end if;
-- >     if v_stale > 0 then
-- >       raise exception '게이트 판정이 현재 본문과 다른 해시에 대한 것이다 (article_id=%, stale=%). 본문 수정 후 재검사 필요', new.id, v_stale
-- >         using errcode = 'check_violation';
-- >     end if;
-- >     if v_failed > 0 then
-- >       raise exception '게이트 critical FAIL % 건 (article_id=%). 발행 차단', v_failed, new.id
-- >         using errcode = 'check_violation';
-- >     end if;
--
-- 되돌리기(롤백) — 아래 블록을 그대로 실행한다. 기존 함수 정의 원문(pg_get_functiondef):
--   ※ CHECK 원복은 verdict='NA' 행이 없을 때만 성공한다(있으면 그 행을 먼저 지우는 별도 승인 필요).
--
-- ALTER TABLE public.article_compose_gates DROP CONSTRAINT article_compose_gates_verdict_check;
-- ALTER TABLE public.article_compose_gates ADD CONSTRAINT article_compose_gates_verdict_check
--   CHECK ((verdict = ANY (ARRAY['PASS'::text, 'WARN'::text, 'FAIL'::text])));
-- CREATE OR REPLACE FUNCTION public.trg_require_compose_gates()
--  RETURNS trigger
--  LANGUAGE plpgsql
--  SET search_path TO 'public', 'extensions', 'pg_temp'
-- AS $function$
-- declare
--   v_total int; v_failed int; v_stale int; v_adapted boolean;
-- begin
--   v_adapted := new.adapted_from_id is not null;
--   if new.source <> 'original' and not v_adapted then
--     return new;
--   end if;
--   if new.status <> 'published'
--      or (tg_op = 'UPDATE' and old.status is not distinct from 'published') then
--     return new;
--   end if;
--
--   select count(*),
--          count(*) filter (where severity = 'critical' and verdict = 'FAIL'),
--          count(*) filter (where content_hash is distinct from new.content_hash)
--     into v_total, v_failed, v_stale
--   from public.article_compose_gates
--   where article_id = new.id;
--
--   if v_total = 0 then
--     raise exception '재저작/적응 아티클에 게이트 판정이 없다 (article_id=%). 게이트를 먼저 실행할 것', new.id
--       using errcode = 'check_violation';
--   end if;
--   if v_stale > 0 then
--     raise exception '게이트 판정이 현재 본문과 다른 해시에 대한 것이다 (article_id=%, stale=%). 본문 수정 후 재검사 필요', new.id, v_stale
--       using errcode = 'check_violation';
--   end if;
--   if v_failed > 0 then
--     raise exception '게이트 critical FAIL % 건 (article_id=%). 발행 차단', v_failed, new.id
--       using errcode = 'check_violation';
--   end if;
--
--   -- 적응 글의 유일한 실질 위험은 원본과의 중복이다. 그 판정이 없으면 통과시키지 않는다.
--   if v_adapted and not exists (
--     select 1 from public.article_compose_gates
--     where article_id = new.id
--       and invariant like 'I17%'
--       and content_hash = new.content_hash
--   ) then
--     raise exception '적응 아티클에 I17 서가 중복 판정이 없다 (article_id=%). 원본과의 중복 검사는 건너뛸 수 없다', new.id
--       using errcode = 'check_violation';
--   end if;
--
--   return new;
-- end $function$;

BEGIN;

ALTER TABLE public.article_compose_gates DROP CONSTRAINT article_compose_gates_verdict_check;
ALTER TABLE public.article_compose_gates ADD CONSTRAINT article_compose_gates_verdict_check
  CHECK ((verdict = ANY (ARRAY['PASS'::text, 'WARN'::text, 'FAIL'::text, 'NA'::text])));

CREATE OR REPLACE FUNCTION public.trg_require_compose_gates()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public', 'extensions', 'pg_temp'
AS $function$
declare
  v_total int; v_failed int; v_stale int; v_adapted boolean;
  v_textbook boolean; v_o_present int;
begin
  v_adapted := new.adapted_from_id is not null;
  if new.source <> 'original' and not v_adapted then
    return new;
  end if;
  if new.status <> 'published'
     or (tg_op = 'UPDATE' and old.status is not distinct from 'published') then
    return new;
  end if;

  -- 교재 원작(O 묶음) — docs/curriculum/ORIGINAL_GATES.md. 취재 소스·사실 원장이 하나라도 있으면
  --   재저작이다(아래 I 묶음 경로 그대로).
  v_textbook := not v_adapted
    and new.source = 'original'
    and new.composed_spec->>'written_by' = 'claude_code_drain'
    and new.compose_batch_id is not null
    and not exists (select 1 from public.article_compose_sources s where s.batch_id = new.compose_batch_id)
    and not exists (select 1 from public.article_fact_ledger f where f.batch_id = new.compose_batch_id);
  if v_textbook then
    select count(*),
           count(*) filter (where severity = 'critical' and verdict = 'FAIL'),
           count(*) filter (where content_hash is distinct from new.content_hash),
           count(distinct left(invariant, 2)) filter (
             where left(invariant, 2) in ('O1','O2','O3','O4','O5','O6')
               and content_hash = new.content_hash)
      into v_total, v_failed, v_stale, v_o_present
    from public.article_compose_gates
    where article_id = new.id;
    if v_o_present < 6 then
      raise exception '교재 원작에 O1~O6 판정이 다 있지 않다 (article_id=%, 있음=%). original-gates.mjs 를 먼저 실행할 것', new.id, v_o_present
        using errcode = 'check_violation';
    end if;
    if v_stale > 0 then
      raise exception '게이트 판정이 현재 본문과 다른 해시에 대한 것이다 (article_id=%, stale=%). 본문 수정 후 재검사 필요', new.id, v_stale
        using errcode = 'check_violation';
    end if;
    if v_failed > 0 then
      raise exception '게이트 critical FAIL % 건 (article_id=%). 발행 차단', v_failed, new.id
        using errcode = 'check_violation';
    end if;
    return new;
  end if;

  select count(*),
         count(*) filter (where severity = 'critical' and verdict = 'FAIL'),
         count(*) filter (where content_hash is distinct from new.content_hash)
    into v_total, v_failed, v_stale
  from public.article_compose_gates
  where article_id = new.id;

  if v_total = 0 then
    raise exception '재저작/적응 아티클에 게이트 판정이 없다 (article_id=%). 게이트를 먼저 실행할 것', new.id
      using errcode = 'check_violation';
  end if;
  if v_stale > 0 then
    raise exception '게이트 판정이 현재 본문과 다른 해시에 대한 것이다 (article_id=%, stale=%). 본문 수정 후 재검사 필요', new.id, v_stale
      using errcode = 'check_violation';
  end if;
  if v_failed > 0 then
    raise exception '게이트 critical FAIL % 건 (article_id=%). 발행 차단', v_failed, new.id
      using errcode = 'check_violation';
  end if;

  -- 적응 글의 유일한 실질 위험은 원본과의 중복이다. 그 판정이 없으면 통과시키지 않는다.
  if v_adapted and not exists (
    select 1 from public.article_compose_gates
    where article_id = new.id
      and invariant like 'I17%'
      and content_hash = new.content_hash
  ) then
    raise exception '적응 아티클에 I17 서가 중복 판정이 없다 (article_id=%). 원본과의 중복 검사는 건너뛸 수 없다', new.id
      using errcode = 'check_violation';
  end if;

  return new;
end $function$;

COMMIT;
