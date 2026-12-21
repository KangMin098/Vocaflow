# Play 방법 정렬 2·3차 — DB 변경 승인 요청 (승인 대기 · 적용하지 않음)

2026-12-21 · vocaflow-dev(`jajenrevcbmrpaliomxv`) · 근거: `PLAY_METHOD_ALIGNMENT_DESIGN.md` §3.4·§3.5·§3.6, `PLAY_APP_PROGRESS.md` 1차 「남은 것」(보안)

세 변경(A·B·C)은 서로 독립이다. 따로 승인할 수 있다. 셋 다 적용은 **데이터를 지우지 않는다**(C 의 되돌리기만 삭제 — 별도 승인). SQL 전문은 아래 파일이고, 이 문서 끝 「부록」에 같은 글을 그대로 실었다.

| 파일 | SHA-256 |
| --- | --- |
| `scripts/db/play-method-round2/a-unit-skip.up.sql` | `259787ba7c914056e339a3a19694fc6260b86c4933c0edc30ad09499adbd3218` |
| `scripts/db/play-method-round2/a-unit-skip.down.sql` | `35d497fdfb252a77c4e8223f3016b65cfa042f93d2bab47fd367ac02d299f9da` |
| `scripts/db/play-method-round2/b-book-read-rpc.up.sql` | `7acae3f6a8a56bd1f49bde5a54d3bfdb026d8b399763cb71857f04a0ca52134a` |
| `scripts/db/play-method-round2/b-book-read-rpc.down.sql` | `3234c95fa8d7f2cd96d402196da59a2c751914184a7a22d7a4b1b3ed37bef8f1` |

## 지금 DB에서 확인한 것 (2026-12-21 조회)

- 진도 쓰기: `play_curriculum_write(p_guardian, p_child, p_operation 'course'|'quiz'|'support', p_ordinal, p_revision, …)`. SECURITY DEFINER이고 `auth.role()='service_role'`만 실행한다(EXECUTE 권한은 postgres·service_role). 연속성은 `kids_curriculum_progress`의 `completed_at`이 있는 ordinal을 `start_ordinal`부터 세는 WHILE 반복으로 정한다. 다음 유닛 코스는 앞 유닛 `kids_curriculum_quiz_receipts.score>=4`가 있어야 열린다. 단계 첫 코스는 `play_require_level_boundary`(승급 평가)를 거친다. 옛 이름 `kids_curriculum_write`는 꾸러미가 꺼졌을 때만 쓰며 바꾸지 않는다.
- RLS: `play_unit_checks_create`(INSERT, authenticated, `guardian_id = auth.uid()`) · `play_unit_checks_read`(SELECT) · `play_book_reads_create`(INSERT, 같은 조건) · `play_book_reads_read`(SELECT). authenticated에 두 표의 INSERT 권한이 있다. 트리거는 없다.
- 행 수: `play_book_reads` 2(fixture, 새 칸 비어 있음) · `play_unit_checks` 0 · `kids_curriculum_progress` 134행(87명).
- 발행 꾸러미 `play_bundle_releases.default` = `colors-race-01-release` r1: 섬 1개(단계 5개·유닛 31개)이며 `unitChecks`가 없다. **섬 2~3 유닛(`i2-…`)은 어떤 DB 꾸러미에도 아직 없다.** 들머리 문항은 DB가 아니라 저장소 파일 `apps/web/src/lib/play-factory/precheck/island23-precheck.json`(계약 판 8 §24, 개발 31유닛)에 있다.
- 책 꾸러미: `play_book_bundles` approved 19권. 모두 `elements.word_count`·`page_words`·`narration_v2.sentences[].{page,story?,clear?}.seconds`·`motto_questions[].answer`를 갖는다. 시험으로 DB 계산값을 읽어 봤다. 6권 중 5권에서 `word_count`와 정규식 셈이 같았고 한 권은 101과 104로 달랐다(꾸러미 값을 우선한다).

## A. 아는 유닛 건너뛰기

**목적**: 들머리 확인 다섯 문항의 첫 응답을 모두 맞힌 유닛은 「아는 유닛」으로 표시한다. 이 유닛의 코스 다섯 개와 유닛 퀴즈를 건너뛰고 다음 유닛으로 간다.

- **새 표 `play_unit_skips`**(child_id, guardian_id, unit_id, unit_check_id → `play_unit_checks.id`, skipped_at). PK는 (child_id, unit_id)이다. RLS는 보호자 본인 SELECT만 허용하고, 쓰기는 RPC만 한다.
- **새 RPC `play_unit_skip(p_guardian, p_child, p_unit_id, p_answers, p_first_correct)`**는 service_role만 실행한다. 다음을 강제한 뒤 `play_unit_checks`에 한 번 쓴다.
  - 아이 소유를 확인하고 행 잠금을 건다.
  - 유닛이 발행 꾸러미에 있어야 하고, 섬 순번이 2~3이어야 한다.
  - 유닛 첫날 코스 시작 전이어야 한다. 앞 유닛은 퀴즈를 통과했거나 건너뛴 상태여야 한다.
  - 같은 응답의 재전송은 그대로 통과시키고, 다른 응답은 거절한다.
  - `p_first_correct=5`이면 `play_unit_skips`도 쓴다. 다만 **단계의 마지막 유닛은 건너뛰지 않는다**(승급 평가 자리를 지킨다).
  - 채점은 앱 서버가 한다. 들머리 문항이 DB 밖 파일에 있기 때문이다. DB는 호출자·소유·때·자리를 강제한다.
- **`play_curriculum_write` 세 줄**: ① 연속 완료를 셀 때 건너뛴 유닛의 다섯 자리도 완료로 센다. ② 건너뛴 유닛에는 코스·퀴즈·도움을 쓰지 않는다. ③ 앞 유닛 조건을 「퀴즈 통과 **또는** 건너뛰기」로 바꾼다. 나머지는 원문 그대로다. 하루 한 코스, 승급 평가, 채점, 첫 시도 판정은 바뀌지 않는다.
- **`play_unit_checks` 직접 INSERT를 막는다.** `play_unit_checks_create` 정책을 지우고 INSERT 권한을 회수한다. 보호자 세션이 first_correct=5를 직접 써서 건너뛰는 길을 막기 위해서다.
- **함께 바꿀 앱**(apps/web/src/app/kids/_data):
  1. `curriculum.ts` `projectCurriculum`이 건너뛴 유닛 id를 받아야 한다. 두 갈래(startOrdinal·기본) 모두에서 연속 계산, `Noncontiguous`·`Quiz before courses` 검사, 유닛별 퀴즈 요구가 건너뛴 유닛을 완료로 보게 한다. `completedCourseIds`에는 넣지 않고 `skippedUnitIds`를 따로 둔다.
  2. `curriculum-server.ts`는 `play_unit_skips`를 읽어 넘긴다. 표가 없으면(42P01·PGRST205) 빈 목록을 쓴다. 승급 평가 판정(`levels[index-1].unitIds.every(...)`)도 건너뛴 유닛을 완료로 본다. 이렇게 하지 않으면 DB는 승급 평가를 요구하는데 앱은 화면을 띄우지 않는다.
  3. `unit-check-actions.ts`는 직접 insert 대신 관리 클라이언트로 `rpc('play_unit_skip')`를 부른다. 함수가 없으면(PGRST202·42883) 옛 insert로 돌아간다. `skipped`가 참이면 다음 유닛으로 다시 연다.
  4. `unit-check-server.ts`는 문항 원천을 `catalog.unitChecks`에서 계약 판 8의 `unit_precheck`(`precheckForScreen`·`judgePrecheckItem`)로 바꾼다.
  5. 다시 만나기(`word-memory-server.ts`)에 건너뛴 유닛의 낱말을 넣는다(§3.5). 책 적합도(`learnedWordsOf`)에 넣을지는 결정할 일이다(권고: 넣는다).
  6. 패드 앱 minAppVersion을 올린다. 단위 시험: 건너뛰기 연속·마지막 유닛 거절·재전송.
