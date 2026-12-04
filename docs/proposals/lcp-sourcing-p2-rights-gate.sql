-- docs/proposals/lcp-sourcing-p2-rights-gate.sql
-- LCP 소싱 P2 — 권리 게이트 SQL 초안 (문서 전용)
--
-- ┌─────────────────────────────────────────────────────────────────────────────┐
-- │ 적용하지 않음 — 사용자 결정 2026-12-04 (lcp-sourcing-request.inbox.md ② 4)   │
-- │ supabase/migrations 로 옮기지 않는다. 새 책은 카탈로그·주문 단계 rightsVerdict │
-- │ 로 막는 지금 구조를 쓴다. 이 파일은 나중에 DB 단 보강이 필요할 때의 설계 기록이다. │
-- └─────────────────────────────────────────────────────────────────────────────┘
--
-- 범위: **새로 발행되는 책에만** 적용되는 형태.
--   * 이미 published 인 행은 읽지도 쓰지도 않는다 — 새 열·백필 UPDATE·검토 뷰가 없다.
--     (이전 초안의 rights_kr 열 백필과 library_books_rights_review 뷰는 기존 발행본 내림을 암시해 뺐다.)
--   * 게이트는 status 가 'published' 로 **새로 바뀌는 순간**(INSERT 또는 OLD.status <> 'published')에만 판정한다.
--     published → published 갱신, 다른 열 갱신은 발화하지 않는다.
--   * 기존 발행본의 권리 표지는 curation_metadata.rights_review(scripts/lcp/rights-review/mark.mjs)로만 관리한다.
--   * copyright_safe_in_kr / lb_compute_kr_safe 는 그대로 둔다.
--   * 데이터 변경·DROP TABLE·TRUNCATE 없음.
-- 알려진 경계: archived 로 내렸다가 다시 published 로 올리는 행도 「새 발행」으로 판정된다.
-- 판정 규칙은 카탈로그 rightsVerdict 와 같다: CC NC·ND 차단 · CC SA 보류 · PD 는 사망연도 null 보류 ·
--   1962 이전 사망 또는 사망+70 < 올해만 통과 · 그 밖의 라이선스 보류.

begin;

create or replace function public.lb_publish_rights_gate()
returns trigger
language plpgsql
set search_path to 'public', 'pg_temp'
as $$
declare
  lic text := coalesce(NEW.license, '');
  cur_year int := extract(year from now())::int;
  reason text := null;
begin
  if not (NEW.status = 'published'
          and (TG_OP = 'INSERT' or OLD.status is distinct from 'published')) then
    return NEW;  -- 기존 발행본·비발행 전이는 건드리지 않는다
  end if;

  if lic = '' then
    reason := 'no_license';
  elsif lic ~* '^\s*cc' then
    if lic ~* '(^|[^a-z])nc([^a-z]|$)' then reason := 'cc_nc';
    elsif lic ~* '(^|[^a-z])nd([^a-z]|$)' then reason := 'cc_nd';
    elsif lic ~* '(^|[^a-z])sa([^a-z]|$)' then reason := 'cc_sa_hold';
    end if;
  elsif lic ilike '%public domain%' or lic ilike 'PD%' then
    if NEW.author_death_year is null then reason := 'pd_death_year_null';
    elsif not (NEW.author_death_year <= 1962 or NEW.author_death_year + 70 < cur_year) then
      reason := 'pd_kr_within_70y';
    end if;
  else
    reason := 'unrecognized_license';
  end if;

  if reason is not null then
    raise exception 'library_books % : new publish blocked by rights gate (%)', NEW.id, reason
      using errcode = 'check_violation';
  end if;
  return NEW;
end $$;

drop trigger if exists trg_lb_publish_rights_gate on public.library_books;
create trigger trg_lb_publish_rights_gate
  before insert or update of status on public.library_books
  for each row execute function public.lb_publish_rights_gate();

commit;

-- 검증(적용 시 SELECT 만):
--   select count(*) from library_books where status='published';   -- 적용 전후 동일해야 한다
--   기존 published 행에 대한 UPDATE(예: title) 는 게이트를 거치지 않는다.
--   한계: 번역자 사망연도(curation_metadata.death_year_evidence)는 보지 않는다 — 카탈로그 단계 판정이 담당.

-- ── 롤백 SQL ─────────────────────────────────────────────────────
-- begin;
-- drop trigger if exists trg_lb_publish_rights_gate on public.library_books;
-- drop function if exists public.lb_publish_rights_gate();
-- commit;
