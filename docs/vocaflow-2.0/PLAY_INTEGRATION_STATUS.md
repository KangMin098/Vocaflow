# Play 통합 가지 상태 — main 통합 계획의 바탕 자료

> 2026-12-25 25차 기준. 가지 `feat/play-integration`(`D:/workspace/Vocaflow-play-integration`) · 비교 대상 로컬 `main`.
> DB 상태는 개발 DB `jajenrevcbmrpaliomxv` 를 읽기 전용 SELECT 로 확인했다. 이 문서를 쓰며 DB 에 쓴 것은 없다.

## 1. main 과의 거리

| 항목 | 값 |
| --- | --- |
| 통합 가지 HEAD | 24차 끝 `d7dd32867` 에서 셈 — 25차 커밋 3개는 §6 (더하면 241) |
| main HEAD | `a09e8d550` |
| 통합 가지에만 있는 커밋 | **238**(병합 커밋 포함 · 첫 커밋 2026-12-21) |
| main 에만 있는 커밋 | **70**(마지막 맞춤 `dd2f68f20` = main `df7222f1b` 이후) |
| 바뀐 파일(main...HEAD) | 2,040 · 약 59만 줄 추가 |
| 파일이 많은 곳 | `art-src/game` 827 · `scripts/play` 405 · `public/kids/papercut` 259 · `components/kids` 222 · `lib/play-content` 57 · `public/kids/media` 55 · `lib/play-factory` 49 · `app/kids` 48 |
| Play 밖 코드 | `lib/scriptquiz/questions.ts`(`1476a45ec` · tsc 정리 7+/12−) · `lib/analytics/events.ts` · `app/admin/play` 2 · `scripts/db` 러너 3 · `pnpm-lock.yaml` |

**지금 main 을 합치면 충돌 6개**(`git merge-tree` 로 확인 · 작업 트리 변경 없음):
- `scripts/kids/voice/gemini-tts.mjs`
- `scripts/kids/voice/queue/{cli,queue,run,verify}.mjs`
- `docs/vocaflow-2.0/PLAY_CONTRACT_HANDOFF.md`

음성 대기열 다섯 개는 main 쪽이 더 새 판이다(`a09e8d550` · `65cda4446` · `0c4cd188c` 등 음성 커밋). 그래서 main 판을 기준으로 두고, 통합 가지에서 더한 부분만 다시 얹는 것이 안전하다. 문서 하나는 두 쪽 표를 합친다.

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
5. 음성 대기열 충돌 다섯 개는 main 판 기준으로 푼다.
6. 남은 한국어 아이 화면 18개(모두 플래그 뒤) — 통합을 막지는 않는다.

## 5. 알려진 가장자리

- 10.4 「New words!」의 낱말 풀은 **14낱말**이다. 저장소에 그림이 있고, 섬 3 규칙으로 읽히고, 코스에 없는 낱말만 넣었다. `crown` 은 뺐다 — 섬 3 은 `ow` 를 긴 o 로 가르친다. 다시 할 때는 낱말이 겹치므로 그림을 더 들여와야 풀이 넓어진다.
- 10.4 결과는 기기(localStorage)에 두고, 통과 표시는 아이 id 로 묶은 쿠키에 둔다. DB 계획(`play_decode_checks` 와 쓰기 RPC 두 개)은 25차 진행 기록에 있다.
- 10.3 다시 말하기: 계획만 있다. 기존 응답 칸에는 담을 수 없어서 기기 저장이 기본안이다.

## 6. 25차 커밋(통합 가지)

| 커밋 | 내용 |
| --- | --- |
| `f4366d8f1` | 출시 이력 SQL 계획(A3)과 앱 쪽 이력 읽기 |
| `535999b47` | 10.4 「New words!」 확인(fixture·시험 · DB 변경 없음) |
| (이 문서) | 통합 상태 한 쪽 |
