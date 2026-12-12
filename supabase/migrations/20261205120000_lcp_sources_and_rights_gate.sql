-- supabase/migrations/20261205120000_lcp_sources_and_rights_gate.sql
-- LCP 소싱 ⑧(2026-12-05): 새 소스 키 추가 + 새 발행 전용 권리 게이트(2축).
-- 데이터 변경·삭제 없음. 기존 published 행은 읽지도 쓰지도 않는다(게이트는 status 가 'published' 로 새로 바뀔 때만).
-- 게이트 규칙: CC NC·ND 차단 · CC BY·BY-SA 통과(BY-SA 는 curation_metadata.attribution 로 표시 의무) ·
--   PD 는 저자 사망 ≤1962 또는 사망+70 < 올해 통과, 아니면 curation_metadata.rights.basis = 'origin_expired_us'
--   (본국 미국 만료 — 저작권법 제3조 제4항, 법률 확인 표지와 함께) 일 때만 통과 · 그 밖의 라이선스 차단.
-- 되돌리기: 아래 롤백 SQL(맨 끝 주석).

alter table public.library_seed_catalog drop constraint library_seed_catalog_source_check;
alter table public.library_seed_catalog add constraint library_seed_catalog_source_check
  check (source = any (array['gutenberg','standard_ebooks','wikibooks','librivox','openstax','simple_wikipedia',
                             'storyweaver','pressbooks','gdl','book_dash','bloom',
                             'faded_page','scp_wiki','wikinews','global_voices','owid','open_textbook_library',
                             'nasa','voa_learning','room_to_read']::text[]));

alter table public.library_books drop constraint library_books_source_check;
alter table public.library_books add constraint library_books_source_check
  check (source = any (array['gutenberg','standard_ebooks','wikisource','wikibooks','simple_wikipedia','openstax',
                             'open_library','hathitrust','voa_learning','librivox','storyweaver','pressbooks','manual',
                             'gdl','book_dash','bloom',
                             'faded_page','scp_wiki','wikinews','global_voices','owid','open_textbook_library',
                             'nasa','room_to_read']::text[]));

create or replace function public.lb_publish_rights_gate()
returns trigger
language plpgsql
set search_path to 'public', 'pg_temp'
as $$
declare
  lic text := coalesce(NEW.license, '');
  cur_year int := extract(year from now())::int;
  basis text := NEW.curation_metadata #>> '{rights,basis}';
  reason text := null;
begin
  if not (NEW.status = 'published'
          and (TG_OP = 'INSERT' or OLD.status is distinct from 'published')) then
    return NEW;  -- 기존 발행본·비발행 전이는 건드리지 않는다
  end if;

  if lic = '' then
    reason := 'no_license';
  elsif lic ~* '^\s*cc' or lic ~* 'creative commons' then
    if lic ~* '(^|[^a-z])nc([^a-z]|$)|non-?commercial' then reason := 'cc_nc';
    elsif lic ~* '(^|[^a-z])nd([^a-z]|$)|no-?deriv' then reason := 'cc_nd';
    end if;
  elsif lic ~* 'gov(ernment)?\s+work|PD-USGov' then
    reason := 'us_government_work_hold';
  elsif lic ilike '%public domain%' or lic ~* '^\s*PD' then
    if basis = 'origin_expired_us' then
      null;  -- 본국(미국) 만료 — 카탈로그·주문 단계 판정 근거를 따른다
    elsif NEW.author_death_year is null then reason := 'pd_death_year_null';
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

-- ── 롤백 ──
-- drop trigger if exists trg_lb_publish_rights_gate on public.library_books;
-- drop function if exists public.lb_publish_rights_gate();
-- (CHECK 는 20261204180000 의 목록으로 되돌린다 — 새 소스 행이 있으면 먼저 확인)
