# 구간 설계 — 지시함 (검수 세션이 쓰고 `/seg-next` 로 전달)

위에서부터 순서대로, **끝난 항목은 건너뛰고** 남은 것을 끝까지 진행한다. 사용자에게 되묻지 않는다. 항목을 끝낼 때마다 맨 아래 「진행 기록」에 한 줄(날짜·커밋·수치)을 남긴다.

## 최종 목표 (여기 닿을 때까지 멈추지 않는다)

1. **칸**: V-Level 이 「할 수 있는 것」 이름과 한국 현실 기준선(기본 경로·영어유치원 경로·시험 요구선)으로 학습자 화면에 보인다. 교과서(교육과정) 기준선은 학습자 화면에 내지 않는다.
2. **읽히는 칸**: 도서·짧은 글·단어장·만화가 「이 칸에 서면 낱말의 95%를 안다」 하나의 자로 칸을 갖고, 학습자 서가가 그 칸으로 말한다.
3. **구간**: 학습자에게 구간(`audience_band`)이 있고, 구간은 시작 칸과 화면만 정한다. 상한은 없다. V0 학습자도 승급·추천이 동작한다.
4. **메뉴·지도**: 방문자 막대가 다섯 구간을 그대로 보이고, 학습자 막대는 오늘·과정·서재·연습·기록 + 12칸 사다리 띠다. `/curriculum` 이 칸별 실측과 준비 상태를 보인다.
5. **어드민**: 「커리큘럼」 영역(공급 지도·단계 정의·연령 적합성 판정)과 계정 목록이 있다.
6. lint·typecheck·건드린 파일 테스트 통과, 문서·도움말 갱신, 로컬 main 커밋. 마지막에 최종 보고.

## 공통 규칙

- dev DB(Supabase vocaflow-dev, MCP)만. 로컬 Docker 금지. 계정이 필요하면 테스트 계정을 새로 만든다. 삭제·DROP·운영 DB·main push 금지.
- 새 컬럼·새 파일을 더하는 방식으로만. `shared_dictionary.v_level` 값, `book_v_level`/`article_v_level` 계산식, `vocaflow_levels` 의 `level`·`cefr_min`·`cefr_max`·`korean_school`, `current_v_level` 의 값·타입·제약은 바꾸지 않는다.
- 교재 제작 쪽 상수(`assemble-unit.ts` 의 `SCHOOL_BAND_MAX_V`/`UPPER_BAND_MIN_V`, `level-chart.ts` 의 `V_TO_MARKET_BUCKET`, `source-requirements.ts`), `quiz_target_per_chapter`, `derive_learner_stage` 는 바꾸지 않는다.
- 어드민 화면을 바꾸면 `lib/admin/help` 도움말을 같은 커밋에서. 전체 회귀 테스트 금지. 화면 확인은 자동화 테스트 도구로 하고 사용자에게 직접 해 보라고 하지 않는다.
- 학습자 화면: AI스러운 결과물 금지, 시험지·답안지 같은 시각 언어 금지, 효과 주장(「N주 만에」「등급 상승」) 금지, 수치는 DB 실측만.
- 권장 모델: 판단 항목은 Fable 5.2, 실행 항목은 Sonnet 5.5 서브에이전트. team agent 4명 이내. 막히면 우회하고 기록한다.

## 0. 1차 판정 (2026-12-05 11:25, 커밋 「feat(db): 학습자 구간 기초」)

통과: `vocaflow_levels` 새 컬럼 6개와 V0~V8 값, `library_books.readable_from_v`(336권 · 분포 V3 1 · V4 1 · V5 2 · V6 5 · V7 13 · V8 28 · V9 234 · V10 52), `user_profiles` 구간 필드 5개, `user_v_level_is_diagnosed`, `curriculum_rungs` 9행, `level_events`·`guardian_links`·`user_consents`.

남은 것(아래 ①에서 처리):
- `auto_promote_v_level_for_user` 가 아직 `v_current_level = 0` 이면 승급을 막는다. V0 학습자가 승급하지 못한다.
- `library_articles.readable_from_v` 가 95,600편 전부 비어 있다(함수 `compute_article_coverage` 만 있다).
- 커버리지가 없는 도서 97권이 그대로다(읽히는 칸 NULL 101권).
- `docs/V_LEVEL_KR_BASELINES.md` 가 없다(시험 요구선 재측정·학년 가정 목록).
- 학습자 화면이 하나도 안 바뀌었다(진단 결과·서가). `lib/learner/audience.ts` 없음. `packages/types` 재생성 흔적 없음.
- `curriculum_rungs` 의 `readiness_thresholds` 가 비어 있어 준비 상태를 계산할 수 없고, `can_do` 가 칸마다 두 줄뿐이다.

## 지시

### ① 기초 마무리
1. `auto_promote_v_level_for_user`: 0 차단을 `user_v_level_is_diagnosed` 판정으로 바꾼다. `current_v_level = 0` 을 미진단으로 읽는 코드·함수를 전부 찾아 같은 판정으로 바꾼다(`lib/library/recommend-books.ts`, `DiagnosticClient.tsx`, 허브·서가 조회 포함). 진단을 마친 V0 테스트 계정으로 승급·추천이 도는 것을 확인한다.
2. 짧은 글 읽히는 칸: published → ready 순서로 배치 처리. 중간에 끊겨도 이어서 돌게 한다. 끝나면 칸별 편수(발행분 따로)를 기록한다.
3. 도서: 커버리지 없는 97권을 `compute_book_coverage` 로 채우고 읽히는 칸을 계산한다.
4. 「읽히는 칸 = 95%, 편한 칸 = 98%」 정의를 lib 한 곳(예: `lib/library/readable-level.ts`)에 두고 `i-plus-one.ts`·`recommend-books.ts` 가 그것을 쓰게 한다. 글의 적합도 판정도 칸 차이 방식에서 커버리지 방식으로 옮긴다.
5. 학습자 서가(`app/(main)/library/books`·`scripts`, `components/library`): 칸 표시를 「V7부터 읽혀요」 같은 읽히는 칸으로 바꾼다. `book_v_level` 은 어드민에만 남기고 어드민 목록에는 두 칸을 나란히 보인다.
6. `components/diagnostic/DiagnosticClient.tsx`: 진단 결과와 레벨 안내 팝업에서 `korean_name` 대신 `capability_name_ko`, 칸마다 기본 경로(`kr_reality_line`)·영어유치원 경로(`kr_advanced_line`)·시험 요구선(`kr_exam_line`)을 보인다. V0~V5 의 경로는 잠정이라고 표시한다. `admin/vrl/taxonomy`·`lib/admin/vrl/queries.ts`·`lib/admin/dict/queries.ts` 에 새 컬럼을 보인다(정의상 누적과 사전 실측 누적을 나란히).
7. `lib/learner/audience.ts`(순수 함수 + 테스트): 학교급·학년(또는 출생 연도) → `audience_band`, 만 14세 미만 여부, 3월 1일 기준 학년 진급.
8. `docs/V_LEVEL_KR_BASELINES.md`: (a) `csat_items.passage` 를 학년·시험 종류별로 두 자(기능어 포함 토큰 / `readability.ts` 정본 자)와 `compute_book_coverage` 방식으로 재서 95%·98% 도달 칸 표, 재현 스크립트 (b) 코드·DB 함수에 박힌 「V-Level ↔ 학년」 가정 목록(위치·현재 값·근거·측정과 어긋나는지). 측정이 `kr_exam_line` 과 다르면 그 컬럼을 고친다.
9. `curriculum_rungs`: 칸별 `can_do` 를 영역별(듣기·말하기·읽기·쓰기·어휘) 3~5줄로, `readiness_thresholds` 초안값(읽히는 도서 10권 · 발행 글 30편 · 단어장 5개 이상이면 열림, 일부면 부분 열림)을 넣는다. 초안 표시는 유지한다.
10. `packages/types` 재생성.

