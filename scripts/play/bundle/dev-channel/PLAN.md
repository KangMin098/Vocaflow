**주의: `play_content_bundles` 에 넣은 꾸러미 행은 영구적이다 — 불변 트리거 `play_publication_immutable` 가 UPDATE·DELETE 를 막으므로 `letter-island-release@1` 행은 한 번 넣으면 고치거나 지울 수 없다.**

# 섬 2(글자 섬) 개발 채널 열기 — 계획 (2026-12-25 · 적용 안 함)

상태: 초안. DB 에 아무것도 적용하지 않았다. 아래 SQL 은 단계마다 SQL 전문·sha256 을 보고 사용자가 승인한 뒤에만 적용한다.

## 1. 꾸러미 내용 (letter-island-release@1)

- manifest sha256(빌더 정본 = 키 정렬 JSON 의 sha256): `147cac071c23a213ce03733be53fe97de8c0bdbf939e9f0e4485c933dea7cac6`
- 고정 파일: `letter-island-release.manifest.json`(이 폴더 · 파일 바이트 sha256 `da564db194d632cfeb3b5ef81b3548dbf3e4cae72b4a16b9d5ca5aaa591c95c4`)
- 기준: `colors-race-01-release@1`(`2d2784836db01431315231bb3e19c92b9f4bd60daa15a0bf7f284509976b25a2`, 현재 default)
- 섬 1 `sound-island` 소리 섬: 레벨 5 · 유닛 31 · 코스 155 · 퀴즈 31
- 섬 2 `letter-island`: 레벨 5(order 6~10 · s 소리 / c·k 소리 / g 소리 / j·z 소리 / 짧은 a 이어 읽기) · 유닛 30 · 코스 150 · 퀴즈 30(150문항)
- 합계: 유닛 61 · 코스 305 · 퀴즈 61(305문항) · 낱말 247
- 섬 2 첫 코스: `i2-l06-u1-day-1` rev 1 「s 소리 · S 글자와 그림 소리 만나기」(유닛 `i2-l06-u1`) — picture-card · listen · trace · case-match · chant · book
- 내용 관찰(막지 않음 · 검수가 통과시킨 sha 에 들어 있음): 섬 2 의 `title` 이 「소리 섬」이다(`play-factory/model.ts:47` 이 섬 제목을 고정). 레벨 제목은 각 레벨 첫 유닛 제목이다. 고치면 sha 가 바뀌어 새 독립 검수가 필요하다.

## 2. 섬 1 부분 바이트 동일성 — 일치

비교 방법(두 겹):
1. DB 정본(읽기 전용 SELECT): `colors-race-01-release@1` 의 최상위 키마다 `md5(value::text)`(jsonb 정준 텍스트)와 `md5(manifest::text)` 전체를 받았다.
2. 새 manifest 의 앞부분 `units[0..30]` · `courses[0..154]` · `quizzes[0..30]` · `islands[0]` · `sourceRefs` 를 PostgreSQL jsonb 텍스트 규칙(키를 바이트 길이→바이트 순 정렬, `", "`·`": "` 구분)으로 직렬화해 md5 를 냈다. 보조로 빌더의 키 정렬 JSON(`stable`)으로 기준과 한 원소씩 같음도 확인했다(빌더 자체도 `기존 units/courses/quizzes[i]` 를 같은 방법으로 막는다).

| 부분 | DB md5 | 새 manifest md5 |
|---|---|---|
| units(31) | 2fbcf6bd34f257efc9a070cb01c467fc | 2fbcf6bd34f257efc9a070cb01c467fc |
| courses(155) | 0cd97da5dc98778b39724cdc25722885 | 0cd97da5dc98778b39724cdc25722885 |
| quizzes(31) | 1213f7ccb2bdaae174b22fff706092aa | 1213f7ccb2bdaae174b22fff706092aa |
| islands[0] sound-island(레벨 order 1~5 그대로) | 2f8ac9cef5969d765dd86067c28c4c32 | 2f8ac9cef5969d765dd86067c28c4c32 |
| sourceRefs | 1a80236be5dab46d762fb1e8cb99295a | 같음 |
| 기준 전체 재구성 | ecee07d0ab0b274c489f5a7b0ea0bdcd · 키 정렬 sha `2d278483…b25a2` | 같음 |

빌더 입력 기준 꾸러미는 이 재구성본이다(DB 전체 md5 와 DB 기록 sha 둘 다 일치). 이 폴더에 `.env*` 는 읽지 않았다 — 빌더의 PostgREST 읽기만 이 재구성본으로 바꾼 사본(`scratchpad`)을 돌렸고, 나머지 줄은 원본과 같다.

