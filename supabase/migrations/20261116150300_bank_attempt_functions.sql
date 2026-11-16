-- supabase/migrations/20261116150300_bank_attempt_functions.sql
--
-- 교재 은행 뼈대 ④ — 풀이 연결 표 둘 + 학습자 함수(F1 §4 의 약속 이름 그대로).
-- 설계: F1_DESIGN_bank-skeleton.md §4 · _f/A_REDESIGN_supply.md §2-2
--
-- 채점은 기존 grade_dcp_item 을 감싸 쓴다(공장 납품 경로 factory_dcp_attempt 의 선례). 기존 함수 · 표는 고치지 않는다.
-- 걸린 시간은 꼭지 단위로만(bank_lesson_progress). 문항별 시간은 남기지 않는다.
-- 학습자는 아래 함수로만 닿는다: 열린(open) 품목 · 판이 맞는 은행 문항만 · 자기 진행만 · 정답 · 해설은 채점 뒤에만.
-- 되돌리기: _rollback_20261116150300_bank_attempt_functions.sql

create table if not exists public.bank_attempt (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null references auth.users(id) on delete cascade,
  lesson_id        uuid not null references public.bank_lesson(id),
  item_id          uuid not null references public.bank_item(item_id),
  csat_attempt_id  uuid not null references public.csat_item_attempts(id) on delete cascade,
  is_correct       boolean not null,
  received_at      timestamptz not null default now()
);
create index if not exists bank_attempt_user_lesson_idx on public.bank_attempt(user_id, lesson_id);
create index if not exists bank_attempt_item_idx on public.bank_attempt(item_id);

create table if not exists public.bank_lesson_progress (
  user_id             uuid not null references auth.users(id) on delete cascade,
  lesson_id           uuid not null references public.bank_lesson(id),
  started_at          timestamptz not null default now(),
  finished_at         timestamptz,
  explanation_opened  boolean not null default false,
  primary key (user_id, lesson_id),
  constraint bank_lesson_progress_order check (finished_at is null or finished_at >= started_at)
);

alter table public.bank_attempt enable row level security;
alter table public.bank_lesson_progress enable row level security;
revoke all on public.bank_attempt, public.bank_lesson_progress from anon, authenticated;

-- ── 내부: 꼭지가 열린 품목에 속하는가 ─────────────────────────────────────
create or replace function public.bank_lesson_open(p_lesson_id uuid)
returns boolean
language sql
stable
security definer
set search_path to 'public'
as $$
  select exists (
    select 1 from public.bank_lesson l
    join public.bank_unit u on u.id = l.unit_id
    join public.bank_product p on p.id = u.product_id
    where l.id = p_lesson_id and p.state = 'open'
  )
$$;

-- 1. 쓸 수 있는 품목 목록(꼬리표).
create or replace function public.bank_products_for(p_basis text, p_map_task text, p_item_types text[] default null)
returns table (id uuid, title text, basis text, map_task text, item_types text[], units smallint,
               lessons_per_unit smallint, items_per_lesson smallint, lesson_minutes smallint,
               passage_band text, passage_vl_avg numeric, passage_sent_avg numeric,
               method text, edition smallint, revision smallint, kind text)
language sql
stable
security definer
set search_path to 'public'
as $$
  select p.id, p.title, p.basis, p.map_task, p.item_types, p.units, p.lessons_per_unit, p.items_per_lesson,
         p.lesson_minutes, p.passage_band, p.passage_vl_avg, p.passage_sent_avg, p.method, p.edition, p.revision, p.kind
  from public.bank_product p
  where p.state = 'open' and p.basis = p_basis and p.map_task = p_map_task
    and (p_item_types is null or p.item_types && p_item_types)
  order by p.edition, p.created_at, p.id
$$;

-- 2. 단원 · 꼭지 차례(문항 id 는 주지 않는다).
create or replace function public.bank_product_outline(p_product_id uuid)
returns table (unit_id uuid, unit_no smallint, item_type text, lesson_id uuid, lesson_no smallint,
               est_minutes smallint, item_count integer)
language sql
stable
security definer
set search_path to 'public'
as $$
  select u.id, u.no, u.item_type, l.id, l.no, l.est_minutes,
         (select count(*)::int from public.bank_lesson_item li where li.lesson_id = l.id)
  from public.bank_product p
  join public.bank_unit u on u.product_id = p.id
  join public.bank_lesson l on l.unit_id = u.id
  where p.id = p_product_id and p.state = 'open'
  order by u.no, l.no
$$;

-- 3. 그 꼭지의 문항(지금 연습 함수 textbook_practice_items 와 같은 열 꼴 · 정답 · 해설 없음).
create or replace function public.bank_lesson_items(p_lesson_id uuid)
returns table (id uuid, type text, paragraph_idx integer, payload jsonb, ref_title text, pos smallint)
language plpgsql
stable
security definer
set search_path to 'public'
as $$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Forbidden'; END IF;
  IF NOT public.bank_lesson_open(p_lesson_id) THEN RETURN; END IF;
  RETURN QUERY
    SELECT i.id, i.type, i.paragraph_idx, i.payload, a.title, li.pos
    FROM public.bank_lesson_item li
    JOIN public.csat_dcp_items i ON i.id = li.item_id
    JOIN public.library_articles a ON a.id = i.ref_id
    WHERE li.lesson_id = p_lesson_id
      AND public.bank_item_is_current(li.item_id)
    ORDER BY li.pos;
