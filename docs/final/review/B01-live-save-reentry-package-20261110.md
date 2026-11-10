# B01 실제 저장·재조회 수용 패키지 — J02·J03·J04·J06 (2026-11-10)

> **상태: 승인 요청 준비 · 미실행.** 실제 로그인·DB 쓰기는 사용자가 여정별로 승인하기 전에는 실행하지 않는다.
> 쓰기 대상·FK·기준 행 수는 2026-11-10 읽기 전용 SELECT 와 main `9b35e4490` 소스에서 추출했다. 코드 완료(CODE_DONE)와 실환경 검증(LIVE_VERIFIED)은 분리한다.

## 0. 공통 — 환경·계정·절차·판정

| 항목 | 값 |
|---|---|
| 코드 | 로컬 main `9b35e4490` (`D:/workspace/Vocaflow-main-serving`) |
| 앱 | `pnpm --filter web dev` → `http://localhost:3000` (현재 미기동 · 실행 승인 뒤 기동) |
| DB | Supabase dev `jajenrevcbmrpaliomxv` (RLS 적용 · service_role 미사용 · 가짜 JWT 미사용) |
| 로그인 | 실제 `/login` 화면(AI-Control `bin/qa-login.mjs` → storageState) 또는 Playwright isolated 하네스. 자격은 `bin/qa-withenv.mjs --dotenv` 로 프로세스에만 주입, 값 미출력 |
| 계정 | 합성 개발 학습자 A `4820844c…`(user·active) · B `8ab0fef0…`(user·active) — dev-mode `development_account_configurations` 의 `VFC_STORY_DEV_LEARNER_A/B`. 새 계정 생성 없음 |
| 기준 행 수(2026-11-10) | A: texts 3 · vocabularies 56 · learning_records 4 · dictation_sessions 0 · dictation_attempts 0 · echo_match_sessions 0 · echo_match_attempts 0 / B: texts 0 · vocabularies 1 · 나머지 0 |
| 자료 | 이미 발행된 기존 자료만(도서 1권 · 기사 1편 · 받아쓰기 자료 1 · EchoMatch 텍스트 1). 새 콘텐츠 등록·발행 없음 |

**절차(여정마다 동일)**: ① 실행 전 계정별 행 수 SELECT(기준선) → ② 학습자 A 로 로그인해 여정 1회 수행(화면 증거) → ③ 새로고침·재로그인 뒤 재조회·재진입 확인(화면 증거) → ④ SELECT 로 행 증가·값 일치 확인 → ⑤ 학습자 B 로 같은 자료를 열어 A 의 기록이 보이지 않음(계정 경계) → ⑥ 결과를 `.vfc-runs/b01-<journey>-<date>/` 에 before/after counts·화면·SQL 결과로 보존.

**판정**: PASS = 쓰기 행이 예상 범위 안에서 증가하고, 재조회 값이 화면과 일치하며, 재진입이 같은 지점으로 복귀하고, B 에게 A 의 행이 0건. FAIL = 어느 하나라도 불일치(결함이면 재현·수정·테스트·main 통합 뒤 재실행은 별도 승인). SKIP/미실행 = 통과가 아님.

**데이터 정리·복구**: 합성 계정의 학습 기록은 **증거로 보존**이 기본(삭제 없음). 정리가 필요하면 별도 명시 승인 뒤 계정·실행 시각 범위로만 삭제하며, FK 가 모두 `ON DELETE CASCADE` 이므로 부모(세션·텍스트) 삭제가 자식(시도·기록)을 함께 지운다 — 순서: attempts → sessions, learning_records → vocabularies, reading_sessions → texts. 기존 기준선 행(A 의 texts 3·vocabularies 56 등)은 건드리지 않는다.

## J02 LCP·R0 — 읽기 → 완료 → 저장 → 재진입·이어 읽기

| 단계 | 화면 | 쓰기(코드 경로) | 최대 행 |
|---|---|---|---|
| 도서 열기·장 읽기 | `/library/books/[id]` → `/text/[id]` | `reading_sessions` insert(`lib/library`) | +1/장 |
| 단어 추출(선택) | ExtractionPanel | `vocabularies` upsert(adaptive-extract) · `texts.status`→extracted | +≤20 |
| 장 완료 | 「이 장 완료」(complete-chapter) | `texts` update(status completed · progress 100) | 1장 update |
| 재진입 | 내 라이브러리 「이어 학습」 · 도서 CTA | 읽기만(resume-queries · reading-lifecycle) | 0 |

확인: ③ 새로고침 뒤 책장·헤더 진척률·「이어서 학습」 대상이 같은 장을 가리키고 `texts.status='completed'`·`progress=100` 이 SELECT 와 일치(T-0192 B01 「completed/100 저장·재조회」). 16차 보완으로 헤더·책장·이어 읽기가 같은 완료 정의를 쓰므로 세 값이 일치해야 한다. 최대 쓰기: reading_sessions +2 · texts update 2 · vocabularies +20.