## 3. review.json 대조 — 일치

- 파일: main 미추적 `scripts/kids/letter-island/review.json`(sha256 `ea1eb8db93e4178ce2dff802e8a16c5e2880fe3a015a0afdfa0f8629218464ce`)
- `kind: ai_review` · `model: codex`(제작자 claude 아님) · 검수한 manifest `147cac07…dea7cac6` · 다섯 검사(word_picture · audio · unique_answers · child_safety · character_style) 모두 true · 지적 없음
- 날짜: 파일 안에 날짜 필드가 없다. 파일 수정 시각 2026-12-13 15:45(main 의 `publish.sql` 도 같은 시각).
- 지금 빌더(통합 worktree · main 둘 다, 빌더 파일 동일) 결과 `147cac07…dea7cac6` → **일치**. 통합 worktree 의 추적 파일 `letter-island-release.bundle.json`·`review-request.json` 은 낡은 `3e69e9e6…f12906a` 이다(검수 대상 아님 · 이 계획은 쓰지 않는다).
- main 의 `publish.sql`(sha256 `5885763045c67ceeb648c6e701596ea0f287e473848a50b00aed795699bd5ed1`)은 **default 를 바꾸는** 운영 발행 SQL 이다 — 이 계획은 그것을 쓰지 않는다.

## 4. 적용 순서

각 단계는 따로 승인한다. 각 단계가 끝날 때마다 다음 단계 전에 확인 SELECT 를 한다.

1. `ddl.sql` — 채널 check 를 ('default','dev') 로 넓힌다.
2. `functions.sql` — 명단 표 `play_dev_channel_children` + `play_active_manifest(p_child)` + 네 함수 새 본문. dev 행이 아직 없으므로 모든 아이가 지금과 같이 default 를 쓴다(무해 단계).
   - 러너: `node scripts/db/apply-approved-sql.mjs scripts/play/bundle/dev-channel/functions.sql 3352e758…9c7811 <label> --rollback scripts/play/bundle/dev-channel/functions.rollback.sql 75365484…ab07ea` (적용 뒤 prosrc md5 자동 대조)
   - 확인: 네 함수 prosrc md5 = 아래 새 md5, `play_factory_publish` = `adf3a50388c6a27d306edcae8afe6db4`(그대로)
3. `release.sql.template` 를 채운 SQL — **영구 행**. `:manifest` = `letter-island-release.manifest.json` 전문, `:manifest_sha256` = `147cac07…dea7cac6`, `:review` = main `review.json` 전문. 채운 파일의 sha256 을 새로 내서 승인받는다(아직 만들지 않음). 적용 전 그 JSON 의 키 정렬 sha 가 `147cac07…` 인지 다시 확인한다.
4. 개발 아이 명단 넣기(`insert into public.play_dev_channel_children(child_id, note) values (…)`) — 개발 아이 id 는 아직 정하지 않았다. 따로 SQL·승인.

## 5. 파일과 sha256

| 파일 | sha256 |
|---|---|
| ddl.sql | fd4857d5c8bf119166f4f70a0baff3ee3a73c6ebe53db7c3936f3cedd9c20ae6 |
| release.sql.template | d3d4a387a4d01e76f2c3662d904c855e1d2c29d9313ef147bb53e20fc2b0fc5c |
| rollback.sql | 3a6e21922ac5910fbd5298cf9a03638df1db608b606225f4c599cad735f1b235 |
| functions.sql | 3352e7580210c1401f49a476d4b89b0b97c9314f8918f53e0d0670509f9c7811 |
| functions.rollback.sql | 75365484fb1cb2a961638f204aaf636a9dc1a5adf168b2d90e3b83db91ab07ea |
| letter-island-release.manifest.json | da564db194d632cfeb3b5ef81b3548dbf3e4cae72b4a16b9d5ca5aaa591c95c4 (내용 sha `147cac07…dea7cac6`) |

함수 본문(prosrc) md5:

