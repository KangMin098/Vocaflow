# R0 Cycle 7 — run_ref 없는 공개 단어장 새 버전 재생산 (준비만, 미적용)

- 사용자 결정 2026-11-12: 「새 버전으로 재생산」. 같은 날 후속 결정 세 가지가 반영돼 있다(아래 「반영한 결정」). 이 문서와 SQL은 **준비물**이고, DB 쓰기는 0이다.
- 도서·지문 SQL: `docs/final/review/wordset-republish-20261112.sql`
  - SHA-256: `ff4e808c0428fa3a5cc705a71cba108a7722b9bacbb04a5a9f0653d6825f6de4`
- themed SQL 생성: `scripts/vcb/c7-themed-republish.mts`. DB는 읽기만 한다. 생성기는 `apps/web/src/lib/vcb/compose/republish-sql.ts`.
- 증명 테스트(PGlite, dev DB 아님): `apps/web/src/lib/library/__tests__/wordset-republish-20261112.pglite.test.ts` 7건.

## 대상 실측 (2026-11-12 read-only, vocaflow-dev)

조건: `is_published AND source_run_id IS NULL AND lineage.run_ref 빈 값` = **4,186**. 4,186건 모두 `lineage.underivable_marked='20261112'` 표식이 있다.

| 분류 | 세트 | 처리 | 옛 판 구독 |
|---|---:|---|---:|
| library_book | 4,007 (273권, 모두 published) | 새 버전 재생산. 빈 선택 챕터·게이트 FAIL은 skip(옛 판 공개 유지) | 83 (77세트·3명) |
| library_article 재생산 가능 | 119 (선택 0행 0, 새 단어 3,664) | 새 버전 재생산 | 5 (5세트·2명) |
| library_article 재생산 불가 | 54 (archived 53 + ready 1) | **비공개** `c7_unpublish_20261112` | **1** (행 유지) |
| themed | 6 (컴포저 산출) | 컴포저 재실행 → 생성 SQL | 0 |

이전 추정치(지문 67·기타 약 112)는 실측과 다르다. 실측은 지문 173·themed 6이다. 도서의 빈 선택 챕터는 표본 4권(70챕터)에서 0이었다. 정확한 값은 배치가 남기는 `c7_republish_skip.reason`으로 집계된다(검증 3-c).

## 반영한 결정 (2026-11-12 후속)

1. **구독 이전**: 재생산된 세트의 구독은 `set_id`를 새 버전으로 옮긴다(H 블록의 `pg_temp.c7_supersede`). 구독 행을 삭제하거나 새로 만들지 않는다.
   - 옮긴 user_id는 새 행의 `curation_query.republish_moved_subs`에 남긴다.
   - `subscriber_count`는 UPDATE 트리거가 없어서 직접 옮긴다(새 판에 +n, 옛 판에 -n).
   - 같은 사용자가 새 버전을 이미 구독 중이면, 옛 구독 행을 그대로 두고 `republish_sub_conflicts`에 남기며 NOTICE를 낸다. 그 사용자는 새 판 구독을 이미 갖고 있다. 새 버전은 이 배치 안에서 막 생긴 행이라 실제로는 0건이 예상된다.
   - 이전 대상은 88건(도서 83 + 지문 5)으로 예상한다.
2. **재생산 불가 지문 54건 비공개**: `curation_query.c7_unpublish={marker:'c7_unpublish_20261112', reason}`을 남긴다. 구독 1건은 행을 유지한다(비공개라 읽을 수 없다).
3. **themed 6건**: 컴포저 `publishComposedSet`은 같은 slug의 행을 덮어쓰고 단어를 지운다. 옛 판을 남겨야 하므로 그 함수는 쓰지 않는다.
   - 저장된 레시피(population·select·organize·present)로 `dryRunRecipe`를 다시 실행한다.
   - 행 값은 `composedSetRow`로, 단어 값은 `toSharedWords`로 만든다. 둘 다 발행 함수와 같은 코드다.
   - run_ref는 컴포저 형식 `compose:<slug>:v<n>:<시각>`이다.
   - 이 값들로 새 버전 INSERT, 옛 판 비공개, 구독 이전을 하는 SQL을 생성한다. 롤백 표식은 같다.

## 적용 절차 (승인 후)

1. 0-a·0-b를 실행한다. 기대값은 4007/173/6과 unmarked 0이다.
2. **H 블록과 배치를 한 번의 execute_sql 호출로** 실행한다. H는 pg_temp 함수라 세션이 끝나면 사라진다. 앞에 `SET statement_timeout='15min';`를 둔다.
   - 도서: 5권씩 약 65초, 약 55회. `remaining_books=0`이면 끝낸다.
   - 지문: 40건씩 약 5회. 기대값은 new 119 · unpublished 54다.
3. themed 단계:
   1. `npx tsx --tsconfig apps/web/tsconfig.json scripts/vcb/c7-themed-republish.mts --env-file <service role env 파일>`을 실행한다. DB는 읽기만 하고, 드라이런 JSON(단어 diff·채점)과 SQL을 만든다.
   2. JSON의 diff를 확인한다.
   3. 생성된 SQL의 SHA를 따로 승인받은 뒤 적용한다. 적용 시점의 version이 생성 때와 다르면 블록이 예외로 멈춘다. 그 경우 다시 생성한다.
4. 3-a~3-d로 검증한다. 기대값:
   - subs_moved 88, sub_conflicts 0, subs_on_unpublished_articles 1
   - subs_left_on_superseded = sub_conflicts
   - 3-b·3-d는 0행

## 롤백 (삭제 없음)

4번 블록이 다음을 한 번에 되돌린다. themed도 같은 표식이라 함께 되돌아간다.
- `republish_moved_subs`에 적힌 구독을 옛 판으로 되돌리고 count를 복원한다.
- 새 버전을 비공개로 돌린다.
- 옛 세트를 다시 공개한다. OLD 표식 예외로 트리거를 통과한다.
- skip 표식을 지운다.
- `c7_unpublish` 지문을 다시 공개한다.

PGlite 테스트에서 롤백 후 원래 행·구독·count가 일치함을 확인했다. 새 행을 삭제하려면 별도 승인이 필요하다.

## 남은 차단

- **themed 드라이런 미실행**: 이 작업 환경에는 service role env 파일이 없고(`apps/web/.env.local` 부재, main-serving env 접근 거부), 컴포저는 TS 로직이라 MCP SQL로 대신할 수 없다. 그래서 단어 diff가 아직 없다. 스크립트는 준비돼 있고 위 명령으로 실행하면 된다.
- 새 themed 판에는 옛 판의 별도 각인 키(`brand`·`qa`·`imprint`·`level`)가 없다. 이 키들은 컴포저가 아니라 후속 스크립트가 붙인 것이다(`scripts/vocab/stamp-imprint.mts` 등). 필요하면 적용 뒤 그 스크립트를 다시 실행한다.