- **데이터 삭제**: 없다. 되돌리기는 `play_unit_skips`에 행이 하나라도 있으면 멈춘다. 그 아이의 진도가 끊기기 때문이며, 이 경우는 별도로 결정한다.
- **적용 순서**: ① 앱 배포(1~4번, 폴백 포함) → ② up 적용 → ③ 검사. 지금 발행 꾸러미에는 섬 2~3 유닛이 없다. 그래서 적용해도 섬 2 꾸러미가 발행되기 전까지 건너뛰기는 일어나지 않는다(`Published unit required`). 앱보다 먼저 적용하면 옛 앱의 들머리 저장이 42501로 실패한다. 들머리 확인이 지금 꺼져 있어 실제 영향은 없다.
- **검사**:
  - `pg_policies`에 `play_unit_checks` INSERT 정책이 없어야 한다. `has_table_privilege('authenticated','public.play_unit_checks','INSERT')`는 false, `has_function_privilege('authenticated','public.play_unit_skip(uuid,uuid,text,jsonb,integer)','EXECUTE')`는 false여야 한다.
  - dev 트랜잭션(ROLLBACK)에서 service_role로 시험 아이에게 다음을 확인한다. 순서 밖 유닛은 거절, 4/5는 기록만, 5/5는 건너뛰기, 이어서 다음 유닛 첫 코스 쓰기가 통과해야 한다.
  - 기존 코스 쓰기 시험이 그대로 통과해야 한다.
  - 되돌린 뒤 `md5(replace(pg_get_functiondef('public.play_curriculum_write(uuid,uuid,text,integer,text,integer,integer,jsonb,integer)'::regprocedure),E'\r',''))`가 `ecfdbe10e515a013e1ba5bbab6064a67`(지금 원문)이어야 한다. down 파일의 함수 본문으로 같은 값을 미리 확인했다.

## B. 읽기 기록의 서버 강제

**목적**: `play_book_reads`는 서버 RPC로만 쓴다. 낱말 수·쪽 수·낭독 길이·정답은 승인된 꾸러미에서 DB가 계산한다.

- **새 RPC `play_record_book_read(p_guardian, p_child, p_book_id, p_way, p_source, p_responses, p_page_seconds, p_coverage)`**는 service_role만 실행한다. 하는 일은 다음과 같다.
  - **소유 확인**: 아이 행을 잠근다.
  - **열거 검사**: way는 alone·together·aloud·listen, source는 today·more·shelf·listen-only이다. listen과 listen-only는 함께만 온다.
  - **꾸러미 계산**: `play_book_bundles` approved 최신 판에서 낱말 수를 정한다. `elements.word_count`(1..100000)를 쓰고, 없으면 `page_words` 영어 낱말을 센다. 쪽 수는 `page_words` 길이(1..500)이고, 낭독 길이는 `narration_v2` 문장 클립 초의 합이다(0..7200, 빠진 문장이 있으면 NULL).
  - **방식**: 섬 기본보다 어렵게 기록하지 않는다(`clampWay`). mode 칸은 `storedBookMode` 규칙을 따른다.
  - **질문**: 오늘의 책은 섬 1~2에서 1개, 섬 3~6에서 3개이다. 한 권 더는 1개, 내 책장은 0개이다. 같은 질문 번호는 거절하고, 정답은 `motto_questions`로 판정한다.
  - **쪽별 체류**: 앞 page_count개 가운데 2초 미만이거나 숫자가 아닌 값, 그리고 모자란 쪽을 quick_pages로 센다(≤ page_count).
  - **듣기만**: 이미 읽은 책만 받는다. 같은 책·같은 한국 날짜는 한 번만 기록하며, 중복이면 NULL을 돌려준다.
- **`play_book_reads_create` 정책을 지우고 authenticated의 INSERT를 회수한다.** 읽기 정책 `play_book_reads_read`는 그대로 둔다.
- **함께 바꿀 앱**:
  1. `play-motto-db.ts` `createSupabaseBookReads.record`는 관리 클라이언트로 `rpc('play_record_book_read')`를 부른다. 함수가 없으면(PGRST202·42883) 지금의 insert로 돌아간다.
  2. `today-book-actions.ts` `recordTodayBookRead`·`recordListenOnly`는 원응답 `{index, choice}`·`pageSeconds`·`source`·고른 방식·coverage만 넘긴다. RPC가 NULL을 돌려주면 `recorded:false`로 처리한다. `reading-amount.ts` 순수 함수는 화면·리포트 계산용으로 남긴다.
  3. 시험: rpc 인자 형태와 폴백.
- **데이터 삭제**: 없다. 기존 2행과 되돌리기 뒤 RPC로 쓴 행은 남는다.
- **적용 순서**: ① 앱 배포(폴백 포함) → ② up 적용 → ③ 검사. **앱보다 먼저 적용하면 옛 앱의 읽기 기록이 42501로 실패한다.** 반드시 앱이 먼저다. 문제가 생기면 down을 적용한다. 그러면 정책·권한이 돌아오고, 앱은 폴백(insert)으로 계속 쓴다.
- **검사**:
  - `pg_policies`에 `play_book_reads` INSERT 정책이 없어야 한다. `has_table_privilege('authenticated','public.play_book_reads','INSERT')`는 false, anon·authenticated의 함수 EXECUTE도 false여야 한다.
  - dev 트랜잭션(ROLLBACK)에서 service_role로 다음을 확인한다. 승인 책 기록의 word_count·page_count·listened가 꾸러미 계산과 같아야 한다. `pageSeconds=[1,1,5]`이면 quick이 계산대로 나와야 한다. 같은 날 듣기만을 두 번 기록하면 두 번째가 NULL이어야 한다. 보호자 세션의 직접 insert는 42501이어야 한다.

## C. 검사용 아이 셋 (3차 지시 §3 ① · §4 걷기)

**목적**: 실제 경로 걷기. 구간 가 5세 · 구간 나 7세 · 구간 다 초2. dev(`jajenrevcbmrpaliomxv`) 전용.

| 파일 | SHA-256 |
| --- | --- |
| `scripts/db/play-method-walk-children/up.sql` | `dcd9db89125d13a309493d7b10785416d15f6fa31c994b86fb4e56cf6d286773` |
| `scripts/db/play-method-walk-children/down.sql` | `e7253a238c656fbf6237e8dd7eced7c9e6e680447a829b211209bc921a855bb5` |

- **만들 행**: `kids_child_profiles` 3행 — 보호자 = 개발 검수 계정 learner_a(`4820844c-…`), `display_name` `검사2차-가5세` · `검사2차-나7세` · `검사2차-다초2`(검사용 표시 = 이름 머리 `검사2차-`), `avatar` 'seed', `school_grade` 0·1·2. 나이 칸은 없다.
- **되돌리기**: `down.sql` — 그 세 아이와 걷기 중 생긴 그 아이들의 기록(`kids_child_profiles` 를 참조하는 표, `pg_constraint` 로 찾음)을 지운다. **데이터 삭제이므로 실행 때 따로 명시 승인을 받는다.**
- **구간은 학년이 아니라 진도로 정해진다.** 개발 기본 꾸러미(`colors-race-01-release`)에는 섬 1만 있어 세 아이 모두 구간 가로 시작한다. 구간 나는 어드민이 개발 전용 꾸러미에 섬 2를 넣은 뒤, 구간 다는 섬 4 코스가 개발에 들어온 뒤에야 걸을 수 있다(학년으로 구간을 짐작하는 변경은 하지 않는다).

## 4차 답과 그 뒤 (2026-12-22)

| 요청 | 사용자 답 | 결과 |
| --- | --- | --- |
| C 검사용 아이 셋 | 승인 | 적용함. up.sql sha 확인(dcd9db89…6773) 뒤 그대로 실행 → 5146a57f(가) · 777b3f51(나) · eae65f0b(다) |
| A 아는 유닛 건너뛰기 | 보류(섬 2가 열릴 때 다시) | 적용 안 함 |
| B 읽기 기록의 서버 강제 | 승인 — 「읽기 기록과 들머리 확인 기록을 서버 함수로만」 | **B는 그대로 적용하지 않았다.** B2·C2를 다시 승인받는다(아래) |

### B를 그대로 적용하지 않은 까닭

- B의 서버 함수는 `status = 'approved'` 꾸러미의 책만 기록한다.
- 지금 개발에서 열리는 책 16권은 모두 `draft` + `elements.release = 'dev'`다(2026-12-22 조회: approved 19 · draft 576 중 release dev 16 · in_review 2).
- 그래서 B를 적용하면 이 16권과 곧 열릴 섬 1 자체 이야기의 읽기 기록을 남길 수 없다(직접 쓰기는 막히고 함수는 거절). 걷기에서 「읽은 양이 리포트에 실제 값으로」를 볼 수 없게 된다.
- 들머리 확인 기록(`play_unit_checks`)의 직접 쓰기 막기는 A에 들어 있었고, A는 보류다. 「들머리 확인 기록도 서버 함수로만」이라는 답을 채울 SQL이 따로 없었다.

### B2. 읽기 기록의 서버 강제(개발에 연 책 포함)

