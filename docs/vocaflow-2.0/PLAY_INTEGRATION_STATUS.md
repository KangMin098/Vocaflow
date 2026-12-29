# Play 통합 가지 상태 — main 통합 계획의 바탕 자료

> 2026-12-26 28차 기준(27차 판을 고침). **main `0758a1d2f` 을 통합 가지로 합쳤다(main 은 그대로).** 가지 `feat/play-integration`(`D:/workspace/Vocaflow-play-integration`) · 비교 대상 로컬 `main`.
> DB 상태는 개발 DB `jajenrevcbmrpaliomxv` 를 읽기 전용 SELECT 로 확인했다(25차). 26~28차에는 DB·Storage 에 쓴 것이 없다. DB·Storage 쓰기 계획은 한 파일 [PLAY_APPROVAL_QUEUE](./PLAY_APPROVAL_QUEUE.md) 에 모았다(28차).

## 1. main 과의 거리

| 항목 | 값 |
| --- | --- |
| 통합 가지 HEAD | `b88d599a7`(28차 · 이 문서 커밋은 빼고) |
| main HEAD | `0758a1d2f` — **통합 가지에 합침**(`46cc85ac1`) |
| 통합 가지에만 있는 커밋 | **439**(병합 커밋 포함) |
| main 에만 있는 커밋 | **0** — main 이 통합 가지의 조상이라 main 에 합칠 때 충돌이 없다(빨리 감기 가능) |
| 바뀐 파일(main...HEAD) | 4,022 · 약 72만 줄 추가 · 1,347줄 삭제 |
| 합친 가지 | main `0758a1d2f` · feat/play-world `36bb4d99d`(묶음 S·T 까지) · feat/play-papercut `3db05e121` · feat/play-method(진행 기록 26차 이어서까지) |
| 뺀 것 | papercut 의 stage-engine 묶음(`e7d3b2efd` · `a685a3ebd` · `f109a5c7f`) — 앱 코드만 `0fdb0094d` 로 되돌림(papercut 기록 「통합 보류」) |

### 1-1. main 합치기 — 27차 예행 → 28차 실제로 합침(`46cc85ac1`)

`git merge-tree --write-tree main HEAD` → 충돌 6개(작업 트리·인덱스 변경 없음). 27차 이어서에 main `0758a1d2f` 로 다시 돌려도 같은 6개다 — 아래 판정은 `2dbe9c364` 기준이므로 실제로 합칠 때 voice 다섯 파일을 한 번 더 대조한다. 각 파일을 merge-base·main·통합 세 판으로 꺼내 `git merge-file` 로 충돌 덩어리를 보고, 통합 가지가 더한 줄이 main 판에 있는지 줄마다 대조했다.

| 파일 | 충돌 덩어리 | 남길 쪽 | 근거 |
| --- | --- | --- | --- |
| `scripts/kids/voice/gemini-tts.mjs` | 1 | **main** | 통합 쪽이 더한 10줄(N5 셈 기호 · 숫자+수 낱말 짝 `pairOnce`)이 main 에 모두 있다. main 은 「붙여 쓴 + =」 띄우기를 더 가졌다 |
| `scripts/kids/voice/queue/cli.mjs` | 2 | **main** | 통합 쪽 26줄 중 25줄이 main 에 있다. 빠진 1줄은 `runDay(… order: await loadOrder(…))` 옛 호출 — main 은 `runOrder()`(재고 차례 + 책 끝내기 차례)로 바꿨다 |
| `scripts/kids/voice/queue/queue.mjs` | 2 | **main** | 통합 쪽 4줄은 `pickToday(q,key,cfg,order)` 옛 서명·주석이다. main 판 `pickToday(…, { share, skip })` 과 `budgetLane` 이 재고 차례(`773f1a762`)를 그대로 품는다 |
| `scripts/kids/voice/queue/run.mjs` | 4 | **main** | 빠진 5줄은 「통과 조각만 하나씩 다시 받아 적기」의 옛 꼴이다. main 은 같은 일을 `listen(wavPart(…))` 한 줄로 한다(main `run.mjs:166`) |
| `scripts/kids/voice/queue/verify.mjs` | 3 | **main** | 이웃 문장 섞임 검사(`1524d1a5b`)는 main `9e09d5426` 에 같은 꼴로 있다. 빠진 1줄은 `single_transcript_mismatch` 의 옛 조건 — main 은 같은 소리 낱말(`homophoneOf`) 예외를 더했다 |
| `docs/vocaflow-2.0/PLAY_CONTRACT_HANDOFF.md` | 1 | **둘 다** | 충돌 덩어리는 통합 쪽 요청 표 57줄 · main 쪽 빈 덩어리다. main 의 판 4 절(`next_app`)·12-16 표 두 줄은 충돌 없이 들어온다 → 통합 쪽 덩어리를 그대로 둔다 |

정리: 음성 대기열 다섯 개는 **main 판을 그대로 쓰고 통합 쪽에서 다시 얹을 것이 없다**. 문서 하나는 통합 쪽 덩어리를 남긴다.