END $$;

-- 4. 채점: 그 꼭지의 문항인가 → grade_dcp_item → bank_attempt.
create or replace function public.bank_grade_item(p_lesson_id uuid, p_item_id uuid, p_answer jsonb)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $$
DECLARE v_uid uuid := auth.uid(); g jsonb;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Forbidden'; END IF;
  IF NOT public.bank_lesson_open(p_lesson_id) THEN RAISE EXCEPTION 'Lesson not available'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.bank_lesson_item WHERE lesson_id = p_lesson_id AND item_id = p_item_id) THEN
    RAISE EXCEPTION 'Item not in lesson';
  END IF;
  IF NOT public.bank_item_is_current(p_item_id) THEN RAISE EXCEPTION 'Item not in bank'; END IF;
  g := public.grade_dcp_item(p_item_id, p_answer);
  INSERT INTO public.bank_attempt (user_id, lesson_id, item_id, csat_attempt_id, is_correct)
  VALUES (v_uid, p_lesson_id, p_item_id, (g->>'attempt_id')::uuid, (g->>'correct')::boolean);
  RETURN g;
END $$;

-- 5. 꼭지 시작 · 끝(걸린 시간은 꼭지 단위).
create or replace function public.bank_lesson_start(p_lesson_id uuid)
returns timestamptz
language plpgsql
security definer
set search_path to 'public'
as $$
DECLARE v_uid uuid := auth.uid(); v timestamptz;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Forbidden'; END IF;
  IF NOT public.bank_lesson_open(p_lesson_id) THEN RAISE EXCEPTION 'Lesson not available'; END IF;
  INSERT INTO public.bank_lesson_progress (user_id, lesson_id) VALUES (v_uid, p_lesson_id)
  ON CONFLICT (user_id, lesson_id) DO NOTHING;
  SELECT started_at INTO v FROM public.bank_lesson_progress WHERE user_id = v_uid AND lesson_id = p_lesson_id;
  RETURN v;
END $$;

create or replace function public.bank_lesson_finish(p_lesson_id uuid, p_explanation_opened boolean default false)
returns timestamptz
language plpgsql
security definer
set search_path to 'public'
as $$
DECLARE v_uid uuid := auth.uid(); v timestamptz;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Forbidden'; END IF;
  UPDATE public.bank_lesson_progress
     SET finished_at = coalesce(finished_at, now()),
         explanation_opened = explanation_opened OR coalesce(p_explanation_opened, false)
   WHERE user_id = v_uid AND lesson_id = p_lesson_id
  RETURNING finished_at INTO v;
  IF v IS NULL THEN RAISE EXCEPTION 'Lesson not started'; END IF;
  RETURN v;
END $$;

-- 6. 로그인한 학습자의 꼭지마다 진행(자기 것만).
create or replace function public.bank_progress(p_product_id uuid)
returns table (lesson_id uuid, unit_no smallint, lesson_no smallint, done boolean, correct integer,
               attempted integer, seconds integer, last_at timestamptz)
language plpgsql
stable
security definer
set search_path to 'public'
as $$
DECLARE v_uid uuid := auth.uid();
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Forbidden'; END IF;
  RETURN QUERY
    SELECT l.id, u.no, l.no,
           (pr.finished_at IS NOT NULL),
           (SELECT count(DISTINCT a.item_id)::int FROM public.bank_attempt a
             WHERE a.user_id = v_uid AND a.lesson_id = l.id AND a.is_correct),
           (SELECT count(DISTINCT a.item_id)::int FROM public.bank_attempt a
             WHERE a.user_id = v_uid AND a.lesson_id = l.id),
           CASE WHEN pr.finished_at IS NOT NULL
                THEN extract(epoch FROM pr.finished_at - pr.started_at)::int END,
           (SELECT max(a.received_at) FROM public.bank_attempt a
             WHERE a.user_id = v_uid AND a.lesson_id = l.id)
    FROM public.bank_product p
    JOIN public.bank_unit u ON u.product_id = p.id
    JOIN public.bank_lesson l ON l.unit_id = u.id
    LEFT JOIN public.bank_lesson_progress pr ON pr.lesson_id = l.id AND pr.user_id = v_uid
    WHERE p.id = p_product_id
    ORDER BY u.no, l.no;
END $$;

-- ── 권한: 학습자(authenticated)는 함수 여섯만 · 내부 함수와 표는 막는다 ───────────────
revoke all on function public.bank_lesson_open(uuid) from public, anon, authenticated;
grant execute on function public.bank_lesson_open(uuid) to service_role;
do $$
declare f text;
begin
  foreach f in array array[
    'public.bank_products_for(text,text,text[])',
    'public.bank_product_outline(uuid)',
    'public.bank_lesson_items(uuid)',
    'public.bank_grade_item(uuid,uuid,jsonb)',
    'public.bank_lesson_start(uuid)',
    'public.bank_lesson_finish(uuid,boolean)',
    'public.bank_progress(uuid)'
  ] loop
    execute format('revoke all on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated, service_role', f);
  end loop;
end $$;
