-- supabase/migrations/20261115121000_csat_cause_probe.sql
--
-- S6 오답 후속 확인 — 미니 문항 · 단계별 힌트의 **내용** 저장(서버 전용). 새 표 하나만 추가한다(기존 표 · 열 · 행 · 함수 변경 없음).
-- 응답은 기존 learning_task_attempts 에 행으로 쌓는다(task_key 'cause-probe' · 'cause-retry' — 표 · 함수 변경 없음:
-- learning_attempt_submit 은 task_key 허용 목록이 없고 help_level 'hint' 는 이미 허용된 값이다). 확신도는 item-answer 의 response.confidence(jsonb 키).
--
-- 여는 규칙(S6 §0): 문항별 3 검수 통과분만 적재한다. 발문(stem)은 묶음 표본 검수로 연다. 근거(evidence)는 **닫힘** — 값은 받되 open 일 수 없다.
-- 정답(answer)은 클라이언트로 보내지 않는다 — RLS 켜고 정책 없음 · anon/authenticated 권한 없음(서버가 service 로 읽어 채점).
-- 분석 판본(analysis_version)과 생성 규칙 판본(probe_rev)에 결속 — 판본이 달라지면 화면은 그 행을 쓰지 않는다(읽는 쪽이 비교).
--
-- 되돌리기(롤백) SQL — 적재한 미니 문항 · 힌트가 함께 사라진다(실행 전 행 수 확인). 학습자 응답(learning_task_attempts)은 건드리지 않는다:
--   drop table if exists public.csat_cause_probe;

create table if not exists public.csat_cause_probe (
  probe_id          text primary key,                 -- '<item_id>|<kind>|<target>' — 대조는 겨냥 선지마다 하나, 그 밖은 target = '-'
  item_id           text not null references public.csat_items(id),
  analysis_version  integer not null,
  probe_rev         text not null,                    -- 생성 규칙 판본(probe-2 …)
  kind              text not null check (kind in ('vocab', 'sentence', 'evidence', 'contrast', 'ref', 'stem', 'hint')),
  state             text not null default 'open' check (state in ('open', 'closed')),
  content           jsonb not null,                   -- 미니 문항 { stem, options[], target } · 힌트 { steps:[{n,text}], last_step }
  answer            smallint check (answer between 1 and 5), -- 미니 문항의 정답 번호(힌트는 null). 클라이언트로 보내지 않는다
  target_option     smallint check (target_option between 1 and 5), -- 대조: 겨냥한 오답 선지
  flags             jsonb not null default '{}'::jsonb, -- 표시(낱말 깊이 · 문법 의존 · 틀린 방식 · 관계 종류) — flags.reviewed = false(미검수 · 판정에 쓰지 않는다)
  gen               text not null check (gen in ('auto', 'authored')), -- auto = 자료 · 규칙만 · authored = 에이전트가 글을 채움
  review            jsonb not null,                   -- { method: 'per_item_3' | 'batch_sample', reviewer: 'ai', models:[…], pass: true, batch, verdicts? }
  batch             text not null,                    -- 채운 묶음 이름(think-aloud-20 …)
  loaded_at         timestamptz not null default now(),
  -- 근거 미니 문항은 접었다(판단 단계의 근거 문장 짚기 기록으로 대신) — 행이 있어도 열 수 없다
  constraint csat_cause_probe_evidence_closed check (kind <> 'evidence' or state = 'closed'),
  -- 검수 방식과 통과 여부가 없는 행은 받지 않는다(미검수 = 닫힘 원칙을 표에서도 지킨다)
  constraint csat_cause_probe_review_shape check (
    review ? 'method' and review->>'method' in ('per_item_3', 'batch_sample')
    and review->>'reviewer' = 'ai'
    and (state = 'closed' or review->>'pass' = 'true')
  ),
  constraint csat_cause_probe_answer_by_kind check ((kind = 'hint') = (answer is null))
);

create index if not exists csat_cause_probe_item_idx on public.csat_cause_probe (item_id) where state = 'open';

comment on table public.csat_cause_probe is
  'S6 오답 후속 확인의 미니 문항 · 힌트 내용(서버 전용 — 정답 포함 · 화면에는 정답 없는 projection 만). 검수 통과분만 open. 검수자는 AI(review.reviewer). 분석 판본 · 규칙 판본 결속.';

alter table public.csat_cause_probe enable row level security;
revoke all on public.csat_cause_probe from anon, authenticated;