28차 실제 합치기: 위 표대로 풀었다(다섯은 `--theirs` 뒤 `main:` 과 바이트 같음 확인 · 계약 문서는 표지 줄만 지움).
- 합친 뒤 `scripts/kids/voice` 시험이 13파일에서 `@/lib` 를 못 찾았다 — 통합 쪽 `narration.ts` 가 별칭 import(`@/lib/play-factory/band-stock`)를 갖고 있어 node 로는 읽히지 않았다. `narrationStateOf` 를 `narration.ts` 로 옮기고 `band-stock.ts` 가 다시 내보내게 고쳤다(`1e1636c03`). 그 뒤 **196/196 통과**(통합 worktree 에는 `.env.local` 이 없어 `GEMINI_API_KEY=test-dummy` 로 — 시험은 fetch 를 흉내 낸다 · main-serving 도 196/196).
- 다른 세션이 고쳐 둔 통합 worktree 파일 10개(`output/claude-team/*pc-current*` · `scripts/audit/*.result.json`)가 합치기를 막아, 바이트 그대로 따로 두었다가 합친 뒤 되돌려 놓았다(sha 같음 확인). 그중 4개는 내용이 main 판과 같아져 「바뀜」 표시가 사라졌다.

## 2. DB — 이미 들어간 것과 승인 대기

### 2-1. 이미 개발 DB 에 있다(확인 방법 포함)

| 파일 | sha256 앞 12 | 확인 |
| --- | --- | --- |
| `supabase/migrations/20261221100000_play_method_alignment.sql` | `b8710d2b6042` | `play_book_reads` 새 칸 6개 · `play_unit_checks` 표 · `daily_limit_chosen` 칸이 있다. `schema_migrations` 에는 기록이 **없다**(러너로 넣음) → main 통합 때 이 버전을 기록할지 정해야 한다 |
| `scripts/db/play-method-round2/b-book-read-rpc` · `b2-…` · `c2-unit-check-rpc` | `7acae3f6a8a5` · `fef43ff86b58` · `d78fae0253d2` | `play_record_book_read` · `play_record_unit_check` 가 있다 |
| `scripts/db/play-method-round6/d-book-read-once-per-day.up.sql` | `77e027d96fc0` | 같은 함수의 뒤 판(16·17차가 덮음) |
| `scripts/db/play-method-round16/a-book-read-layer-questions.up.sql` | `00586f71b0b4` | 같은 함수 |
| `scripts/db/play-method-round17/a-book-read-curly-apostrophe.up.sql` | `4aeda52061fd` | 함수 본문에 `translate` 가 있다 — 지금 판 |
| `scripts/db/play-method-walk-children/up.sql` | `dcd9db89125d` | 검사 아이 `검사2차-` 3명이 있다 |

### 2-2. dev 채널 SQL과 승인 대기

2026-12-25 25차에 **A1 · A2 · A3 를 적용했다**(사용자 승인 · 승인 러너 · 본문 md5 일치 · 적용 뒤 SELECT 확인). 운영 default 동작은 그대로다: 명단 0 · dev 행 없음 → 모든 아이가 `colors-race-01-release@1`. 아래 표에서 A4 부터가 아직 승인 대기다. A2 를 넣었으므로 B1 은 B1′ 파일로만 넣는다.

