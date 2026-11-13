# RC1 출시 준비 점검 — 2026-11-13

> 범위: WP-C 배포 준비 · WP-D E03 실제 학습자 실증 준비. 판독만 했다: push·배포·DB 쓰기·커밋은 하지 않았다.
> **AI·합성 학습자 테스트는 실제 학습자 증거가 아니다.** E03은 FINAL_LEDGER에 따라 계속 EXTERNAL_PENDING이다.

## 1. 배포 체크리스트

| 항목 | 상태 | 근거 |
|---|---|---|
| 배포 대상 | **확인 필요** | 저장소에는 Render 설정(render.yaml·Dockerfile)이 없다. 실제 경로는 Vercel(`.github/workflows/deploy.yml`, `docs/DEPLOY.md`)이다. Render로 갈 경우 서비스 설정이 저장소 밖에 있어야 한다 |
| 빌드/시작 | OK | `apps/web`: `next build` / `next start`. standalone 출력은 쓰지 않는다(Vercel에는 필요 없음). Render라면 build `pnpm install --frozen-lockfile && pnpm --filter web build`, start `pnpm --filter web start` |
| Node | OK | `.nvmrc`=20, root `engines` 지정, deploy.yml은 `node-version-file: .nvmrc`를 쓴다 |
| 헬스 라우트 | **없음** | `/api/health`가 없다. Vercel에는 필요 없다. Render 헬스체크는 `/`(공개 랜딩)로 지정한다 |
| 배포 워크플로 | 꺼져 있음(의도됨) | VERCEL_TOKEN·VERCEL_PROJECT_ID가 없으면 건너뛴다. 시크릿을 넣으면 main push마다 프로덕션에 배포된다 |
| 환경변수 이름 | OK | `apps/web/.env.example`(c974c1067) 12개: SUPABASE URL/ANON/SERVICE_ROLE, OPENAI_API_KEY, POSTHOG 2, SITE_URL, LCP_INTERNAL_TOKEN, FIT 3, PRACTICE_ATTEMPT_WRITER. 코드에서 이 목록에 없는 이름은 테스트·스크린샷·개발 전용이다(DEV_*는 production에서 무시됨) |
| 비밀값 검사 | OK | `node scripts/security/secret-scan.mjs`: 추적 파일 15,127개, 발견 0. 예시 파일 밖 추적 파일의 JWT(`eyJhbGciOi…` 3단) 0개 |
| 서비스 키 클라이언트 노출 | OK | `'use client'` 파일 중 SUPABASE_SERVICE_ROLE_KEY를 참조하는 곳 0개 |
| Admin API 가드 | OK | `app/api/admin/**/route.ts` 50개 모두 `requireAdminApi` 사용 |
| 보호 경로 | OK | `middleware.ts`가 `requiresAuth`(`lib/auth/protected-routes.ts` PROTECTED_PREFIXES)로 로그인을 강제한다. 신원 미상은 503, /admin은 admin·curator 역할만 통과. 회귀 테스트는 `protected-routes.test.ts` |
| DEV 우회 | OK | `lib/auth/dev-bypass.ts`는 NODE_ENV=production이면 null. `/dev/vocab-practice`는 production에서 DEV_PRACTICE_ROUTES=on일 때만 연다 |

## 2. 롤백 경로

- **웹(Vercel)**: 대시보드 Deployments에서 이전 배포를 고른 뒤 "Promote to Production"(또는 `vercel rollback`)을 실행한다. 원인 커밋은 revert 커밋으로 main에 되돌린다(force push 금지).
- **웹(Render를 쓸 경우)**: Render 대시보드 → Events → 이전 deploy → "Rollback".
- **DB(오늘 만든 함수, service_role 전용)**
  - `public.dict_authored_rollback(...)`: `supabase/migrations/20261113010000_dict_authored_apply.sql`
  - `public.shared_words_authored_sync_rollback(p_limit int default 20000)`: `supabase/migrations/20261113020000_shared_words_authored_sync.sql`
  - `docs/final/review/vocab-shelf-rights-20261112.rollback.sql`
  - 실행은 DB 쓰기다. SQL·SHA·영향을 확인하고 사용자 승인을 받은 뒤에만 실행한다.