| 함수 | 지금(DB, 2026-12-25 조회) | 새 본문 |
|---|---|---|
| play_resolve_course | f8a3ebcc23963dfc8487092810d84958 | 9304717eb67332e72b31a0bca529cda8 |
| play_curriculum_write | 80dbc7833cd8374d1560f358d331ce6c | 18250f4032ac4e2fe7707bc0cd3556d6 |
| play_rewards_write | 964687af2faeeacd32e5d8d5a676205e | a9eb675ba7c60da7b90ef03e9dff5066 |
| play_expansion_write | aaacf27ac89e7dbdd24522e1cb970bc6 | 60068e80b463284965963fb700a3a055 |
| play_active_manifest | (없음) | 2d38c9f9f36ab699c77a6cb949cbcfb3 |
| play_factory_publish | adf3a50388c6a27d306edcae8afe6db4 | 바꾸지 않음 |

새 본문의 근거: `20261208090000_play_expansion.sql` 본문을 CRLF 로 바꾸면 DB prosrc md5 와 넷 다 정확히 같다 → 그 본문에서 채널 찾기 한 문장만 바꿨다.
- 셋(curriculum · rewards · expansion): `SELECT b.manifest INTO manifest FROM … WHERE r.channel='default';` → `SELECT public.play_active_manifest(p_child) INTO manifest;`(아이 소유 확인 뒤 같은 자리)
- resolve_course: `SELECT c INTO active FROM … WHERE r.channel='default' AND c->>'id'=p_id;` → `SELECT c INTO active FROM jsonb_array_elements(public.play_active_manifest(p_child)->'courses') c WHERE c->>'id'=p_id;`
- 머리(인자·기본값·반환·SECURITY DEFINER·search_path)는 DB 와 같다(`pg_get_function_arguments` 대조). CREATE OR REPLACE 라 소유자 postgres·EXECUTE 권한(service_role)은 그대로다.
- 명단 표: RLS 켬 · 정책 없음 · PUBLIC/anon/authenticated 권한 없음 · service_role 만 SELECT/INSERT/DELETE(`play_content_bundles` 와 같은 잠금). `kids_child_profiles(id)` 참조 · 아이 삭제 시 명단 행도 삭제.
- `play_active_manifest`: SQL · STABLE · SECURITY INVOKER · service_role 만 EXECUTE. 명단에 있고 dev 행이 있으면 dev, 아니면 default.
- `apply-approved-sql.mjs --check-only` 두 방향 모두 통과(역슬래시·굽은 따옴표 없음, 되돌리기 본문 md5 = 지금 DB md5).

## 6. 되돌리기

역순으로, 각각 승인:
1. 명단 행 지우기 — 데이터 삭제(따로 승인). 2번에서 표를 지우면 함께 사라진다.
2. `functions.rollback.sql` — 네 함수를 지금 본문으로, `play_active_manifest`·명단 표 DROP(표 DROP = 데이터 삭제 · 명시 승인).
3. `rollback.sql` — dev 채널 행 삭제, check 를 'default' 로.
4. `letter-island-release@1` 꾸러미 행은 **되돌릴 수 없다**(불변 트리거). 남아도 dev/default 행이 가리키지 않으면 쓰이지 않는다. 다만 `play_resolve_course` 의 「시작한 개정」 찾기는 모든 꾸러미를 보므로 섬 2 를 시작한 아이의 그 코스는 계속 열린다.
- 주의: 개발 아이를 명단에서 빼면 그 아이의 섬 2 진행(ordinal 155 이상)은 default 코스 목록에 없어 쓰기 함수가 막을 수 있다. 개발 아이에게만 쓴다.

## 7. 건드리지 않는 것

- default 발행 행(`play_bundle_releases` channel='default' → `colors-race-01-release@1`)
- `colors-race-01-release@1` 꾸러미 행(manifest sha `2d278483…b25a2`)
- `play_factory_publish`(계속 default 만 발행)
- 학습 기록·영수증·숙달·FSRS·역할 값
- main 의 `publish.sql`(default 를 바꾸는 운영 발행 — 쓰지 않음)

## 8. 남은 차단

- 앱 화면: `apps/web/src/app/kids/_data/bundle-server.ts:18` 이 `channel='default'` 를 직접 읽는다. DB 함수만 바꾸면 개발 아이의 화면에는 섬 2 가 보이지 않고, 쓰기 함수(dev 꾸러미)와 화면(default 꾸러미)이 어긋난다. 2·3단계 적용 전에 그 읽기를 아이별(`play_active_manifest` 또는 같은 규칙)로 바꾸는 코드가 있어야 한다. 관리 화면(`play-pipeline.ts:49` · `admin-catalog.ts:9`)은 default 그대로 둔다.
- 개발 아이 id 미정(4단계).
- 3단계 채운 SQL 파일과 그 sha 는 아직 없다.