- 파일: `scripts/db/play-method-round2/b2-book-read-rpc.up.sql`, sha256 `fef43ff86b58bf4a79ac504ed7d1935b807080cc85a19a99f00dac47f0684199`
- 되돌리기: `b2-book-read-rpc.down.sql`, sha256 `a4c024d2e037101c14b8803c45c7442403901e77bc2654846457afacf09fdf23`
  - B 되돌리기와 같은 글이다. 데이터를 지우지 않고, 직접 쓰기 정책을 지금 모습대로 되살린다.
- B와 다른 곳은 꾸러미 고르기 한 곳뿐이다.
  - 조건이 `status = 'approved'`에서 `status = 'approved' OR (edition_id IS NULL AND elements->>'release' = 'dev')`로 바뀐다.
  - 승인 꾸러미를 먼저 고른다.
  - 앱 서가(today-book-server)가 개발에 연 책을 고르는 규칙과 같다.
- 운영 꾸러미(release 표시 없음)의 draft는 받지 않는다. 운영에서 release dev 꾸러미를 막는 문은 앱 서버다(서가에 없는 책은 거절).
- 영향:
  - 새 함수 `play_record_book_read`(service_role만)
  - 정책 `play_book_reads_create` 삭제
  - authenticated의 INSERT 회수
  - 기존 행 2건은 그대로

### C2. 들머리 확인 기록의 서버 강제

- 파일: `scripts/db/play-method-round2/c2-unit-check-rpc.up.sql`, sha256 `d78fae0253d2d74c6da27870d597b0aea1cba370accf11936202d36e6f4e9822`
- 되돌리기: `c2-unit-check-rpc.down.sql`, sha256 `282e18fc0d19f0c8bcdfba7af53854398872bfe507a4e4a76ebbce30f9aa3fcc`
  - 데이터를 지우지 않는다. 정책 원문은 pg_policies에서 읽은 값이다.
- 하는 일:
  - 새 함수 `play_record_unit_check`(service_role만)
    - 아이 소유와 응답 모양(5칸, 0~5)을 확인한다.
    - 한 아이·한 유닛에 한 번만 받는다. 같은 응답의 재전송은 통과하고, 다른 응답은 거절한다.
  - 정책 `play_unit_checks_create` 삭제
  - authenticated의 INSERT 회수
- A(건너뛰기 표, play_curriculum_write)는 건드리지 않는다. 지금 0행이다.

### 차례

- 앱이 먼저 들어갔다(`7e483af31`).
  - 앱은 서버 함수를 먼저 부른다. 함수가 없는 DB(PGRST202·42883)에서만 지금처럼 직접 쓴다. 그래서 B2·C2를 적용하기 전이든 뒤든 기록이 끊기지 않는다.
  - 함수가 거절하면 직접 쓰기로 우회하지 않는다.
- 승인 뒤에 할 일:
  1. `apply_migration`으로 적용한다.
  2. 보호자 세션(authenticated)에서 두 표에 직접 INSERT가 막히는지(42501) 시험한다.
  3. 앱 경로의 기록이 서버 함수로 남는지 시험한다.

## 모름 · 한계

- **SQL은 실행해 보지 않았다.** 쓰기 금지 범위라서 함수 생성·트랜잭션 시험을 하지 않았다. 표현식(manifest 섬·유닛 위치, 낱말·낭독·빠른 쪽 계산)만 SELECT로 실제 데이터에 맞춰 봤다. 적용 전 dev에서 구문·시험 트랜잭션이 필요하다.
- **쪽별 체류 초는 여전히 기기 값이다.** DB는 범위만 강제한다. coverage는 앱 서버가 계산한 값을 그대로 믿는다(service_role만 부를 수 있음).
- **DB와 앱 계산이 다를 수 있다.** DB는 `release:'dev'` 꾸러미도 받는다. DB는 환경을 모르고, 서가 거름은 앱이 먼저 한다. 낭독 길이는 앱의 「문장 글이 쪽 글과 같을 때만」 검사를 하지 않아, 앱이 NULL로 둘 책에 값이 들어갈 수 있다.
- **섬 2~3 꾸러미가 언제 DB에 발행될지 모른다.** 그 전에는 A가 동작하지 않는다.

## 부록 — SQL 전문 (파일과 같은 글)

<details><summary><code>a-unit-skip.up.sql</code></summary>

