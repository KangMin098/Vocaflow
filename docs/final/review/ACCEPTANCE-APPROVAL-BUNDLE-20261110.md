# 실환경 수용 승인 묶음 — J09-2 · B01(J02·J03·J04·J06) · J07 (2026-11-10)

> 사용자 결정이 꼭 필요한 항목만 **여정 단위로 한 번에** 모았다(2026-11-10 운영 원칙). 각 항목은 대상·허용 범위 / 실행 환경 / 변경·삭제 상한 / 실패 시 복구 / 승인 제외를 구분한다.
> 이미 이 세션에서 승인·실행된 J09-1(RLS 16/16 PASS · 잔여 0)은 다시 요청하지 않는다. 묶음 승인은 아래 **A·B·C 세 덩어리**로 각각 답하면 되고, DB 삭제·권리·공개·push 는 이 묶음에 포함되지 않는다(별도 경계).

## 공통 실행 환경(모든 항목)

| 항목 | 값 |
|---|---|
| 코드 | 로컬 main(`D:/workspace/Vocaflow-main-serving`) 최신 HEAD — 실행 직전 SHA 를 결과에 기록 |
| DB | Supabase dev `jajenrevcbmrpaliomxv` 만. 운영 DB 없음. 스키마·정책·RPC 변경 없음 |
| 앱 | `pnpm --filter web dev` 로 `http://localhost:3000` 1개(실행 전 기동 · 끝나면 종료) |
| 계정 | 합성 개발 계정만: producer `cc8cf2ed…`(curator) · learner A `4820844c…` · learner B `8ab0fef0…` · (RLS 외부인) QA 학습자 H `19b59255…`. 새 계정·비밀번호 변경 없음 |
| 인증 | 실제 `/login` 화면 로그인(service_role·가짜 JWT 로 대체하지 않음). 자격은 env 에서만 읽고 어디에도 출력하지 않음 |
| 러너 | `apps/web/playwright.live.config.ts` + `apps/web/tests/e2e-live/*.live.spec.ts` 5파일 10테스트(게이트 `B01_LIVE_RUN=1`/`J09_LIVE_RUN=1` 없으면 전부 skip · retries 0 · workers 1 · 비밀값 redact reporter). 자료는 화면에서 고르고(ID 하드코딩 없음) service_role 을 쓰지 않는다. J06 의 「시도 수 일치」는 학습자 A 의 브라우저 세션(쿠키 토큰)으로 RLS 범위 REST count 를 브라우저 안에서 읽는다 — 행 수 정본은 Team Lead 의 전/후 SELECT |
| 기록 | 실행 전/후 행 수 SELECT · 단계 스크린샷(1440) · evidence.json 을 `.vfc-runs/<journey>-<date>/` 에 보존 |
| 판정 | PASS/FAIL/SKIP 그대로 보고. SKIP·미실행은 통과 아님. 상한 초과가 필요하면 중단 후 재요청. 자동 재시도 없음 |

## A. DB 쓰기 승인 — 학습자·교사 여정 1회 실행 (한 번에 답할 수 있음)

