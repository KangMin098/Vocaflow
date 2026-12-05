-- supabase/migrations/20261205210000_curriculum_rungs_can_do_readiness.sql
-- 지시함 ①-9 — curriculum_rungs 9행(V0~V8)에 영역별(듣기·말하기·읽기·쓰기·어휘) 3줄을 새 컬럼 can_do_by_area 로 더하고,
-- (2차 판정: can_do 는 배열 CHECK 제약이 있어 그대로 둔다 — 추가형)
-- readiness_thresholds 에 준비 상태 초안값을 더한다. is_draft 는 true 유지.
-- 영향: 컬럼 1개 추가 + curriculum_rungs 9행 UPDATE(이 표를 읽는 화면·함수 0개 — 2026-12-05). 스키마 변경 없음.
-- readiness: 읽히는 도서 10권 · 발행 글 30편 · 단어장 5개 이상 = 열림, 일부 = 부분 열림, 0 = 준비 중.
--            기존 키 known_words_min 은 보존(jsonb || 로 키만 더한다).
-- 복구: 파일 끝.

alter table public.curriculum_rungs add column if not exists can_do_by_area jsonb;
alter table public.curriculum_rungs drop constraint if exists curriculum_rungs_can_do_by_area_shape;
alter table public.curriculum_rungs add constraint curriculum_rungs_can_do_by_area_shape
  check (can_do_by_area is null or (jsonb_typeof(can_do_by_area) = 'object'
    and can_do_by_area ?& array['listening','speaking','reading','writing','vocabulary']));
comment on column public.curriculum_rungs.can_do_by_area is '영역별 할 수 있는 것 {listening,speaking,reading,writing,vocabulary: text[]} — 초안. can_do(배열 요약)와 나란히';

update public.curriculum_rungs r set
  can_do_by_area = x.can_do,
  readiness_thresholds = coalesce(r.readiness_thresholds, '{}'::jsonb)
    || '{"readable_books_min":10,"published_articles_min":30,"word_sets_min":5,"rule":"all_min=open, any>0=partial, none=preparing"}'::jsonb,
  draft_note = coalesce(r.draft_note || ' / ', '') || '2026-12-05 영역별 can_do 초안(검수 전)'
