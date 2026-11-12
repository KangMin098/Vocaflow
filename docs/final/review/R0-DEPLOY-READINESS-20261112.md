# R0-DEPLOY 준비 상태 (2026-11-12)

대상 수용 기준: `VG-L3-D2-01`(실제 배포와 핵심 E2E 실행 · 스킵은 실패) · `VG-L2-D2`(production smoke).
상태: **게이트 준비 완료 · 배포 미실행(EXTERNAL_PENDING)**. 이 문서 작성 중 배포·push·DB 쓰기는 하지 않았다.

## 1. 배포 대상 (저장소 설정 기준)

- 플랫폼: **Vercel** — `.github/workflows/deploy.yml`(main push · `workflow_dispatch`, `vercel pull/build/deploy --prebuilt --prod`).
- 저장소에 `vercel.json` · `.vercel/` 는 없다 → 프로젝트 연결(`vercel link`)은 아직 안 된 상태로 본다.
- deploy.yml 은 `VERCEL_TOKEN` / `VERCEL_PROJECT_ID` 시크릿이 없으면 notice 만 남기고 건너뛴다. 즉 **지금까지 배포는 한 번도 실행되지 않았다**(스킵 = 미실행).
- 배포 직후 자체 확인: `sitemap.xml` 200 · `<loc>` ≥ 20.

## 2. CI 스킵 게이트 (구현됨)

- 격리 e2e(`ci.yml` job `e2e`, 로컬 Supabase + `next start`, 공유 DB·실계정 불필요)에 JSON 보고서 추가
  (`playwright.isolated.config.ts` → `playwright-report-isolated-json/results.json`).
- 다음 단계 `R0 핵심 E2E 스킵 게이트`(`if: always()`):
  `node scripts/ci/assert-e2e-no-skips.mjs <results.json> --core apps/web/tests/e2e-isolated/R0_CORE_SUITE.json`
  - 출력: `total / passed / skipped / failed / flaky`와 핵심 spec별 수, `R0 core skip count = N (요구: 0)`.
  - 실패 조건: 보고서 없음(미실행) · 핵심 spec 실행 0건 · 핵심 skip ≥ 1 · 실패 ≥ 1. `--all` 이면 전체 skip 도 실패.
- 핵심 묶음(10 spec): journey · journey-evidence · vocab-core-roundtrip · map-goal · map-next-action · map-no-record-start · map-study-entry · csat-judgment-reveal · source-lesson · goal-plan-summary.
  하네스 사전 빌드가 필요한 `lcp-story-reader`(조건부 `test.skip`)는 CI 가 하네스를 굽기 전까지 핵심에서 제외 — 비핵심 skip 은 수로 보고된다.
- 회귀: `node --test scripts/ci/assert-e2e-no-skips.test.mjs`(7 pass).
- 남은 일: 이 게이트가 붙은 CI 실행 로그 자체가 증거다 — 원격 CI 는 일일 `main-sync` PR 에서 처음 돈다(작업별 CI 금지 정책).

## 3. 프로덕션 스모크 (구현됨, 미실행)

- `apps/web/playwright.prod-smoke.config.ts` + `apps/web/tests/e2e-smoke/prod-smoke.spec.ts`(7 테스트, 읽기 전용).
- 실행: `SMOKE_BASE_URL=https://<배포 URL> pnpm --filter web exec playwright test -c playwright.prod-smoke.config.ts`
  그 뒤 skip 단언: `node scripts/ci/assert-e2e-no-skips.mjs apps/web/playwright-report-prod-smoke/results.json --all`.
- 범위: `/` · `/fit` · `/login` · `/library/books` · `/csat`(비로그인 리다이렉트 허용) — 200 · 랜드마크 · 콘솔/페이지 오류 0, `sitemap.xml`(≥20 `<loc>`, DB 연결 확인) · `robots.txt`.
- 전용 헬스 엔드포인트는 없다 — sitemap 이 사실상 헬스 체크(deploy.yml 과 같은 기준).
- `SMOKE_BASE_URL` 미설정은 skip 이 아니라 실패.

## 4. 배포 런북

1. 사용자: Vercel 프로젝트 생성/연결(`vercel link` → orgId·projectId 확인), 도메인 결정.
2. 사용자: Vercel 프로젝트 환경변수 — `NEXT_PUBLIC_SUPABASE_URL` · `NEXT_PUBLIC_SUPABASE_ANON_KEY` · `SUPABASE_SERVICE_ROLE_KEY` · `NEXT_PUBLIC_SITE_URL`(+ 사용 기능의 AI 키). 어느 Supabase 프로젝트(현재 dev `vocaflow-dev`)를 프로덕션으로 쓸지 결정.
3. 사용자: GitHub Actions 시크릿 `VERCEL_TOKEN` · `VERCEL_ORG_ID` · `VERCEL_PROJECT_ID`. **넣는 순간 main 머지마다 프로덕션 배포**가 된다 — 수동만 원하면 deploy.yml 의 `push:` 를 지우는 변경을 먼저 승인.
4. 원격 main 반영(일일 `main-sync` PR → CI 의 격리 e2e + 스킵 게이트 통과 → safe-merge).
5. deploy.yml 실행(자동 또는 `workflow_dispatch`) → 배포 URL 확보, sitemap 확인 통과.
6. 위 3절 프로덕션 스모크를 배포 URL 로 실행 → 결과 JSON·로그를 R0 증거로 보관.
7. 사용자 콘솔 작업: Search Console 등록 · sitemap 제출.

## 5. 필요한 사용자 승인·입력

