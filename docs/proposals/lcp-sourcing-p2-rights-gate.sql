-- docs/proposals/lcp-sourcing-p2-rights-gate.sql
-- LCP 소싱 P2 — 권리 게이트 보강 SQL 초안 (적용 금지: 사용자 대화 승인 후 apply_migration)
-- 설계: lcp-sourcing-request.md §5.2 · 영향: lcp-sourcing-p2-impact.md (2026-12-04 측정 · 사망연도 백필 후 재측정)
--
-- 선택한 방식: 「권리 열 추가 + 발행 전이 게이트」.
--   * 기존 copyright_safe_in_kr / lb_compute_kr_safe 는 그대로 둔다 → 이미 발행된 책이 조용히 내려가지 않는다.
--   * 새 열 rights_kr('free'|'restricted'|'unknown')·rights_commercial·rights_derivatives 를 트리거가 계산한다.
--   * status 가 'published' 로 **새로 바뀌는 행**만 rights_kr='free' 를 요구한다(기존 published 행은 건드리지 않음).
--   * 기존 published 중 rights_kr<>'free' 는 뷰 library_books_rights_review 로 검토 목록에 오른다.
--   * 연도 경계는 상수 대신 now() 로 계산(1962 이전 사망 = 만료, 그 밖에는 사망+70 < 올해).
--   * 데이터 삭제·DROP TABLE·TRUNCATE 없음. 적용 시 기존 행 UPDATE(백필)는 새 열만 채운다.

begin;

alter table public.library_books
  add column if not exists rights_kr text
    check (rights_kr in ('free','restricted','unknown')),
  add column if not exists rights_commercial boolean,
  add column if not exists rights_derivatives boolean,
  add column if not exists rights_reason text;

create or replace function public.lb_compute_rights()
returns trigger
language plpgsql
set search_path to 'public', 'pg_temp'
as $$
declare
  lic text := coalesce(NEW.license, '');
  is_cc boolean := lic ~* '^\s*cc';
  is_pd boolean := lic ilike '%public domain%' or lic ilike 'PD%';
  cur_year int := extract(year from now())::int;
begin
  if lic = '' then
    NEW.rights_kr := 'restricted'; NEW.rights_commercial := null; NEW.rights_derivatives := null;
    NEW.rights_reason := 'no_license';
  elsif is_cc then
    NEW.rights_commercial := not (lic ~* '(^|[^a-z])nc([^a-z]|$)');
    NEW.rights_derivatives := not (lic ~* '(^|[^a-z])nd([^a-z]|$)');
    if not NEW.rights_commercial then
      NEW.rights_kr := 'restricted'; NEW.rights_reason := 'cc_nc';
    elsif not NEW.rights_derivatives then
      NEW.rights_kr := 'restricted'; NEW.rights_reason := 'cc_nd';
    elsif lic ~* '(^|[^a-z])sa([^a-z]|$)' then
      NEW.rights_kr := 'unknown'; NEW.rights_reason := 'cc_sa_hold';   -- 동일조건 전파: 기본 hold
    else
      NEW.rights_kr := 'free'; NEW.rights_reason := 'cc_by_or_cc0';
    end if;
  elsif is_pd then
    NEW.rights_commercial := true; NEW.rights_derivatives := true;
    if NEW.author_death_year is null then
      NEW.rights_kr := 'unknown'; NEW.rights_reason := 'pd_death_year_null';
    elsif NEW.author_death_year <= 1962 or NEW.author_death_year + 70 < cur_year then
      NEW.rights_kr := 'free'; NEW.rights_reason := 'pd_kr_expired';
    else
      NEW.rights_kr := 'restricted'; NEW.rights_reason := 'pd_kr_within_70y';
    end if;
  else
    NEW.rights_kr := 'unknown'; NEW.rights_commercial := null; NEW.rights_derivatives := null;
    NEW.rights_reason := 'unrecognized_license';
  end if;
  -- 한계: 번역자·삽화가 사망연도는 열이 없어 판정하지 못한다(§5.2 번역서 행). 별도 열 추가 전까지 수동 검토.
  return NEW;