## 3. E03 실증 프로토콜 (기존 계측 사용)

### 여정 단계와 이벤트 (`lib/analytics/events.ts` → funnel_events)

| 단계 | 이벤트 | 비고 |
|---|---|---|
| 체험(비로그인) | `landing_viewed` · `landing_cta_clicked` · `landing_demo_moved` · `fit_trial_opened` · `fit_trial_answered` · `fit_viewed` / `fit_analyzed` | |
| 가입 | `fit_signup_clicked` (클릭만 기록) | **공백**: 가입 완료 이벤트가 없다. `profiles.created_at`으로 대신 측정한다 |
| 콘텐츠 선택 | `catalog_viewed` · `volume_previewed` · `story_catalog_viewed` · `csat_path_chosen` · `csat_space_opened` | |
| 학습 | `csat_session_started` · `csat_paper_read` · `csat_meaning_*` · `story_reader_action` · `screen_viewed` | |
| 채점·피드백 | `csat_dx_attempt_saved` · `csat_transfer_submitted` · `csat_session_explained` · `csat_review_done` | **공백**: 단어 모듈(Flashcard·SpellForge·Dictation 등)은 funnel 이벤트가 아니라 학습 기록 테이블로 확인한다 |
| 저장 기록 | `csat_principle_saved` · `csat_review_scheduled` + DB 학습 기록 | |
| 재방문 | `csat_resume_clicked` · `csat_home_viewed`(first/return/comeback) · `hub_promo_clicked` | 비-CSAT 재방문은 일별 활동으로 확인한다 |

### 실제 중학생 과제(약 30분, 사회자 개입 최소)

1. 로그인하지 않고 랜딩에서 체험 문항을 푼다.
2. 가입하고 로그인한다.
3. 읽을 글이나 단어장을 하나 고른다.
4. 학습 한 회를 끝낸다(문항 풀이 또는 단어 연습).
5. 결과와 피드백을 읽고, 왜 틀렸는지 말로 설명한다.
6. 하루 이상 지난 뒤 다시 접속해 이어서 학습하고 복습을 수행한다.

### 측정

- 단계별 도달·이탈(funnel_events, 참가자 계정 ID로 필터)
- 과제 성공 여부, 소요 시간, 도움 요청 횟수(관찰 기록)
- 사전·사후 동형 문항 정답률
- 지연 유지(≥1일)와 미노출 문항 전이
- SUS 등 짧은 사용성 설문

계정 ID는 `VOCAFLOW_EXTERNAL_VERIFIED_ACCOUNT_IDS`에 등록해 내부·합성 계정과 분리한다.

### 동의·개인정보

- 미성년자는 보호자 서면 동의와 본인 동의를 모두 받는다.
- 수집 범위(이벤트·학습 기록·관찰 메모)와 보관 기간, 철회 방법을 고지한다.
- 실명·학교는 저장소에 기록하지 않는다(가명 ID만 사용).
- 녹음은 별도 동의가 있을 때만 한다.
- 결과는 기술 통계로만 보고하고, 소수 표본이므로 인과 효과를 주장하지 않는다.

## 4. 사람만 할 수 있는 남은 일

- **B05 실제 오디오**: 지원 데스크톱 브라우저(Chrome·Edge)로 다음을 확인한다.
  1. 스피커로 듣기 재생과 정지·재생 반복을 확인한다.
  2. EchoMatch 녹음 권한 허용 → 녹음 → 파형·점수가 나오는지 확인한다.
  3. 권한 거부 시 안내가 나오는지 확인한다.
  4. Dictation에서 듣고 입력·채점한 뒤, 기록이 저장되고 재진입했을 때 다시 보이는지 확인한다.
  5. 장치 문자열만으로는 성공으로 판정하지 않는다.
  6. 각 결과를 기기·브라우저·시각과 함께 남긴다.
- **E03 참가자**: 실제 학습자 모집, 보호자 동의, 일정·장소 확보.
- **E02 배포**: 배포 대상(Vercel 또는 Render) 확정, 시크릿·환경변수 입력, 도메인 연결.
- **E01**: 권리 관련 항목.
- **DB 롤백 실행 판단**: 실행 시 사용자 승인.