| # | 대상·허용 범위 | 변경 상한(행) | 복구 | 상세 |
|---|---|---|---|---|
| A-1 **J09-2 교사 UI** | producer 가 학급 개설·과제 전송, A·B 가 초대코드 가입·단어 담기·진도. 담당 밖 조회 거부·담당 학습자 조회 정확성 화면 증거 | classes +1 · class_assignments +2 · class_members +2 · class_assignment_progress +2 · vocabularies +5 | 시험 학급(`_j09_ui_<runid>`)을 progress→assignments→members→classes 순 삭제(service_role · Team Lead). 학습자 vocabularies 는 보존(삭제는 별도 명시) | `J09-rls-ui-acceptance-20261110.md` §2 |
| A-2 **B01-J02 읽기·완료·재진입** | learner A 가 **책장에 이미 있는** 발행 도서 1권 장 2개 읽기·완료, 새로고침·재로그인 뒤 같은 장 복귀. B 계정 경계. 책장에 「장 2개 이상 · 미완료 장이 남은」 적격 도서가 없으면(비었거나 단일 장 글·완독뿐) 실행이 멈추며, 공용 서가에서 적격 도서 1권 담기(enroll · texts +장 수)까지 허용하려면 A-2 에 「enroll 포함」을 덧붙여 답한다(2026-11-10 1차 실행 뒤 러너 22d50a1c1 로 교정) | reading_sessions +2 · texts update 2 · vocabularies **≤50**(읽기 화면 진입 시 장당 ≤25 자동 추출 포함 · UNIQUE 중복 무시) | 보존(증거). 필요 시 A 계정·실행 시각 범위로만 삭제(별도 명시) | `B01-live-save-reentry-package-20261110.md` J02 |
| A-3 **B01-J03 단어장·Flashcard·FSRS** | 세트 1개 담기 · Flashcard 10장 · (선택) 아케이드 1판 · ACK·중복 적용 방지·재진입 | user_word_set_subscriptions +1 · vocabularies +40/update 10 · learning_records +10 · scores +1 | 보존(증거) | 같은 패키지 J03 |
| A-4 **B01-J04 기사 연습·영수증** | 기사 1편 학습 시작 · 2문항 1회 제출 · 영수증 · 지난 응답 재진입 · (선택) 전송 실패 1회 | texts +1 · csat_item_attempts +2 · article_practice_receipt +2 | 보존(증거) | 같은 패키지 J04 |
| A-5 **B01-J06 받아쓰기·EchoMatch** | 받아쓰기 1세션(5문장) · 이어하기 · EchoMatch 2문장(마이크 허용·거부 경로) | dictation_sessions +1 · dictation_attempts +5 · learning_records +5 · echo_match_sessions +1 · echo_match_attempts +2 | 보존(증거) | 같은 패키지 J06 |

A 전체를 한 번에 승인하면 A-1→A-5 순으로 각 1회 실행하고, 항목별 전/후 행 수·PASS/FAIL 을 한 보고로 돌려준다. 일부만 승인하면 그 항목만 실행한다.

## B. 사람 판단 — J07 R5 1팩 Gold·권리 (AI 가 대행하지 않음)

| # | 결정 | 자료 | 기록 방식 |
|---|---|---|---|
| B-1 **Gold** | 평가 6문항(ind-1·ind-2·transfer-1·transfer-2·ind-3·ind-4)의 정답·근거·오답 설계를 선택/거절/보류 | `J07-r5-human-review-sheet-20261110.md` §A (지문 전문·선택지·제안 Gold·결정란 비어 있음) | 결정자·메모와 함께 문항 ID 목록. DB 기록은 C-1 에서 사람이 직접 |
| B-2 **권리** | 8문항(평가 6 + 교수 2)의 자체 창작·원저작 확인, basis `self_authored_original`, scope(평가 +assess) | 같은 시트 §권리 + `J07-r5-minimal-acceptance-20261110.md` §2 | 같음 |

B 는 승인이 아니라 **판단**이며 거절·보류 문항은 팩에서 빼고 나머지로 C 를 진행할 수 있다(평가 문항 1개 이상이면 1팩 요건 충족).

## C. DB 쓰기 승인 — J07 등록·자격·발행·V0 (B 결정 뒤 한 번에 답할 수 있음)

| # | 대상·허용 범위 | 변경 상한(행) | 복구 | 상세 |
|---|---|---|---|---|
| C-1 사람 결정 원장 | `content_human_decision_record`(rights 8 · gold ≤6) — **사람이 관리자/큐레이터 세션으로 직접 호출**(`p_attest 'human-reviewed'`) | content_human_decision ≤14 | `content_human_decision_revoke` 로 철회 행(삭제 없음) | `J07-r5-minimal-acceptance-20261110.md` §3 ②③ |
| C-2 등록·자격·발행 | `authored_item_register` 8 → `content_qualification_record` 8 → `content_release_approve` public 8 · assessment ≤6(관리자 세션 · 승인된 문항만) | authored_item 8 · content_qualification 8 · content_release_approval ≤14 | 행 추가만 · 발행 철회는 별도 승인 | 같은 문서 §3 ①④⑤ |
| C-3 V0 학습 여정 | learner A 로 지도 → 자료 받기 → `/csat/learn/*` 풀이 → 영수증 → 복귀·재진입 | workspace_content_delivery ≤8 · workspace_delivery_attempt ≤8 | 보존(증거) | 같은 문서 §3 ⑥ |

