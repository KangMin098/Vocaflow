-- supabase/migrations/20261215140000_play_guide_moments.sql
-- Play 이끎 순간 기록(PLAY_GUIDE_LEARNER_DESIGN §6 · PLAY_APP_MASTER_DESIGN §7).
-- play_book_reads 는 책 끝에 한 번 INSERT 하는 표(갱신 권한 없음)라, 읽는 도중 이어 가기·「해 봤어요」를 담으려고 작은 표를 따로 둔다.
-- 한 행 = 한 책의 한 번 읽기. 아이 녹음·사진·위치는 담지 않는다(모양 CHECK).
create table if not exists public.play_guide_moments (
  child_id uuid not null,
  guardian_id uuid not null,
  book_id text not null check (book_id ~ '^[a-zA-Z0-9:_-]{1,120}$'),
  read_at timestamptz not null,
  moments jsonb not null check (jsonb_typeof(moments) = 'object' and moments ->> 'version' = '1' and pg_column_size(moments) <= 8192),
  updated_at timestamptz not null default now(),
  primary key (child_id, book_id, read_at),
  foreign key (child_id, guardian_id) references public.kids_child_profiles(id, guardian_id) on delete cascade
);

create index if not exists play_guide_moments_guardian_idx on public.play_guide_moments (guardian_id, child_id, read_at desc);

alter table public.play_guide_moments enable row level security;

create policy play_guide_moments_read on public.play_guide_moments for select to authenticated
  using (guardian_id = (select auth.uid()));
create policy play_guide_moments_create on public.play_guide_moments for insert to authenticated
  with check (guardian_id = (select auth.uid()));
create policy play_guide_moments_update on public.play_guide_moments for update to authenticated
  using (guardian_id = (select auth.uid())) with check (guardian_id = (select auth.uid()));

revoke all on public.play_guide_moments from anon;
grant select, insert on public.play_guide_moments to authenticated;
grant update (moments, updated_at) on public.play_guide_moments to authenticated;

-- 되돌리기(새 표만 지운다 — 기존 표·데이터는 건드리지 않음):
-- drop table if exists public.play_guide_moments;