```sql
-- scripts/db/play-method-round2/a-unit-skip.up.sql
-- 승인 대기(적용하지 않음). PLAY_METHOD_ALIGNMENT_DESIGN §3.5 「아는 유닛 건너뛰기」.
-- 1) play_unit_skips 표(건너뛴 유닛 기록, 들머리 확인 한 건에 묶임)
-- 2) play_unit_skip RPC(서버 전용) — 들머리 확인 저장 + 다섯 중 다섯이면 건너뛰기 기록
-- 3) play_curriculum_write — 건너뛴 유닛의 다섯 코스를 「연속 완료」로 세고, 다음 유닛의 퀴즈 통과 조건을 건너뛰기로도 채운다
-- 4) play_unit_checks 의 보호자 직접 INSERT 를 막는다(서버 채점만 남긴다)
-- 데이터를 지우지 않는다.
BEGIN;

CREATE TABLE public.play_unit_skips (
  child_id uuid NOT NULL,
  guardian_id uuid NOT NULL,
  unit_id text NOT NULL CHECK (unit_id ~ '^[a-zA-Z0-9:_-]{1,120}$'),
  unit_check_id uuid NOT NULL UNIQUE REFERENCES public.play_unit_checks(id) ON DELETE RESTRICT,
  skipped_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (child_id, unit_id),
  FOREIGN KEY (child_id, guardian_id) REFERENCES public.kids_child_profiles(id, guardian_id)
);
ALTER TABLE public.play_unit_skips ENABLE ROW LEVEL SECURITY;
CREATE POLICY play_unit_skips_read ON public.play_unit_skips FOR SELECT TO authenticated
  USING (guardian_id = (SELECT auth.uid()));
REVOKE ALL ON public.play_unit_skips FROM anon, authenticated;
GRANT SELECT ON public.play_unit_skips TO authenticated;

-- 들머리 확인은 서버(service_role)만 쓴다. 보호자 세션이 first_correct=5 를 직접 넣어 건너뛰지 못하게.
DROP POLICY IF EXISTS play_unit_checks_create ON public.play_unit_checks;
REVOKE INSERT ON public.play_unit_checks FROM authenticated;

-- 채점은 앱 서버가 들머리 묶음(apps/web/src/lib/play-factory/precheck, DB 밖)으로 한다. DB 는 호출자(service_role)·소유·때·자리를 강제한다.
CREATE OR REPLACE FUNCTION public.play_unit_skip(p_guardian uuid, p_child uuid, p_unit_id text, p_answers jsonb, p_first_correct integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
DECLARE
  manifest jsonb;
  unit_ids text[];
  unit_index integer;
  island_no bigint;
  base_ordinal integer;
  completed_count integer;
  prior public.play_unit_checks%ROWTYPE;
  check_id uuid;
  skipped boolean := false;
BEGIN
  IF auth.role() IS DISTINCT FROM 'service_role' THEN RAISE EXCEPTION 'Server writer required'; END IF;
  IF p_guardian IS NULL OR p_child IS NULL OR p_unit_id IS NULL OR p_unit_id !~ '^[a-zA-Z0-9:_-]{1,120}$'
     OR p_answers IS NULL OR jsonb_typeof(p_answers) <> 'array' OR jsonb_array_length(p_answers) <> 5
     OR p_first_correct IS NULL OR p_first_correct NOT BETWEEN 0 AND 5 THEN RAISE EXCEPTION 'Invalid unit check'; END IF;
  IF EXISTS (SELECT 1 FROM jsonb_array_elements(p_answers) a WHERE jsonb_typeof(a) <> 'object') THEN RAISE EXCEPTION 'Invalid answer shape'; END IF;
  -- 진도 쓰기와 같은 아이 행 잠금 — 코스 완료와 건너뛰기가 엇갈리지 않게.
  PERFORM 1 FROM public.kids_child_profiles WHERE id = p_child AND guardian_id = p_guardian FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Child ownership required'; END IF;
  -- 같은 응답의 재전송은 그대로 통과, 다른 응답은 거절(첫 응답은 바뀌지 않는다).
  SELECT * INTO prior FROM public.play_unit_checks WHERE child_id = p_child AND unit_id = p_unit_id;
  IF FOUND THEN
    IF prior.guardian_id <> p_guardian OR prior.answers <> p_answers OR prior.first_correct <> p_first_correct THEN RAISE EXCEPTION 'Immutable unit check conflict'; END IF;
    RETURN jsonb_build_object('check_id', prior.id, 'skipped', EXISTS (SELECT 1 FROM public.play_unit_skips WHERE child_id = p_child AND unit_id = p_unit_id));
  END IF;
  SELECT b.manifest INTO manifest FROM public.play_bundle_releases r JOIN public.play_content_bundles b ON b.id = r.bundle_id AND b.revision = r.bundle_revision WHERE r.channel = 'default';
  IF manifest IS NULL THEN RAISE EXCEPTION 'Published bundle required'; END IF;
  SELECT array_agg(u->>'id' ORDER BY n) INTO unit_ids FROM jsonb_array_elements(manifest->'units') WITH ORDINALITY x(u, n);
  unit_index := array_position(unit_ids, p_unit_id);
  IF unit_index IS NULL THEN RAISE EXCEPTION 'Published unit required'; END IF;
  -- 섬 번호 = 발행 꾸러미 islands 순번(앱 stairOfCourse 와 같은 계산). 들머리 확인은 섬 2~3 만.
  SELECT n INTO island_no FROM jsonb_array_elements(manifest->'islands') WITH ORDINALITY x(i, n)
   WHERE EXISTS (SELECT 1 FROM jsonb_array_elements(i->'levels') l WHERE l->'unitIds' ? p_unit_id);
  IF island_no IS NULL OR island_no NOT IN (2, 3) THEN RAISE EXCEPTION 'Unit check island required'; END IF;
  SELECT coalesce((SELECT start_ordinal FROM public.play_level_assignments WHERE child_id = p_child ORDER BY created_at DESC, id DESC LIMIT 1), 0) INTO base_ordinal;
  IF (unit_index - 1) * 5 < base_ordinal THEN RAISE EXCEPTION 'Unit before start'; END IF;
  completed_count := base_ordinal;
  WHILE EXISTS (SELECT 1 FROM public.kids_curriculum_progress WHERE child_id = p_child AND ordinal = completed_count AND completed_at IS NOT NULL)
     OR EXISTS (SELECT 1 FROM public.play_unit_skips WHERE child_id = p_child AND unit_id = unit_ids[completed_count / 5 + 1]) LOOP
    completed_count := completed_count + 1;
  END LOOP;
  -- 유닛 첫날 코스를 시작하기 전에만(앞 유닛이 모두 끝났고, 이 유닛의 첫 코스 기록이 없다).
  IF completed_count <> (unit_index - 1) * 5
     OR EXISTS (SELECT 1 FROM public.kids_curriculum_progress WHERE child_id = p_child AND ordinal = (unit_index - 1) * 5) THEN RAISE EXCEPTION 'Unit check must precede first course'; END IF;
  IF unit_index > base_ordinal / 5 + 1
     AND NOT EXISTS (SELECT 1 FROM public.kids_curriculum_quiz_receipts WHERE child_id = p_child AND unit_id = unit_ids[unit_index - 1] AND score >= 4)
     AND NOT EXISTS (SELECT 1 FROM public.play_unit_skips WHERE child_id = p_child AND unit_id = unit_ids[unit_index - 1]) THEN RAISE EXCEPTION 'Unit quiz pass required'; END IF;
  INSERT INTO public.play_unit_checks(child_id, guardian_id, unit_id, answers, first_correct)
  VALUES (p_child, p_guardian, p_unit_id, p_answers, p_first_correct) RETURNING id INTO check_id;
  -- 계단(단계) 마지막 유닛은 건너뛰지 않는다 — 단계 오르기 평가(play_require_level_boundary)의 자리를 그대로 둔다.
  IF p_first_correct = 5 AND NOT EXISTS (
       SELECT 1 FROM jsonb_array_elements(manifest->'islands') i CROSS JOIN LATERAL jsonb_array_elements(i->'levels') l
        WHERE l->'unitIds'->>(jsonb_array_length(l->'unitIds') - 1) = p_unit_id) THEN
    INSERT INTO public.play_unit_skips(child_id, guardian_id, unit_id, unit_check_id) VALUES (p_child, p_guardian, p_unit_id, check_id);
    skipped := true;
  END IF;
  RETURN jsonb_build_object('check_id', check_id, 'skipped', skipped);
END;
$function$;
REVOKE ALL ON FUNCTION public.play_unit_skip(uuid, uuid, text, jsonb, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.play_unit_skip(uuid, uuid, text, jsonb, integer) TO service_role;

-- play_curriculum_write: 바뀐 줄은 「round2 A」 셋뿐이다. 나머지는 2026-12-21 pg_get_functiondef 원문 그대로.
CREATE OR REPLACE FUNCTION public.play_curriculum_write(p_guardian uuid, p_child uuid, p_operation text, p_ordinal integer, p_revision text, p_activity_index integer DEFAULT NULL::integer, p_attempt_no integer DEFAULT NULL::integer, p_answers jsonb DEFAULT NULL::jsonb, p_score integer DEFAULT NULL::integer)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
DECLARE
  course_ids text[];
  unit_ids text[];
  manifest jsonb;
  authored jsonb;
  activity_total integer;
  authored_quiz jsonb;
  question jsonb;
  actual_score integer;
  base_ordinal integer;
  current_progress public.kids_curriculum_progress%ROWTYPE;
  prior_quiz public.kids_curriculum_quiz_receipts%ROWTYPE;
  replay public.kids_curriculum_quiz_receipts%ROWTYPE;
  completed_count integer;
  unit_index integer;
  stamp timestamptz := clock_timestamp();
  receipt_id uuid;
BEGIN
  IF auth.role() IS DISTINCT FROM 'service_role' THEN RAISE EXCEPTION 'Server writer required'; END IF;
  IF p_guardian IS NULL OR p_child IS NULL OR p_ordinal IS NULL OR p_ordinal < 0 OR p_revision IS NULL OR char_length(p_revision) NOT BETWEEN 1 AND 100 OR p_operation IS NULL OR p_operation NOT IN ('course','quiz','support') THEN RAISE EXCEPTION 'Invalid curriculum operation'; END IF;
  -- One child row lock serializes all completion/quiz/support operations, including retries.
  PERFORM 1 FROM public.kids_child_profiles WHERE id = p_child AND guardian_id = p_guardian FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Child ownership required'; END IF;
  SELECT b.manifest INTO manifest FROM public.play_bundle_releases r JOIN public.play_content_bundles b ON b.id=r.bundle_id AND b.revision=r.bundle_revision WHERE r.channel='default';
  IF manifest IS NULL THEN RAISE EXCEPTION 'Published bundle required'; END IF;
  SELECT array_agg(c->>'id' ORDER BY n) INTO course_ids FROM jsonb_array_elements(manifest->'courses') WITH ORDINALITY x(c,n);
  SELECT array_agg(u->>'id' ORDER BY n) INTO unit_ids FROM jsonb_array_elements(manifest->'units') WITH ORDINALITY x(u,n);
  IF p_ordinal>=array_length(course_ids,1) THEN RAISE EXCEPTION 'Published course required'; END IF;
  IF p_operation='course' THEN
    authored:=public.play_resolve_course(p_child,course_ids[p_ordinal+1],p_revision);
    activity_total:=jsonb_array_length(authored->'activities');
  END IF;
  SELECT coalesce((SELECT start_ordinal FROM public.play_level_assignments WHERE child_id=p_child ORDER BY created_at DESC,id DESC LIMIT 1),0) INTO base_ordinal;
  completed_count:=base_ordinal;
  -- round2 A (1/3): 건너뛴 유닛의 다섯 자리도 연속 완료로 센다.
  WHILE EXISTS(SELECT 1 FROM public.kids_curriculum_progress WHERE child_id=p_child AND ordinal=completed_count AND completed_at IS NOT NULL)
     OR EXISTS(SELECT 1 FROM public.play_unit_skips WHERE child_id=p_child AND unit_id=unit_ids[completed_count/5+1]) LOOP completed_count:=completed_count+1; END LOOP;
  unit_index := p_ordinal / 5 + 1;
  -- round2 A (2/3): 건너뛴 유닛에는 코스·퀴즈·도움을 쓰지 않는다.
  IF EXISTS(SELECT 1 FROM public.play_unit_skips WHERE child_id=p_child AND unit_id=unit_ids[unit_index]) THEN RAISE EXCEPTION 'Unit skipped'; END IF;
  IF p_operation = 'course' THEN
    IF p_activity_index IS NULL OR p_activity_index NOT BETWEEN 1 AND activity_total THEN RAISE EXCEPTION 'Invalid activity cursor'; END IF;
    SELECT * INTO current_progress FROM public.kids_curriculum_progress WHERE child_id = p_child AND ordinal = p_ordinal;
    IF FOUND THEN
      IF current_progress.revision <> p_revision THEN RAISE EXCEPTION 'Course revision changed'; END IF;
      IF p_activity_index <= current_progress.activity_index THEN RETURN NULL; END IF;
    END IF;
    IF p_ordinal <> completed_count OR p_activity_index <> coalesce(current_progress.activity_index,0) + 1 THEN RAISE EXCEPTION 'Course sequence required'; END IF;
    PERFORM public.play_require_level_boundary(p_child,manifest,p_ordinal,base_ordinal);
    IF p_answers IS NULL OR jsonb_typeof(p_answers)<>'object' OR p_answers->>'activityId' IS DISTINCT FROM authored->'activities'->(p_activity_index-1)->>'id' OR p_answers->>'kind' IS DISTINCT FROM authored->'activities'->(p_activity_index-1)->>'kind' OR jsonb_typeof(p_answers->'assisted') IS DISTINCT FROM 'boolean' THEN RAISE EXCEPTION 'Canonical activity receipt required'; END IF;
    IF EXISTS (SELECT 1 FROM public.kids_curriculum_progress WHERE child_id=p_child AND completed_at IS NOT NULL AND (completed_at AT TIME ZONE 'Asia/Seoul')::date >= (stamp AT TIME ZONE 'Asia/Seoul')::date) THEN RAISE EXCEPTION 'One course per KST day'; END IF;
    -- round2 A (3/3): 앞 유닛은 퀴즈 통과 또는 건너뛰기.
    IF unit_index > base_ordinal/5+1 AND NOT EXISTS (SELECT 1 FROM public.kids_curriculum_quiz_receipts WHERE child_id=p_child AND unit_id=unit_ids[unit_index-1] AND score>=4)
       AND NOT EXISTS (SELECT 1 FROM public.play_unit_skips WHERE child_id=p_child AND unit_id=unit_ids[unit_index-1]) THEN RAISE EXCEPTION 'Unit quiz pass required'; END IF;
    INSERT INTO public.kids_curriculum_progress(child_id,guardian_id,ordinal,course_id,revision,activity_index,completed_at,activity_count)
    VALUES(p_child,p_guardian,p_ordinal,course_ids[p_ordinal+1],p_revision,p_activity_index,CASE WHEN p_activity_index=activity_total THEN stamp ELSE NULL END,activity_total)
    ON CONFLICT(child_id,ordinal) DO UPDATE SET activity_index=EXCLUDED.activity_index, completed_at=EXCLUDED.completed_at;
    INSERT INTO public.play_activity_receipts(child_id,guardian_id,course_id,revision,activity_id,activity_index,response) VALUES(p_child,p_guardian,course_ids[p_ordinal+1],p_revision,p_answers->>'activityId',p_activity_index,p_answers);
    RETURN NULL;
  END IF;
  IF p_ordinal % 5 <> 4 OR completed_count < unit_index * 5 THEN RAISE EXCEPTION 'Five courses required'; END IF;
  SELECT * INTO prior_quiz FROM public.kids_curriculum_quiz_receipts WHERE child_id=p_child AND unit_id=unit_ids[unit_index] ORDER BY attempt_no DESC LIMIT 1;
  IF prior_quiz.id IS NOT NULL AND prior_quiz.revision IS DISTINCT FROM p_revision THEN RAISE EXCEPTION 'Started quiz revision is immutable'; END IF;
  SELECT q INTO authored_quiz FROM public.play_content_bundles b CROSS JOIN LATERAL jsonb_array_elements(b.manifest->'quizzes') q WHERE q->>'unitId'=unit_ids[unit_index] AND q->>'revision'=p_revision LIMIT 1;
  IF authored_quiz IS NULL OR (prior_quiz.id IS NULL AND NOT EXISTS(SELECT 1 FROM jsonb_array_elements(manifest->'quizzes') q WHERE q->>'unitId'=unit_ids[unit_index] AND q->>'revision'=p_revision)) THEN RAISE EXCEPTION 'Published quiz required'; END IF;
  IF p_operation = 'support' THEN
    IF prior_quiz.id IS NULL OR prior_quiz.attempt_no IS DISTINCT FROM p_attempt_no OR prior_quiz.revision <> p_revision OR prior_quiz.score>=4 THEN RAISE EXCEPTION 'Failed receipt required'; END IF;
    IF p_activity_index IS NULL OR p_activity_index NOT BETWEEN 1 AND 5 OR p_answers IS NULL OR jsonb_typeof(p_answers)<>'object' OR jsonb_typeof(p_answers->'questionId') IS DISTINCT FROM 'string' OR jsonb_typeof(p_answers->'choiceWord') IS DISTINCT FROM 'string' THEN RAISE EXCEPTION 'Support response required'; END IF;
    question:=authored_quiz->'questions'->(p_activity_index-1);
    IF p_answers->>'questionId' IS DISTINCT FROM question->>'id' OR p_answers->>'choiceWord' IS DISTINCT FROM question->>'answer' THEN RAISE EXCEPTION 'Authored support response required'; END IF;
    IF p_activity_index <= jsonb_array_length(prior_quiz.support_answers) THEN
      IF prior_quiz.support_answers->(p_activity_index-1) <> p_answers THEN RAISE EXCEPTION 'Support response conflict'; END IF;
      RETURN prior_quiz.id;
    END IF;
    IF p_activity_index <> jsonb_array_length(prior_quiz.support_answers)+1 THEN RAISE EXCEPTION 'Support sequence required'; END IF;
    UPDATE public.kids_curriculum_quiz_receipts SET support_answers=support_answers || jsonb_build_array(p_answers), support_completed_at=CASE WHEN p_activity_index=5 THEN stamp ELSE NULL END WHERE id=prior_quiz.id;
    RETURN prior_quiz.id;
  END IF;
  IF p_attempt_no IS NULL OR p_attempt_no < 1 OR p_answers IS NULL OR jsonb_typeof(p_answers) <> 'array' OR jsonb_array_length(p_answers) <> 5 OR p_score IS NULL OR p_score NOT BETWEEN 0 AND 5 THEN RAISE EXCEPTION 'Invalid quiz answers'; END IF;
  IF EXISTS (SELECT 1 FROM jsonb_array_elements(p_answers) a WHERE jsonb_typeof(a) <> 'object' OR jsonb_typeof(a->'questionId') IS DISTINCT FROM 'string' OR jsonb_typeof(a->'choiceWord') IS DISTINCT FROM 'string') THEN RAISE EXCEPTION 'Invalid answer shape'; END IF;
  IF EXISTS(SELECT 1 FROM jsonb_array_elements(p_answers) WITH ORDINALITY x(a,n) WHERE a->>'questionId' IS DISTINCT FROM authored_quiz->'questions'->(n::integer-1)->>'id' OR NOT EXISTS(SELECT 1 FROM jsonb_array_elements(authored_quiz->'questions'->(n::integer-1)->'choices') c WHERE c->>'word'=a->>'choiceWord')) THEN RAISE EXCEPTION 'Authored quiz response required'; END IF;
  SELECT count(*) INTO actual_score FROM jsonb_array_elements(p_answers) WITH ORDINALITY x(a,n) WHERE a->>'choiceWord'=authored_quiz->'questions'->(n::integer-1)->>'answer';
  IF actual_score<>p_score THEN RAISE EXCEPTION 'Server grade mismatch'; END IF;
  SELECT * INTO replay FROM public.kids_curriculum_quiz_receipts WHERE child_id=p_child AND unit_id=unit_ids[unit_index] AND attempt_no=p_attempt_no;
  IF FOUND THEN
    IF replay.revision <> p_revision OR replay.answers <> p_answers OR replay.score <> p_score THEN RAISE EXCEPTION 'Immutable quiz response conflict'; END IF;
    RETURN replay.id;
  END IF;
  IF p_attempt_no <> coalesce(prior_quiz.attempt_no,0)+1 OR (prior_quiz.id IS NOT NULL AND (prior_quiz.score>=4 OR prior_quiz.support_completed_at IS NULL OR prior_quiz.revision<>p_revision)) THEN RAISE EXCEPTION 'Support before retry required'; END IF;
  INSERT INTO public.kids_curriculum_quiz_receipts(child_id,guardian_id,unit_id,revision,attempt_no,answers,score,assisted,submitted_at)
  VALUES(p_child,p_guardian,unit_ids[unit_index],p_revision,p_attempt_no,p_answers,p_score,p_attempt_no>1,stamp) RETURNING id INTO receipt_id;
  RETURN receipt_id;
END;
$function$;

COMMIT;
```