### ② 단어장
1. `shared_word_sets` 에 `set_v_level`(소속 단어 `shared_words.v_level` 의 75% 지점)·`set_v_min`·`set_v_max` 추가하고 전부 채운다. 발행·재발행 때도 채워지게 한다. 기존 `ladder_step` 이 같은 뜻이면 그것을 쓰고 기록한다.
2. `age_band text`(kids · teen · all · adult, NULL = 미판정) 컬럼만 추가(값은 비운다).
3. `lib/vcb/filters.ts`, `/library/vocab`, `admin/vocab/studio` 에서 칸으로 거른다.
4. `lib/vcb/compose/blueprints.ts` 에 구간별 청사진을 더하고 각 1~2개를 dev 에 발행한다: 미취학 그림·소리 주제 묶음(10~20어, V1) / 초등 파닉스 소리 규칙(`rhyme-phonics`)·자주 보는 낱말 / 중등 V3~V5 핵심 / 고등 「교육과정 밖 시험 어휘」(기출에 나오는 V4~V8, 고1 학평·고2 학평·수능별) / 일반 목적 트랙별.

### ③ 큐레이션
1. RPC `curriculum_supply()`: 칸(V0~V11) × 자산(도서·짧은 글·단어장·만화·교재 문항)별 발행 수·후보 수. 도서·글은 읽히는 칸 기준. ⑥⑦이 같은 함수를 쓴다.
2. `admin/curation` 대기열: 「읽히는 칸」 열과 칸별 보유 권수, 보유가 적은 칸의 후보가 위로 오는 정렬을 기본값으로(`lib/library/sourcing/score.ts`·`plan.ts`).
3. `library_seed_catalog` 의 `est_v_level` 없는 7,166건: 표본 본문의 95% 도달 칸으로 추정하는 방법을 정하고 100건 파일럿(정확도·건당 비용 기록), 나머지는 Codex 대량 작업용 스크립트로 남긴다.
4. LCP Story(`packages/library-pipeline/src/story`): 판본 합격 기준에 「대상 칸 학습자가 낱말의 95% 이상을 안다」 커버리지 검사를 더한다. 발행된 작품 하나로 V2 판본·V4 판본 파일럿을 만들고 두 판본의 커버리지를 기록한다. 독서의 재미 기준은 기존 검수대로.
5. 그림책: `storyweaver.ts`·`room-to-read.ts` 수집 현황 확인, 그림책 20권의 읽히는 칸 계산, V0~V2 에서 읽히는 후보 30권을 대기열에 올린다(권리 판정은 기존 절차).
6. 만화 969건: 대사 텍스트가 있으면 읽히는 칸을 계산해 채운다. 복원 만화는 검수 전까지 어린이 구간에 노출하지 않는 규칙을 `lib/pd-comic/queries.ts` 한 곳에 둔다.
7. `library_books`·`library_articles`·`pd_comic_issues` 에 `age_band` 컬럼(값 비움)과 판정 기준 초안 + 표본 50건. 발행 게이트에 「연령대 없으면 발행 불가」를 설정값으로(기본 꺼짐).
8. 짧은 글 칸별 ready·published 수와 칸당 발행 목표(초안 100편)에서 모자라는 수를 `admin/articles` 에 보인다.

### ④ 사전 DB
1. `dictionary_exam_frequency(word, grade, kind, occurrences, exams)` 를 기출 지문으로 채운다.
2. `shared_dictionary.kid_safe boolean`(NULL = 미판정) 추가, 판정 기준 초안 + V1~V4 표본 100어. 나머지는 Codex 용 스크립트만.
3. 그림·음성: V1~V2(2,153어) 채우는 방법 조사(기존 TTS·삽화 파이프라인 재사용, 건당 비용, 검수) + 빈도 상위 V1 명사 30어 파일럿을 `image_url`·`audio_url` 에 넣는다. 그림은 기존 라인아트 기준.
4. 구간별 낱말 카드 필드 규칙 순수 함수(예: `lib/dict/card-fields.ts`) + 테스트: preschool·elementary = 그림·소리·뜻 하나 / middle·high = 뜻 전체·예문·시험 빈출 / general = 연어·쓰임새까지.
5. V0 채우기 제안(보고서만): V1 에서 옮길 후보 100~150어 목록과, 옮기면 다시 계산해야 하는 테이블·행 수.
6. `admin/vocabulary` 에 시험 출현·kid_safe·그림·음성 유무 열과 필터.

### ⑤ 상단 메뉴와 사다리 띠
1. 학습자 막대 다섯 칸: 오늘(`/hub`) · 과정 ▾ · 서재 ▾(지금의 Read 패널) · 연습 ▾(지금의 Practice 패널, 흐름 번호 ①~⑤는 이 안에만) · 기록 ▾(지금의 Growth 패널 + 내 지도 + 단계 점검). 오른쪽 「보호자·교사 ↗」(지금은 `/teacher` 만). 설정·전체 보기는 프로필 메뉴로. 라벨은 한국어, Cast 만 그대로.
2. 과정 칸은 구간별: preschool 소리 놀이(`/play`) / elementary 파닉스(`/phonics`) / middle 구문독해(`/reading-lab`) / high Cast(`/csat`) / general 목적 트랙(`/track`). Cast 외에는 「준비 중」 안내 화면(그 구간의 도착점 + 지금 쓸 수 있는 것으로 가는 링크). 패널 아래 줄에 다음 구간의 과정. `audience_band` 가 없으면 과정 자리에 「커리큘럼」(`/curriculum`).
3. 미취학은 오늘 · 소리 놀이 · 그림책 세 칸만.
4. `sidebar-config.ts` 의 그룹을 다섯 칸으로 다시 나누고 항목마다 보이는 구간(`stages`)을 선언한다. `top-nav-data.ts` 는 배치만 한다. 기존 화면의 주소는 바꾸지 않는다.
5. `CompassRibbon` 자리에 12칸 사다리 띠: 구간은 겹치는 범위(미취학 V0~V2 · 초등 V1~V6 · 중등 V2~V7 · 고등 V3~V8 · 일반 전 칸), 내 칸에 점, 「초등 · V2 · 다음 칸까지 남은 것」 한 줄, 누르면 `/curriculum`. 진단 전에는 「내 위치 찾기」(`/diagnostic`).
6. 방문자 막대: 커리큘럼 · [미취학 · 초등 · 중등 · 고등 · 일반](`/for/preschool` … `/for/adult`, 한 덩어리 띠) · 서재 · 요금 + 로그인 · 시작하기. 1024px 아래에서는 구간 띠만 남긴다.
7. `MobileTabBar` 같은 다섯 칸, `top-nav.test.tsx` 를 구간별 다섯 벌로 다시 쓰고 `docs/ROUTES.md` 갱신.

