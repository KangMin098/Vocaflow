# R0 Cycle 7 — run_ref 없는 공개 단어장 새 버전 재생산 (준비만, 미적용)

- 사용자 결정 2026-11-12: 「새 버전으로 재생산」. 이 문서와 SQL은 **준비물**이다. DB 쓰기 0.
- SQL: `docs/final/review/wordset-republish-20261112.sql`
- SHA-256: `64bb6d78ad7d8661652560960b16af047790e6d951192dad966d2d22ccddbf34`
- 증명 테스트(PGlite, dev DB 아님): `apps/web/src/lib/library/__tests__/wordset-republish-20261112.pglite.test.ts`

## 대상 실측 (2026-11-12 read-only, vocaflow-dev)

조건: `is_published AND source_run_id IS NULL AND lineage.run_ref 빈 값` = **4,186**. 모두 `lineage.underivable_marked='20261112'` 표식이 있다.

| 분류 | 세트 | 처리 |
|---|---:|---|
| library_book | 4,007 (273권, 모두 published, cap NULL 3,651 · cap 40 356) | 새 버전 재생산 대상. 표본 4권(70챕터)에서 선택 0행 챕터 0 |
| library_article (재생산 가능) | 119 (지문 published · 게이트 통과 · 어휘 있음, 선택 0행 0, 새 단어 3,664) | 새 버전 재생산 |
| library_article (재생산 불가) | 54 (archived 53 + ready 1, 게이트 FAIL · 어휘 행 없음) | 옛 세트 유지 + `c7_republish_skip` 표식 |
| themed | 6 (`lib/vcb/compose/publish.ts` 컴포저 산출) | 이 SQL 대상 아님 — 아래 선택지 |

이전 추정치(도서 불일치 4,007 · 지문 67 · 기타 약 112)와 달리, 실측 결과는 지문 173 · 기타 6이다.
도서 챕터의 정확한 빈 선택 수는 도서 1권당 약 12초가 걸려 전량을 미리 재지 않았다. 배치가 사유를 `c7_republish_skip.reason`에 남기고 검증 3-c가 정확한 수를 낸다.

## 설계

- 생산자 함수(20261112160000 판)는 같은 챕터나 지문의 세트가 있으면 SKIP한다. 그래서 함수를 부르지 않고, 선택 함수(`select_book_chapter_vocab` · `select_article_vocab`), 제목·설명·cap·selection 필드, lineage(run_ref·producer·recorded_at), source_attributions 산식을 그대로 옮긴 DO 블록이 새 행을 INSERT한다.
- slug는 생산자 형식 그대로 쓰고, `version = max(version)+1`로 정한다(유일 인덱스는 `(slug, version)`). `parent_version_id`에는 옛 id를 넣고, curation_query에 `republish_of`·`republish_marker='c7_republish_20261112'`를 남긴다.
- 옛 세트는 `is_published=false`로 바꾸고 `superseded_by=<새 id>`·`superseded_marker`를 남긴다. 행·단어·구독·복사본은 그대로다. lineage 키는 건드리지 않는다(표식 동결 트리거).
- 빈 선택, 게이트 FAIL, book_v_level 없음은 빈 세트를 만들지 않는다. 옛 세트를 공개로 유지하고 `c7_republish_skip={marker, reason}`만 기록한다. 그래서 재실행해도 같은 행을 다시 처리하지 않는다.
- 트리거 `trg_sws_lineage_forward_required`: 새 행은 run_ref를 가져서 통과한다. 롤백 때 옛 세트를 재공개하는 것은 OLD 표식 예외로 통과한다(사전 점검 0-b가 표식 없는 대상 0건을 확인한다).

## 적용 절차 (승인 후)

1. 0-a·0-b 실행. 기대값은 4,007/173/6이고 unmarked는 0이어야 한다. 0이 아니면 중단한다.
2. `SET statement_timeout = '15min';` 실행 후 1번 도서 배치를 반복한다. 배치마다 5권, 약 65초가 걸리며 약 55회, 1시간 정도다. NOTICE의 `remaining_books=0`이면 끝낸다.
3. 2번 지문 배치를 `remaining=0`이 될 때까지 반복한다. 40건씩 4회이며, 기대 결과는 new 119 · skip 54다.
4. 3-a~3-d로 검증한다. 3-b·3-d는 0행이어야 하고, new_published와 superseded가 같아야 하며, unprocessed는 0이어야 한다.
5. 필요하면 `pnpm docs:db-stats`를 실행한다.

## 롤백 (삭제 없음)

4번 DO 블록이 새 버전을 비공개로 돌리고, 옛 세트를 재공개하면서 superseded 키를 지우고, skip 표식을 지운다. 새로 만든 행을 삭제하려면 별도로 명시 승인을 받아야 한다. 롤백 뒤 다시 실행하면 다음 버전 번호로 다시 만든다.

## 결정이 필요한 점

1. **구독 89건이 옛 세트를 읽지 못하게 된다.** RLS `read published`는 `is_published` 세트만 읽게 한다. 그래서 옛 세트에 걸린 구독 89행(행 자체는 보존)은 세트·단어를 읽지 못한다. 학습자 복사본 `vocabularies` 225행은 독립 행이라 영향이 없다. 선택지는 세 가지다.
   - (a) 그대로 수용한다.
   - (b) 별도 승인으로 구독의 set_id를 새 버전으로 옮긴다.
   - (c) 구독이 있는 옛 세트는 공개로 유지한다. 이 경우 같은 챕터에 공개 세트가 2개가 된다.
2. **themed 6건은 DB 생산자가 없다.** `cat-unlock-fables` · `cat-chapter-pride-1-3` · `cat-recycle-pinocchio` · `cat-book-pride` · `unlock-pride-and-prejudice` · `recycle-pride-1-5`가 해당하며, 모두 앱 컴포저(`lib/vcb/compose/publish.ts`)가 만들었다. 선택지는 세 가지다.
   - (a) 저장된 recipe로 컴포저를 다시 실행해 새 버전을 만든다. 이때 생산자가 run_ref를 기록하도록 고쳐야 한다.
   - (b) 도출 불가 표식을 단 공개 상태로 유지한다(현행 트리거가 허용).
   - (c) 비공개로 돌린다.
3. **재생산 불가 지문 54건.** 지문이 archived/ready 상태라 RLS상 이미 학습자에게 보이지 않는다. 그대로 두거나, 별도로 비공개 정리할 수 있다.