| 순서 | 무엇 | 파일 | sha256 | 되돌리기 sha256 | 막힌 것 |
| --- | --- | --- | --- | --- | --- |
| A1 ✅ 적용 | dev 채널 CHECK | `scripts/play/bundle/dev-channel/ddl.sql` | `fd4857d5c8bf119166f4f70a0baff3ee3a73c6ebe53db7c3936f3cedd9c20ae6` | `rollback.sql` `3a6e21922ac5910fbd5298cf9a03638df1db608b606225f4c599cad735f1b235`(DROP · 별도 승인) | 사용자 승인 |
| A2 ✅ 적용 | 명단 표 · `play_active_manifest` · 함수 넷 채널화 | `functions.sql` | `3352e7580210c1401f49a476d4b89b0b97c9314f8918f53e0d0670509f9c7811` | `functions.rollback.sql` `75365484fb1cb2a961638f204aaf636a9dc1a5adf168b2d90e3b83db91ab07ea` | 사용자 승인 |
| A3 ✅ 적용 | 출시 이력(25차 · 표 `play_bundle_release_log` + 트리거 + 백필 4행) | `release-history.sql` | `2466f904cd212e0ddc18f3307c2fdbabfcb6d8a32e586ca813961930297263e5` | `release-history.rollback.sql` `f29703eb1653bfb5845d8f5aefe6ab05cba996fc2eb3eb367e1efa06405902a8`(DROP = 이력 삭제 · 별도 승인) | 사용자 승인 · A2 뒤 A4 앞 |
| A4 | 섬 2 꾸러미 넣기 + dev 출시 | `release.sql`(아직 없음 · 틀 `release.sql.template` `d3d4a387a4d01e76f2c3662d904c855e1d2c29d9313ef147bb53e20fc2b0fc5c`) | manifest 정규 sha `c4808bc09d6f27c811d524b9cae44999e5841fa8a5d7ed469ff056a1e11f525c` | 꾸러미 행은 **되돌릴 수 없다**(불변 트리거) · 출시 행만 지울 수 있다 | Claude 아닌 판정기 검수(`REVIEW_REQUEST.md` · Codex 12-27 07:33 뒤) |
| A5 | dev 명단(검사 아이 다) | `dev-children.sql` | `129d045e4b2f3a0766a7b646718f3f7e78432decf809cf3f1d16a849dc87f302` | `dev-children.rollback.sql` `2fb9239b91323fe799b0a90dfba1ca950ffa0449885f973a35e72687039b6a32` | A1 |
| A6 | 다 를 섬 2 로 배정 | `assign-da.sql` | `6b28df6b1570a91b259ed0c5bbcd2e82acb3a718f469b6f12cf56338724921b0` | `assign-da.rollback.sql` `30ec039f81cb5987bc5254974776a889bcf92c25631b1c0179095e1eaae32a3d` | A2·A4·A5 |
| B1 | 첫 읽기만 별(R10) — A2 전 | `scripts/db/r10-first-read-stars/up.sql` | `ebc1c3c62352f7b0e9f4ca6c0d67648c618e137c4ebac459a0b75d0874e74307` | `down.sql` `78993f97d4f8fbcb6de32ac82316b9eb2e6bd2f79610aa1d25e7f2fe778b49e5` | 사용자 승인 · 기준일 12-26 |
| B1′ | 첫 읽기만 별 — A2 뒤 | `up-after-dev-channel.sql` | `0fccea136c1b01ae0868479ca94bb384254b4dac13671478b7144e3aa58f41a2` | `down-after-dev-channel.sql` `4e4651c21d5a3f45756e6e5a60c69c1ec69a7d0ebf4778246932287ee7b17178` | B1 과 둘 중 하나만 |
| C1 | 아는 유닛 건너뛰기 | `scripts/db/play-method-round2/a-unit-skip.up.sql` | `259787ba7c914056e339a3a19694fc6260b86c4933c0edc30ad09499adbd3218` | `a-unit-skip.down.sql` `35d497fdfb252a77c4e8223f3016b65cfa042f93d2bab47fd367ac02d299f9da` | 섬 2~3 발행 뒤에야 의미 · `play_unit_skip` 은 DB 에 없음(확인) |

A3 뒤 앱은 이력 표를 한 번에 읽고, 행 수가 맞지 않으면 막는다(fail closed). PostgREST 상한이 1,000행이다. 출시 행이 바뀔 때마다 한 행씩 쌓이므로, 1,000행이 가까워지기 전에 앱을 「꾸러미별 집계 RPC」로 바꿔야 한다. 지금은 백필 4행이다.

B1 은 A2 와 같은 함수(`kids_rewards_write` · `play_rewards_write`)를 바꾼다. 그래서 A2 를 넣는지에 따라 B1 과 B1′ 중 하나만 쓴다.

## 3. 운영(main 배포)에서 보이는 것과 안 보이는 것

판단 근거는 두 가지다.
- 운영 env 는 볼 수 없다. 그래서 코드 기본값과 저장소 설정으로 판단했다.
- `KIDS_CURRICULUM_ENABLED` · `PLAY_BUNDLES_ENABLED` · `KIDS_REWARDS_ENABLED` 는 `'1'` 일 때만 켜지고, 저장소에 켜는 곳이 없다. `PLAY_DEV_BUNDLE_CHANNEL` 은 운영(NODE_ENV=production)에서 늘 꺼진다.

### 보인다 — 통합하면 바로 바뀐다

| 변경 | 커밋 | 주의 |
| --- | --- | --- |
| 아이 여정(KidsJourney) 화면 읽기 글과 PlayOffline 을 영어로 | `d7dd32867` | 보호자 칸만 한국어 · EnKo 규칙 충돌은 결정 대기 |
| 첫 읽기만 별 — 앱 쪽 계산(`bookStars` · 기준일 2026-12-26) | `67b345aa5` | DB 쪽 B1 이 없으면 **12-26 부터 앱 표시와 DB 지급이 어긋난다**. 지금 자료로는 72 = 72 로 같다. 앱 통합과 B1 을 같은 날 넣는다 |
| 종이 공예 화면·책 화면·그림·모션(papercut 병합들) | `c28bbf725` 등 | `/kids` 경로에서 보이는 범위는 Play 진입 설정을 따른다 |

### 안 보인다 — 플래그·채널·자료가 막는다

| 변경 | 이유 |
| --- | --- |
| 아이별 채널(`loadPlayCatalog(childId)`) | 운영에서 dev 문이 닫힌다 · DB 표(A1)도 없다 |
| history 누출 거르기(`0c6bfbe07`) | dev 출시 행이 없으면 거를 것이 없다 → 지금은 아무 일도 안 한다 |
| 섬 2 제목 「글자 섬」 · 섬 2 꾸러미 | 꾸러미가 DB 에 없다(A4) |
| 섬 3 자주 쓰는 낱말 · 말하기 칸 · 10.4 새 낱말 확인 | 섬 3 코스가 발행 전 — fixture 와 시험만 |
| R3 읽어 주기 고르기 보정 | 저장소 책 345권에서 고르는 책이 바뀌지 않는다(확인) |
| R9 · 24차 영어 바꿈 중 조건부 화면(PlayReadAloud · PlayBedtimeStory 등) | 커리큘럼 플래그 뒤 |
| 관리 화면(play-factory · admin/play) | 관리자만 |