</details>

<details><summary><code>a-unit-skip.down.sql</code></summary>

```sql
-- scripts/db/play-method-round2/a-unit-skip.down.sql
-- a-unit-skip.up.sql 되돌리기(승인 대기 · 적용하지 않음). 데이터를 지우지 않는다:
-- 건너뛰기 기록이 한 건이라도 있으면 멈춘다(그 아이의 진도가 건너뛴 유닛 자리에서 끊기기 때문 — 별도 결정 필요).
-- play_unit_checks 행은 그대로 둔다. 1차 되돌리기(scripts/db/play-method/rollback.sql)보다 먼저 돌린다(FK).
BEGIN;

DO $guard$
BEGIN
  IF EXISTS (SELECT 1 FROM public.play_unit_skips) THEN
    RAISE EXCEPTION 'play_unit_skips has rows — rollback would break curriculum continuity; decide separately';
  END IF;
END
$guard$;

-- play_curriculum_write: 2026-12-21 pg_get_functiondef 원문으로 되돌린다.
CREATE OR REPLACE FUNCTION public.play_curriculum_write(p_guardian uuid, p_child uuid, p_operation text, p_ordinal integer, p_revision text, p_activity_index integer DEFAULT NULL::integer, p_attempt_no integer DEFAULT NULL::integer, p_answers jsonb DEFAULT NULL::jsonb, p_score integer DEFAULT NULL::integer)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
DECLARE
  course_ids text[];
  unit_ids text[];
  manifest jsonb;
  authored jsonb;
  activity_total integer;
  authored_quiz jsonb;
  question jsonb;
  actual_score integer;
  base_ordinal integer;
  current_progress public.kids_curriculum_progress%ROWTYPE;
  prior_quiz public.kids_curriculum_quiz_receipts%ROWTYPE;
  replay public.kids_curriculum_quiz_receipts%ROWTYPE;
  completed_count integer;
  unit_index integer;
  stamp timestamptz := clock_timestamp();
  receipt_id uuid;
BEGIN
  IF auth.role() IS DISTINCT FROM 'service_role' THEN RAISE EXCEPTION 'Server writer required'; END IF;
  IF p_guardian IS NULL OR p_child IS NULL OR p_ordinal IS NULL OR p_ordinal < 0 OR p_revision IS NULL OR char_length(p_revision) NOT BETWEEN 1 AND 100 OR p_operation IS NULL OR p_operation NOT IN ('course','quiz','support') THEN RAISE EXCEPTION 'Invalid curriculum operation'; END IF;
  -- One child row lock serializes all completion/quiz/support operations, including retries.
  PERFORM 1 FROM public.kids_child_profiles WHERE id = p_child AND guardian_id = p_guardian FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Child ownership required'; END IF;
  SELECT b.manifest INTO manifest FROM public.play_bundle_releases r JOIN public.play_content_bundles b ON b.id=r.bundle_id AND b.revision=r.bundle_revision WHERE r.channel='default';
  IF manifest IS NULL THEN RAISE EXCEPTION 'Published bundle required'; END IF;
  SELECT array_agg(c->>'id' ORDER BY n) INTO course_ids FROM jsonb_array_elements(manifest->'courses') WITH ORDINALITY x(c,n);
  SELECT array_agg(u->>'id' ORDER BY n) INTO unit_ids FROM jsonb_array_elements(manifest->'units') WITH ORDINALITY x(u,n);
  IF p_ordinal>=array_length(course_ids,1) THEN RAISE EXCEPTION 'Published course required'; END IF;
  IF p_operation='course' THEN
    authored:=public.play_resolve_course(p_child,course_ids[p_ordinal+1],p_revision);
    activity_total:=jsonb_array_length(authored->'activities');
  END IF;
  SELECT coalesce((SELECT start_ordinal FROM public.play_level_assignments WHERE child_id=p_child ORDER BY created_at DESC,id DESC LIMIT 1),0) INTO base_ordinal;
  completed_count:=base_ordinal;
  WHILE EXISTS(SELECT 1 FROM public.kids_curriculum_progress WHERE child_id=p_child AND ordinal=completed_count AND completed_at IS NOT NULL) LOOP completed_count:=completed_count+1; END LOOP;
  unit_index := p_ordinal / 5 + 1;
  IF p_operation = 'course' THEN
    IF p_activity_index IS NULL OR p_activity_index NOT BETWEEN 1 AND activity_total THEN RAISE EXCEPTION 'Invalid activity cursor'; END IF;
    SELECT * INTO current_progress FROM public.kids_curriculum_progress WHERE child_id = p_child AND ordinal = p_ordinal;
    IF FOUND THEN
      IF current_progress.revision <> p_revision THEN RAISE EXCEPTION 'Course revision changed'; END IF;
      IF p_activity_index <= current_progress.activity_index THEN RETURN NULL; END IF;
    END IF;
    IF p_ordinal <> completed_count OR p_activity_index <> coalesce(current_progress.activity_index,0) + 1 THEN RAISE EXCEPTION 'Course sequence required'; END IF;
    PERFORM public.play_require_level_boundary(p_child,manifest,p_ordinal,base_ordinal);
    IF p_answers IS NULL OR jsonb_typeof(p_answers)<>'object' OR p_answers->>'activityId' IS DISTINCT FROM authored->'activities'->(p_activity_index-1)->>'id' OR p_answers->>'kind' IS DISTINCT FROM authored->'activities'->(p_activity_index-1)->>'kind' OR jsonb_typeof(p_answers->'assisted') IS DISTINCT FROM 'boolean' THEN RAISE EXCEPTION 'Canonical activity receipt required'; END IF;
    IF EXISTS (SELECT 1 FROM public.kids_curriculum_progress WHERE child_id=p_child AND completed_at IS NOT NULL AND (completed_at AT TIME ZONE 'Asia/Seoul')::date >= (stamp AT TIME ZONE 'Asia/Seoul')::date) THEN RAISE EXCEPTION 'One course per KST day'; END IF;
    IF unit_index > base_ordinal/5+1 AND NOT EXISTS (SELECT 1 FROM public.kids_curriculum_quiz_receipts WHERE child_id=p_child AND unit_id=unit_ids[unit_index-1] AND score>=4) THEN RAISE EXCEPTION 'Unit quiz pass required'; END IF;
    INSERT INTO public.kids_curriculum_progress(child_id,guardian_id,ordinal,course_id,revision,activity_index,completed_at,activity_count)
    VALUES(p_child,p_guardian,p_ordinal,course_ids[p_ordinal+1],p_revision,p_activity_index,CASE WHEN p_activity_index=activity_total THEN stamp ELSE NULL END,activity_total)
    ON CONFLICT(child_id,ordinal) DO UPDATE SET activity_index=EXCLUDED.activity_index, completed_at=EXCLUDED.completed_at;
    INSERT INTO public.play_activity_receipts(child_id,guardian_id,course_id,revision,activity_id,activity_index,response) VALUES(p_child,p_guardian,course_ids[p_ordinal+1],p_revision,p_answers->>'activityId',p_activity_index,p_answers);
    RETURN NULL;
  END IF;
  IF p_ordinal % 5 <> 4 OR completed_count < unit_index * 5 THEN RAISE EXCEPTION 'Five courses required'; END IF;
  SELECT * INTO prior_quiz FROM public.kids_curriculum_quiz_receipts WHERE child_id=p_child AND unit_id=unit_ids[unit_index] ORDER BY attempt_no DESC LIMIT 1;
  IF prior_quiz.id IS NOT NULL AND prior_quiz.revision IS DISTINCT FROM p_revision THEN RAISE EXCEPTION 'Started quiz revision is immutable'; END IF;
  SELECT q INTO authored_quiz FROM public.play_content_bundles b CROSS JOIN LATERAL jsonb_array_elements(b.manifest->'quizzes') q WHERE q->>'unitId'=unit_ids[unit_index] AND q->>'revision'=p_revision LIMIT 1;
  IF authored_quiz IS NULL OR (prior_quiz.id IS NULL AND NOT EXISTS(SELECT 1 FROM jsonb_array_elements(manifest->'quizzes') q WHERE q->>'unitId'=unit_ids[unit_index] AND q->>'revision'=p_revision)) THEN RAISE EXCEPTION 'Published quiz required'; END IF;
  IF p_operation = 'support' THEN
    IF prior_quiz.id IS NULL OR prior_quiz.attempt_no IS DISTINCT FROM p_attempt_no OR prior_quiz.revision <> p_revision OR prior_quiz.score>=4 THEN RAISE EXCEPTION 'Failed receipt required'; END IF;
    IF p_activity_index IS NULL OR p_activity_index NOT BETWEEN 1 AND 5 OR p_answers IS NULL OR jsonb_typeof(p_answers)<>'object' OR jsonb_typeof(p_answers->'questionId') IS DISTINCT FROM 'string' OR jsonb_typeof(p_answers->'choiceWord') IS DISTINCT FROM 'string' THEN RAISE EXCEPTION 'Support response required'; END IF;
    question:=authored_quiz->'questions'->(p_activity_index-1);
    IF p_answers->>'questionId' IS DISTINCT FROM question->>'id' OR p_answers->>'choiceWord' IS DISTINCT FROM question->>'answer' THEN RAISE EXCEPTION 'Authored support response required'; END IF;
    IF p_activity_index <= jsonb_array_length(prior_quiz.support_answers) THEN
      IF prior_quiz.support_answers->(p_activity_index-1) <> p_answers THEN RAISE EXCEPTION 'Support response conflict'; END IF;
      RETURN prior_quiz.id;
    END IF;
    IF p_activity_index <> jsonb_array_length(prior_quiz.support_answers)+1 THEN RAISE EXCEPTION 'Support sequence required'; END IF;
    UPDATE public.kids_curriculum_quiz_receipts SET support_answers=support_answers || jsonb_build_array(p_answers), support_completed_at=CASE WHEN p_activity_index=5 THEN stamp ELSE NULL END WHERE id=prior_quiz.id;
    RETURN prior_quiz.id;
  END IF;
  IF p_attempt_no IS NULL OR p_attempt_no < 1 OR p_answers IS NULL OR jsonb_typeof(p_answers) <> 'array' OR jsonb_array_length(p_answers) <> 5 OR p_score IS NULL OR p_score NOT BETWEEN 0 AND 5 THEN RAISE EXCEPTION 'Invalid quiz answers'; END IF;
  IF EXISTS (SELECT 1 FROM jsonb_array_elements(p_answers) a WHERE jsonb_typeof(a) <> 'object' OR jsonb_typeof(a->'questionId') IS DISTINCT FROM 'string' OR jsonb_typeof(a->'choiceWord') IS DISTINCT FROM 'string') THEN RAISE EXCEPTION 'Invalid answer shape'; END IF;
  IF EXISTS(SELECT 1 FROM jsonb_array_elements(p_answers) WITH ORDINALITY x(a,n) WHERE a->>'questionId' IS DISTINCT FROM authored_quiz->'questions'->(n::integer-1)->>'id' OR NOT EXISTS(SELECT 1 FROM jsonb_array_elements(authored_quiz->'questions'->(n::integer-1)->'choices') c WHERE c->>'word'=a->>'choiceWord')) THEN RAISE EXCEPTION 'Authored quiz response required'; END IF;
  SELECT count(*) INTO actual_score FROM jsonb_array_elements(p_answers) WITH ORDINALITY x(a,n) WHERE a->>'choiceWord'=authored_quiz->'questions'->(n::integer-1)->>'answer';
  IF actual_score<>p_score THEN RAISE EXCEPTION 'Server grade mismatch'; END IF;
  SELECT * INTO replay FROM public.kids_curriculum_quiz_receipts WHERE child_id=p_child AND unit_id=unit_ids[unit_index] AND attempt_no=p_attempt_no;
  IF FOUND THEN
    IF replay.revision <> p_revision OR replay.answers <> p_answers OR replay.score <> p_score THEN RAISE EXCEPTION 'Immutable quiz response conflict'; END IF;
    RETURN replay.id;
  END IF;
  IF p_attempt_no <> coalesce(prior_quiz.attempt_no,0)+1 OR (prior_quiz.id IS NOT NULL AND (prior_quiz.score>=4 OR prior_quiz.support_completed_at IS NULL OR prior_quiz.revision<>p_revision)) THEN RAISE EXCEPTION 'Support before retry required'; END IF;
  INSERT INTO public.kids_curriculum_quiz_receipts(child_id,guardian_id,unit_id,revision,attempt_no,answers,score,assisted,submitted_at)
  VALUES(p_child,p_guardian,unit_ids[unit_index],p_revision,p_attempt_no,p_answers,p_score,p_attempt_no>1,stamp) RETURNING id INTO receipt_id;
  RETURN receipt_id;
END;
$function$;

DROP FUNCTION IF EXISTS public.play_unit_skip(uuid, uuid, text, jsonb, integer);
DROP TABLE IF EXISTS public.play_unit_skips;

-- 보호자 직접 INSERT 를 1차(20261221100000) 상태로 되돌린다.
GRANT INSERT ON public.play_unit_checks TO authenticated;
DROP POLICY IF EXISTS play_unit_checks_create ON public.play_unit_checks;
CREATE POLICY play_unit_checks_create ON public.play_unit_checks FOR INSERT TO authenticated
  WITH CHECK (guardian_id = (SELECT auth.uid()));

COMMIT;
```