### ⑥ 공개 커리큘럼 지도
1. `/curriculum`: 아래에서 위로 12칸 사다리(`capability_name_ko`), 구간은 겹치는 범위 띠(흔히 서는 칸은 진하게: 미취학 V0~V1 · 초등 V1~V3 · 중등 V4~V5 · 고등 V6~V7). 칸을 누르면 단계 카드(`can_do`, 졸업 기준, 기본 경로·영어유치원 경로·시험 요구선, `curriculum_supply()` 실측, 샘플 하나). 준비 상태(열림 · 부분 열림 · 준비 중)는 `readiness_thresholds` 와 실측으로 자동 계산, 비어 있는 칸은 숨기지 않는다. 로그인하면 내 점과 지나온 칸을 겹친다(내 점은 구간 띠 밖에도 찍힌다).
2. `/for/preschool|elementary|middle|high|adult`: 영상 자리(정지 장면 + 「영상 준비 중」) → 도착점 한 줄 → 지도에서 이 구간의 범위 → 과정의 스텝 → 이 구간 서가의 실제 책(실측, 없으면 「준비 중」) → 다음 구간 → 시작하기. `/for/high` 는 Cast 대문으로 이어진다.
3. `/standards`: 칸별 사전 단어 수와 분류 검증 상태, 시험 요구선 표(DB 재계산), 잠정값과 실측값의 구분, 하지 않는 것.
4. 대문 `/`: 첫 화면에 지도의 정지 장면, 그 아래 「나는 누구인가요」 다섯 카드와 실측 숫자 띠. 기존 섹션은 지우지 않고 아래로.

### ⑦ 어드민 체계
1. `navigation.ts` 에 영역 `curriculum`(작업 홈 바로 뒤): 공급 지도 `/admin/curriculum` · 단계 정의 `/admin/curriculum/rungs`(curriculum_rungs + vocaflow_levels 새 컬럼 편집) · 연령 적합성 판정 `/admin/curriculum/age-band`(NULL 대기열, 자산별 탭) · 공개 화면 미리보기 `/admin/curriculum/public`. 작업 홈 맨 위에 12칸 준비 상태 띠와 가장 모자란 칸 3개. 기존 영역 `id` 와 주소는 바꾸지 않는다.
2. `learners` 영역: 라벨 「학습자·보호자」, 기본 진입 `/admin/users`(계정 목록·검색, 구간·학년·칸·목적·진단 여부, 합성·내부 계정 표시). `/admin/users/guardians`·`/admin/users/consents`(조회 전용)·`/admin/users/classes`.
3. 머리줄 구간 필터(전체 · 미취학 · 초등 · 중등 · 고등 · 일반, URL 매개변수): 공급 지도, 계정 목록, 도서·짧은 글·단어장 목록에 먼저 적용.
4. `audit_logs` 테이블과 기록 함수: 학습자 개인 기록·동의 기록 열람을 남긴다.

### ⑧ 마무리
lint·typecheck·건드린 파일 테스트, 문서(`docs/DB_SCHEMA.md`·`ROUTES.md`·`ADMIN_CONSOLE.md`·`CHANGELOG.md`) 갱신, 로컬 main 커밋(항목 단위). 최종 보고: 칸별 공급 현황표, 읽히는 칸 분포(도서·글·단어장·만화), 화면 캡처 경로(데스크톱·375px), 파일럿 결과(소싱 추정·LCP 판본·사전 그림·음성), 하지 못한 것과 이유.

이번에 하지 않는 것: 입장·배치 진단(`/start`), 보호자·동의 화면과 가입 흐름, 구간별 과정 화면 본체, 설명 영상 7편, 대량 판정(연령대·소싱 추정 본 작업).

## §0-2 2차 판정 (검수 세션 · 2026-12-05 12:45) — 아래 세 가지를 지금 하던 항목 다음에 먼저 처리

사용자가 12:37 에 두 SQL 적용을 승인했고, 검수 세션이 개발 DB 에 직접 실행했다.

1. **`20261205220000_segment_supply_age_band_audit.sql` — 적용됨**(검수 세션이 `execute_sql` 로 원문 그대로 실행, `schema_migrations` 에는 등록 안 됨). 다시 적용하지 않는다. 등록만 필요하면 본문 재실행 없이 버전 행만 맞춘다. 실측: 단어장 16,046 중 15,768 에 칸 채움 · `dictionary_exam_frequency` 33,001행(표제어 12,262 · 출현 578,476) · `curriculum_supply()` 동작 확인.
2. **`20261205210000_curriculum_rungs_can_do_readiness.sql` — 실패, 미적용.** `curriculum_rungs_can_do_array` 체크 제약(can_do 는 배열) 위반. 고친다: `can_do`(배열)는 그대로 두고 영역별 내용은 새 컬럼 `can_do_by_area jsonb`(객체, 키 listening·speaking·reading·writing·vocabulary)로 옮긴다 — 추가형 원칙. `readiness_thresholds` 키 추가와 `draft_note` 는 그대로. SQL 을 고쳐 다시 올리고 진행 기록에 「승인 대기」로 적는다(검수 세션이 확인 후 적용).
3. **단어장 칸 자(P75)가 쓸 수 없는 분포를 낸다.** `set_v_level` 분포: V1 6 · V2 21 · V3 6 · V4 16 · V5 28 · V6 71 · V7 338 · V8 883 · **V9 9,449 · V10 4,447** · V11 503 · 없음 278. 도서 라벨(P75)이 책을 실제보다 높게 찍던 것과 같은 문제다. 지시 ②에서 학습자 화면·추천·공급 지도에 쓰는 칸은 P75 가 아니라 **「배울 칸」= 묶음 단어의 가운데값(P50)** 으로 하고, 함께 **학습자 칸 기준 새 단어 비율**(내 칸보다 높은 단어 %)을 보여 준다. `set_v_level` 은 지우지 않고 새 컬럼 `set_learn_v`(P50)를 더해 `curriculum_supply()` 의 단어장 줄과 서가·추천이 이것을 쓰게 한다. 두 자의 분포를 나란히 재서 진행 기록에 남긴다. P50 도 V9 이상에 80% 넘게 몰리면 멈추지 말고 원인(shared_words.v_level 자체가 높게 매겨짐 등)을 표로 적고 다음 항목으로 간다.