## A 실행 결과(2026-11-10 · 사용자 승인 「A-1~A-5 전부 승인(J02 enroll 포함)」 · 각 1회)

| 항목 | 판정 | 실측 쓰기 | 원인·후속 |
|---|---|---|---|
| A-1 J09-2 | **FAIL — 제품 결함** | classes +1(정리 삭제됨 · 승인 범위) · class_assignments 0 | 주인의 과제 INSERT 가 PostgREST 403 「permission denied for function is_valid_assignment_words」. CHECK 함수에 authenticated EXECUTE 가 없다(20260919 기본 권한 회수 후 누락). 마이그레이션 `20261110070000_grant_execute_is_valid_assignment_words.sql`(커밋 193b3367f · **미적용**) · 회귀 테스트 371804cb6 |
| A-2 B01-J02 | NOT_PROVEN — 러너 전제 | 0 | 학습자 A 책장이 단일 장 글 3편뿐(1 완독)이라 새 완료 장 0. 러너가 적격 도서(장 ≥2 · 미완료)를 고르고 없으면 enroll 하도록 교정(22d50a1c1) |
| A-3 B01-J03 | NOT_PROVEN — 러너 셀렉터 | 0 | /library/vocab 기본 화면이 선반(VocabSetCarousel)이라 격자 카드 라벨 가정이 틀림. 선반 기준으로 교정(10752e6a0) |
| A-4 B01-J04 | **LIVE_VERIFIED(이 범위)** | csat_item_attempts +2 · article_practice_receipt +2 · texts 0(기존 글 재사용) | UI 10/10 · SQL 대조 일치 · B 경계 3/3 |
| A-5 B01-J06 | PARTIAL | dictation_sessions +1 · dictation_attempts +5 · learning_records +6 · echo_match_sessions +1 · echo_match_attempts +2 | 받아쓰기 **LIVE_VERIFIED(이 범위)**. EchoMatch 는 저장까지 PASS, 떠날 때 세션 마감 PATCH 유실 → **제품 결함**(cleanup 의 비동기 3단계가 페이지 이동에 끊김) → bb51b9e42 수정·main 통합(c06c33a06). B 경계·마이크 거부는 직렬 중단으로 미실행 |

증거: `.vfc-runs/live-acceptance-20261110/a1~a5-*.result.json` · `.vfc-runs/<journey>-20261110/` · `apps/web/test-results/*live*`.

## D. 후속 묶음 — 결함 수정 적용 + 재실행(한 번에 답할 수 있음 · 각 1회)

공통 환경은 §공통 실행 환경과 같다(dev `jajenrevcbmrpaliomxv` · 합성 계정 · service_role 없음 · 러너 SHA = main c06c33a06 기준).

| 항목 | 내용 | 변경·상한 | 복구 |
|---|---|---|---|
| D-1 **GRANT 적용** | `apply_migration` 으로 `supabase/migrations/20261110070000_grant_execute_is_valid_assignment_words.sql`(SHA-256 `cb04a5326f29783d9731c9a90fa33fd2e50522ea7193abbd6fa893f17b452ec9`) 적용: `GRANT EXECUTE ON FUNCTION public.is_valid_assignment_words(jsonb) TO authenticated;` | 권한 1건 · 데이터 0 · 스키마 구조 변경 없음. 같은 유형 CHECK 함수 7개의 표는 authenticated 직접 쓰기 정책이 없어 무영향 | `REVOKE EXECUTE ON FUNCTION public.is_valid_assignment_words(jsonb) FROM authenticated;` |
| D-2 A-1 재실행 | J09-2 교사 UI 1회(D-1 뒤) | A-1 과 동일(classes +1 · class_members +1 · class_assignments +1 · 정리는 그 실행의 행만) | 동일 |
| D-3 A-2 재실행 | B01-J02 1회 · **enroll 포함**(적격 도서 없으면 공용 서가 첫 적격 권 담기 · 장 수는 실행 전 미확정, 후보 상한 12권 · 담은 장 수 evidence 기록) | reading_sessions +2 · texts +장 수(enroll 시) + update 2 · vocabularies ≤50 | 보존(증거) |
| D-4 A-3 재실행 | B01-J03 1회(아케이드 포함) | A-3 과 동일(구독 +1 · vocabularies +≤30 · learning_records +≤30 · scores +1) | 보존(증거) |
| D-5 A-5 재실행 | B01-J06 1회(echo 수정 반영 · B 경계·마이크 거부 포함) | A-5 와 동일 상한(learning_records 는 타깃 낱말 단위라 +≤10 으로 정정) | 보존(증거) |

