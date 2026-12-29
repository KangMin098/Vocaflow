# Play → main 올리기 준비와 경계 검사(30차 · 2026-12-26)

> 정한 것(사용자 2026-12-26): 저장소는 그대로 둔다. `apps/play` 분리 · Vercel 나누기 · `play` 스키마 이동은 지금 하지 않는다. 다시 여는 때는 운영 첫 반영 뒤 또는 모바일 작업 시작이고, DB 분리는 실사용이 늘 때다.
> 이 문서는 그 결정 아래에서 한 세 가지(main 올리기 준비 · 경계 검사 · tsc 기존 오류)의 결과다. **합치지 않았다.** DB 쓰기 없음 · main 쓰기 없음 · push 없음.
> 요약은 [PLAY_INTEGRATION_STATUS §11](./PLAY_INTEGRATION_STATUS.md#11-main-올리기-준비와-경계-검사30차).

## 1. 조상 관계

| 확인 | 결과(2026-12-26 30차 시작) |
| --- | --- |
| 로컬 main · main-serving HEAD | `0758a1d2f`(같은 커밋) |
| `git merge-base --is-ancestor main feat/play-integration` | 참 — 통합 가지가 main 위에 그대로 얹힌다 |
| main 에만 있는 커밋 | 0 |
| 통합 가지가 앞선 커밋 | 450(30차 커밋 전) — 바뀐 파일 4,057(추가 3,839 · 수정 218) |

main 쪽 새 커밋이 0 이므로 합치면 충돌 없이 그대로 얹힌다. 다만 아래 §2 의 main-serving 작업 파일이 합치기를 멈춘다.

## 2. main-serving 의 남의 미커밋 변경(합치지 않음 · 손대지 않음)

조사: `git status --porcelain --untracked-files=all`(`.vfc-runs/` 502 묶음 제외) → 추적 파일 수정 13 · 추적 안 된 파일 37,778. 통합 가지의 바뀐 파일 목록(`git diff --name-only main feat/play-integration`)과 경로를 하나씩 맞대었다.
「누구 것」은 파일 내용·수정 시각·주제로 **추정**한 것이다(작성자 기록이 없다).

### 2-1. 추적 파일 수정 13 — 통합 가지와 겹침 0

| 파일 | 변경 | 누구 것으로 보이는가 | 통합 가지와 겹침 |
| --- | --- | --- | --- |
| `DESIGN.md` | +1 「교재 지면」 행 | 움직이는 교재(`/study`) 세션 · 12-25 05:27 | 없음 |
| `apps/web/src/lib/auth/protected-routes.ts` | +3 `/study` 보호 | 교재 세션 | 없음 |
| `apps/web/src/lib/auth/__tests__/protected-routes.test.ts` | +3 | 교재 세션 | 없음 |
| `apps/web/src/lib/csat/map/v62/exposure-ledger.ts` | +8 −2 교재 행 빼기(`task_key textbook:`) | 교재 세션 | 없음 |
| `apps/web/src/lib/csat/map/v62/__tests__/r5-reader-independent.test.ts` | +1 −1 | 교재 세션 | 없음 |
| `apps/web/src/lib/csat/k-regression/__tests__/fake-db.ts` | +1 −1 `or` 추가 | 교재 세션 | 없음 |
| `apps/web/src/lib/knowledge/practice-server.ts` | +13 −3 내 복습에서 교재 행 빼기 | 교재 세션 | 없음 |
| `apps/web/src/lib/knowledge/practice-writer.ts` | +7 −2 phase `post`·`delayed` · help `hint` | 교재 세션 | 없음 |
| `docs/ROUTES.md` | +3 `/study/[book]/[unit]` | 교재 세션 · 12-25 09:49 | 없음 |
| `apps/web/src/lib/play-content/voice-g1.json` | +1370 −3 | 음성(어드민) 세션 · 12-20 · 797 wav 와 한 묶음 | 없음 |
| `docs/vocaflow-2.0/PLAY_GAME_ART_DESIGN.md` | +11 「보완 3」 | Play 그래픽 세션 · 12-25 07:35 | 없음(통합 가지의 이 파일 = main 판) |
| `docs/vocaflow-2.0/PLAY_GAME_MOTION_DESIGN.md` | +7 「보완(측정 규칙)」 | Play 움직임 세션 | 없음(통합 판 = main 판) |
| `docs/vocaflow-2.0/PLAY_METHOD_ALIGNMENT_DESIGN.md` | +101 「보완 8~11」 | Play 학습 방법 세션 · 12-25 15:01 | 없음(통합 판 = main 판) |

겹침이 없으므로 이 13 은 합치기를 막지 않는다. 그러나 WORKTREE §2 는 main-serving 이 깨끗해야 합친다 — 주인 세션이 먼저 커밋하거나 옮겨야 한다.
뒤 셋(Play 설계 문서)은 통합 가지에도 같은 파일이 main 판 그대로 있다. 합친 뒤에도 이 변경은 미커밋으로 남고, 주인이 따로 커밋해야 한다.

### 2-2. 추적 안 된 파일 중 통합 가지에 같은 경로가 있는 것 9 — **합치기를 멈춘다**

git 은 추적 안 된 파일을 덮어쓰게 되면 `merge` 를 거절한다(내용이 같아도). 아래 9 개는 주인이 옮기거나 지워야 합칠 수 있다. 다섯은 통합 판과 똑같아서 지워도 잃는 것이 없다.

| 파일(`docs/vocaflow-2.0/`) | main-serving 판 vs 통합 판 | 누구 것으로 보이는가 |
| --- | --- | --- |
| `CLAUDE_CODE_PLAY_LIVING_WORLD_G0_INSTRUCTION.md` | 같음 | 살아 있는 세계(play-world) 세션 사본 |
| `CLAUDE_DESKTOP_PLAY_3D_GOAL.md` | 같음 | play-world |
| `PLAY_LIVING_WORLD_REVIEW.md` | 같음 | play-world |
| `PLAY_STORY_ANIM_PILOT.md` | 같음 | 움직임 공장 세션 |
| `PLAY_WORLD_TOOLS.md` | 같음 | play-world |
| `PLAY_CROSS_SESSION_BOARD.md` | **다름** — main-serving 113줄 · 통합 232줄(통합 판이 새것) | 조율 게시판 옛 사본 · 12-25 16:25 |
| `PLAY_LIVING_WORLD_DESIGN.md` | **다름** — 285줄 · 283줄 | play-world |
| `PLAY_MOTION_FACTORY_DESIGN.md` | **다름** — 319줄 · 319줄(내용 다름) | 움직임 공장 |
| `PLAY_WORLD_PROGRESS.md` | **다름** — 283줄 · 984줄(통합 판이 새것) | play-world · 12-25 15:15 |

「다름」 넷은 주인이 main-serving 판에만 있는 줄이 없는지 보고 정해야 한다.

### 2-3. 추적 안 된 나머지 37,769 — 통합 가지와 겹침 0(묶음별)

| 묶음 | 파일 수 | 누구 것으로 보이는가 |
| --- | --- | --- |
| `output/codex/` | 12,526 | Codex 세션 산출물 |
| `apps/web/public/kids/` | 8,265 | 음성 wav(797 포함) · Play 그림 — 어드민·그래픽 세션. 통합 가지가 더하는 `public/kids` 366 파일과 경로 겹침 없음 |
| `output/lcp-story-redesign-20261116/` 등 `output/*` | 약 8,700 | 여러 세션의 촬영·검수 산출물 |
| `docs/textbook-factory/` | 4,974 | 교재 공장 세션 |
| `.local/` | 2,829 | 로컬 작업 자리 |
| `apps/web/src/**` | 101 | **교재 뷰어 소스**(`app/(app)/study` · `app/api/textbook-viewer` 4 · `components/textbook-viewer` 55 · `content/textbook-viewer` 18 · `lib/textbook-viewer` 22) + 임시 시험 `__tmp_fix4` · `__tmp_i2` · `lib/csat/map` 1 · `lib/knowledge/__tests__` 1 — 교재 세션. §2-1 의 추적 파일 수정과 한 묶음(미커밋 소스가 main-serving 에서 바로 돌고 있다) |
| `apps/web/content/play-worksheets/` | 61 | Play 학습지 세션 |
| `scripts/lcp` · `scripts/kids` · `scripts/textbook` · `scripts/csat` · `scripts/play` · `scripts/dict` 등 | 약 300 | 각 파이프라인 세션 |
| `docs/proposals` · `docs/design` · `docs/vocaflow-2.0`(§2-2 의 9 빼고 19) | 약 170 | 여러 세션 |
| `supabase/migrations/` 3 | 3 | `_pending_lcp_story_discovery_cached_words.sql` · `20261217140000_lcp_ia_cce_sources.sql` · `20261202120000_remove_ccp_generated_comics.sql` — LCP·만화 세션(적용 여부 이 세션 확인 안 함) |

## 3. 올린 뒤 운영에서 달라지는 것(스위치 넷 꺼진 상태 기준)

전제: 운영 env 는 이 세션이 볼 수 없다. 스위치 넷(`KIDS_CURRICULUM_ENABLED` · `PLAY_BUNDLES_ENABLED` · `KIDS_REWARDS_ENABLED` · `PLAY_MOTION_ENABLED`)이 모두 꺼진(없는) 상태로 셈했다. Vercel 은 마이그레이션을 돌리지 않는다. 브라우저로 운영 화면을 보지 않았다 — 아래는 코드 대조다.

| 영역 | 달라지는 것 | 근거 · 주의 |
| --- | --- | --- |
| `/kids` 홈(legacy) | 고르는 길은 같다(`mode:'legacy'` · 옛 코스 `sun-moon-v0-01`). 홈 화면 부품이 바뀐다: 종이 공예 화면·그림·모션(papercut 병합) · 영어 화면 글(KidsJourney · PlayOffline) · 기기에 못 보낸 읽기 기록이 있으면 다시 보내기(`flushBookReads`, legacy 에서는 쌓일 일이 없다) | `home.ts:25` · `KidsApp.tsx` +170줄 · §3 「보인다」 |
| `/kids/course` 마친 화면(legacy) | `KidsComplete` → `PlayCourseFinish` 로 바뀐다(보이는 변화) | `PlayCourseView.tsx` · 화면 확인 안 함 |
| 첫 읽기만 별(앱 계산) | 12-26 기준일 계산이 들어간다. legacy 에서는 별 화면이 꺼져(rewards 꺼짐) 보이지 않는다 | §3 · B1 은 스위치를 켤 때 같은 날 |
| `/dev/play-day` · `play-gate` · `play-machine` · `play-moments` · `play-world`(새 5) | 운영 404(`NODE_ENV === 'production'` 이면 `notFound()`) | 각 `page.tsx` |
| 관리 화면 `/admin/play` | 꾸러미 재고 패널(`BandStock`) 새로 · 화면도움말 `play.ts` 갱신 | 관리자만 |
| 관리 화면 6(`/admin/curriculum` · `age-band` · `quality/gates` · `quality/judge` · `users` · `vocab/collections`) | 동작 같음 — 30차에 기본 매개변수 `= {}` 만 뺐다(타입 오류 원인, §6) | Next 는 늘 props 를 넘긴다 |
| 플랫폼 코드 둘 | `scriptquiz/questions.ts`(rpc 타입 좁히기 · 동작 같음) · `api/admin/csat/auto-reading`(타입 · `encoding:'utf8'` 명시 — 기본값과 같다) | diff 확인 |
| 이벤트 검사기(`events.ts`) | 받는 이름이 늘어난다: `play_decode_check_opened/done` · `kids_action` 의 `scene_*` 행동. 스위치가 꺼지면 보내는 쪽(섬 3 · 움직임)이 돌지 않아 새 행이 생기지 않는다 | `funnel_events` 표 바뀜 없음 |
| 정적 파일 `public/kids` | 366 파일 · 30.6 MB 더해진다(배포 크기 증가) | 요청이 있을 때만 내려간다. mp4 없음 |
| 의존성 `pixi.js 8.23.0` | kids 움직임 부품에서만 import — kids 경로의 조각에만 실린다 | `components/kids/papercut/motion/**` |
| DB | 바뀌지 않는다. `20261221100000_play_method_alignment.sql` 파일이 더해지지만 DB 에는 이미 적용됨(`play_unit_checks` 표 있음 — 30차 확인). `scripts/db/**` 의 SQL 은 실행되지 않는다 | Vercel 은 마이그레이션을 돌리지 않는다 |
| `.gitignore` · `vitest.play.config.ts` · e2e 촬영 스크립트 · `art-src/` · `world-src/` · `output/` | 운영 동작 없음 | 빌드에 들어가지 않거나 개발 전용 |
| 스위치를 꺼도 열린 Play 길 | **바뀌지 않는다 — main 에도 이미 있다**(§5 표). 학습 일정 쓰기 · 졸업 평가 · 열린 영상관·이야기 미디어 · 오늘의 책 읽기 기록 등 | 30차 시험 `play-switches-off.test.ts` |

## 4. 경계 검사 가) import 경계 lint

`apps/web/.eslintrc.json` 에 `no-restricted-imports` 두 덮어쓰기를 더했다. **경고(warn)** 다 — 지금 어기는 곳이 있어 `next lint` 를 깨지 않게 했다. 목록을 보고 고친 뒤 error 로 올린다.

- **kids 쪽** = `components/kids` · `components/play-kid` · `app/kids` · `lib/play-*` · `app/api/play` · `app/api/kids` · `app/everyen/play`.
- **다리(양쪽을 이어도 되는 곳)** = `app/admin/play` · `app/api/admin/play` · `app/dev/play-*` · `lib/admin/help/play.ts` · 시험 파일.
- **공용 면(kids 쪽이 써도 되는 플랫폼 코드)** = `lib/supabase` · `lib/analytics` · `lib/auth` · `lib/brand` · `lib/legal` · `components/ui` · `hooks/useReduceMotion` · `types`.
- 규칙 ① 플랫폼(다리 빼고)이 kids 쪽을 import → 경고. ② kids 쪽이 공용 면 밖 플랫폼 코드나 저장소 `scripts/` 를 import → 경고.

지금 어기는 곳 **36**(2026-12-26 · `eslint src` 전체 실행 1분 41초).

**플랫폼 → kids 17**

| 파일:줄 | import |
| --- | --- |
| `app/(main)/play/page.tsx:9·10` | `components/play-kid/PlayKidBoard` · `lib/play-kid/words` |
| `app/admin/csat/press/actions.ts:30` | `lib/play-worksheets/press-server` |
| `lib/csat/factory-line-views.ts:29` | `lib/play-worksheets/press-server` |
| `app/admin/quality/gates/actions.ts:27` | `lib/play-factory/server` |
| `app/admin/quality/PlayQualityWorkbench.tsx:6·7` | `lib/play-factory/server` · `model` |
| `app/admin/quality/PlayStoryReviewWorkbench.tsx:5` | `lib/play-factory/story-assets` |
| `components/admin/PlayPipelinePanel.tsx:4·5` | `lib/play-factory/server` · `platform-sources` |
| `lib/admin/play-pipeline.ts:4·5·6` | `app/kids/_data/bundles` · `lib/play-factory/server` ×2 |
| `components/explainer-video/PreschoolScenes.tsx:8·9·10` | `components/play-kid/Figure` · `lib/play-kid/drawables` · `rounds` |
| `lib/supabase/server.ts:23` | `lib/play-api/context` — **플랫폼의 공용 서버 클라이언트가 Play 를 import**(가장 무겁다) |

**kids → 플랫폼 내부 19**

| 파일:줄 | import |
| --- | --- |
| `app/kids/_data/original-books.ts:4` | `lib/library/picture-book-assets` |
| `app/kids/_data/word-memory.ts:5` | `lib/srs/fsrs` |
| `components/kids/PetPlay.tsx:25·27` | `lib/workspace/speech-recognition` · `components/layout/DevicePreferences` |
| `components/kids/PlayAccessibilitySettings.tsx:8·9` | 같은 둘 |
| `components/kids/__tests__/play-accessibility.test.tsx:8` | `components/layout/DevicePreferences` |
| `lib/play-device/voice-commands.ts:8` | `lib/workspace/speech-recognition` |
| `components/kids/PlayGuardianAccount.tsx:5` | `hooks/useAuth` |
| `components/play-kid/PlayKidBoard.tsx:9·11·12` | `components/curriculum/useChoiceMotion` · `Atlas` · `atlas.module.css` |
| `lib/play-content/book-reads.ts:7` | `lib/textfit/coverage` |
| `lib/play-factory/__tests__/voice-queue.test.ts:4` | `lib/admin/help` |
| `lib/play-content/queue-directions.ts:3` | `scripts/kids/voice/stem-ten-directions.json` |
| `lib/play-factory/book-question-pilot.ts:2·3·4·5` | `scripts/kids/voice/book-question-*.json` 넷 |

고칠 방향(목록을 본 뒤 정한다): 공용 면으로 올릴 것(`srs/fsrs` · `speech-recognition` · `DevicePreferences` · `textfit/coverage` 후보), Play 관리 코드를 다리 안으로 옮길 것(`admin/quality/Play*` · `PlayPipelinePanel` · `lib/admin/play-pipeline`), `lib/supabase/server.ts` 의 Play 문맥을 뒤집을 것, `scripts/` json 을 `lib/play-content` 자료로 옮길 것. `play-kid`(옛 `/play` 놀이판)를 kids 쪽으로 볼지도 정해야 한다 — 지금 규칙은 `vitest.play.config` 처럼 kids 쪽으로 본다.

## 5. 경계 검사 나) play_·kids_ 표 권한(읽기 전용)

검사: `scripts/db/play-rls-audit/`(`query.sql` 카탈로그만 읽음 · `judge.mjs` 판정 · `run.mjs` 직접 접속은 READ ONLY 트랜잭션 + 항상 ROLLBACK, 또는 `--from` 으로 MCP 결과 판정). 시험 `scripts/db/__tests__/play-rls-audit.test.mjs` 5 통과.
기준: 표 전부 RLS 켜짐 · anon·authenticated(·PUBLIC) 직접 권한 없음. 직접 권한은 모두 발견이고 무게(high·medium·low)만 나눈다.

**지금 결과(2026-12-26 · Supabase MCP `execute_sql` 로 `query.sql` 실행 → `result-20261226.json`) — FAIL**

| 항목 | 값 |
| --- | --- |
| play_·kids_ 표 | 32 — **RLS 켜짐 32/32** |
| anon(·PUBLIC) 권한 있는 표 | **0** |
| authenticated 직접 권한 있는 표 | **28** (권한 없는 표 4: `play_bundle_release_log` · `play_content_bundles` · `play_dev_channel_children` · `play_read_along_lines`) |
| 그중 authenticated **쓰기** 권한 | **4** — high |
| SELECT 정책이 소유자 한정 아님 | 1 — `play_bundle_releases`(`qual = true` · 로그인한 누구나 출시 행 읽기) — medium |
| 그 밖 | SELECT 권한 27 표(모두 `guardian_id = auth.uid()` 또는 관리자 정책으로 좁혀짐) · MAINTAIN/REFERENCES/TRIGGER 7 표 — low |
| 함수 29 | anon 실행 0 · authenticated 실행 1(`play_mark_daily_limit_chosen(p_child uuid)` SECURITY DEFINER) — low |

쓰기 권한 4 는 **앱이 지금 보호자 로그인 클라이언트로 직접 쓰는 곳**이다. 권한만 거두면 그 기능이 깨진다.

| 표 | authenticated 권한 | 앱이 쓰는 곳 |
| --- | --- | --- |
| `kids_course_progress` | DELETE · INSERT · UPDATE | `app/kids/actions.ts:66` upsert(옛 진도 · 스위치 꺼져도 열림) |
| `kids_play_hub_state` | INSERT · UPDATE | `app/everyen/play/hub-state/route.ts:92·96` |
| `play_guide_moments` | DELETE · INSERT · UPDATE | `app/kids/_data/guide-moments-store.ts:12` |
| `play_output_confirmations` | INSERT | `app/kids/_data/play-motto-db.ts:113` |

닫는 길(고치기는 목록을 본 뒤 · DB 쓰기라 SQL 승인 대상): 쓰기 넷을 service_role RPC 로 바꾸는 앱 커밋 → `REVOKE INSERT, UPDATE, DELETE` SQL 승인 → 검사 다시. SELECT 직접 권한까지 없애려면 읽기도 서버(service_role)로 옮겨야 한다 — 범위가 커서 따로 정한다.

## 6. 경계 검사 다) 스위치 넷 꺼짐 시험

`apps/web/src/app/kids/_data/__tests__/play-switches-off.test.ts` — 28 통과. 스위치 판정·인증 확인·쓰기 길은 실제 코드, 인증·DB·Next 런타임만 가짜. 바라는 동작이 아니라 **지금 동작**을 적었다.

| 길 | 스위치 넷 꺼짐 |
| --- | --- |
| 스위치 판정 | `'1'` 만 켬(`'true'` · `'0'` · `''` · `' 1'` · `'01'` 모두 꺼짐) |
| `/kids` · `/api/play/v1/home` | **열림(legacy)** — 옛 코스 하나 · expansion·rewards·todayBook·curriculum 없음 |
| `/kids/course` · `/kids/complete` · `/api/play/v1/course·complete` | **열림(legacy)** — motion·rewards 없음 |
| 옛 진도 쓰기 `saveKidsProgress` | **열림** — 쿠키 클라이언트로 `kids_course_progress` upsert(옛 코스 밖은 거절) |
| 유닛 퀴즈 · 보충 제출 | 닫힘 |
| 확장 쓰기 6 · 다시 만나기/떠올리기 · 보상 8 | 닫힘 |
| `/api/kids/usage` | 사실상 닫힘(403) |
| **`saveLearningSchedule`**(`/api/play/v1/[command]`) | **열림** — 스위치 확인 없이 service_role 로 `play_learning_schedule_write` |
| `/api/play/v1/[command]` 명령표 | 스위치와 상관없이 전부 노출 — 막힘은 각 함수 안 확인에 달림 |
| `/api/play/v1/config` | 열림 · flags 셋 모두 false · motion 칸은 없음 |
| `/api/kids/open-videos` · `/api/kids/story-media` | **열림**(코드 판독) — 보호자·소유 확인만 |
| `/kids/assessment?kind=graduation` | **열림**(코드 판독) |
| `/kids/assessment` 배치·승급 | 닫히지만 리디렉션이 아니라 **오류 화면** |
| `recordTodayBookRead` · `confirmPlayOutput` · `saveGuideMoments` · `saveChildGrade` | **열림**(코드 판독) — legacy 화면엔 단추가 없지만 서버 액션·`[command]` 로 부를 수 있다 |

결론: 스위치 넷은 **새 기능(커리큘럼·꾸러미·보상·움직임)을 닫지만 Play 자체를 닫지는 않는다.** `/kids` 를 운영에서 통째로 닫는 스위치는 없다. 닫을지는 사용자가 정한다(예: 스위치 하나를 더해 `/kids` · `/api/play` · `/api/kids` 를 404 — 앱 커밋 하나). 이 열린 길들은 main 에도 이미 있다.

## 7. tsc 기존 오류 13 → 0

| 오류 | 원인 | 고침 |
| --- | --- | --- |
| `.next/types/app/admin/**/page.ts` TS2344 × 6 | 관리 화면 6 의 `export default async function X({ searchParams }: {...} = {})` — 기본값 `= {}` 때문에 첫 인자 타입이 `… \| undefined` 가 되어 Next 가 만든 `PageProps` 검사에 걸린다. `.next/types` 는 `next build` 가 만들고 tsconfig 가 읽으므로 빌드 뒤에만 보였다 | 기본값을 뺐다(Next 는 늘 props 를 넘긴다). 기본값에 기대던 시험 `admin/__tests__/mock-data-banner.test.tsx` 는 `mod.default({})` 로 부른다(7 통과) |
| `tests/e2e/play-motion.toys.ts` TS7006 × 7 | `@playwright/test` 를 `createRequire` 로 불러 `page` 가 any → `$$eval` 콜백 인자 타입이 없다 | 콜백 인자를 `Element[]` · `Element` 로, 결과를 `string[]` 로 적었다(동작 같음) |

전체 `tsc --noEmit -p .`(apps/web) — **0 오류**(30차 끝).