## 4. 통합 전에 정할 것

1. EnKo(보이는 글 영어 · 화면 읽기 한국어) 와 영어 aria 중 하나.
2. B1 기준일(12-26)을 통합 날짜에 맞출지.
3. A1~A6 · B1 · C1 승인 — 순서는 §2-2 표 그대로.
4. `20261221100000` 을 `schema_migrations` 에 기록할지(이미 적용된 상태).
5. 음성 대기열 충돌 다섯 개는 main 판을 그대로 쓴다(§1-1).
6. 남은 한국어 아이 화면 18개(모두 플래그 뒤) — 통합을 막지는 않는다.

## 5. 알려진 가장자리

- 10.4 「New words!」는 28차에 **실제 섬 3 꾸러미 초안에 대 보았다**(`scripts/kids/phonics-island/build-release.cjs`): 섬 3 30유닛을 다 마쳐야 열리고 하나 남기면 안 열린다 · 확인 낱말 14 는 섬 1~3 꾸러미 어디서도 안 가르친다 · 그림 14 모두 있다. 낱말 풀은 **14낱말**이다. 저장소에 그림이 있고, 섬 3 규칙으로 읽히고, 코스에 없는 낱말만 넣었다. `crown` 은 뺐다 — 섬 3 은 `ow` 를 긴 o 로 가르친다. 다시 할 때는 낱말이 겹치므로 그림을 더 들여와야 풀이 넓어진다.
- 10.4 결과는 기기(localStorage)에 두고, 통과 표시는 아이 id 로 묶은 쿠키에 둔다. DB 계획(`play_decode_checks` 와 쓰기 RPC 두 개)은 25차 진행 기록에 있다.
- 10.3 다시 말하기: 계획만 있다. 기존 응답 칸에는 담을 수 없어서 기기 저장이 기본안이다.

## 6. 25차 커밋(통합 가지)

| 커밋 | 내용 |
| --- | --- |
| `f4366d8f1` | 출시 이력 SQL 계획(A3)과 앱 쪽 이력 읽기 |
| `535999b47` | 10.4 「New words!」 확인(fixture·시험 · DB 변경 없음) |
| (이 문서) | 통합 상태 한 쪽 |

## 7. 스위치와 검사(27차)

| 환경값 | 읽는 곳 | 없을 때 |
| --- | --- | --- |
| `PLAY_MOTION_ENABLED='1'` | `app/kids/_data/motion-server.ts` | 움직임(톱니문 · 낱말 뜻 장면 · 유닛 깃발) 꺼짐 |
| `PLAY_STORY_VIDEO_BASE` | 같은 파일 | 「보는 이야기」 숨김(mp4 는 `apps/web/public` 에 넣지 않는다 · Storage 계획은 27차 기록) |
| (환경값 아님) 이야기 날 | `app/kids/_data/story-day-server.ts` · `useStoryDay` | `PLAY_STORY_VIDEO_BASE` 가 없으면 이야기 날도 없다. 있으면 보는 이야기는 그 책을 처음 펼칠 때 한 번만, 그날은 뜻 장면 0 · 유닛 마침 짧은 판(M5 안 1·2) |
| `PLAY_CHOICE_SHUFFLE_SINCE`(시간대 있는 ISO) | `app/kids/_data/shuffle-since-server.ts` | 아무것도 빼지 않는다. 있으면 그 앞의 섞는 종류(R16 `ORDERED_KINDS`) 코스 영수증을 계단 · 보호자 네 칸 · 복습 근거에서 빼고 주간 리포트에 「섞기 전」 칸으로 따로 보인다. DB 는 고치지 않는다 |

26차 이어서 `8adb3e91b` 에서: `pnpm test:play` 451파일 5,149 시험 통과 · 전체 tsc 13건(모두 기존 — admin `.next/types` 6 · `tests/e2e/play-motion.toys.ts` 7) · CI 모드 `next build` 383/383 쪽. 27차 HEAD 의 전체 검사는 27차 진행 기록에 적는다. 27차 이어서 `0cfb63f5f`: test:play 462파일 5,199 통과 · 전체 tsc 기존 13건만 · CI 모드 build 383/383. **28차 main 합친 뒤 `1e1636c03`: test:play 465파일 5,211 통과 · 전체 tsc 기존 13건만 · CI 모드 build 통과(BUILDEXIT 0)** · voice 196/196.

## 8. 26·27차 커밋(통합 가지)