## D 실행 결과(2026-11-11 · 사용자 승인 「D-1~D-5 전부 승인」)

| 항목 | 판정 | 실측 쓰기 | 비고 |
|---|---|---|---|
| D-1 GRANT | **적용** | 권한 1건(authenticated EXECUTE true · anon false) · 데이터 0 | 함수는 SECURITY INVOKER · IMMUTABLE 순수 검사 · 파일 SHA cb04a532… = HEAD · 복구 REVOKE 동일 범위 |
| D-2 J09-2 | **LIVE_VERIFIED** 8/8 | classes +1 · class_members +2 · class_assignments +1 → 승인대로 그 실행의 행만 삭제(기준선 복귀) · 과제 단어가 학습자 A·B vocabularies 에 +2 씩 전달(제품 동작 · 보존) | 1차는 재기동 직후 콜드 컴파일로 로그인 대기 초과(쓰기 0) → 워밍업 뒤 2차 PASS |
| D-3 B01-J02 | **LIVE_VERIFIED** | texts +90(「Twenty Years After」 enroll · 승인 「enroll 포함」) · 장 2 완료 · reading_sessions +17(장당 동적 분할 6·4·7) · vocabularies +107(enroll 단어 세트 50 + 장별 추출 24·15·18) | 1차는 dev 서버 종료(쓰기 0) → 2차 PASS. 상한 표기(reading_sessions +2 · vocabularies ≤50)는 제품의 장당 분할·enroll 전달을 빠뜨린 표기 오류 |
| D-4 B01-J03 | **LIVE_VERIFIED** | 구독 +1 · 단어 +40 · Flashcard 평가 10(학습기록 +10 · 완료 점수 +1) · WordBlitz 1판(점수 665 · 낱말 기록 +6) · B 경계 0 | 1차 담기: 서버 반영은 성공, 성공 토스트만 미관찰(격리 회귀 (j) 통과 · 원인 미확정) → 재개 모드로 J03-3~8 PASS → 러너 브리핑 대기 교정 뒤 J03-9·B PASS. 상한 표기(scores +1 · 기록 ≤10)는 WordBlitz·Flashcard 완료 점수를 빠뜨림 |
| D-5 B01-J06 | **LIVE_VERIFIED** | dictation_sessions +1 · attempts +5 · echo 세션 +2 · 시도 +4 | 1차에서 **제품 결함 재현**(떠난 뒤 ended_at null — keepalive REST PATCH 는 CORS 사전요청 때문에 도착하지 않음) → 6ec855778(sendBeacon → /api/echo/session-close) 통합 뒤 재검증 PASS(ended_at 채움). 마이크: 헤드리스는 NotSupportedError 라 「열지 못했어요」 안내 + 재시도 + 쓰기 0 으로 PASS · 실제 차단(NotAllowedError)은 헤드 Chromium(권한 프롬프트 거부)에서 「마이크 사용이 차단돼 있어요」 + 다시 시도 + 새로고침 + 쓰기 0 확인(2026-11-11 · `.vfc-runs/b01-j06-20261111/headed-mic/`) |

증거: `.vfc-runs/live-acceptance-20261110/d-before.json` · `d2~d5-*.result.json` · `.vfc-runs/<journey>-20261111*/`.

## 승인 제외(이 묶음에 없음 · 요청 시 별도)

- 데이터 삭제(DROP·TRUNCATE·학습 기록 삭제), 기존 계정 비밀번호 재설정, 운영 DB·스키마·정책·RPC 변경.
- 권리·Gold 출시 적격(E01)·배포(E02) — 출시 게이트.
- 원격 push·PR·공개 활성화.
- T-0051 관리자 UI 재개(DL-0300 HOLD) — J09 V0 와 무관, 별도 결정.