from (values
  (0::smallint, '{
    "listening":["영어 소리를 듣고 같은 소리·다른 소리를 가려낸다","그림을 보며 들은 첫 단어를 손으로 짚는다","짧은 노래·챈트의 반복 부분을 알아듣는다"],
    "speaking":["들은 단어를 소리 나는 대로 따라 말한다","인사 한두 마디를 주고받는다","그림을 보고 아는 단어 하나를 말한다"],
    "reading":["알파벳 모양을 보고 이름을 짚는다","그림책에서 그림과 단어를 짝 짓는다","책장을 넘기며 이야기 순서를 그림으로 따라간다"],
    "writing":["알파벳 몇 글자를 따라 쓴다","자기 이름의 첫 글자를 쓴다","선을 따라 글자 모양을 그린다"],
    "vocabulary":["몸·색·동물 같은 첫 단어 묶음을 그림과 소리로 안다","같은 묶음의 단어를 그림으로 고른다","새 단어를 소리와 그림으로 다시 떠올린다"]}'::jsonb),
  (1::smallint, '{
    "listening":["천천히 말한 짧은 문장에서 아는 단어를 알아듣는다","간단한 지시(앉아·보여 줘)를 듣고 따른다","짧은 이야기의 등장 인물을 알아듣는다"],
    "speaking":["좋아하는 것·가진 것을 한 문장으로 말한다","정해진 표현으로 묻고 답한다","그림을 보고 무엇이 있는지 말한다"],
    "reading":["소리 규칙대로 짧은 단어를 소리 내어 읽는다","자주 보는 낱말을 보자마자 읽는다","한 줄짜리 그림책 문장을 읽는다"],
    "writing":["알파벳 대·소문자를 쓴다","아는 단어를 보고 베껴 쓴다","빈칸에 알맞은 단어 하나를 쓴다"],
    "vocabulary":["기초 단어 약 900개 안팎의 뜻을 안다","단어를 그림·소리와 연결한다","주제별 단어 묶음(가족·학교·음식)을 구분한다"]}'::jsonb),
  (2::smallint, '{
    "listening":["생활 장면 대화의 요지를 알아듣는다","안내 방송·짧은 설명에서 필요한 정보를 고른다","이야기를 듣고 일어난 순서를 짚는다"],
    "speaking":["하루 일과·좋아하는 것을 두세 문장으로 말한다","모르는 것을 영어로 묻는다","짧은 역할 놀이 대화를 이어 간다"],
    "reading":["짧은 대화·안내문의 줄거리를 짚는다","쉬운 이야기책 한 권을 끝까지 읽는다","모르는 단어를 그림·앞뒤 문장으로 추측한다"],
    "writing":["자기를 소개하는 두세 문장을 쓴다","짧은 메모·카드를 쓴다","문장의 첫 글자·마침표를 맞게 쓴다"],
    "vocabulary":["생활 장면 단어 약 2,000개 안팎의 뜻을 안다","반대말·짝말을 묶어 기억한다","자주 쓰는 동사의 과거형을 알아본다"]}'::jsonb),
  (3::smallint, '{
    "listening":["한 단락 길이의 설명을 듣고 중심 내용을 짚는다","대화에서 말하는 사람의 의도를 고른다","숫자·시간·장소 같은 세부 정보를 받아 적는다"],
    "speaking":["경험한 일을 순서대로 말한다","의견을 한 문장과 까닭 하나로 말한다","사진을 보고 상황을 묘사한다"],
    "reading":["한 단락 길이의 글에서 중심 내용을 짚는다","챕터북 한 권을 며칠에 나눠 읽는다","글의 세부 정보를 찾아 질문에 답한다"],
    "writing":["한 단락 일기·편지를 쓴다","접속어(and·but·because)로 문장을 잇는다","읽은 글을 두세 문장으로 줄인다"],
    "vocabulary":["기본 어휘 약 3,000개 안팎의 뜻을 안다","한 단어의 여러 뜻을 문맥으로 가린다","접두사·접미사로 단어 뜻을 짐작한다"]}'::jsonb),
  (4::smallint, '{
    "listening":["교과서 밖 짧은 강연·영상의 요지를 알아듣는다","들은 내용에서 사실과 의견을 가린다","모르는 단어가 섞여도 흐름을 놓치지 않는다"],
    "speaking":["주제 하나로 1분 동안 말한다","상대 의견에 동의·반대를 까닭과 함께 말한다","읽은 책의 줄거리를 말한다"],
    "reading":["교과서 밖의 짧은 글을 끝까지 읽는다","모르는 단어가 섞인 글에서 흐름을 이어 간다","글쓴이의 목적을 짚는다"],
    "writing":["주제문과 뒷받침 문장으로 한 단락을 쓴다","읽은 글에 대한 감상을 쓴다","시제를 맞춰 지난 일을 쓴다"],
    "vocabulary":["약 4,000개 안팎의 단어 뜻을 안다","자주 붙어 쓰는 말(연어)을 알아본다","글에서 처음 본 단어를 스스로 단어장에 모은다"]}'::jsonb),
  (5::smallint, '{
    "listening":["시험 듣기 형식의 대화·담화에서 요지를 고른다","두 사람 대화에서 할 일·부탁을 짚는다","담화의 주제와 세부 정보를 구분한다"],
    "speaking":["찬반 주제에 자기 입장을 정리해 말한다","그래프·표의 내용을 설명한다","읽은 글을 요약해 말한다"],
    "reading":["시험 지문과 같은 형식의 글을 처음 끝까지 읽는다","문항 유형 이름과 묻는 방식을 구분한다","글의 구조(문제-해결·비교)를 짚는다"],
    "writing":["두세 단락의 설명글을 쓴다","문단마다 중심 문장을 둔다","관계사·분사로 문장을 확장한다"],
    "vocabulary":["약 6,000개 안팎의 단어 뜻을 안다","추상 명사·학술 동사를 문맥으로 이해한다","시험 지문에 자주 나오는 낱말을 알아본다"]}'::jsonb),
  (6::smallint, '{
    "listening":["시험 듣기 문항을 정해진 속도로 따라간다","담화의 주장과 근거를 구분해 듣는다","긴 담화에서 필요한 정보를 고른다"],
    "speaking":["주장·근거·예시로 2분 동안 말한다","질문을 받고 즉석에서 답을 정리한다","글의 논지를 자기 말로 바꿔 말한다"],
    "reading":["시험 지문을 끝까지 읽고 글의 흐름을 설명한다","근거 문장을 찾아 답을 고른다","빈칸·순서·삽입 문항에서 연결 단서를 짚는다"],
    "writing":["주장글 한 편을 근거와 함께 쓴다","읽은 지문을 한 문장으로 요약한다","문장 연결어로 논리 흐름을 드러낸다"],
    "vocabulary":["약 9,000개 안팎의 단어 뜻을 안다","시험 지문 낱말의 95% 안팎을 안다","다의어의 지문 속 뜻을 가린다"]}'::jsonb),
  (7::smallint, '{
    "listening":["강의·뉴스 길이의 담화 요지를 알아듣는다","말하는 사람의 태도·어조를 짚는다","빠른 속도의 대화도 흐름을 따라간다"],
    "speaking":["시사 주제로 의견을 주고받는다","반론에 근거로 답한다","발표 하나를 준비해 말한다"],
    "reading":["시험 지문을 정해진 시간 안에 읽는다","헷갈리는 문항의 원인을 스스로 짚는다","추상적 주제의 논설문을 읽는다"],
    "writing":["서론·본론·결론을 갖춘 글을 쓴다","자료를 인용해 주장을 뒷받침한다","같은 뜻을 다른 구조로 바꿔 쓴다"],
    "vocabulary":["약 13,000개 안팎의 단어 뜻을 안다","시험 지문 낱말의 98% 안팎을 안다","학술 어휘의 품사 변화를 안다"]}'::jsonb),
  (8::smallint, '{
    "listening":["원어민 강연·팟캐스트를 자막 없이 따라간다","전문 분야 담화의 핵심 개념을 짚는다","억양·속도가 다른 화자도 알아듣는다"],
    "speaking":["관심 분야 주제로 토론한다","복잡한 내용을 쉽게 풀어 설명한다","즉석 질의응답을 이어 간다"],
    "reading":["시험 범위 밖의 긴 글을 읽는다","관심 분야의 원문을 골라 읽는다","소설 한 권을 원서로 끝까지 읽는다"],
    "writing":["관심 분야 주제로 긴 글을 쓴다","글의 어조를 독자에 맞춘다","다른 글을 비평하는 글을 쓴다"],
    "vocabulary":["약 17,000개 안팎의 단어 뜻을 안다","분야별 전문 어휘를 넓혀 간다","관용 표현·뉘앙스 차이를 가린다"]}'::jsonb)
) as x(level, can_do)
where r.level = x.level;

-- 복구(새 컬럼·readiness 새 키 제거 · can_do 는 바뀌지 않았다):
-- alter table public.curriculum_rungs drop constraint if exists curriculum_rungs_can_do_by_area_shape, drop column if exists can_do_by_area;
-- update public.curriculum_rungs set readiness_thresholds = readiness_thresholds
--   - 'readable_books_min' - 'published_articles_min' - 'word_sets_min' - 'rule';
