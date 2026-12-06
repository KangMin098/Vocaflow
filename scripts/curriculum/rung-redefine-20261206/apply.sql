-- scripts/curriculum/rung-redefine-20261206/apply.sql
-- 과정 칸 정의를 기출 3,714문항 실측(../exam-line-20261206/exam-cov.json)에 맞춘다 — 사용자 지시 2026-12-06 「진행」.
-- 칸 = 그 시험 지문의 95% 낱말이 읽히는 첫 칸. 등급(수능 n등급)은 낱말 커버리지로 근거를 댈 수 없어 이름에서 뺀다.
-- 대상: vocaflow_levels V5~V11 (이름·학교·시험 안내·설명·외부 안내·능력 이름·시험 줄) · curriculum_rungs V5~V8 갱신 + V9 새 행.
-- 다른 칸(V0~V4)·다른 열(단어 수·분류·준비 기준)은 그대로. 되돌리기: rollback.sql.
begin;

-- ── 수준 표 ─────────────────────────────────────────────
update public.vocaflow_levels set korean_name='시험 지문 입문', korean_school='중3~고1',
  test_score_hints='고1 학평 낱말 89% · 읽히는 지문 25%', description_ko='시험 형식의 지문을 처음 끝까지 읽어 보는 칸.',
  external_hints='{}'::jsonb, capability_name_ko='시험 지문 입문' where level=5;
update public.vocaflow_levels set korean_name='고1 학평 문턱', korean_school='고1',
  test_score_hints='고1 학평 지문 57% 읽힘 · 고2 이상 27~37%', description_ko='고1 학평 지문 절반 이상이 읽히기 시작하는 칸.',
  external_hints='{}'::jsonb, capability_name_ko='고1 학평 문턱' where level=6;
update public.vocaflow_levels set korean_name='고1 학평이 읽힌다', korean_school='고1~고2',
  test_score_hints='고1 학평 지문 83% · 고2 학평·수능 70~72% 읽힘', description_ko='고1 학평은 읽히고, 고2 학평·수능은 문턱인 칸.',
  external_hints='{}'::jsonb, capability_name_ko='고1 학평이 읽힌다',
  kr_exam_line='고1 학평 읽힘(지문 83%) · 고2 학평·수능 문턱(70~72%) · 모평·고3 학평 57~62%' where level=7;
update public.vocaflow_levels set korean_name='수능이 읽힌다', korean_school='고2~고3',
  test_score_hints='수능 지문 95% · 고1·2 학평 91~92% 읽힘', description_ko='수능 지문이 거의 다 읽히는 칸. 모평·고3 학평은 83~86%.',
  external_hints='{}'::jsonb, capability_name_ko='수능이 읽힌다',
  kr_exam_line='읽히는 칸 — 수능 지문 95% · 고1·2 학평 91~92% · 모평·고3 학평 83~86%' where level=8;
update public.vocaflow_levels set korean_name='모든 시험 지문이 편하다', korean_school='고3 / 수능 상위',
  test_score_hints='학평·모평·수능 지문 98~99% 읽힘', description_ko='어느 시험 지문이든 막힘 없이 읽히는 칸.',
  external_hints='{}'::jsonb, capability_name_ko='모든 시험 지문이 편하다',
  kr_exam_line='편한 칸 — 학평·모평·수능 지문 98~99% 읽힘 · 낱말 99.2~99.7%' where level=9;
update public.vocaflow_levels set korean_name='수능 너머 · 대학·실무', korean_school='대학생·성인',
  test_score_hints='대학 교양·학술·실무 영어 / 토익 800+', description_ko='시험 범위 밖의 대학 교양·학술·실무 영어.',
  external_hints='{"opic": "IH", "ielts": "6.0-7.0", "toefl": "80-100", "toeic": "800-900+"}'::jsonb,
  capability_name_ko='수능 너머', kr_exam_line=null where level=10;
update public.vocaflow_levels set korean_name='영문과·번역가·원어민 학술', korean_school='영문과·번역가·학자',
  test_score_hints='학술·문학·전문 영어', description_ko='영문학·번역·학술 전문 어휘.',
  external_hints='{"cae": "C", "ielts": "7.5+", "toefl": "100+"}'::jsonb,
  capability_name_ko='전문·학술 어휘', kr_exam_line=null where level=11;

-- ── 과정 칸 정의 표 ─────────────────────────────────────
update public.curriculum_rungs set
  sources='[{"kind": "exam_coverage", "note": "기출 3,714문항 실측 2026-12-06 · scripts/curriculum/exam-line-20261206"}]'::jsonb,
  draft_note='2026-12-06 기출 실측으로 칸·시험 짝 재정의(검수 전)', updated_at=now()
where level=5;

update public.curriculum_rungs set name_ko='고1 학평 문턱',
  can_do='["고1 학평 지문 절반 이상을 끝까지 읽는다", "모르는 낱말이 섞여도 근거 문장을 찾는다"]'::jsonb,
  graduation='{"criteria": ["고1 학평 지문을 끝까지 읽고 근거 문장을 짚는다"], "word_target": null}'::jsonb,
  can_do_by_area = jsonb_set(jsonb_set(can_do_by_area, '{reading}',
    '["고1 학평 지문 절반 이상을 끝까지 읽는다", "글의 구조(문제-해결·비교)를 짚는다", "모르는 낱말이 섞여도 근거 문장을 찾는다"]'::jsonb),
    '{vocabulary}', '["약 9,000개 안팎의 단어 뜻을 안다", "고1 학평 지문 낱말의 95% 안팎을 안다", "다의어의 지문 속 뜻을 가린다"]'::jsonb),
  sources='[{"kind": "exam_coverage", "note": "기출 3,714문항 실측 2026-12-06 · scripts/curriculum/exam-line-20261206"}]'::jsonb,
  draft_note='2026-12-06 기출 실측으로 칸·시험 짝 재정의(검수 전)', updated_at=now()
