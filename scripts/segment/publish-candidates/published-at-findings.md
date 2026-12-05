# published_at 이 빈 발행 글 — 조사 결과 (2026-12-05, 읽기 전용 SELECT)

지시함 「판정 — SQL 적용 · 남은 것 (20:25)」 2번. DB 쓰기 없음.

## 1. 공식 발행 경로

- 화면 경로: `POST /api/admin/articles/force-publish` (`apps/web/src/app/api/admin/articles/force-publish/route.ts`)
  1. 저작권(`copyright_safe_in_kr`) · VOA 오디오 · 연령대(설정값) 검사
  2. `ensureArticleVocab` — 어휘 행이 없으면 본문에서 다시 만든다
  3. `UPDATE library_articles SET status='published', published_at=now()`
  4. 이미 `published` 이면 `{already_published:true}` 를 돌려주고 **아무것도 안 한다** → 이 경로로는 빈 `published_at` 을 채울 수 없다.
- DB 쪽: RPC `admin_force_publish_article`(위 route 와 동등 로직). 별도의 「published_at 만 채우는」 함수는 없다.
- 트리거(`library_articles`, 실측 `pg_trigger`):
  - `trg_la_publish_word_set` AFTER UPDATE **OF status** → `trg_publish_article_word_set()` → `publish_article_word_set(id)` (display_only 아님 · lexical_noise ≤ 0.08 일 때). 콘텐츠 게이트 + 어휘 행 필수 + `shared_word_sets`(category `library_article`, `curation_query.article_id`) 1개 + `shared_words` ≤40.
  - `trg_la_require_audio`, `trg_la_hold_reading_adaptation` (UPDATE OF status 등), `trg_la_require_compose_gates` (모든 UPDATE), `trg_la_set_updated_at`, 그 외 license/readable_from_v.
  - **published_at 을 찍는 트리거는 없다** — 오직 route/RPC 가 직접 넣는다.

## 2. 실측 (status='published')

| 구분 | 편수 | 단어장(공개·단어>0) |
|---|---|---|
| published_at 있음 | 250 | — |
| published_at 없음 | **194** | 194 / 194 |
| └ source=original (오늘 직접 발행한 159편, updated 09:52~11:23 UTC) | 159 | 159 (중복 세트 0) |
| └ usgs 21 · noaa 4 · plos 4 · factbook 3 · owid 3 (updated 09:23~09:24 UTC) | **35** | 35 (이 중 20편은 세트 2개 이상) |

- 159편은 status 를 직접 바꿨어도 트리거가 돌아 **단어장은 정상 생성**됐다. 빠진 것은 `published_at` 하나뿐(어휘 행도 전부 있음).
- 별건: 지시함 목록 밖의 ACP 원천 글 35편도 같은 시각대에 published_at 없이 발행됐다(다른 세션 작업으로 보임). 그중 20편은 `library_article` 단어장이 2개 이상 — 중복 세트 정리는 따로 확인 필요.

## 3. 앱에서 published_at 영향

글(`library_articles`) 카탈로그 게이트 `applyArticleCatalogGate` 는 status + copyright 만 본다 → **숨겨지지는 않는다**. 정렬만 영향:

| 위치 | 쿼리 | 결과 |
|---|---|---|
| `app/(main)/library/scripts/page.tsx:85` | `order(published_at desc, nullsFirst:false)` 전량 페이지 조회 | 194편이 목록 **맨 뒤** (오늘 새 글인데 가장 오래된 글처럼 보임) |
| `lib/learner/hub-portal-query.ts:138` 허브 「새 글」 5편 | 같은 정렬 `limit(5)` | 194편은 **절대 안 뜬다** |
| `lib/learner/plan-actions.ts:407` 학습 계획 자료 | 같은 정렬 `limit(300)` | 발행 444편 중 앞 250편이 날짜 있는 글 → null 194편 중 **144편이 잘려 안 보임** |
| `app/admin/articles/BulkArticlesTab.tsx:1332` | 클라이언트 정렬 | 맨 뒤, 「발행」 열 「—」(도움말상 「한 번도 게시된 적 없는 글」로 오독) |

도서 게이트(`applyBookCatalogGate`·wordvault hub·plan-material)는 `library_books` 만 거르므로 이 글과 무관.

## 4. 처방 제안 (L4 — 사용자 승인 후 적용)

공식 route/RPC 는 이미 published 인 행을 건너뛰므로 재호출해도 효과 없다. 단어장·어휘는 이미 정상이므로 **published_at 만 채우는 UPDATE** 가 최소 처방이다.

```sql
-- 대상: 오늘 직접 발행된 159편(+ 승인 시 ACP 35편). 값 = 발행 시각 근사치(updated_at).
UPDATE library_articles
   SET published_at = updated_at
 WHERE status = 'published'
   AND published_at IS NULL
   AND source = 'original'          -- 159편만. 194편 전부면 이 줄 삭제
   AND updated_at >= '2026-12-05';
-- 기대 영향 행: 159 (또는 194)
```

효과·부작용:
- `trg_la_publish_word_set` 은 `UPDATE OF status` 에만 걸려 **다시 돌지 않는다** → 단어장 중복 생성 없음.
- `trg_la_set_updated_at` 이 updated_at 을 바꾼다(published_at 은 SET 절에서 이전 값으로 이미 계산됨).
- `trg_la_require_compose_gates` 는 모든 UPDATE 에 걸린다 — original 글이 게이트에 걸리면 해당 행 UPDATE 가 실패할 수 있으니 먼저 1편으로 시험 적용 권장.
- 복구 SQL: `UPDATE library_articles SET published_at = NULL WHERE id = ANY(<적용 id 목록>);`
- 적용 후 확인: `SELECT count(*) FROM library_articles WHERE status='published' AND published_at IS NULL;` → 35(또는 0).

재발 방지: 일괄 발행 스크립트는 status 를 직접 바꾸지 말고 `published_at` 을 함께 넣거나 force-publish 와 같은 로직을 쓴다.