## J03 VCP·WordVault·Flashcard — 평가 → 저장 ACK → FSRS → 재진입

| 단계 | 화면 | 쓰기 | 최대 행 |
|---|---|---|---|
| 세트 담기 | `/library/vocab` 「추가」 | `subscribe_article_word_set`/subscribeSet → `user_word_set_subscriptions` +1 · `vocabularies` +≤40 | +41 |
| Flashcard 평가 | `/flashcard` 10장 | pushOwnedResult → flush: `vocabularies` update(D/S·due) · `learning_records` insert | update 10 · +10 |
| 아케이드 1판(선택) | `/play/wordblitz` | `scores` insert(record-score) · 위와 같은 FSRS 경로 | +1 |
| 재진입 | Flashcard 복습 큐 · WordVault | 읽기만 | 0 |

확인: 평가 뒤 화면의 저장 ACK(「저장됐어요」/미확인 표시)가 `learning_records` 행 수와 일치하고, 같은 카드가 두 번 적용되지 않았는지(카드당 learning_records 1행 · D/S 1회 변화), 새로고침 뒤 다음 복습 시각이 SELECT 의 due 와 같은지. T-0527/0528 계약(중복 평가 방지·ACK) 의 실제 증거.

## J04 ACP·Practice — 활동 → 한 번 제출 → 서버 결과·영수증 → 지난 응답 재진입

| 단계 | 화면 | 쓰기 | 최대 행 |
|---|---|---|---|
| 기사 학습 시작 | 기사 → 「학습 시작」 | `startArticleLearning` → `texts` insert(마커 `article:<id>`) · 구독 | +1 (+단어) |
| 연습 제출 | ArticlePracticeBridge 2문항 | `submit_article_practice_receipted`(또는 `_with_goal_receipted`) → `csat_item_attempts` +1/문항 · `article_practice_receipt` +1/문항 | +2 · +2 |
| 지난 응답 | 같은 기사 재진입(T-0508) | `get_article_practice_receipt` 읽기 | 0 |

확인: 제출 1회당 attempt·receipt 가 정확히 1건씩(이중 기록 없음 — 5차 보완 outcomeUnknown 규칙), 새로고침 뒤 「지난 응답」이 같은 선택·채점·영수증을 보이고, B 계정에서는 그 기사에 지난 응답 0건. 전송 실패 유도(네트워크 차단 1회)는 선택 항목 — 실행하면 재제출 없이 「결과 모름」 안내가 떠야 한다.

## J06 듣기·말하기·받아쓰기 — 시작 → 수행 → 결과/저장 → 완료·재진입

| 단계 | 화면 | 쓰기 | 최대 행 |
|---|---|---|---|
| 받아쓰기 세션 | `/dictate/setup` → 세션 5문장 → 결과 | `dictation_sessions` insert·update(완료) · `dictation_attempts` insert/upsert · 복습 FSRS `learning_records` | +1 · +5 · +≤5 |
| 허브 이어하기 | 중도 이탈 뒤 `/dictate` | 읽기(주인 결속된 로컬 세션 또는 서버 resume) | 0 |
| EchoMatch | `/text/[id]/echo` 마이크 허용 → 2문장 녹음 → 저장 | `echo_match_sessions` insert(1회) · `echo_match_attempts` insert | +1 · +2 |

확인: 완료 표시는 문항 적재·세션 갱신 확정 뒤에만(3차 보완), 재진입 시 같은 세션으로 복귀하고 세션이 두 개 생기지 않음(echo 4차 보완 · dictation 12차 주인 결속), SELECT 의 세션 1·시도 수가 화면과 일치. **B05(실제 오디오·마이크)**: 지원 기기의 실제 마이크 권한 허용 경로 1회와 거부 경로 1회를 화면 증거로 남긴다 — 모의 음성은 PASS 가 아니다.

## 요청하는 승인(여정별 · 각각 1회 실행)

| # | 승인 | 쓰기 범위 상한 |
|---|---|---|
| B01-J02 | 학습자 A·B 실제 로그인, 도서 1권 장 2개 읽기·완료 | reading_sessions +2 · texts update 2 · vocabularies +20 |
| B01-J03 | 세트 1개 담기 · Flashcard 10장 · 아케이드 1판 | user_word_set_subscriptions +1 · vocabularies +40/update 10 · learning_records +10 · scores +1 |
| B01-J04 | 기사 1편 학습 시작 · 연습 2문항 제출 | texts +1 · csat_item_attempts +2 · article_practice_receipt +2 |
| B01-J06 | 받아쓰기 1세션(5문장) · EchoMatch 2문장 | dictation_sessions +1 · dictation_attempts +5 · learning_records +5 · echo_match_sessions +1 · echo_match_attempts +2 |

각 실행 전 기준 행 수를 다시 SELECT 해 대화에 보이고, 승인된 여정만 실행한다. 실행 뒤 after 행 수·화면·SQL 결과를 `.vfc-runs/` 에 보존하고 결과를 LIVE_VERIFIED/FAIL 로만 보고한다.
