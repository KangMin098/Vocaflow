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
| A-2 **B01-J02 읽기·완료·재진입** | learner A 가 **책장에 이미 있는** 발행 도서 1권 장 2개 읽기·완료, 새로고침·재로그인 뒤 같은 장 복귀. B 계정 경계. 책장이 비어 있으면 실행이 멈추며, 첫 도서 담기(enroll · texts +장 수)까지 허용하려면 A-2 에 「enroll 포함」을 덧붙여 답한다 | reading_sessions +2 · texts update 2 · vocabularies **≤50**(읽기 화면 진입 시 장당 ≤25 자동 추출 포함 · UNIQUE 중복 무시) | 보존(증거). 필요 시 A 계정·실행 시각 범위로만 삭제(별도 명시) | `B01-live-save-reentry-package-20261110.md` J02 |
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

## 승인 제외(이 묶음에 없음 · 요청 시 별도)

- 데이터 삭제(DROP·TRUNCATE·학습 기록 삭제), 기존 계정 비밀번호 재설정, 운영 DB·스키마·정책·RPC 변경.
- 권리·Gold 출시 적격(E01)·배포(E02) — 출시 게이트.
- 원격 push·PR·공개 활성화.
- T-0051 관리자 UI 재개(DL-0300 HOLD) — J09 V0 와 무관, 별도 결정.
