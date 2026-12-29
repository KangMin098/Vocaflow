-- 올림 조각 표(50차) — 큰 꾸러미를 관리 API 한도 아래로 나눠 올린다. 앱은 읽지 않는다.
create table if not exists public.play_bundle_upload_parts (
  bundle_id text not null,
  bundle_revision text not null,
  part integer not null,
  body text not null,
  created_at timestamptz not null default now(),
  primary key (bundle_id, bundle_revision, part)
);
alter table public.play_bundle_upload_parts enable row level security;
revoke all on public.play_bundle_upload_parts from public, anon, authenticated;
