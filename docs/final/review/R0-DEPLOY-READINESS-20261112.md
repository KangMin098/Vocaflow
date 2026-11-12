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