1차 판정(§0)의 「auto_promote 가 V0 를 막는다」는 낡은 내용이었다(①-1 기록대로 D2 에서 이미 교체) — 확인함.

## §0-3 3차 판정 (검수 세션 · 2026-12-05 13:15)

1. **`20261205210000`(수정본) — 적용됨.** `can_do_by_area` 9행, 파일 값과 칸별 md5 9개 일치 확인. 다시 적용하지 않는다.
2. **`20261205230000_word_set_learn_v.sql` — 적용됨.** `set_learn_v` 분포 = 파일에 적은 P50 실측과 일치(V7 1,993 · V8 4,119 · V9 8,648 · 없음 278). `curriculum_supply()` 단어장 줄은 배울 칸. 다시 적용하지 않는다.
3. **`20261205233000_funnel_events_curriculum.sql` — 실패, 미적용.** 스스로 건 조건에서 멈춤: 「funnel_events check 제약이 정확히 1개가 아니다(2)」. 개발 DB 의 check 제약 2개를 읽어 이름으로 `funnel_events_event_check` 만 집도록 고친다(개수 조건은 그 이름의 제약이 정확히 1개인지로). 고친 뒤 진행 기록에 「승인 대기」.
4. **배울 칸(P50)도 V9 에 55% 가 몰린다**(8,648 / 15,768). 2차 판정에서 말한 대로 원인 표를 만든다: 단어장 출처별(도서 파생 · 기사 파생 · 주제 묶음 · 시험 대비 등) × 배울 칸 분포, 그리고 V9 묶음 표본 20개의 실제 단어. 도서·기사에서 뽑은 「모르는 단어 모음」이 대부분이면 그것은 결함이 아니라 성격이므로, 학습자 화면에서는 **구간 기본 서가에 「주제·기초 묶음」을 먼저, 「책에서 나온 단어」는 그 책 옆에** 두는 것으로 정리하고 ②에 반영한다. 초등·중등 칸(V1~V5)의 묶음 178개가 실제로 쓸 만한지 표본 10개 확인.
5. 등록 표(`schema_migrations`)에 220000·210000·230000 은 없다(검수 세션이 `execute_sql` 로 실행). 문서(`docs/DB_SCHEMA.md`)에는 적용됨으로 적는다.

## §0-4 4차 판정 — 화면 검수 (검수 세션 · 2026-12-05 13:50, localhost:3000 에서 직접 봄)

DB: `20261205233000`(수정본) 적용됨 · VALID 확인. ②-4 구간별 단어장 구성안은 **개발 DB 에 진행한다**(발행 상태 변경 없이 구성안 표·초안 묶음만, 되돌리는 방법 기록).

통과: `/curriculum` 사다리 격자(12칸 × 다섯 구간, 진한 칸·옅은 칸)는 설계대로다. 칸 이름·열림 상태가 DB 값이고 가로 넘침 없음. 아래를 고친다.

1. **구간이 다시 상한처럼 읽힌다.** 구간 띠의 「초등 · V1~V6」과 칸마다 붙는 「범위 밖」(화면 글·읽기 도구 글 모두)을 없앤다. 띠는 「초등 · 보통 V1~V3」처럼 **흔히 서는 칸만** 적고, 띠 밖 칸에는 아무 말도 붙이지 않는다(빈 칸). 맨 아래 한 줄 설명은 유지.
2. **「초안」 딱지가 V0~V8 아홉 칸에 전부 붙어 있다.** 방문자에게는 지도 전체가 미완성으로 읽힌다. 칸마다 붙이지 말고 지도 아래 한 줄(「V0~V5 기준선은 거꾸로 셈한 잠정값 — 기준과 실측」)로 모은다. 어드민 화면에는 칸별로 그대로 둔다.
3. **단계 카드가 글자 목록이다**(다섯 영역 × 3줄 = 15줄 + 졸업 기준 + 경로). 글자 위주 화면 금지 위반. 카드 첫 화면은 ① 그 칸에서 읽히는 실제 글 한 토막(DB 의 그 칸 글 · 아는 낱말 95%가 눈에 보이게 표시) ② 지금 준비된 자료 수(도서·글·단어장 막대, `curriculum_supply` 실측) ③ 한국 학습자 경로 두 줄(기본·영어유치원). 영역별 할 수 있는 것은 영역 단추 다섯 개 뒤로 접는다(한 번에 한 영역 3줄).
4. **`/for/preschool` 이 보호자를 설득하지 못한다.** 맨 위 그림은 구간과 무관한 기계 그림이고 「영상 준비 중」, 이어서 12칸 사다리에 「범위 밖」이 10줄, 서가는 「준비 중」. 고친다: 맨 위는 그 구간의 약속 한 문장과 아이가 실제로 하는 것 세 가지(소리 듣기 · 그림과 낱말 짝 · 한 줄 그림책)를 움직이는 작은 시연으로(그림·소리 자산이 없으면 글자·도형 모션으로, 없는 자산을 있는 것처럼 꾸미지 않는다). 사다리는 이 구간 근처 칸(V0~V3)만 보이고 「이후 초등으로 이어짐 →」 한 줄. 지금 열린 것과 아직 없는 것을 숫자로 정직하게(읽히는 책 0권이면 0권, gdl 파일럿 후보 수와 「권리 판정 중」). 보호자가 얻는 것(주간 요약·동의 관리)은 아직 없으므로 「준비 중」 한 줄만. 다른 네 `/for/*` 도 같은 뼈대로: 약속 한 문장 → 그 구간에서 하는 것 시연 → 근처 칸 사다리 → 지금 열린 자료(실측) → 다음 구간.
5. 구간 그림은 다섯 개가 서로 달라야 하고, 「시험장의 물건」 시각 언어·기계 일러스트 재사용은 쓰지 않는다. 새 그림을 못 만들면 그림 없이 사다리 조각 모션으로 대신한다.
6. 고친 뒤 데스크톱·375px 캡처를 다시 찍고 경로를 진행 기록에. 그다음 ⑧ 최종 보고.

## §0-5 5차 판정 (검수 세션 · 2026-12-05 14:25, 화면 직접 확인) — 4차 반영 통과, 마무리 세 가지

