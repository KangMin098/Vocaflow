-- supabase/migrations/20261115080000_csat_listening_items.sql
--
-- 듣기 문항(1~17번 · 2014학년도 일부 형은 22번까지) 구조화 자료 — 내부 분석 · 검증용(가상 학습자 V1 · 뼈대 듣기 과제 대응).
-- 새 표 하나만 추가한다. 기존 csat_items(독해 18~45번)는 건드리지 않는다.
-- **서버 전용**: 대본 · 발문 · 선지가 들어 있다 → RLS 켜고 정책 없음, anon/authenticated 권한 없음. 학습자 화면에 싣지 않는다.
-- 출처: 한국교육과정평가원 수능 홈페이지 기출문제 게시판의 문제지 · 정답표 · 듣기 대본(파일은 저장소 밖). 권리 판단은 이 파일의 범위가 아니다.
-- 적재: apps/web/scripts/csat-listening/load.mts(공유 폴더 _v/listening/<exam_id>.json → upsert · 재실행 안전).
--
-- 복구(롤백) SQL:
--   drop table if exists public.csat_listening_items;

create table if not exists public.csat_listening_items (
  item_id          text primary key,                 -- '<exam_id>#<no>' — 응답 통계(csat_item_response_stats)의 exam_id · no 와 같은 키
  exam_id          text not null,
  no               smallint not null check (no between 1 and 25),
  form             text,                             -- 발문 · 선지를 가져온 문제지의 형(홀수 · 짝수 · A · B …)
  listening_type   text not null,                    -- 목적 · 의견 · 관계 · 그림 · 할 일 · 금액 · 이유 · 언급 · 내용일치 · 도표 · 응답 · 상황 · 긴 담화 주제 · 긴 담화 언급 …
  stem             text not null,
  choices          jsonb not null,                   -- 선지 문자열 배열(그림 문항은 ①~⑤ 표시만)
  visual           boolean not null default false,   -- 그림 · 표를 봐야 푸는 문항
  visual_note      text,                             -- 그림 · 표 설명(추출된 표 머리글 등 — 그림 자체는 없다)
  transcript       text not null,
  answer           smallint check (answer between 1 and 5),
  points           numeric(3,1),                     -- 옛 시험은 1.5점 배점이 있다
  extract_quality  text not null check (extract_quality in ('ok', 'partial', 'missing')),
  notes            text,
  source           text not null default 'kice-board',
  loaded_at        timestamptz not null default now(),
  unique (exam_id, no)
);

comment on table public.csat_listening_items is
  '듣기 문항 구조화 자료(내부 분석 · 검증용 · 서버 전용 — 화면 노출 금지). 대본 · 발문 · 선지 포함. 원본 파일은 저장소 밖.';

alter table public.csat_listening_items enable row level security;
revoke all on public.csat_listening_items from anon, authenticated;

-- 2026-11-15 추가(S3 H2 · 트랙 B 요청): 2층 원인(들은 정보 유지 · 수치 계산)의 문항 근거로 쓸 지표 열.
-- 복구: alter table public.csat_listening_items drop column if exists type_code, drop column if exists transcript_words, drop column if exists speakers, drop column if exists needs_calc;
alter table public.csat_listening_items
  add column if not exists type_code text,            -- 표준 유형 코드(L-PURPOSE 식)
  add column if not exists transcript_words integer,  -- 대본 낱말 수
  add column if not exists speakers smallint,         -- 화자 표시(M · W …) 종류 수
  add column if not exists needs_calc boolean;        -- 수치 계산 필요(금액 문항)
-- 값은 표의 listening_type · transcript 에서 계산한다(적재 뒤 MCP execute_sql · 재실행 안전).