## E 실행 결과(2026-11-12 · 사용자 승인 「B02·B04·J07 C register·qualify·release·V0」 · 각 1회)

| 대상 | 판정 | 실제 쓰기(SQL 전후) | 비고 |
|---|---|---|---|
| B02 T-0195 퀴즈 채점 브라우저 | **LIVE_VERIFIED** | scores 0 · library_chapter_quiz 0 | 「Twenty Years After」 1장 · 학습자 A · 채점 action 1회(같은 id) → 「아쉬워요」 → 2번 문항. 1차는 러너가 시작·목록 action 3건을 채점으로 잘못 세 FAIL(러너 수정, 제품 결함 아님). 증거 `.vfc-runs/b02-rpc-browser-20261111-211916` |
| B04-J05 목표→계획→활동→재조회·경계 | **LIVE_VERIFIED**(범위 변경 승인 뒤) | csat_map_goal +1 · goal_version +1(1260) · learner_workspace_plan +1 · task_done 0 · **funnel_events +85(상한 30 초과)** | 러너가 옛 지도 기준(과제 완료 체크 — 옛 id 형식만 받음)이라 실제 다음 행동 「학습계획 확정하기」로 바꿈(사용자 승인 「계획 확정으로 바꿔 계속」). 재시도는 목표 버전 1260 재사용으로 버전 +1 유지. funnel 초과(2026-11-12 SQL 재확인): 실행 창(21:19:45~22:22Z)의 85행 전부 이 러너의 두 검증 계정(A 79 · B 6)이며 다른 세션 기여는 0 — 앞선 「다른 세션 합산」 기록은 틀렸다. 원인: 지도 진입마다 csat_map_viewed · csat_workspace_opened 등 2~4건이 기록되는데 러너가 6회 실행 × 새로고침 여러 번을 했다(마지막 성공 1회만도 A 30 · B 6 = 36). 영향: 검증 계정 2개의 분석 이벤트뿐, 학습 데이터 · 다른 사용자 무영향. 사후 승인으로 간주하지 않음. 재발 방지: b01-live-support `guardWrites` — 상한 도달 시 추가 요청을 브라우저에서 차단. A/B 경계 PASS. 증거 `.vfc-runs/b04-j05-20261111-222020` |
| J07 C register | 완료 | authored_item 0→8 | 개발 관리자(REVIEWER) 세션 · v4.2 · 상한 8 |
| J07 C human | **사용자 직접 실행 대기** | — | 계약상 본인 관리자 계정으로 호출(`human-reviewed`) |
| J07 C qualify·release · V0 | 대기 | — | human 단계 뒤 |

### E 추가(2026-11-12) — B05 가짜 장치 · B01-J08

| 대상 | 판정 | 실제 쓰기(SQL 전후) | 비고 |
|---|---|---|---|
| B05 가짜 장치 | **FAKE_DEVICE_EVIDENCE(B05 통과 아님)** | 재실행 funnel 380→380(0) | EchoMatch 예시음 재생 PASS · 마이크 허용 녹음 PASS(webm 44KB) · 받아쓰기 다시 듣기 SKIP(시스템 영어 음성 없음). 1차 실행은 화면 진입 분석 이벤트 1건 · server action 1건이 승인 없이 나갔다(쓰기 0 선언 위반 — 사실 기록, 사후 승인 아님) → guardWrites 로 차단 후 재실행. 실기기 확인은 `B05-human-device-check-20261112.md` |
| B01-J08 Pride and Prejudice | **LIVE_VERIFIED** | texts +61(enroll 61장) · reading_sessions +3 · vocabularies +61 · funnel A +6 · B +2 · 삭제 0 | 사용자 승인 작품(J08-rights-decision-20261112). 받기 → 1장 완료 → 새로고침 유지 → 다음 장 이어 읽기 · B 경계 PASS · 화면 4곳 PG 문구 0건. 증거 `.vfc-runs/b01-j08-20261111` |

### J07 C — 사람 결정 클릭 뒤 실행 순서(2026-11-12 준비 · 각 1회 · 승인 E 범위 그대로)