end $$;

drop trigger if exists trg_lb_compute_rights on public.library_books;
create trigger trg_lb_compute_rights
  before insert or update of license, author_death_year on public.library_books
  for each row execute function public.lb_compute_rights();

-- 발행 전이 게이트: 새로 published 가 되는 행만 막는다.
create or replace function public.lb_publish_rights_gate()
returns trigger
language plpgsql
set search_path to 'public', 'pg_temp'
as $$
begin
  if NEW.status = 'published'
     and (TG_OP = 'INSERT' or OLD.status is distinct from 'published')
     and coalesce(NEW.rights_kr, 'unknown') <> 'free' then
    raise exception 'library_books % : publish blocked by rights gate (rights_kr=%, reason=%)',
      NEW.id, coalesce(NEW.rights_kr,'null'), coalesce(NEW.rights_reason,'null')
      using errcode = 'check_violation';
  end if;
  return NEW;
end $$;

-- 트리거 이름 순서(알파벳): trg_lb_compute_rights < trg_lb_publish_rights_gate → 계산 뒤 게이트.
drop trigger if exists trg_lb_publish_rights_gate on public.library_books;
create trigger trg_lb_publish_rights_gate
  before insert or update of status on public.library_books
  for each row execute function public.lb_publish_rights_gate();

-- 백필: 새 열만 채운다(license 를 자기 자신으로 갱신 → 계산 트리거 발화). status 는 건드리지 않으므로 게이트 미발화.
-- 주의: trg_lb_set_updated_at 이 updated_at 을 갱신한다. 원치 않으면 백필을 함수 직접 계산 UPDATE 로 바꾼다.
update public.library_books set license = license;

-- 검토 목록: 이미 발행됐지만 새 기준으로 free 가 아닌 책.
create or replace view public.library_books_rights_review
with (security_invoker = true) as
select id, status, title, author, author_death_year, license, rights_kr, rights_reason
from public.library_books
where status = 'published' and rights_kr is distinct from 'free';

commit;

-- 검증(적용 후 SELECT):
--   select rights_reason, rights_kr, status, count(*) from library_books group by 1,2,3 order by 3,1;
--   기대(2026-12-04 사망연도 백필 후 재측정): published pd_kr_expired 185 · pd_kr_within_70y 30 · pd_death_year_null 15
--     · cc_sa_hold 3 · cc_by_or_cc0 25 (합 258). ready: free 58 · restricted 9 · unknown 7.
--   → library_books_rights_review 48행(보호기간 내 30 = lcp-sourcing-p2-kr-restricted.md 목록).
--   적용 직후 ready 16권(restricted 9 · unknown 7)은 새 발행이 막힌다.
--   번역자: 이 함수는 저자만 본다. curation_metadata.death_year_evidence.translator_death_year(백필 기록)가 있으면
--   함께 보도록 아래 is_pd 분기를 확장하는 안은 사용자 결정(현재 발행본 중 번역자 때문에 restricted 가 되는 책 0권).

-- ── 롤백 SQL (승인 후 필요 시) ───────────────────────────────────
-- begin;
-- drop view if exists public.library_books_rights_review;
-- drop trigger if exists trg_lb_publish_rights_gate on public.library_books;
-- drop function if exists public.lb_publish_rights_gate();
-- drop trigger if exists trg_lb_compute_rights on public.library_books;
-- drop function if exists public.lb_compute_rights();
-- alter table public.library_books
--   drop column if exists rights_reason,
--   drop column if exists rights_derivatives,
--   drop column if exists rights_commercial,
--   drop column if exists rights_kr;
-- commit;
-- (롤백의 DROP COLUMN 은 새로 만든 파생 열만 지운다 — 원본 데이터 손실 없음. 그래도 DROP 이므로 별도 명시 승인 대상.)