</details>

<details><summary><code>b-book-read-rpc.up.sql</code></summary>

```sql
-- scripts/db/play-method-round2/b-book-read-rpc.up.sql
-- 승인 대기(적용하지 않음). 읽기 기록(play_book_reads)의 서버 강제 — PLAY_METHOD_ALIGNMENT_DESIGN §3.4·§3.6.
-- 1) play_record_book_read RPC(서버 전용) — 소유 확인, 승인 꾸러미에서 낱말 수·쪽 수·낭독 길이·정답을 DB 가 계산
-- 2) play_book_reads 의 보호자 직접 INSERT 를 막는다
-- 데이터를 지우지 않는다. 기존 행 2건은 그대로.
BEGIN;

CREATE OR REPLACE FUNCTION public.play_record_book_read(
  p_guardian uuid,
  p_child uuid,
  p_book_id text,
  p_way text,
  p_source text,
  p_responses jsonb DEFAULT '[]'::jsonb,
  p_page_seconds jsonb DEFAULT NULL,
  p_coverage numeric DEFAULT NULL
)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
DECLARE
  elements jsonb;
  level integer;
  base_way text;
  way text;
  stored_mode text;
  pages integer;
  words integer;
  listened integer;
  quick integer;
  question_limit integer;
  responses jsonb;
  stamp timestamptz := clock_timestamp();
  read_id uuid;
BEGIN
  IF auth.role() IS DISTINCT FROM 'service_role' THEN RAISE EXCEPTION 'Server writer required'; END IF;
  IF p_guardian IS NULL OR p_child IS NULL OR p_book_id IS NULL OR p_book_id !~ '^[a-zA-Z0-9:_-]{1,120}$'
     OR p_way IS NULL OR p_way NOT IN ('alone', 'together', 'aloud', 'listen')
     OR p_source IS NULL OR p_source NOT IN ('today', 'more', 'shelf', 'listen-only')
     OR (p_way = 'listen') <> (p_source = 'listen-only')
     OR (p_coverage IS NOT NULL AND (p_coverage < 0 OR p_coverage > 1)) THEN RAISE EXCEPTION 'Invalid book read'; END IF;
  IF p_responses IS NULL OR jsonb_typeof(p_responses) <> 'array' OR jsonb_array_length(p_responses) > 10 THEN RAISE EXCEPTION 'Invalid responses'; END IF;
  IF p_page_seconds IS NOT NULL AND (jsonb_typeof(p_page_seconds) <> 'array' OR jsonb_array_length(p_page_seconds) > 500) THEN RAISE EXCEPTION 'Invalid page seconds'; END IF;
  -- 아이 행 잠금: 같은 아이의 듣기만 중복 확인과 쓰기를 한 줄로 세운다.
  PERFORM 1 FROM public.kids_child_profiles WHERE id = p_child AND guardian_id = p_guardian FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Child ownership required'; END IF;

  -- 승인 꾸러미(앱 서가와 같은 순서: 책별 최신 판).
  SELECT b.elements INTO elements FROM public.play_book_bundles b
   WHERE b.status = 'approved' AND b.book_id::text = p_book_id
   ORDER BY b.revision DESC, b.updated_at DESC LIMIT 1;
  IF elements IS NULL THEN RAISE EXCEPTION 'Approved book required'; END IF;
  IF jsonb_typeof(elements->'level') <> 'number' OR (elements->>'level') !~ '^[1-6]$' THEN RAISE EXCEPTION 'Book level required'; END IF;
  level := (elements->>'level')::integer;
  IF jsonb_typeof(elements->'page_words') IS DISTINCT FROM 'array' THEN RAISE EXCEPTION 'Book pages required'; END IF;
  pages := jsonb_array_length(elements->'page_words');
  IF pages NOT BETWEEN 1 AND 500 THEN RAISE EXCEPTION 'Book pages required'; END IF;

  -- 낱말 수: 꾸러미 word_count(1..100000 정수)가 있으면 그것, 없으면 쪽 글의 영어 낱말(앱 bookWordCount 와 같은 규칙).
  IF jsonb_typeof(elements->'word_count') = 'number' AND (elements->>'word_count') ~ '^[0-9]{1,6}$' AND (elements->>'word_count')::integer BETWEEN 1 AND 100000 THEN
    words := (elements->>'word_count')::integer;
  ELSE
    SELECT least(100000, count(*))::integer INTO words
      FROM jsonb_array_elements(elements->'page_words') p
      CROSS JOIN LATERAL regexp_matches(coalesce(p->>'text', ''), '[A-Za-z]+(?:''[A-Za-z]+)?', 'g') m;
  END IF;

  -- 낭독 길이: narration_v2 문장마다 이야기(없으면 또렷한) 클립 초의 합. 클립 없는 문장이나 문장 없는 쪽이 있으면 재지 않음(NULL).
  IF jsonb_typeof(elements->'narration_v2'->'sentences') = 'array'
     AND jsonb_array_length(elements->'narration_v2'->'sentences') > 0
     AND NOT EXISTS (SELECT 1 FROM jsonb_array_elements(elements->'narration_v2'->'sentences') s
                      WHERE CASE WHEN jsonb_typeof(coalesce(s->'story'->'seconds', s->'clear'->'seconds')) = 'number'
                                 THEN coalesce(s->'story'->>'seconds', s->'clear'->>'seconds')::numeric < 0 ELSE true END)
     AND NOT EXISTS (SELECT 1 FROM jsonb_array_elements(elements->'page_words') p
                      WHERE NOT EXISTS (SELECT 1 FROM jsonb_array_elements(elements->'narration_v2'->'sentences') s WHERE s->'page' = p->'page')) THEN
    SELECT least(7200, greatest(0, round(sum(coalesce(s->'story'->>'seconds', s->'clear'->>'seconds')::numeric))))::integer INTO listened
      FROM jsonb_array_elements(elements->'narration_v2'->'sentences') s;
  ELSE
    listened := NULL;
  END IF;

  IF p_way = 'listen' THEN
    -- 듣기만: 이미 읽은 책만, 같은 책·같은 한국 날짜는 한 번. 들을 길이를 모르면 기록하지 않는다.
    IF NOT EXISTS (SELECT 1 FROM public.play_book_reads WHERE child_id = p_child AND book_id = p_book_id AND way IS DISTINCT FROM 'listen') THEN RAISE EXCEPTION 'Read before listen required'; END IF;
    IF jsonb_array_length(p_responses) > 0 OR p_page_seconds IS NOT NULL THEN RAISE EXCEPTION 'Listen-only takes no responses'; END IF;
    IF listened IS NULL THEN RETURN NULL; END IF;
    IF EXISTS (SELECT 1 FROM public.play_book_reads WHERE child_id = p_child AND book_id = p_book_id AND way = 'listen'
                AND (read_at AT TIME ZONE 'Asia/Seoul')::date = (stamp AT TIME ZONE 'Asia/Seoul')::date) THEN RETURN NULL; END IF;
    INSERT INTO public.play_book_reads(child_id, guardian_id, book_id, mode, question_first_responses, coverage, read_at, way, source, word_count, listened_seconds)
    VALUES (p_child, p_guardian, p_book_id, 'aloud', '[]'::jsonb, NULL, stamp, 'listen', 'listen-only', words, listened)
    RETURNING id INTO read_id;
    RETURN read_id;
  END IF;

  -- 방식은 섬 기본보다 어렵게 기록하지 않는다(앱 clampWay). mode 칸은 storedBookMode 규칙.
  base_way := CASE WHEN level <= 2 THEN 'aloud' WHEN level <= 4 THEN 'together' ELSE 'alone' END;
  way := CASE WHEN array_position(ARRAY['aloud', 'together', 'alone'], p_way) <= array_position(ARRAY['aloud', 'together', 'alone'], base_way) THEN p_way ELSE base_way END;
  stored_mode := CASE WHEN way = 'alone' AND base_way = 'alone' THEN 'alone' ELSE 'aloud' END;

  -- 질문 수: 오늘의 책 = 섬 1~2 하나·섬 3~6 셋, 한 권 더 = 하나까지, 내 책장 = 없음. 정답은 꾸러미 motto_questions 로 DB 가 판정.
  question_limit := CASE p_source WHEN 'shelf' THEN 0 WHEN 'more' THEN least(1, CASE WHEN level <= 2 THEN 1 ELSE 3 END) ELSE CASE WHEN level <= 2 THEN 1 ELSE 3 END END;
  IF jsonb_array_length(p_responses) > question_limit THEN RAISE EXCEPTION 'Too many responses'; END IF;
  IF EXISTS (SELECT 1 FROM jsonb_array_elements(p_responses) r
              WHERE CASE WHEN jsonb_typeof(r) = 'object' AND jsonb_typeof(r->'index') = 'number' AND (r->>'index') ~ '^[0-9]$' AND jsonb_typeof(r->'choice') = 'string'
                         THEN (r->>'index')::integer >= coalesce(jsonb_array_length(CASE WHEN jsonb_typeof(elements->'motto_questions') = 'array' THEN elements->'motto_questions' END), 0)
                              OR char_length(r->>'choice') > 500
                         ELSE true END)
     OR (SELECT count(DISTINCT r->>'index') FROM jsonb_array_elements(p_responses) r) <> jsonb_array_length(p_responses) THEN RAISE EXCEPTION 'Invalid responses'; END IF;
  SELECT coalesce(jsonb_agg(jsonb_build_object('index', (r->>'index')::integer, 'choice', r->>'choice',
           'correct', coalesce(elements->'motto_questions'->((r->>'index')::integer)->>'answer' = r->>'choice', false)) ORDER BY n), '[]'::jsonb)
    INTO responses FROM jsonb_array_elements(p_responses) WITH ORDINALITY x(r, n);

  -- 빠른 쪽: 앞 pages 개 값 중 숫자가 아니거나 2초 미만 + 모자란 쪽(값이 없으면 모든 쪽). 체류 초는 기기 값이라 범위만 강제한다.
  SELECT count(*) FILTER (WHERE CASE WHEN jsonb_typeof(v) = 'number' THEN (v::text)::numeric < 2 ELSE true END)::integer
       + greatest(0, pages - count(*)::integer)
    INTO quick
    FROM (SELECT v FROM jsonb_array_elements(coalesce(p_page_seconds, '[]'::jsonb)) WITH ORDINALITY x(v, n) WHERE n <= pages) t;
  quick := least(pages, quick);

  INSERT INTO public.play_book_reads(child_id, guardian_id, book_id, mode, question_first_responses, coverage, read_at, way, source, word_count, listened_seconds, page_count, quick_pages)
  VALUES (p_child, p_guardian, p_book_id, stored_mode, responses, p_coverage, stamp, way, p_source, words,
          CASE WHEN way = 'aloud' THEN listened END, pages, quick)
  RETURNING id INTO read_id;
  RETURN read_id;
END;
$function$;
REVOKE ALL ON FUNCTION public.play_record_book_read(uuid, uuid, text, text, text, jsonb, jsonb, numeric) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.play_record_book_read(uuid, uuid, text, text, text, jsonb, jsonb, numeric) TO service_role;

-- 보호자 세션의 직접 쓰기를 막는다(읽기 정책 play_book_reads_read 는 그대로).
DROP POLICY IF EXISTS play_book_reads_create ON public.play_book_reads;
REVOKE INSERT ON public.play_book_reads FROM authenticated;

COMMIT;
```

</details>

<details><summary><code>b-book-read-rpc.down.sql</code></summary>

```sql
-- scripts/db/play-method-round2/b-book-read-rpc.down.sql
-- b-book-read-rpc.up.sql 되돌리기(승인 대기 · 적용하지 않음). 데이터를 지우지 않는다 — RPC 로 쓴 행은 그대로 남는다.
-- 보호자 직접 INSERT 를 1차(20261221100000) 이전과 같은 상태로 되돌린다.
BEGIN;

GRANT INSERT ON public.play_book_reads TO authenticated;
DROP POLICY IF EXISTS play_book_reads_create ON public.play_book_reads;
CREATE POLICY play_book_reads_create ON public.play_book_reads FOR INSERT TO authenticated
  WITH CHECK (guardian_id = (SELECT auth.uid()));

DROP FUNCTION IF EXISTS public.play_record_book_read(uuid, uuid, text, text, text, jsonb, jsonb, numeric);

COMMIT;
```

</details>