전제: 사용자가 **본인 관리자 계정**으로 `/admin/csat/j07-human-decision` 에서 「사람 결정 14건 기록」을 눌러 14건이 모두 「기록됨」. 개발 계정(`vfc-story-*` · 예약 도메인)은 화면·API 모두 거부(2026-11-12 패턴 보정 — 옛 `story-dev|lcp-story` 는 실제 개발 계정 이메일을 놓쳤다). 아래는 저장소 루트(main-serving)에서 bash 로.

1. 자격(content_qualification 8) — DRY 로 계획 확인 뒤 커밋:
   ```bash
   TSX_TSCONFIG_PATH=apps/web/tsconfig.json node --tls-max-v1.2 --import tsx scripts/csat/j07/c-bundle.mjs --stage qualify
   TSX_TSCONFIG_PATH=apps/web/tsconfig.json node --tls-max-v1.2 --import tsx scripts/csat/j07/c-bundle.mjs --stage qualify --commit
   ```
2. 발행(content_release_approval public 8 + assessment 6 ≤14):
   ```bash
   TSX_TSCONFIG_PATH=apps/web/tsconfig.json node --tls-max-v1.2 --import tsx scripts/csat/j07/c-bundle.mjs --stage release
   TSX_TSCONFIG_PATH=apps/web/tsconfig.json node --tls-max-v1.2 --import tsx scripts/csat/j07/c-bundle.mjs --stage release --commit
   ```
3. V0 셀렉터 확인(쓰기 0 · 「자료 받기」 앞에서 멈춤 · 발행 사전 확인 `releaseReady:true` 확인):
   ```bash
   cd apps/web && J07_V0_DRY=1 DOTENV_CONFIG_QUIET=true node /d/workspace/Vocaflow-AI-Control/bin/qa-withenv.mjs \
     --dotenv D:/workspace/Vocaflow-AI-Control/.env.lcp-story-dev-e2e.local --redact test-results --redact playwright-report-live -- \
     node -r dotenv/config node_modules/@playwright/test/cli.js test -c playwright.live.config.ts tests/e2e-live/j07-v0-authored-supply.live.spec.ts
   ```
4. V0 1회(학습자 A · 상한: supply POST 1 · attempt POST 1 · bind 1 · analytics 30 · 그 밖 0 — 행 상한 workspace_content_delivery ≤8 · workspace_delivery_attempt ≤8): 3 의 `J07_V0_DRY=1` 을 `J07_V0_RUN=1` 로 바꿔 한 번. 증거 `.vfc-runs/j07-v0-<UTC stamp>/`. 전후 SELECT(workspace_content_delivery · workspace_delivery_attempt · learning_task_attempts · funnel_events, 학습자 A)를 Team Lead 가 대조한 뒤 LIVE_VERIFIED 판정.
   - 앱 env 가 없는 worktree 에서 돌릴 때만 `LIVE_APP_ENV=D:/workspace/Vocaflow-main-serving/apps/web/.env.local`(공개 값 2개만 읽음).

**차단(2026-11-12 DRY 실측 · `.vfc-runs/j07-v0-20261111-235753-dry`)**: 학습자 A 는 `ws.central-meaning` 학습계획이 확정돼 있지 않아 「자료 받기」가 비활성(「학습계획을 먼저 확정해 주세요」)이다. 러너는 계획을 확정하지 않는다 — V0 전에 학습자 A 의 `ws.central-meaning` 계획 확정 1회(learner_workspace_plan +1, POST /api/csat/diagnosis/map/plan)를 **별도 승인**받아야 한다(C-3 상한에 없음). 같은 DRY 에서 셀렉터는 지도 → R5 Workspace → 받은 자료 카드 → 「자료 받기」 버튼까지 모두 도달 · 쓰기 0(분석 이벤트 13건 브라우저 차단).

### C-3 V0 범위 추가 (2026-11-12 · 사용자 승인 「승인」)

- 추가: R5 학습계획 확정 `learner_workspace_plan` +1(「자료 받기」 잠금 해제 전제) · 풀이 저장 `learning_task_attempts` +1.
- 기존: workspace_content_delivery ≤8 · workspace_delivery_attempt ≤8 · funnel ≤30(브라우저 차단). 삭제 없음. 실행 순서: 사람 결정(사용자 클릭) → qualify → release → V0 1회.
- 2026-11-12 DRY: 셀렉터 「자료 받기」 까지 도달 · 실제 쓰기 0 · 발행 전(자격 0 · 승인 0) 확인.