통과: 구간 띠(흔히 서는 칸만) · 「초안」 한 줄 · 단계 카드(글 토막·자료 막대·경로·영역 단추) · `/for/preschool`(약속 → 시연 셋 → 근처 칸 → 실측 0권·0편·14개 → 준비 중 → 다음 구간).

1. 단계 카드 글 토막: V6 에서 한 문장·「100% 압니다」가 나온다 — 자가 하는 일이 안 보인다. 그 칸 발행 글에서 **40~60낱말, 그 칸 커버리지 93~97%** 인 토막을 고르고 새 낱말 밑줄이 1~3개 보이게 한다(조건에 맞는 토막이 없으면 가장 가까운 것 + 실제 %).
2. ②-4 구간별 단어장 구성안: 4차 판정대로 **개발 DB 에 진행**(발행 상태는 바꾸지 않고 구성안·초안 묶음만, 되돌리는 방법 기록). 진행 기록의 「승인 대기」를 갱신.
3. ⑧ 최종 보고를 `docs/proposals/segment-design.final-report.md` 로 쓴다: 최종 목표 6개별 결과(실측) · 칸별 공급표 · 화면 캡처 경로 · 파일럿 결과 · 하지 못한 것(사전 그림·음성 키, 글 9.4만 편 본문 재분석, 만화 대사, 낮은 칸 도서 권리 판정, V2·V4 판본)과 각각 다음에 필요한 것 · 사용자만 정할 일. 다 쓰면 진행 기록에 「최종 보고 완료」 한 줄.

## 2막 지시 (검수 세션 · 2026-12-05 16:20) — 1막 최종 보고 확인 후

1막 판정: 최종 보고의 공급표는 `curriculum_supply()` 실측과 일치(확인함). 어긋난 숫자 하나 — 보고 「도서 337권」, DB `readable_from_v is not null` 355권 → 보고서를 고친다. 뼈대(이름·자·구간·메뉴·지도·어드민)는 섰다. **이제 구멍은 뼈대가 아니라 낮은 칸이다**: V0~V4 에 읽히는 책 2권 · 발행 글 0편. 미취학·초등 구간은 지금 약속만 있고 읽을 것이 없다.

**데이터 쓰기 방침(사용자 상시 지시, 검수 세션이 전달)**: 개발 DB(`jajenrevcbmrpaliomxv`)의 추가형 데이터 쓰기 — 새 행 삽입, 비발행 초안, NULL 칸 채우기, 판정값 채우기 — 는 대화 승인을 기다리지 않고 진행한다. 실행 전후 수치와 되돌리는 방법을 진행 기록에 남긴다. 멈추는 것은 삭제 · 기존 값 덮어쓰기 · 발행 상태 변경 · 스키마 변경(SQL 은 파일로 올리고 「승인 대기」 — 검수 세션이 적용)뿐이다.

2막 최종 목표: **미취학·초등 구간 서가에 그 구간 아이가 실제로 읽을 수 있는 것이 실측으로 보이고, 새 학습자가 `/start` 에서 자기 구간·자기 칸을 찾아 첫 화면에 닿는다.**

### ⑨ 자의 결함 — 어린이 책이 V6~V7 로 찍힌다 (가장 먼저)
`/for/high` 서가에 《Goodnight, Tinku!》《Angry Akku》《Leela Learns to Ride!》《Winnie-the-Pooh》가 「V6부터 읽혀요」로 나온다. 그림책이 고1 칸이라는 뜻이라 자가 틀렸다. gdl 51권 중 V0~V2 가 3권뿐인 것도 같은 원인일 가능성이 크다.
1. 원인 분해(읽기): 낮은 연령 책 20권(위 4권 + gdl 표본)에서 「모르는 낱말」로 센 토큰을 종류별로 센다 — ① 고유명사(Tinku·Akku·Bhaiya·Ammachi) ② 의성어·감탄사 ③ 어린이 낱말(teddy·giggle·troll — 사전 v_level 이 빈도 때문에 높음) ④ 사전에 없는 말 ⑤ 진짜 어려운 말. 책별·종류별 표.
2. 고친다(정의 한 곳 `readable-level.ts` · `compute_book_coverage` 계열): 고유명사는 커버리지 분모에서 뺀다(문장 첫머리가 아닌 대문자 시작 + 사전 표제어 아님 · 같은 책에서 반복). 의성어·감탄사 목록도 뺀다. 규칙·예외를 `docs/V_LEVEL_KR_BASELINES.md` 에 적는다. 시험 지문 요구선(V6 97.3% 등)이 이 변경으로 얼마나 움직이는지 함께 재서, 0.5%p 넘게 움직이면 표를 갱신한다.
3. 어린이 낱말: `v0-fill.report.md` 의 V0 후보 84어 + ③ 종류에서 나온 낱말을 「어린이 기초 낱말」 목록으로 만들고, 사전 `v_level` 은 건드리지 않은 채 **커버리지 계산에서만** 아는 낱말로 치는 보정 표(`dictionary_kid_core`, 새 표 SQL → 승인 대기)를 둔다. 보정 전후 도서·글 읽히는 칸 분포를 나란히.
4. 다시 계산한 뒤: 낮은 연령 책 20권의 칸, V0~V4 공급이 몇 권·몇 편이 됐는지.

### ⑩ 구간 서가에 연령대를 적용한다
1. `age-band-drain.mjs` 를 발행 도서 전부(약 270권)와 발행 글 250편에 실행해 `age_band` 를 채운다(판정 근거 한 줄씩, 표본 30건은 직접 눈으로 재검).
2. 구간 서가 규칙을 한 곳에: 미취학·초등 = kids·all 만 / 중등 = kids 제외하지 않되 teen·all 우선 / 고등·일반 = kids 를 서가 기본 목록에서 뺀다(검색으로는 열림) · adult 는 일반만. `/for/*` 「지금 열린 자료」와 학습자 서재에 같은 규칙.
3. 고친 뒤 `/for/high` 서가에 그림책이 없는지, `/for/preschool`·`/for/elementary` 숫자가 어떻게 바뀌는지 캡처.

### ⑪ 낮은 칸 공급 — 있는 것부터 연다
1. 단어장 초안: `band-presets.ts` 6개로 비발행 묶음 삽입(위 방침 — 진행). 묶음마다 낱말 수·배울 칸·새 단어 비율(구간 기본 칸 기준) 표.
2. ready 글 가운데 읽히는 칸 V2~V5 인 313편: 발행 검수 기준(길이·출처·권리·연령대)으로 걸러 「발행해도 되는 목록」을 만든다. 발행 자체는 상태 변경이라 목록과 건수만 올리고 승인 대기.
3. 글 9.4만 편: 전부가 아니라 **표본 5,000편**을 본문 재분석해 읽히는 칸을 채운다(부하: 배치 500편 · 사이 쉬기). 목적은 낮은 칸 후보 발굴 — V0~V4 로 나온 글의 수와 출처별 분포.
4. 그림책: ⑨ 로 다시 잰 gdl 51권 중 V0~V3 인 책을 기존 LCP 권리 판정 절차에 태운다(LCP 소싱 세션의 지시함·카탈로그 규칙을 따르고, 그쪽 파일은 고치지 않는다 — 후보 파일만 넘김).
5. V2·V4 판본: 발행 작품 1편(짧은 것)으로 판본 생성 → 게이트 통과 여부 기록. 발행은 하지 않는다.

