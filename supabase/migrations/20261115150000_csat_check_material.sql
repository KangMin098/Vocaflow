-- supabase/migrations/20261115150000_csat_check_material.sql
--
-- S10 §1-5 — 「짧은 확인」(학습지도 2층 근거 도구 · 설계서 C1 v2 §0-보2)의 **재료** 저장(서버 전용). 새 표 하나만 추가한다(기존 표 · 열 · 행 · 함수 변경 없음).
--   csat_check_material   확인 재료 한 건 — 어휘 문항 · 읽기 속도 지문 · 문장 묶음의 한 자리
--   결과(학습자 응답)는 트랙 B 의 csat_goal_short_check 에 쌓인다 — 두 표는 (tool · set_id · material_rev)로 이어진다(값 이름을 그 표와 맞췄다).
--
-- 정답(answer)은 클라이언트로 보내지 않는다 — RLS 켜고 정책 없음 · anon/authenticated 권한 없음(서버가 service 로 읽어 채점한다. csat_cause_probe 와 같은 방식).
-- 화면에는 content 에서 뽑은 것만 간다(lib/csat/check-tools/material.ts 의 투영 — 테스트로 고정).
-- 여는 규칙: 문항별 3 검수에서 **3명 모두 통과**한 것만 state 'open'(review.votes = 3). 검수자는 AI 다(review.reviewer).
-- 문장 확인은 영어 문장을 싣지 않는다 — content 에 csat_cause_probe 의 probe_id 만 둔다(정답 · 보기는 그 표에 그대로). 평가원 문장을 내보내는 것은 권리 결정 전이라 열지 않는다(S10 §0-6).
-- 기준값 · 가중치의 판본(material_rev)에 결속 — 판본이 다른 결과끼리는 변화를 말하지 않는다.
--
-- 되돌리기(롤백) SQL — 적재한 재료가 함께 사라진다(실행 전 행 수 확인). 학습자 결과(csat_goal_short_check)는 건드리지 않는다:
--   drop table if exists public.csat_check_material;

create table if not exists public.csat_check_material (
  material_id   text primary key,                   -- 'vc|<층>|<낱말군>' · 'rs|<지문 id>' · 'sb|<묶음>|<probe_id>'
  tool          text not null check (tool in ('vocab_check', 'sentence_check', 'speed_check')), -- csat_goal_short_check.tool 과 같은 낱말
  set_id        text not null check (char_length(set_id) between 1 and 80), -- 낸 묶음 — 다시 할 때는 다른 묶음을 낸다
  material_rev  text not null check (char_length(material_rev) between 1 and 80), -- 기준값 · 가중치의 판본(check-kice-20261115 …)
  seq           smallint not null check (seq >= 1),  -- 묶음 안의 자리
  stratum       text,                                -- 어휘: 빈도대 층(c1k · b2k · b3k · b4k · b5k · b6_10k)
  cell          text,                                -- 문장: 그 문장이 든 문항의 칸(R3-L2 …)
  content       jsonb not null,                      -- 어휘 { word, pos, options[4] } · 읽기 속도 { passage_en, word_count, statements[4] } · 문장 { probe_id }
  answer        jsonb,                               -- 어휘 { answer: 1~4 } · 읽기 속도 { in_text: [bool × 4] } · 문장 null(정답은 csat_cause_probe). 클라이언트로 보내지 않는다
  state         text not null default 'open' check (state in ('open', 'closed')),
  gen           text not null check (gen in ('auto', 'authored', 'ref')), -- auto = 규칙만 · authored = 에이전트가 글을 씀 · ref = 다른 표의 재료를 가리킴
  review        jsonb not null,                      -- { method: 'per_item_3', reviewer: 'ai', models: […], votes: 3, pass: true, round? }
  batch         text not null,                       -- 실은 묶음 이름
  loaded_at     timestamptz not null default now(),
  constraint csat_check_material_seq unique (tool, set_id, seq),
  -- 검수 기록이 없거나 3명 모두 통과가 아닌 행은 열 수 없다
  constraint csat_check_material_review_shape check (
    review->>'method' = 'per_item_3' and review->>'reviewer' = 'ai'
    and (state = 'closed' or (review->>'pass' = 'true' and review->>'votes' = '3'))
  ),
  -- 도구마다 있어야 하는 칸
  constraint csat_check_material_by_tool check (
    (tool = 'vocab_check' and stratum is not null and answer ? 'answer' and content ? 'word' and jsonb_array_length(content->'options') = 4)
    or (tool = 'speed_check' and answer ? 'in_text' and content ? 'passage_en' and jsonb_array_length(content->'statements') = jsonb_array_length(answer->'in_text'))
    or (tool = 'sentence_check' and cell is not null and answer is null and content ? 'probe_id')
  )
);

create index if not exists csat_check_material_set_idx on public.csat_check_material (tool, set_id) where state = 'open';

comment on table public.csat_check_material is
  'S10 「짧은 확인」 재료(서버 전용 — 정답 포함 · 화면에는 정답 없는 projection 만). 3명 모두 통과분만 open. 검수자는 AI(review.reviewer). 판본(material_rev) 결속. 결과는 csat_goal_short_check.';

alter table public.csat_check_material enable row level security;
revoke all on public.csat_check_material from anon, authenticated;