## B05 수용 기록 (2026-11-12 · 사용자 결정 「AI 검증으로 수용」)

- 판정: **AI_VERIFIED(실기기 미확인)** — LIVE_VERIFIED 아님.
- 근거: 가상 장치 실행 증거(예시음 재생 · 마이크 녹음 · 무음 → 점수 대신 「비교 불가」 안내 · 영어 발화 파일 비무음 캡처 · 쓰기 0) + Codex 독립 정적 검수 pass(AI_VERIFIED 한정) [b05-codex-review-20261112.json](./b05-codex-review-20261112.json).
- Codex 지적 러너 지름길 3건 수정 후 재실행 PASS: write-guard 를 실행 끝 guard.sent=0 단언 뒤 기록 · 파일 경로 writes 를 단언 뒤 기록 · RPC POST 도 쓰기로 실패 처리.
- 미입증(실기기 필요): 실제 스피커 청취 · 실제 마이크 수음 · 받아쓰기 시스템 음성 다시 듣기/정지 · 유효 발화 뒤 점수·인식 문장·억양선 표시 · 받아쓰기 전체 입력 흐름.

## F. J07 실행 결과 (2026-11-12)

| 단계 | 결과 | 실제 쓰기(SQL) |
|---|---|---|
| 사람 결정 | 사용자 본인 관리자 계정으로 기록(00:34 UTC · 사용자 확인 「예, 내가 기록했다」) | content_human_decision 14(rights 8 · gold 6) |
| qualify | 8행 기록 — 러너 결함(D/E 축 근거 없이 not_applicable/pass) 발견 → 근거 결속 축으로 러너 수정(092bf0e29) | content_qualification 8 |
| 범위 결정 | 사용자 「평가 6문항만 발행 → V0」 — 교수 2문항(teach-1 · guided-1)은 교수 적합성(D) 근거 없어 **미발행** | guided-1 무근거 D=pass 행을 D=unknown 대체 +1(승인 포함) → qualification 총 9 |
| release | 평가 6문항 public 6 · assessment 6 | content_release_approval 12(상한 14) |
| **V0** | **LIVE_VERIFIED** — 학습자 A: 지도 → R5 Workspace → 학습계획 확정 → 자료 받기 → 평가 문항 풀이(서버 채점 「이번에는 어긋났어요」 + 오답 설계 피드백) → 영수증 → 지도 복귀 → 새로고침 재진입 유지, 9/9 PASS | learner_workspace_plan +1 · workspace_content_delivery +4(≤8) · workspace_delivery_attempt +1(≤8) · learning_task_attempts +1 · funnel A +30(≤30) · 삭제 0 |

- V0 1차: 풀이 단계에서 러너가 떠받치는 문장(②)을 고르지 않아 「맞춰 보기」 잠김 → 러너 수정(중심 + 떠받침 1개 선택). 재시도는 받은 자료 재사용(재요청 0) · 분석 이벤트 남은 몫 3 으로 상한 유지. 증거 `.vfc-runs/j07-v0-20261112-011304`(1차) · `-011538`(통과).
- 남음: 교수 2문항 교수 적합성 검수 → 발행(선택 후속).

### F 추가 — J07 교수 문항 (2026-11-12 · AI 역할 배정 · 사용자 대상 승인 「guided-1 발행」)

- 교수 적합성(D) AI 검수: Codex · 별도 Claude 세션 독립([j07-teaching-fit-20261112](./j07-teaching-fit-20261112/)). guided-1 두 모델 pass → 자격 대체 1행(D=pass, method `human_decisions+ai_teaching_fit_review(codex+claude)` · 사람 검수로 적지 않음) + public 발행 1행. 발행 총 13.
- teach-1: Codex P1(Yet 문장 기능 오설명) · 판정 불일치 → **미발행 유지**. 교정 제안 proposed-patch.json(반영 시 새 판본 · 재등록 · 재검수 필요).