- 프로덕션 공개(배포) 결정 자체와 공개 도메인.
- Vercel 계정 토큰·프로젝트 ID, Vercel 환경변수(비밀값 — 에이전트가 만들거나 기록하지 않는다).
- 프로덕션이 쓸 Supabase 프로젝트 결정(dev DB 를 공개 서비스에 연결하는 것은 데이터·권한 결정).
- 자동 배포(main push) 유지 또는 수동 전환 선택.
- 원격 push 는 일일 main-sync 경로를 따른다(수동 push 없음).

## 6. 검토 기록(미실행 · 2026-11-12)

사용자 정정: R0 배포는 현재 진행하지 않는다 — **DEPLOYMENT_PENDING 유지**. 워크플로(deploy.yml·ci.yml) 변경·스모크 확장·main 통합은 하지 않았다. 아래는 조사 기록일 뿐 실행·승인이 아니다.

### 6-1. 환경변수 계약(이름만 · `apps/web/src`·`next.config.mjs` 비테스트 소스 grep)

| 분류 | 변수 | 필수 | 없으면 |
|---|---|---|---|
| 공개(NEXT_PUBLIC) | `NEXT_PUBLIC_SUPABASE_URL` · `NEXT_PUBLIC_SUPABASE_ANON_KEY`(일부 `..._PUBLISHABLE_KEY`) | 필수 | 로그인·라이브러리·OG 이미지·모든 DB 읽기 실패 |
| 공개 | `NEXT_PUBLIC_SITE_URL` | 프로덕션 권장(프리뷰 필수) | canonical·OG·sitemap 이 폴백 도메인/`VERCEL_URL` 사용 |
| 공개 | `NEXT_PUBLIC_POSTHOG_KEY` · `NEXT_PUBLIC_POSTHOG_HOST` | 선택 | 클라이언트 분석 꺼짐 |
| 공개 | `NEXT_PUBLIC_FIT_TRIAL_LINK` · `NEXT_PUBLIC_FIT_READING_TRIAL` | 선택(기능 플래그) | /fit 체험 링크·읽기 체험 비활성 |
| 서버 전용 | `FIT_TRIAL_LINK_ENABLED` · `PRACTICE_ATTEMPT_WRITER` · `VOCAFLOW_INTERNAL_ACCOUNT_IDS` · `VOCAFLOW_EXTERNAL_VERIFIED_ACCOUNT_IDS` · `J07_HUMAN_DENY_EMAILS/UIDS` · `LCP_INTERNAL_TOKEN` · `ANTHROPIC_API_KEY` | 선택 | 체험 링크 이벤트·연습 기록 경로·Admin 코호트 분류·J07 거부 목록·LCP 내부 API·AI 기능 비활성 |
| service-role | `SUPABASE_SERVICE_ROLE_KEY` | 서버 기능 필수 | `createAdminClient`(lib/supabase/admin.ts) 사용 경로(Admin·체험 링크 저장·일부 API) 오류 |
| 개발 전용(프로덕션 미설정 유지) | `DEV_ADMIN_BYPASS` · `DEV_ADMIN_USER_ID` · `DEV_ADMIN_EMAIL` · `DEV_PRACTICE_ROUTES` · `REPLICA_ROUTES` · `R0_SINGLE_MC_DEV` · `CSAT_LOCAL_PAPER(S|_DIRS)` · `FFMPEG_BIN` · `NEXT_DIST_DIR` 등 빌드 보조 | — | 설정 시 개발 우회 노출 위험 — 프로덕션에 넣지 않는다 |

- 클라이언트 노출 점검: `'use client'` 파일에서 NEXT_PUBLIC/NODE_ENV 외 `process.env` 참조 0건, `SERVICE_ROLE` 참조 0건(lib/supabase/client.ts·keepalive-client.ts 는 금지 주석만).

### 6-2. 운영 DB 계획(미실행 · 모든 쓰기는 사용자 승인 필요)

- 저장소 마이그레이션 578개(마지막 `20261112160000_review_fixes.sql`). 새 운영 프로젝트는 파일명 순서대로 적용 → dev `list_migrations` 와 대조(이번에는 미조회).
- R0 콘텐츠 복사 범위 후보: 발행 `library_books`·연결 `library_articles`·발행 `shared_word_sets`(+단어)·`shared_dictionary`·`library_chapter_quiz`·기출 공개 문항. 행 수는 복사 직전 dev 에서 읽기 전용으로 다시 센다(문서 수치를 근거로 쓰지 않는다).
- 적용 후 점검: `get_advisors(security)` · anon/authenticated 의 RLS·GRANT 대조(`csat_items_public` 컬럼 ACL 포함) · sitemap ≥ 20.
- 되돌리기: Vercel instant rollback 또는 이전 SHA 재배포 · DB 는 forward-only, 각 마이그레이션의 복구 SQL 을 승인 묶음에 첨부.

### 6-3. 남은 수용 기준과 배포 후 필요한 증거

- `VG-L2-D2`: 배포 URL 프로덕션 스모크 결과 JSON + `assert-e2e-no-skips --all` 통과 로그.
- `VG-L3-D2-01`: 후보 SHA 의 CI 격리 e2e + R0 핵심 스킵 게이트 `skip=0` 로그.
- `R0-DEPLOY`: 배포 SHA = 후보 SHA 확인, sitemap 확인 통과.
- `R0-CORE-JOURNEY`(최종): 프로덕션에서 핵심 여정 실행 + 화면 값 ↔ 공개 API/읽기 전용 쿼리 대조.
- 결정 대기 4건: ① 배포 실행 자체·도메인 ② 운영 Supabase 프로젝트(dev 재사용 여부)·콘텐츠 복사 ③ Vercel/GitHub 시크릿 ④ 자동 배포 유지 또는 workflow_dispatch(SHA 고정) 전환.