| 커밋 | 내용 |
| --- | --- |
| `c90fa9ec6` | 유닛 깃발이 종이 붙잡기 층에 가리지 않게(`releaseHold`) |
| `b6bcef842` · `2ac3d0fd8` | feat/play-world 합치기 — 묶음 J·K·L, 이어서 M·N·O(메시지에는 `53247421d` 로 적었으나 실제로 합친 것은 `a68394881` 묶음 O 까지) |
| `bc4d8a225` | feat/play-papercut `3db05e121` 합치기 |
| `0fdb0094d` | stage-engine 앱 코드 되돌림 |
| `6a16cb53e` · `8adb3e91b` | 낱말 뜻 장면을 하루 흐름에 — 맞힌 뒤에만 |
| `0d16cc5f0` | feat/play-method 진행 기록 합치기 |
| `8e8c75e9e` | 「섞기 전」 첫 응답(§7) |
| `5333d9647` | 27차 상태 · 합치기 예행 표 |
| `ce4ae043f` · `ccc3b7e1b` | `pre-shuffle` 시험 타입 고침 · 27차 기록 합치기 |
| `816fab1b2` | feat/play-world `258468a0f` 합치기 — 묶음 P·Q·R |
| `fd96cfe08` | M5 안 1·2(이야기 날) · 섬 1~5 상징물(`unit-symbol.patch`) · 섬 2 책 표지 |
| `61c9904ee` | 글자 타일 종이 무대 |
| `0cfb63f5f` | 섬 2 표지 칸 — 숨긴 확인 그림 |
| (병합) | feat/play-method `c57e69805` 27차 이어서 기록 |
| (이 문서) | 27차 이어서 상태 |

## 9. 28차 커밋(통합 가지)

| 커밋 | 내용 |
| --- | --- |
| (병합) | feat/play-world `36bb4d99d` — 묶음 S·T |
| `c681d88da` | 뜻 장면은 틀린 뒤에만 건너뛴다(게시판 14 다시 정함 · `UNGRADED` = trace·book) |
| `46cc85ac1` | main `0758a1d2f` 합치기(§1-1) |
| `1e1636c03` | `narration.ts` 별칭 import 없애기 — voice 스크립트가 node 로 읽힌다 |
| `ab3d5c07c` | 승인 묶음 [PLAY_APPROVAL_QUEUE](./PLAY_APPROVAL_QUEUE.md) · mp4 버킷 SQL · 올리기 표 |
| `9b1565922` | 들으며 읽기에서 누른 낱말이 공용 낱말 색인(voice-g1-words.json)까지 찾는다 |
| `1ea9ebbd8` | 섬 3 꾸러미 초안 `phonics-island-release@1`(manifest `2803b9ad…` · draft) · 요청 표 3줄 |
| `b88d599a7` | 섬 2 글자 조각 종이를 앱의 여섯 색으로 |
| (병합) · (이 문서) | feat/play-method 28차 기록 · 28차 상태 |

## 9-1. 29차 커밋(통합 가지)

| 커밋 | 내용 |
| --- | --- |
| `96caac0a3` | (병합) feat/play-world `d1b45605e` — 묶음 U·V·W |
| `033688ad5` | 10.4 확인 기록 SQL(`play_decode_checks` · RPC 둘) — 승인 묶음 2 |
| `03988782e` | 150일 걷기 — 뜻 장면 건너뛴 까닭 `kids_action` 기록 · 어제와 같은 장면 짝 23→8일 |
| `62af30bb5` | 섬 4 코스 생성 초안 · 배치표 `PLAY_ISLAND4_PLAN.md` · 게시판 16(틀 7·8·9) |
| (이 문서) | §10 「닫는 데 드는 것」 · 29차 검사 |

29차 검사(`62af30bb5`): `pnpm test:play` 471파일 5,250 통과 · 전체 tsc 기존 13건만(admin `.next/types` 6 · `tests/e2e/play-motion.toys.ts` 7) · CI 모드 `next build` 통과(정적 386쪽 · 처음 실행은 다른 build 와 겹쳐 `.next` ENOENT 로 실패 — 혼자 다시 돌려 통과).

## 10. 운영에 올리기 전에 닫아야 하는 것(28차 · 29차 「닫는 데 드는 것」 더함)

「누가 정하는가」는 결정·승인 주체다. 일을 하는 세션과 다를 수 있다. 승인 대상 SQL·sha 는 [PLAY_APPROVAL_QUEUE](./PLAY_APPROVAL_QUEUE.md). 「닫는 데 드는 것」은 닫는 마지막 한 걸음까지의 일과 걸림이다(시간은 잰 값이 있는 것만 적는다).