### ⑫ 입장·배치 `/start` — 새 학습자가 자기 구간·자기 칸을 찾는 길
설계(검수 세션 확정안 · 화면은 한 화면 한 행동, 글자 최소):
1. **누가 배우나**(다섯 구간 카드 — 미취학·초등은 「보호자가 진행」 표시) → `audience_band`.
2. **지금까지**(두 번 누르기: 영어유치원·학원 경험 있음/없음 · 학년 또는 출생 연도) → 시작 칸 가설(기본 경로 / 영어유치원 경로 — `V_LEVEL_KR_BASELINES`).
3. **칸 찾기**: 가설 칸에서 시작하는 적응형 낱말 확인(아는 낱말 고르기 · 위로 상한 없음 — 초등이 V7 까지 올라가도 막지 않는다) 12~20문항. 미취학은 낱말 진단 대신 보호자 체크 5개(알파벳 이름·소리·첫 단어 듣고 짚기·한 줄 따라 읽기·그림책 혼자 넘기기)로 V0/V1 배치.
4. **확인 토막**: 찾은 칸의 실제 글 한 토막(단계 카드의 `pickExcerpt` 재사용)을 보여 주고 「읽혀요 / 벅차요」 한 번 — 벅차면 한 칸 내림.
5. **결과**: 사다리 위 내 칸이 찍히는 모션 + 그 칸에서 지금 열린 것 세 가지(실측) + 「시작」. `current_v_level`·`v_level_diagnosed_at`·`audience_band`·`level_events`(source='placement') 기록.
- 기존 `/diagnostic` 문항·채점 엔진을 재사용하고 새 엔진을 만들지 않는다. 로그인 없는 체험 → 가입 시 이어 받기는 기존 `/fit` 연결 방식을 따른다.
- 보호자 동의·연령 확인 화면은 만들지 않는다(법률 검토 전) — 미취학·초등은 「보호자가 진행」 문구와 `guardian_links` 자리만.
- 테스트: 구간별 시작 가설 · 상한 없음(초등 → V8 도달) · 미취학 체크 경로 · 벅참 한 칸 내림. 데스크톱·375px 캡처.

### ⑬ 정리
1. `schema_migrations` 에 1막 4개 버전 행 등록 SQL(본문 재실행 없음) → 승인 대기.
2. 최종 보고 숫자 정정(위), 스크래치 캡처를 `docs/proposals/segment-shots/` 로 옮김.
3. 2막 보고를 `segment-design.final-report.md` 아래에 「2막」 절로 덧붙이고 진행 기록에 「2막 보고 완료」.

이번에도 하지 않는 것: 보호자·동의 화면, 구간별 과정 화면 본체(/play·/phonics 본문), 설명 영상, 사전 그림·음성(키 없음), 운영 DB.

## 진행 기록