where level=6;

update public.curriculum_rungs set name_ko='고1 학평이 읽힌다',
  can_do='["고1 학평 지문 대부분을 끝까지 읽고 흐름을 설명한다", "고2 학평·수능 지문을 끝까지 읽어 본다"]'::jsonb,
  graduation='{"criteria": ["고1 학평 지문을 끝까지 읽고 근거 문장으로 답을 고른다"], "word_target": null}'::jsonb,
  reading_steps='[{"label": "지문 읽기", "order": 1}, {"label": "근거 문장 찾기", "order": 2}]'::jsonb,
  can_do_by_area = jsonb_set(jsonb_set(can_do_by_area, '{reading}',
    '["고1 학평 지문 대부분을 끝까지 읽고 흐름을 설명한다", "근거 문장을 찾아 답을 고른다", "빈칸·순서·삽입 문항에서 연결 단서를 짚는다"]'::jsonb),
    '{vocabulary}', '["약 13,000개 안팎의 단어 뜻을 안다", "고1 학평 지문 낱말의 97% 안팎을 안다", "학술 어휘의 품사 변화를 안다"]'::jsonb),
  sources='[{"kind": "exam_coverage", "note": "기출 3,714문항 실측 2026-12-06 · scripts/curriculum/exam-line-20261206"}]'::jsonb,
  draft_note='2026-12-06 기출 실측으로 칸·시험 짝 재정의(검수 전)', updated_at=now()
where level=7;

update public.curriculum_rungs set name_ko='수능이 읽힌다',
  can_do='["수능 지문을 정해진 시간 안에 읽는다", "헷갈리는 문항의 원인을 스스로 짚는다"]'::jsonb,
  graduation='{"criteria": ["수능 지문을 시간을 재고 읽은 기록이 쌓인다"], "word_target": null}'::jsonb,
  reading_steps='[{"label": "시간 재고 읽기", "order": 1}, {"label": "틀린 이유 짚기", "order": 2}]'::jsonb,
  can_do_by_area='{"reading": ["수능 지문을 정해진 시간 안에 읽는다", "헷갈리는 문항의 원인을 스스로 짚는다", "추상적 주제의 논설문을 읽는다"], "writing": ["서론·본론·결론을 갖춘 글을 쓴다", "자료를 인용해 주장을 뒷받침한다", "같은 뜻을 다른 구조로 바꿔 쓴다"], "speaking": ["시사 주제로 의견을 주고받는다", "반론에 근거로 답한다", "발표 하나를 준비해 말한다"], "listening": ["강의·뉴스 길이의 담화 요지를 알아듣는다", "말하는 사람의 태도·어조를 짚는다", "빠른 속도의 대화도 흐름을 따라간다"], "vocabulary": ["약 17,000개 안팎의 단어 뜻을 안다", "수능 지문 낱말의 98.7% 안팎을 안다", "학술 어휘의 품사 변화를 안다"]}'::jsonb,
  sources='[{"kind": "exam_coverage", "note": "기출 3,714문항 실측 2026-12-06 · scripts/curriculum/exam-line-20261206"}]'::jsonb,
  draft_note='2026-12-06 기출 실측으로 칸·시험 짝 재정의(검수 전)', updated_at=now()
where level=8;

insert into public.curriculum_rungs (level, name_ko, can_do, graduation, reading_steps, readiness_thresholds, sources, is_draft, draft_note, can_do_by_area, created_at, updated_at)
values (9, '모든 시험 지문이 편하다',
  '["학평·모평·수능 어느 지문이든 막힘 없이 읽는다", "시간 안에 읽고 남은 시간을 문항 판단에 쓴다"]'::jsonb,
  '{"criteria": ["모평·고3 학평 지문을 시간 안에 읽은 기록이 쌓인다"], "word_target": null}'::jsonb,
  '[{"label": "시간 재고 읽기", "order": 1}, {"label": "어려운 지문 골라 읽기", "order": 2}]'::jsonb,
  '{"rule": "all_min=open, any>0=partial, none=preparing", "word_sets_min": 5, "known_words_min": null, "readable_books_min": 10, "published_articles_min": 30}'::jsonb,
  '[{"kind": "exam_coverage", "note": "기출 3,714문항 실측 2026-12-06 · scripts/curriculum/exam-line-20261206"}]'::jsonb,
  true, '2026-12-06 새 칸 — 기출 실측으로 추가(검수 전)',
  '{"reading": ["학평·모평·수능 어느 지문이든 막힘 없이 읽는다", "시험 범위 밖의 긴 글도 끝까지 읽는다", "글쓴이의 숨은 전제를 짚는다"], "writing": ["관심 분야 주제로 긴 글을 쓴다", "글의 어조를 독자에 맞춘다", "다른 글을 비평하는 글을 쓴다"], "speaking": ["관심 분야 주제로 토론한다", "복잡한 내용을 쉽게 풀어 설명한다", "즉석 질의응답을 이어 간다"], "listening": ["원어민 강연·팟캐스트를 자막 없이 따라간다", "전문 분야 담화의 핵심 개념을 짚는다", "억양·속도가 다른 화자도 알아듣는다"], "vocabulary": ["약 26,000개 안팎의 단어 뜻을 안다", "학평·모평·수능 지문 낱말의 99% 이상을 안다", "관용 표현·뉘앙스 차이를 가린다"]}'::jsonb,
  now(), now());

commit;