| 항목 | 지금 상태 | 누가 정하는가 | 닫는 데 드는 것 |
| --- | --- | --- | --- |
| 통합 가지 → 로컬 main 합치기 | main 쪽 새 커밋 0 · 조상 관계 확인(30차 §11) · 아직 안 합침 | 사용자(합치기 지시) | ① main-serving 주인 세션이 추적 수정 13 을 커밋·정리 ② **추적 안 된 `docs/vocaflow-2.0` 9 파일을 주인이 옮김(안 옮기면 merge 가 멈춘다)** ③ 잠금 → `merge --no-ff` → test:play·tsc·build 한 번. 목록 [PLAY_MAIN_READY §2](./PLAY_MAIN_READY.md) |
| EnKo(보이는 글 영어 · 화면 읽기 한국어) 와 영어 aria 중 하나 | 결정 대기 | 사용자 | 결정 하나. EnKo 면 코드 그대로, 영어 aria 면 aria 문구 교체 + 접근성 시험 고침(앱 한 묶음) |
| R10 첫 읽기 별 DB(B1′) — 앱과 같은 날 | SQL·sha 준비 · 승인 대기 · 지금 자료로 72 = 72 | 사용자(승인) · 기준일 12-26 유지 여부도 | 승인 → `apply_migration` 1회 → 72 = 72 다시 셈. 기준일을 바꾸면 SQL·sha 다시 뽑기 |
| 섬 2 개발 채널 단계 3(A4 꾸러미 넣기) | `release.sql` 없음 — 현재 manifest SHA의 다섯 독립 검수 미완료(34차) | Codex 검토 → 사용자 승인 | 남은 검수 완료 → `release.sql`·sha·영향·복구 작성 → 사용자 승인 → 적용. 아래 A5·A6 아이 배정은 별도 승인 |
| 섬 2 단계 4·5(A5·A6 개발 아이 배정) | A4 뒤 | 사용자(승인) | A4 적용 뒤 SQL 둘 승인·적용 + 개발 아이로 하루 걷기 확인 |
| `20261221100000` 을 `schema_migrations` 에 기록할지 | 이미 적용 · 기록 없음 | 사용자 | 결정 하나 → 기록이면 INSERT 한 줄(승인), 아니면 「기록 안 함」 한 줄을 DB_SCHEMA 에 |
| 보는 이야기 mp4 버킷·올리기 + `PLAY_STORY_VIDEO_BASE` | 버킷 SQL·올리기 표 준비 · 승인 대기 | 사용자(Storage 승인) | Storage 승인 → 버킷 SQL → mp4 6편 올리기 → env 하나. 그 전에는 운영 이야기 날 0(29차 150일 걷기에서 확인) |
| M5 이야기 날 보는 시간 약 32%(목표 25% 이하) | 안 3(영상 다시 자르기)을 기다림 · 받으면 약 24% | 움직임 공장 → 조율 | 공장이 다시 자른 영상을 냄 → 길이표 갱신 → 보는 시간 다시 셈. 앱 코드는 바꿀 것 없음 |
| 운영 플래그(`KIDS_CURRICULUM_ENABLED` · `PLAY_BUNDLES_ENABLED` · `KIDS_REWARDS_ENABLED` · `PLAY_MOTION_ENABLED`) | 저장소에 켜는 곳 없음 · 운영 env 는 볼 수 없음 | 사용자(Vercel env) | 사용자가 Vercel env 넷을 켬(이 세션은 볼 수도 바꿀 수도 없음) → 배포 한 번 |
| Play 경계(import 36 · 표 직접 권한 28 · 스위치로 안 닫히는 길) | 30차 검사 세움 · 고치기는 목록 본 뒤 | 사용자 | import: 공용 면 올리기·다리 안으로 옮기기(앱 몇 커밋) 뒤 lint error 로. 권한: 쓰기 4 를 RPC 로(앱) → REVOKE SQL 승인. 스위치: `/kids` 전체를 닫는 스위치를 둘지 결정 |
| 낱말 색인 wav 775 가 git 에 없음 | main 색인은 들어왔고 파일은 main-serving 에 추적 안 된 채 — 파일 없는 환경에서 누른 낱말이 빈 소리 | 어드민(커밋 또는 Storage) | 어드민 세션이 커밋(약 800 파일 — 30 개 넘는 변경이라 확인 필요)할지 Storage 로 올릴지 정함. Storage 면 승인 |
| 섬 3 발행 — 소리 735 · 그림 70 · V0 사전 확인 | 꾸러미 초안만(draft) · 요청 표에 적음 | 어드민 · 그래픽 → 독립 검수 → 사용자 승인 | 소리 735(음성 하루 몫 안에서 여러 날) · 그림 70(Codex) → 독립 검수 → release SQL·sha → 승인 |
| 10.4 확인 결과 저장(`play_decode_checks`) | **33차: 보기 고정·채점 SQL 수정**, up dc95c9a9… · down a72481c9… · PGlite 8 통과 · 지금은 기기 저장 | 독립 검토 → 사용자 승인 | 서버용 문항 복원 함수는 있으나 인증·이력 조회·발급/제출 RPC 연결이 아직 없다. SQL·서버 설계 독립 검토 → SQL·sha 승인 → 적용 → 서버 연결. down 은 기록 삭제라 별도 승인 |
| 아는 유닛 건너뛰기(C1) | SQL 있음 · 섬 2~3 발행 뒤에야 의미 | 사용자(승인) | 섬 2 A4~A6 · 섬 3 발행 뒤 승인 한 번 |
| 출시 이력 1,000행 상한 | 지금 4행 · 상한 전에 집계 RPC 로 바꿈 | 앱 | 집계 RPC SQL(승인) + 읽는 곳 한 군데 교체. 지금 4행이라 급하지 않음 |
| 게시판 14 그래픽 몫(뜻 장면 그림) | 앱 몫 답함 · 그래픽 기다림 | 그래픽 | 그래픽 세션의 장면 그림. 앱은 받으면 목록만 넓힘 — 150일 걷기 「그림 못 받음」 0 은 지금 장면 기준 |
| 남은 한국어 아이 화면 18(모두 플래그 뒤) | 통합을 막지 않음 | 조율 | EnKo 결정 뒤 화면마다 문구 교체(앱) |
| 밀린 다시 만나기(29차 150일 걷기) | 반쯤·거의 틀리는 아이는 하루 상한 8 에 자주 닿아 150일째 46·66 낱말 밀림 | 사용자 · Root(설계값) | 상한(`REVIEW_DAILY_MAX`)을 그대로 둘지 결정. 바꾸면 값 하나 + 걷기 다시 돌림 |
| 섬 4 그림 없는 교육과정 낱말 121(29차 초안) | 초안은 어느 활동에도 싣지 않음(`PLAY_ISLAND4_PLAN.md`) | 사용자 · Root | ① 낱말 교체 ② 섬 5 문장 속으로 ③ 터뜨리기만 — 하나를 고름. 그 뒤 초안 한 번 고침 + 그림 173칸·대조 장면 32·소리(낱말 302 외) 만들기 |
| 실제 학습자 효과(영어 네 기능 성장) | 실사용 학습자 0 — 코드 완료와 별개(LIVE_UNVERIFIED) | 사용자(외부 검증) | 실제 아이가 쓰는 기간. 코드로 닫을 수 없음 |