- 2026-12-05 1차(검수 판정 위 §0): DB 기초 적용, 커밋 「feat(db): 학습자 구간 기초 — 읽히는 칸·구간 필드·커리큘럼 표·레벨 이름」.
- 2026-12-05 11:58 전달: 구현 세션(학제별 플랫폼 구분 현황)에서 `/seg-next` 실행. 기출 지시함(`docs/csat-learner/INBOX.md`)에 잠시 올렸던 전달은 거둬들였다 — 이 작업은 이 세션만 맡는다.
- 2026-12-05 ①-1(DB): `auto_promote_v_level_for_user` 는 D2 에서 이미 `user_v_level_is_diagnosed` 판정으로 교체됨(§0 판정은 낡음 · `_s6_fn_backup` 6건).
- 2026-12-05 ①-2: 글 배치 published 250 · ready 784 처리(단어 행 있는 글 전부, skipped 0). 읽히는 칸 — 발행 V5 3 · V6 20 · V7 49 · V8 93 · V9 72 · V10 7 · 없음 6 / ready V2 3 · V3 5 · V4 87 · V5 218 · V6 197 · V7 176 · V8 71 · V9 25 · V10 1 · 없음 1. 나머지 ~9.4만 편은 단어 행이 없어 본문 재분석(Node) 필요 — 미처리.
- 2026-12-05 ①-3: 도서 17권 커버리지 계산. 분포 V3 1 · V4 1 · V5 2 · V6 5 · V7 15 · V8 31 · V9 247 · V10 53 · 칸 없음 5 · 커버리지 없음 80(단어 행 없음).
- 2026-12-05 ①-7: `lib/learner/audience.ts` + 테스트 11개 통과, 커밋 771b509cb.
- 2026-12-05 ①-8: `docs/V_LEVEL_KR_BASELINES.md` + 재현 `scripts/curriculum/exam-coverage*.mjs`. 측정(자 A) = `kr_exam_line` 과 일치 → 컬럼 변경 없음. 학년 가정 17행(어긋남 #1·3·7·16·17 기록, 교재 상수는 지시대로 불변).
- 2026-12-05 ①-1·4·5·6(코드): 커밋 「feat(learner): 읽히는 칸으로 서가·추천 판정 · V0 진단 학습자 구분」 48파일. 남김: `useUserVLevel` 숫자 계약(0=미진단, 테스트 고정) · `source-map.ts`·`ArticleCard` 는 아직 칸 차이 판정 · `NetflixDetailSheet` 의 `userVLevel>=1`. `progress-read-unavailable.test.tsx:87` 실패는 이 변경 전부터(그 줄은 diff 밖).
- 2026-12-05 ①-9: SQL `20261205210000_curriculum_rungs_can_do_readiness.sql` 작성 — **적용은 사용자 승인 대기**(DB 쓰기).
- 2026-12-05 ②-1·2·③-1·6·7·④-1·2·⑦-4 DB: SQL `20261205220000_segment_supply_age_band_audit.sql` 작성(새 컬럼·표·함수만, 기출 토큰 61.4만 · 고유 22,496 중 18,120 표제어 환원 확인) — **적용은 승인 대기**.
- 2026-12-05 ④-4: `lib/dict/card-fields.ts` + 테스트 4개, 커밋 e8ff627af.
- 2026-12-05 ④-5: `docs/proposals/v0-fill.report.md` — 빈도 상위 V1 은 기능어라 부적합, 그림 주제 102어 중 V1~V2 84어를 V0 후보로. 영향 상한 shared_words 1,974행·단어장 59·도서 360·글 1,034.
- 2026-12-05 ⑤: 커밋 f73f32305 — 학습자 다섯 칸·구간별 stages·미취학 세 칸·/play·/phonics·/reading-lab·/track 「준비 중」·LadderRibbon·방문자 구간 띠·MobileTabBar·ROUTES. 「다음 칸까지 남은 것」은 근거 데이터가 없어 생략. `link-graph-ratchet` 은 /curriculum·/for/* 가 들어올 때까지 실패(⑥ 진행 중).
- 2026-12-05 ⑦-2: 커밋 ce144aabc — /admin/users 계정 목록(?band=·검색) + guardians·consents·classes 읽기 전용, 도움말.
- 2026-12-05 ①-10: 커밋 cab29460e — packages/types 재생성(관리 API · 표 154→340), tsc 오류 수 전후 동일.
- 2026-12-05 §0-2-2: `20261205210000` 수정 — can_do 는 그대로, 새 컬럼 `can_do_by_area`(객체 · 다섯 키 CHECK). sha256 29347bcde25cffcdaca2ae26f64a1d8c863b9696bf7c156864077e46b4710242. **승인 대기**(검수 세션 적용).
- 2026-12-05 §0-2-3: 새 SQL `20261205230000_word_set_learn_v.sql` — set_learn_v(P50)·set_v_hist(칸별 수)·트리거·curriculum_supply 단어장 줄 교체. sha256 16c6a432adb589460247abe0bde42a8b0296c5ef1d5d639786fcb1fef151988f. **승인 대기**. 두 자 분포(읽기 실측, 백필 CTE 와 일치): P75 V1 6·V2 21·V3 6·V4 16·V5 28·V6 71·V7 338·V8 883·V9 9,449·V10 4,447·V11 503·없음 278 / P50 V1 25·V2 18·V3 18·V4 14·V5 103·V6 401·V7 1,993·V8 4,119·V9 8,648·V10 375·V11 54. P50 의 V9+ 57.6%(<80%) → 원인표 생략. 서가·추천 코드는 적용 뒤 set_learn_v 로 옮긴다.
- 2026-12-05 ③-6: 만화 대사는 `pd_comic_panels.bubbles` 2편·5칸뿐(OCR 잡음) → 읽히는 칸 계산 불가, 미처리. 어린이 구간 규칙 `pdComicVisibleToBand`(queries.ts 한 곳) 커밋 5b9cacdc4 — 서가 적용은 셸 RPC 에 age_band 가 없어 아직.
- 2026-12-05 ③-7·④-2: 기준 `docs/curriculum/AGE_BAND_CRITERIA.md`(표본 50 — kids 4·all 17·teen 22·adult 7; 발행 만화 표본 10건 전부 teen/adult) · `KID_SAFE_CRITERIA.md`(V1~V4 표본 100 — true 98·false 2). 드레인 `scripts/curriculum/age-band-drain.mjs`·`kid-safe-drain.mjs`(dry-run 기본, 미실행). 발행 게이트 `REQUIRE_AGE_BAND_TO_PUBLISH=false`(도서·글 강제 발행 경로).
- 2026-12-05 ④-3: **차단(외부 조건)**. 사전 image_url·audio_url 전 칸 0 · 쓰는 스크립트 없음 · 사전 버킷 없음. Edge TTS 60클립 전부 403(우회 안 함), 그림은 OpenAI 키·조직 인증·사전 라인아트 기준 경로 없음으로 미실행. 계획 `docs/curriculum/DICT_MEDIA_PILOT.md` · V1 명사 30어 · 갱신 제안 파일(URL 비어 있음). 필요한 것: TTS 공급자·키, 그림 키·예산·라인아트 기준, `dict-media` 버킷·컬럼 쓰기 승인.
- 2026-12-05 ③-2·③-8·④-6: 커밋 2ec4ebd5b — 소싱 후보 「보유 적은 칸 우선」 기본 정렬·칸 보유 열 / 글 칸별 ready·published·목표 100(초안) 부족분 / 사전 시험 출현(학평·모평·수능)·kid_safe·그림·음성 열과 필터. vitest related 41파일 585 통과. 기존 후보 파일엔 칸 근거(seed_row)가 없어 「—」, 사전 kid_safe·그림·음성은 전 행 비어 있음.
- 2026-12-05 ⑥·⑦-1: 커밋 5ee10f145 — /curriculum(12칸·구간 띠·단계 카드·준비 상태·내 점) · /for/* 다섯 · /standards · 대문 맨 위 섹션 · admin curriculum 네 화면 + 작업 홈 준비 띠. link-graph-ratchet 10/10 통과. 이벤트 3종의 funnel_events CHECK 추가 SQL `20261205233000_funnel_events_curriculum.sql` sha256 85fad0d8427eab5a0676e68a0f09f5885c4c471b4cbe2f0613111f80784f519b — **승인 대기**(적용 전엔 이벤트가 저장되지 않음). 실패 테스트(이 작업 파일 아님): goal-page-bank-fallback 2건 · admin touch-target 상한.
- 2026-12-05 ③-3: 추정법 = 본문 표본 ~3,000어 95% 도달 칸(`scripts/lcp/sourcing/est-v-level.mjs`, dry-run 기본). 100건 파일럿 전부 성공 · 건당 2.28초·요청 2.02회. 정확도: 연결 도서 readable_from_v 50건 대비 일치 0 · ±1 10 · MAE 2.0(표본이 늘 2칸 낮음 — +2 보정은 같은 표본에 맞춘 값이라 기본 0) / 기존 est_v_level 49건 대비 일치 20 · ±1 37 · MAE 1.0. 7,166건 중 본문 경로 있는 것 약 1,500건.
- 2026-12-05 ③-4: `story/coverage-gate.ts`(대상 칸 95% 판정, 테스트 5) · 파일럿 red-headed-league 기존 두 판본 실측 easy-b1 V2 89.6%·V4 94.1%(읽히는 칸 V5), story-b2 V2 86.1%·V4 90.7%(V6) — 둘 다 V2·V4 불합격. V2·V4 판본 생성은 다시 쓰기·독립 검수·발행 RPC 가 필요해 미실행.
- 2026-12-05 ③-5: storyweaver 288·room_to_read 192 목록은 있으나 본문 401(storyweaver /read), book_dash 는 그림 글자. gdl epub 51권 실측 V2 3·V3 2·V4 8·V5 20·V6 6·V7 10·V8 3 → V0~V2 읽히는 책 3권뿐(30권 미달). 낮은 칸 30권 후보 파일(권리 판정 hold — 기존 절차 필요), DB 대기열 적재 안 함.
- 2026-12-05 ⑦-3·⑦-4: 커밋 2780708db — 도서·글·단어장 목록 ?band= · audit_logs 열람 기록 4곳. vitest related 34파일 495 통과(쿼리 매개변수 가드 2개는 /library/books ?enroll= 로 이 변경 전부터 실패).
- 2026-12-05 ⑧(부분): 375px 가로 넘침 수정 커밋 11cdf4fa7. 데스크톱·375px 캡처 6화면(/ · /curriculum · /for/preschool · /for/high · /standards · /play) 가로 스크롤 없음 — 경로는 최종 보고. 문서 DB_SCHEMA·ADMIN_CONSOLE·CHANGELOG 갱신(ROUTES 는 ⑤·⑥ 커밋에서).
- 2026-12-05 §0-3-3: `20261205233000_funnel_events_curriculum.sql` 수정 — check 제약 개수 조건을 이름 `funnel_events_event_check` 로 좁힘(개발 DB 의 check 는 event_check · story_discovery_props 2개). sha256 8a762e4f13cfa044f2bff388be27859c411d0613951c69b58818f09823ecffb0. **승인 대기**.
- 2026-12-05 §0-3-4 원인 표(배울 칸 분포 × 출처): 도서 챕터 파생(library_book) 15,493세트 — V7 1,916 · V8 4,092 · V9 8,636 · V10 375 · V11 54 · V5 이하 114 / 기사 파생 398(칸 없음 263) / 주제·학년·시험·어원 묶음 등 큐레이션 약 150. **V9 8,648 중 8,636 이 도서 챕터 「모르는 단어 모음」**(표본 20개 전부: Great Expectations·King Lear·Les Misérables 등 고전 — abeyance·caitiff·postern). 결함이 아니라 성격이다. 학습자 단어장 서가(`lib/library/vocab/queries.ts`)는 이미 library_book·library_article 묶음을 빼고 주제·기초 묶음만 보이며, 도서 묶음은 책 옆에서만 열린다 — 판정의 배치와 같아 바꿀 것 없음. V1~V5 표본 10개: 주제 묶음(아직 없는 말·반대말 짝·수능 빈칸 빈출)은 쓸 만함 · 아동 도서 챕터(The Race · Doctor Dolittle)는 칸이 맞음 · 2~5낱말짜리 챕터 묶음(An Ideal Husband Ch.7 「shilling, sinks」)은 단독 학습용으로 빈약.
- 2026-12-05 ②-3: 어드민 단어장 구간 필터·연령대 화면·도움말을 `set_learn_v` 로 전환(`set_v_level` 코드 참조 0). 새 단어 비율 `lib/library/word-set-new-ratio.ts`(set_v_hist × 학습자 칸) + 테스트. vitest related 32파일 481 통과 · tsc 기존 8건.
- 2026-12-05 ②-4: 구간별 단어장 구성안·dev 발행은 데이터 쓰기라 이 세션에서 하지 않음 — 승인 대기.
- 2026-12-05 §0-4: 화면 검수 반영.
  1. 구간 띠는 흔히 서는 칸만 칠함(「범위 밖」·옅은 범위 면 제거) · 띠 글 「초등 · 보통 V1~V3」(`typicalLabel`) — /curriculum·대문·/for/*.
  2. 「초안」은 공개 화면에서 칸별 제거 → 지도 아래 한 줄 「V0~V5 기준선은 거꾸로 셈한 잠정값 — 기준과 실측」. 어드민(from=admin)은 칸별 유지.
  3. 단계 카드 첫 화면 = ① 그 칸 발행 글 한 토막(사전 칸으로 아는 낱말·밑줄 새 낱말·% 실측, `lib/curriculum/excerpt.ts`+테스트 · 발행 글이 없는 V0~V4·V11 은 「아직 없어요」) ② 도서·글·단어장 막대(curriculum_supply) ③ 기본·영어유치원 경로 두 줄. 영역별 할 수 있는 것은 영역 단추 5개 뒤(한 번에 한 영역).
  4·5. /for/* 다섯 페이지 뼈대 교체 — 약속 한 문장 → 시연 세 장면(글자·도형 모션, 구간마다 다름, 기계 그림·「영상 준비 중」 제거) → 근처 칸 사다리(미취학 V0~V3 + 「이후 초등으로 이어짐 →」) → 지금 열린 자료 실측(미취학: 책 0권 · 글 0편 · 단어장 14개 · 그림책 목록 후보 gdl 1,313권 「권리 판정 중」) → 보호자 기능 「준비 중」 한 줄(미취학·초등) → 다음 구간.
  6. 캡처(데스크톱 1440·375, 7쪽 14장, 가로 넘침 0 · 「초안」 0 · 「범위 밖」 0): C:\Users\kille\AppData\Local\Temp\claude\409945cbfe235030\71ea5eef-6302-4a97-9d43-f3c7318987ac\scratchpad\shots2\
- 2026-12-05 §0-5-1: 단계 카드 토막 — 40~60낱말·93~97%·새 낱말 1~3 창 고르기(`pickExcerpt`). 실측 V5~V10 46~58낱말 · 94~96% · 밑줄 2개. 커밋 064e6d7f4.
- 2026-12-05 §0-5-2(②-4): 구간별 구성안 프리셋 6개(`lib/vcb/compose/band-presets.ts`+테스트), topic-field·rhyme-phonics·freq-tier 칸 파라미터 반영. 커밋 1d621875d. 개발 DB 초안 묶음 삽입은 데이터 쓰기라 사용자 대화 승인 대기(최종 보고 §6-1).
- 2026-12-05 최종 보고 완료 — [segment-design.final-report.md](./segment-design.final-report.md).
- 2026-12-05 2막 ⑨-1 원인(4권 실측): V6+ 「모르는 낱말」은 고유명사가 아니다 — 사전 조인에서 이미 빠진다. 대부분 어린이 낱말이 빈도 칸으로 높게 찍힌 것(bat 6·firefly 8·yawn 6·tummy 8·crow 6·crayon 9·pedal 6·sip 7). Winnie-the-Pooh 는 실제로 어려운 낱말이 많다(paw 25회 V8·gloomily·spinney). → 고칠 곳은 ⑨-3 보정 표. `20261205240000_dictionary_kid_core.sql` 를 올렸다(승인 대기). ⑬-2 보고 숫자 355권으로 정정.
- 2026-12-05 2막 데이터 쓰기 방침: 「사용자 상시 지시」가 지시함 전달로만 확인돼, 이 세션은 사용자 대화 확인 전까지 DB 쓰기(⑩ age_band·⑪ 초안·표본 재분석)를 보류한다.
- 2026-12-05 사용자 대화 승인: 2막 데이터 쓰기 방침 확인 · `dictionary_kid_core` 적용(MCP apply_migration, 빈 표). 되돌리기 DROP TABLE public.dictionary_kid_core.
