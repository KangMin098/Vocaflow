-- supabase/migrations/20261115090000_csat_item_chart_data.sql
--
-- 도표 문항(R-CHART)의 도표 수치 — csat_items.passage 에는 도표의 수치가 없어 문항을 풀 수 없다. 공식 문제지에서 구조화해 보탠다.
-- 새 표 하나만 추가(기존 csat_items 무변경). 내부 분석 · 검증용 · 서버 전용(RLS 켜고 정책 없음 · anon/authenticated 권한 없음).
-- 그림으로 실린 도표는 사람이 아니라 에이전트가 그림을 읽어 옮겼고(method = image-read), 선지 다섯 개의 참 · 거짓으로 검증했다(verified).
-- 적재: apps/web/scripts/csat-virtual/chart-load.mts(공유 폴더 _v/charts/<exam_id>.json → upsert · 재실행 안전).
--
-- 복구(롤백) SQL:
--   drop table if exists public.csat_item_chart_data;

create table if not exists public.csat_item_chart_data (
  item_id     text primary key references public.csat_items(id),
  chart_type  text,
  chart_title text,
  unit        text,
  chart_text  text not null,                 -- 풀이자가 읽을 수 있는 표 꼴 글
  data        jsonb not null,                -- { categories, series, check }
  embed       text not null check (embed in ('vector', 'raster')),
  method      text not null check (method in ('vector-text', 'image-read')),
  verified    boolean not null,              -- 정답 선지만 거짓 · 나머지 참이 추출 값으로 성립
  partial     boolean not null default false, -- 일부 값이 눈대중(수치 라벨 없음)
  notes       text,
  source      text not null default 'kice-board',
  loaded_at   timestamptz not null default now()
);

comment on table public.csat_item_chart_data is
  '도표 문항의 도표 수치(문제지에서 구조화 · 내부 분석 · 검증용 · 서버 전용). csat_items.passage 에 없는 수치를 보탠다. 그림에서 읽은 값은 method=image-read.';

alter table public.csat_item_chart_data enable row level security;
revoke all on public.csat_item_chart_data from anon, authenticated;