## 11. main 올리기 준비와 경계 검사(30차)

결정(사용자 2026-12-26): 저장소 하나 유지 · `apps/play` 분리 · Vercel 나누기 · `play` 스키마 이동은 지금 안 함(다시 여는 때: 운영 첫 반영 뒤 또는 모바일 시작, DB 분리는 실사용 증가 때). 상세 [PLAY_MAIN_READY](./PLAY_MAIN_READY.md). 합치지 않았다 · DB 쓰기 · push 없음.

| 항목 | 결과 |
| --- | --- |
| 조상 관계 | main `0758a1d2f` 가 통합 가지의 조상 · main 에만 있는 커밋 0 → 그대로 얹힌다 |
| main-serving 남의 미커밋 | 추적 수정 13(교재 `/study` 세션 9 · 음성 1 · Play 설계 문서 3) — 통합 가지와 겹침 0. **추적 안 된 `docs/vocaflow-2.0` 9 파일이 통합 가지에 같은 경로로 있어 `merge` 가 멈춘다**(5 같음 · 4 다름 — 주인이 옮겨야 함). 나머지 추적 안 된 37,769 는 겹침 0 |
| 운영에서 달라지는 것(스위치 꺼짐) | `/kids` legacy 화면 부품(종이 공예·영어 글 · 마친 화면 `PlayCourseFinish`) · `/admin/play` 패널 · 이벤트 이름 더 받음 · 정적 파일 +30.6 MB · DB 바뀜 없음(마이그레이션 파일은 이미 적용분) · `/dev/play-*` 는 운영 404 |
| 가) import 경계 lint | `.eslintrc.json` `no-restricted-imports` 두 덮어쓰기(경고) · 지금 어김 **36**(플랫폼→kids 17 · kids→플랫폼 19). 가장 무거운 것 `lib/supabase/server.ts` → `lib/play-api/context` |
| 나) 표 권한 | `scripts/db/play-rls-audit/`(읽기 전용) · **FAIL**: RLS 32/32 · anon 0 · authenticated 직접 권한 28 표 · 그중 쓰기 4(`kids_course_progress` · `kids_play_hub_state` · `play_guide_moments` · `play_output_confirmations` — 앱이 보호자 클라이언트로 직접 씀) · `play_bundle_releases` 읽기 정책 `true` |
| 다) 스위치 꺼짐 시험 | `play-switches-off.test.ts` 28 통과 · **스위치 넷은 새 기능만 닫고 Play 자체(`/kids` legacy · 학습 일정 쓰기 · 졸업 평가 · 열린 영상관 등)는 열려 있다** — main 에도 이미 그렇다 |
| tsc 기존 오류 | 13 → **0**(관리 화면 6 의 `= {}` 기본값 · toys 콜백 타입) |

## 12. 섬 2 실제 학습 준비 (34차)

