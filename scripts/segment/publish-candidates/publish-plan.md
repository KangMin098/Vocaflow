# ready 글 V2~V5 발행 계획 (판정 B · 2026-12-05 · 준비만, DB 쓰기 0)

입력: `ready-v2-v5.json` 통과 306편. 상세 행: `publish-plan.json`(id · age_band · 이유 · 게이트 결과 · publishable).

## 결과

| 항목 | 수 |
|---|---|
| 대상 | 306 |
| 연령대 재판정(본문) | all 306 · kids 0 · teen 0 · adult 0 |
| `content_gate_publishable` 통과 | 249 (실패 57) |
| 원작 글 게이트 행(`article_compose_gates`) 있음 | 1 |
| **지금 공식 경로로 발행 가능** | **1** (`7ce946ba` The evening the sky went dark · V5) |

| 칸 | 대상 | content gate 통과 | 발행 가능 |
|---|---|---|---|
| V2 | 3 | 1 | 0 |
| V3 | 5 | 2 | 0 |
| V4 | 84 | 57 | 0 |
| V5 | 214 | 189 | 1 |

### 연령대 판정 방법
- 306편 전부의 **전체 본문**에 민감 낱말 검색(폭력·죽음·피·술·약물·성·도박·빚·세금·범죄 등 60여 형태) → 41편 걸림 → 걸린 문장을 하나씩 읽음: 전부 생리 설명(blood)·음향 비유(dead room)·역사(세금·부절·영아 사망률)·불씨(die) 등 무해한 문맥.
- 306편 전부의 본문 앞부분(150~220자)을 읽어 성격 확인: 과학·생활 설명문, 짧은 생활 이야기, 학습법 글, 안내문·편지 3편.
- 기준 `docs/curriculum/AGE_BAND_CRITERIA.md`: 걸리는 소재 없음 → kids/all. 어린이를 **위해** 쓴 문체(그림책·동화)가 아니라 일반 독자용 설명문 → **all**. 추상 철학·정치 이론이 아니므로 teen 없음.

### `content_gate_publishable` 호출 근거
- 정의 확인(`pg_get_functiondef`): `_assert_admin_or_service()`(STABLE 권한 검사) + `run_content_quality_gates('article', id)` 의 critical FAIL 유무만 반환.
- `run_content_quality_gates` article 범위는 SELECT 와 `CREATE TEMP TABLE _asel ON COMMIT DROP`(세션 임시표 · 즉시 DROP)뿐, 영구 표 쓰기 없음. `select_article_vocab` 은 STABLE. ⇒ 부작용 없음 → 편마다 호출.
- 실패 57편은 전부 「추출 비어있음(0단어)」: 이 게이트의 추출은 **V6 이상** 낱말만 뽑는데, 쉬운 글이라 V6+ 낱말이 0개. 쉬운 글일수록 막히는 구조다.

## 차단 (발행 전에 해결해야 함)

1. **원작 글 게이트 트리거 — 305편.** `trg_la_require_compose_gates` 는 `source='original'` 글을 published 로 바꿀 때 `article_compose_gates` 행(본문 해시 일치 · critical FAIL 0)을 요구한다. 306편 중 305편은 행이 0개다. 원작 글은 아직 **한 편도 발행된 적이 없다**(발행 원작 0).
   - 행을 만드는 기존 경로 `scripts/compose/drain-gates.mjs --batch <id> --commit` 은 뉴스 재저작용이다. 이 글들의 29개 묶음 중 28개는 `event_occurred_at` 이 비어 있어 스크립트가 시작부터 멈추고(I15 계산 불가), 출처 2 · 사실 4 행뿐이다. 교재 쓰기 드레인(`scripts/textbook/write-drain-import.mjs`, `original:v<칸>-<슬롯>`)으로 만든 글이라 그 게이트의 재료가 없다.
   - 결정 필요(검수 세션): 교재 원작 글용 게이트 실행 경로를 만들지, 트리거의 원작 조건을 고칠지(DB 함수 변경 → SQL 승인). 직접 UPDATE·트리거 끄기로 우회하지 않는다.
2. **content gate 「추출 비어있음」 — 57편.** V2~V5 글의 단어세트 추출 하한(V6)이 원인. 해결은 추출 하한을 글 칸에 맞추는 것(DB 함수 변경 · 승인)이거나, 이 글들은 단어세트 없이 발행하는 규칙. 결정 전엔 발행 불가.
3. 연령대 `age_band` 는 아직 DB 에 없음(전부 NULL). `REQUIRE_AGE_BAND_TO_PUBLISH=false` 라 발행은 막히지 않지만, 서가 규칙(band-shelf)이 쓰려면 발행 전에 적재가 맞다 — 데이터 쓰기(승인 범위 확인).

## 공식 발행 경로 (리드가 쓸 것)

- 경로: `POST /api/admin/articles/force-publish` · 본문 `{ "article_id": "<uuid>" }` (`apps/web/src/app/api/admin/articles/force-publish/route.ts`). 관리자 세션 필요(`requireAdminApi`). 순서: 권리 확인 → VOA 오디오 → 연령대 게이트(설정) → `ensureArticleVocab`(어휘 행 재생성) → `status='published'` → 트리거 `trg_la_publish_word_set` 이 단어세트 생성 · `trg_la_require_compose_gates` 가 원작 게이트 확인.
- 화면: `/admin` 글 검수(CuratedArticlesTab · AdminArticleReviewClient)의 강제 발행 단추가 같은 API 를 부른다.
- 지금 가능한 1편:
  ```
  POST /api/admin/articles/force-publish   {"article_id":"7ce946ba-c22d-41db-8441-d8cf4193bf7a"}
  ```
  나머지는 위 차단 1·2 해결 뒤 `publish-plan.json` 에서 `publishable=true` 를 다시 계산해 같은 API 를 편마다 호출한다(배치 러너가 필요하면 같은 API 를 순서대로 부르는 것만 — 트리거 우회 금지).
- (선택) 연령대 적재는 기존 드레인 `scripts/curriculum/age-band-drain.mjs`(dry-run 기본)에 이 파일의 판정을 넣어 import.

## 되돌리기

- 경로: `POST /api/admin/articles/revert` · `{ "article_id": "<uuid>" }` (`apps/web/src/app/api/admin/articles/revert/route.ts`). 하는 일: 그 글의 `shared_word_sets`(category='library_article', curation_query.article_id) **삭제** → `status='ready'`, `published_at=NULL`.
- 주의: 단어세트 삭제가 따라온다(발행 때 트리거가 만든 것만). 학습자가 그 세트를 이미 담았으면 그 기록이 함께 끊긴다 — 개발 DB 라 학습자 0 이지만 되돌리기 전 `shared_word_sets` 참조 수를 확인.
- 발행한 id 목록은 발행 뒤 이 폴더에 `published-ids.json` 으로 남긴다(되돌리기 입력).
- 연령대를 적재했다면 되돌리기는 해당 id 의 `age_band` 를 NULL 로(덮어쓰기 — 승인).