- 개발 기본 활성은 섬 1이고 개발 채널 및 아이 배정은 0이다. 섬 2 이야기 30편 중 개발 공개 표시는 27편이다. 또렷한 낭독 메타데이터가 빠진 3편과 문장: `i2-l06-u2` p03s1, `i2-l09-u3` p09s2, `i2-l10-u1` p07s1. 공개 표시 누락의 유일한 원인이라고 단정하지 않는다.
- 섬 2 후보 30유닛·150코스·900활동·30퀴즈·150문항은 존재한다. 코스의 `book` 활동과 별도 오늘의 책은 다른 경로다. 책장 진입은 개발 열림 조건과 선택 기준에 달려 있어 같은 유닛 이야기가 매번 열리는 것으로 확인되지 않았다. 실제 낭독·그림 재생 및 학습 기록의 실아이 연결은 미확인이다.
- 후보 코스 900활동에 `say-picture`가 없다. 말하기 컴포넌트는 있으나 코스 편성과 영수증의 서버 검증 연결이 없으므로 그림 보고 본보기 없이 말하기가 실제 섬 2 학습에서 가능하다고 볼 수 없다.
- 34차는 말하기 컴포넌트에서 본보기 음성을 먼저 들은 뒤의 성공을 독립 성공으로 세던 경우를 수정했다. 기존 섬 2 코스에 그 활동을 추가했다는 뜻은 아니다.
- 움직임 공장 X `18c920302`는 수정된 violin·sock·bell의 최종 그림 R17 재판정이 없어 수용 보류. X 전의 기존 회귀 25개 통과는 X 자체의 검증이 아니다.
- 10.4는 처음 보는 10개·8개 통과·4유닛 뒤 재제안·선택형 표지·닫기·낱말 소리 없는 화면을 코드와 시험으로 확인했다. 결과 서버 저장·인증 연결과 독립 검토는 미완료다. 섬 3 안내 다섯 개의 한국어 합성은 하지 않았고 기존 영어 안내/시각 안내 대안은 실제 누락별 검증이 필요하다.
- 36차: 그림 낱말 말하기·쓰기의 `unseen`은 과제와 같은 날 낱말을 함께 확인한다. 이전 이력은 1,000개씩 읽고 10,000개로 꽉 차면 확인 불가로 처리한다. 코스 밖 섬 2 말하기 경로는 아직 없으며, 온라인 코스 기록은 이전 코스·활동 또는 날짜를 복원할 수 없으면 처음 만난 근거로 세지 않는다. 졸업 평가의 별도 이력 조회는 미검증이다. 실제 DB·아이 검증은 하지 않았다.
- 37차: 온라인 코스의 이전 영수증은 각 쪽의 정확한 건수를 대조해 서버 응답 상한이 1,000보다 작아도 이어 읽는다. 건수 변경·누락·빈 미완료 쪽과 10,000행 이상은 처음 만남을 확정하지 않는다. 36차의 두 번째 쪽 시험 자료 오류를 정정했다. 실제 DB와 동시 변경 상황은 미검증이다.
- 38차: 섬 2 현재 후보의 `word_picture` 불합격. `bat` 방망이↔박쥐, `top` 꼭대기↔팽이 불일치가 각 12·18개 항목 참조와 낱말 그림책 대체 설명에 있다. 대상 manifest 및 그림판 SHA와 해결·재검수 조건은 승인 묶음 5. 다른 네 축은 미판정이며 개발 발행은 막혀 있다.
- 39차: bat=박쥐·top=팽이로 그림과 한국어 뜻을 맞춘 별도 로컬 후보(파일 SHA `8a3beaac…`, 정규화 SHA `3c473d16…`)를 작성했다. 원본 manifest는 불합격 이력으로 보존하며 새 후보는 이 세션이 제작했으므로 다른 검수자의 5축 확인 전이다. DB 발행·아이 배정·실화면 확인은 하지 않았다.
- 40차: 수정 후보의 섬 2 낱말 228개는 개발 DB V0·kid_safe=true 표시를 확인했다(내용 독립 검수 아님). 퀴즈 화면의 세 반복 정답 위치 패턴을 시작 시 문항별 보기 섞기로 보완했으며, 원본 꾸러미와 서버 답안은 바꾸지 않았다. 독립 검수·실아이 확인과 개발 발행은 여전히 미완이다.
- 41차: 서버가 확인한 완료 코스의 정확한 판에서 그림 말하기 **선택 연습**을 만드는 코드를 추가했다. 코스 안 필수 학습이나 독립 성공의 성장 기록은 아직 아니며, 개발 발행·실아이 검증도 하지 않았다. 시험 80건 통과, 전체 타입 검사는 메모리 부족으로 미완료다.
- 42차: 실제 수정 후보의 섬 2 코스 150개가 완료 조건에서 연습 과제를 생성하고, 홈이 기록 조회 실패·판 불일치 시 연습을 제공하지 않는지 자동 시험 5건으로 확인했다. 실제 학습·콘텐츠 독립 검수는 아니다. 전체 타입 검사 재시도는 가용 메모리 부족 우려로 중단했다.
- 43차: 그림 말하기의 기기 녹음 요청·진행·마무리 중 자유 활동 화면 이동을 막고 대기 취소를 추가했다. 관련 시험 36건 통과. 실제 기기 녹음 및 저장 완료까지의 비동기 구간은 미검증이다. 섬 1·2 코스 계약과 발행 후보는 바꾸지 않았다.
- 44차: 그림 말하기의 비동기 기기 저장 중에도 이동을 막고, 성공·실패를 구분하는 자동 시험을 추가했다(관련 시험 41건 통과). 실제 기기 저장과 저장이 끝나지 않는 경우는 미검증이다. 코스 밖 연습의 성장 기록은 별도 서버·저장 계약이 필요하다.
