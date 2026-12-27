**주의: `play_content_bundles` 에 넣은 꾸러미 행은 영구적이다 — 불변 트리거 `play_publication_immutable` 가 UPDATE·DELETE 를 막으므로 `letter-island-release@1` 행은 한 번 넣으면 고치거나 지울 수 없다.**

# 섬 2(글자 섬) 개발 채널 열기 — 계획 (2026-12-25 · 25차 개정 · 적용 안 함)

상태(2026-12-25 25차): **1 · 2 · 2b 단계 적용함**(사용자 승인 · 승인 러너 · 관리 API). ddl `fd4857d5…` → functions `3352e758…`(다섯 함수 본문 md5 일치) → release-history `2466f904…`(함수 둘 본문 일치). 적용 뒤 확인: CHECK default·dev · 명단 0행 · 다·가 둘 다 `colors-race-01-release@1` · 이력 4행(backfill) · 트리거 둘 · authenticated 권한 없음. 3단계부터는 아직 — 단계마다 SQL 전문·sha256 을 보고 사용자가 승인한 뒤에만 적용한다.
- 2단계를 넣었으므로 R10 첫 읽기만 별은 `scripts/db/r10-first-read-stars/up-after-dev-channel.sql`(`0fccea13…`)로만 넣는다(`up.sql` 은 쓰지 않는다).
**지금 차단: 3단계 release.sql 은 아직 없다** — 섬 이름을 고쳐 manifest sha 가 바뀌었고, 새 sha 에 결속된 독립 검수(review.json)가 없다(§3).

## 1. 꾸러미 내용 (letter-island-release@1)

- manifest sha256(빌더 정본 = 키 정렬 JSON 의 sha256): **`c4808bc09d6f27c811d524b9cae44999e5841fa8a5d7ed469ff056a1e11f525c`**
  - 22차 `147cac07…dea7cac6` 와의 차이는 정확히 한 값: `islands[1].title` 「소리 섬」→「글자 섬」(두 manifest 를 경로마다 비교 · 다른 경로 0).
  - 고친 곳: `apps/web/src/lib/play-factory/model.ts` — `assemblePlayUnit` 이 섬 제목을 「소리 섬」으로 고정하던 것을 `playIslandTitle(islandId)` 로. 이름 정본은 `apps/web/src/lib/play-content/curriculum-plan.ts` 의 `ISLAND_META`(sound 소리 섬 · letter 글자 섬 · phonics 파닉스 섬 · word 낱말 섬 · sentence 문장 섬 · story 이야기 섬). `model.test.ts` 가 두 표가 같음을 고정한다. 계획에 없는 섬 id 는 예전 값(소리 섬) 그대로.
- 고정 파일: `letter-island-release.manifest.json`(이 폴더 · 파일 바이트 sha256 `5d39eacb9503dd96d4e13325a93234eca52e0fffa89e70a823ad9e28f561e815`)
- 기준: `colors-race-01-release@1`(`2d2784836db01431315231bb3e19c92b9f4bd60daa15a0bf7f284509976b25a2`, 현재 default)

| 섬 | 제목 | V | 레벨(order · 제목) | 유닛 | 코스 | 퀴즈(문항) |
|---|---|---|---|---|---|---|
| `sound-island` | 소리 섬 | 0 | 1 첫 소리 산책 · 2 우리의 하루 · 3 바깥 세상 · 4 함께 해요 · 5 소리 섬 한 바퀴 | 31 | 155 | 31(155) |
| `letter-island` | 글자 섬 | 0 | 6 s 소리 · 7 c·k 소리 · 8 g 소리 · 9 j·z 소리 · 10 짧은 a 이어 읽기 | 30 | 150 | 30(150) |
| 합계 | | | 10 | 61 | 305 | 61(305) · 낱말 247 |

- 섬 2 첫 코스: `i2-l06-u1-day-1` rev 1 「s 소리 · S 글자와 그림 소리 만나기」(유닛 `i2-l06-u1` · ordinal 155) — picture-card · listen · trace · case-match · chant · book
- 레벨 제목은 각 레벨 첫 유닛 제목이다(그대로 둠).

## 2. 섬 1 부분 바이트 동일성 — 일치(23차 다시 확인)

DB 정본(읽기 전용 SELECT, 2026-12-25)의 키별 `md5(value::text)` 와 새 manifest 앞부분을 PostgreSQL jsonb 텍스트 규칙으로 직렬화한 md5 를 대조했다(22차와 같은 방법 · 보조로 키 정렬 JSON 원소별 동일).

| 부분 | DB md5 | 새 manifest md5 |
|---|---|---|
| units(31) | 2fbcf6bd34f257efc9a070cb01c467fc | 2fbcf6bd34f257efc9a070cb01c467fc |
| courses(155) | 0cd97da5dc98778b39724cdc25722885 | 0cd97da5dc98778b39724cdc25722885 |
| quizzes(31) | 1213f7ccb2bdaae174b22fff706092aa | 1213f7ccb2bdaae174b22fff706092aa |
| islands[0] sound-island | 2f8ac9cef5969d765dd86067c28c4c32 | 2f8ac9cef5969d765dd86067c28c4c32 |
| sourceRefs | 1a80236be5dab46d762fb1e8cb99295a | 같음 |
| 기준 전체 재구성 | ecee07d0ab0b274c489f5a7b0ea0bdcd · 키 정렬 sha `2d278483…b25a2` | 같음 |

- DB 발행 행의 섬 1 제목 값 = 「소리 섬」(섬 1개) — 고친 코드가 내는 값과 같다. 섬 1 항목은 빌더가 기준 꾸러미에서 그대로 가져오므로 `model.ts` 수정은 섬 1 바이트에 닿지 않는다.
- 같은 SELECT 에서 `letter-island-release` 행 0개(아직 안 넣음) · default = `colors-race-01-release@1`.

## 3. 독립 검수 — 대기(Codex 12-27 07:33 이후)

- 22차 `review.json`(Codex · `147cac07…`)은 새 sha `c4808bc0…` 에 결속되지 않아 쓸 수 없다(빌더·`validateFactoryReview` 모두 sha 일치를 요구).
- Gemini 판정기(main `scripts/play/gemini-judge/judge.mjs` · 키 이름 `GEMINI_API_KEY`, `node --env-file=<apps/web/.env.local>` 로 읽음)는 **이 검수에 쓸 수 없다**: 모드가 `art-intake`(그림 패킷 한 장씩 · 칸 shows·word_from_picture·no_extra·people_ok·no_text·style) · `text-picture`(열리는 책 청크와 첫 판정자 초안 대조) · `pick` · `agree` 뿐이고, 꾸러미 manifest 를 받거나 `{kind:'ai_review', model, manifest_sha256, checks:{word_picture,audio,unique_answers,child_safety,character_style}, notes}` 를 쓰는 길이 없다. 소리(audio) 판정 길도 없다. 그래서 실행하지 않았다(새 판정 모드를 만드는 것은 이번 범위 밖).
- 다음: Codex 사용량이 풀리는 2026-12-27 07:33 이후 Codex 로 새 sha 를 검수해 `review.json` 을 이 폴더에 둔다. 22차와 달라진 값은 섬 2 제목 한 개뿐이라 검수 요청에 그 차이를 함께 적는다.
- 검수가 오면 `release.sql` 은 scratchpad 의 `li/fill-release.cjs <template> <manifest> <review.json> release.sql` 로 채운다(검수 kind·sha·다섯 검사·모델 비 claude 를 확인한 뒤에만 씀). 같은 도구로 가짜 검수를 넣은 시험 파일은 `apply-approved-sql --check-only` 를 통과했다(역슬래시·굽은 따옴표 없음) — 그 시험 파일은 저장소에 두지 않았다.

## 4. 적용 순서와 파일

각 단계는 따로 승인한다. 단계마다 다음 단계 전에 확인 SELECT 를 한다. 모든 SQL 은 `node scripts/db/apply-approved-sql.mjs <file> <sha> <label> [--rollback <down> <sha>]` 로 적용한다(`--check-only` 모두 통과 · 23차).

| 단계 | 파일 | sha256 | 되돌리기 파일 + sha256 | 되돌릴 수 없는 것 |
|---|---|---|---|---|
| 1 DDL | `ddl.sql` | fd4857d5c8bf119166f4f70a0baff3ee3a73c6ebe53db7c3936f3cedd9c20ae6 | `rollback.sql` 3a6e21922ac5910fbd5298cf9a03638df1db608b606225f4c599cad735f1b235(dev 행 삭제 + check 를 'default' 로) | 없음 |
| 2 함수 | `functions.sql` | 3352e7580210c1401f49a476d4b89b0b97c9314f8918f53e0d0670509f9c7811 | `functions.rollback.sql` 75365484fb1cb2a961638f204aaf636a9dc1a5adf168b2d90e3b83db91ab07ea(네 함수 원래 본문 · `play_active_manifest`·명단 표 DROP = 데이터 삭제 · 명시 승인) | 없음(명단 행은 표 DROP 과 함께 사라짐) |
| 2b 출시 이력 | `release-history.sql`(이력 표 `play_bundle_release_log` · `play_bundle_releases` INSERT/UPDATE 트리거 · 백필 4행) | 2466f904cd212e0ddc18f3307c2fdbabfcb6d8a32e586ca813961930297263e5 | `release-history.rollback.sql` f29703eb1653bfb5845d8f5aefe6ab05cba996fc2eb3eb367e1efa06405902a8(트리거·두 함수 DROP · **이력 표 DROP = 데이터 삭제 · 따로 명시 승인**) | 없음(표를 지우면 그 이력은 되살릴 수 없다 — 다시 적용하면 그때 출시 행으로 새로 백필) |
| 3 발행(dev) | `release.sql` — **아직 없음**(검수 대기 · 틀 `release.sql.template` d3d4a387a4d01e76f2c3662d904c855e1d2c29d9313ef147bb53e20fc2b0fc5c) | 검수 뒤 새로 냄 | dev 행만: `rollback.sql` 3a6e2192…f1b235 | **`letter-island-release@1` 꾸러미 행(manifest sha `c4808bc0…f525c`) — 영구** |
| 4 개발 아이 명단 | `dev-children.sql`(아이 `eae65f0b-c39d-4b0b-81b7-27dbfbcf2381`) | 129d045e4b2f3a0766a7b646718f3f7e78432decf809cf3f1d16a849dc87f302 | `dev-children.rollback.sql` 2fb9239b91323fe799b0a90dfba1ca950ffa0449885f973a35e72687039b6a32(행 1개 삭제 = 데이터 삭제 · 따로 승인) | 없음 |
| 5 다 위치 | `assign-da.sql`(`letter-level-1` · 요청 id `81a7ea95-e26e-408c-9ccf-cc7a4148083d`) | 6b28df6b1570a91b259ed0c5bbcd2e82acb3a718f469b6f12cf56338724921b0 | `assign-da.rollback.sql` 30ec039f81cb5987bc5254974776a889bcf92c25631b1c0179095e1eaae32a3d(행 1개 삭제 = 데이터 삭제 · 따로 승인) | 없음(그 사이 아이가 남긴 학습 기록은 남음) |

- 5단계 근거: 앱 `setPlayLevel(child,'letter-level-1',uuid)`(`apps/web/src/app/kids/_data/expansion-actions.ts:62`) → `write()` → `service.rpc('play_expansion_write',{p_guardian,p_child,p_operation:'level',p_key,p_request})`. `assign-da.sql` 은 같은 함수를 같은 인자(보호자 `4820844c-7887-4209-9d0f-e66be804a8c5` · DB 조회)로 부른다. 함수가 `auth.role()='service_role'` 을 요구하므로 그 트랜잭션 안에서만 `set_config('request.jwt.claims','{"role":"service_role"}',true)`. 앞 검사(아이·보호자 · 명단 · dev 행 · 활성 manifest)와 뒤 검사(`play_level_assignments` 한 행 · source guardian · start_ordinal 155)가 어긋나면 멈춘다. 앱은 가장 최근 지정(`created_at` desc)을 쓰므로 되돌리면 앞선 지정(sound-level-1 placement)으로 돌아간다.
- 앱 길과의 차이: 앱은 쓰기 전에 `loadPlayCatalog(childId)` 에 그 레벨이 있는지 본다 — 이는 화면 읽기 코드(§8)가 아이별이 된 뒤에야 참이 된다. SQL 길은 DB 함수의 같은 검사(`Published level required`)를 쓴다.

함수 본문(prosrc) md5:

| 함수 | 지금(DB, 2026-12-25 조회) | 새 본문 |
|---|---|---|
| play_resolve_course | f8a3ebcc23963dfc8487092810d84958 | 9304717eb67332e72b31a0bca529cda8 |
| play_curriculum_write | 80dbc7833cd8374d1560f358d331ce6c | 18250f4032ac4e2fe7707bc0cd3556d6 |
| play_rewards_write | 964687af2faeeacd32e5d8d5a676205e | a9eb675ba7c60da7b90ef03e9dff5066 |
| play_expansion_write | aaacf27ac89e7dbdd24522e1cb970bc6 | 60068e80b463284965963fb700a3a055 |
| play_active_manifest | (없음) | 2d38c9f9f36ab699c77a6cb949cbcfb3 |
| play_factory_publish | adf3a50388c6a27d306edcae8afe6db4 | 바꾸지 않음 |

## 5. 함수 단계 메모(22차 그대로)

- 새 본문의 근거: `20261208090000_play_expansion.sql` 본문을 CRLF 로 바꾸면 DB prosrc md5 와 넷 다 정확히 같다 → 그 본문에서 채널 찾기 한 문장만 바꿨다.
- 셋(curriculum · rewards · expansion): `SELECT b.manifest INTO manifest FROM … WHERE r.channel='default';` → `SELECT public.play_active_manifest(p_child) INTO manifest;`(아이 소유 확인 뒤 같은 자리)
- resolve_course: `SELECT c INTO active FROM … WHERE r.channel='default' AND c->>'id'=p_id;` → `SELECT c INTO active FROM jsonb_array_elements(public.play_active_manifest(p_child)->'courses') c WHERE c->>'id'=p_id;`
- 머리(인자·기본값·반환·SECURITY DEFINER·search_path)는 DB 와 같다. CREATE OR REPLACE 라 소유자 postgres·EXECUTE 권한(service_role)은 그대로다.
- 명단 표: RLS 켬 · 정책 없음 · PUBLIC/anon/authenticated 권한 없음 · service_role 만 SELECT/INSERT/DELETE. `kids_child_profiles(id)` 참조 · 아이 삭제 시 명단 행도 삭제.
- `play_active_manifest`: SQL · STABLE · SECURITY INVOKER · service_role 만 EXECUTE. 명단에 있고 dev 행이 있으면 dev, 아니면 default.
- 바이트: `.gitattributes` 가 `*.sql` 을 `-text` 로 두어 줄끝을 그대로 보존한다(functions 두 파일은 함수 본문 CRLF·나머지 줄 LF 혼합 그대로 · 다른 SQL 은 LF).

## 6. 되돌리기

역순으로, 각각 승인:
1. `assign-da.rollback.sql` — 다 위치 지정 한 행 삭제(데이터 삭제 · 따로 승인).
2. `dev-children.rollback.sql` — 명단 행 삭제(데이터 삭제 · 따로 승인). 섬 2 진행(ordinal 155 이상)이 있으면 default 코스 목록에 없어 쓰기 함수가 막을 수 있다.
3. `functions.rollback.sql` — 네 함수를 지금 본문으로, `play_active_manifest`·명단 표 DROP(표 DROP = 데이터 삭제 · 명시 승인).
4. `rollback.sql` — dev 채널 행 삭제, check 를 'default' 로.
   - 이 dev 행 삭제는 이력 표에 남지 않고(트리거는 INSERT/UPDATE 만), 이력의 dev 행이 남아 `letter-island-release@1` 은 default history 에서 계속 빠진다.
   - 2b `release-history.rollback.sql`(이력 표 DROP = 데이터 삭제 · 명시 승인)은 되도록 하지 않는다 — 지우면 앱이 옛 규칙으로 돌아가 dev 행이 없는 dev 꾸러미가 다시 보인다.
5. `letter-island-release@1` 꾸러미 행은 **되돌릴 수 없다**(불변 트리거). 남아도 dev/default 행이 가리키지 않으면 쓰이지 않는다. 다만 `play_resolve_course` 의 「시작한 개정」 찾기는 모든 꾸러미를 보므로 섬 2 를 시작한 아이의 그 코스는 계속 열린다.

## 7. 건드리지 않는 것

- default 발행 행(`play_bundle_releases` channel='default' → `colors-race-01-release@1`)
- `colors-race-01-release@1` 꾸러미 행(manifest sha `2d278483…b25a2`)
- `play_factory_publish`(계속 default 만 발행)
- 학습 기록·영수증·숙달·FSRS·역할 값
- main 의 `publish.sql`(default 를 바꾸는 운영 발행 — 쓰지 않음)

## 8. 남은 차단

- 독립 검수: 새 sha `c4808bc0…f525c` 의 review.json 없음 → release.sql 없음(§3 · Codex 2026-12-27 07:33 이후).
- 앱 화면: `apps/web/src/app/kids/_data/bundle-server.ts` 가 `channel='default'` 를 직접 읽는다(다른 작업자가 고치는 중). 그 읽기가 아이별(`play_active_manifest` 또는 같은 규칙)이 되기 전에 2·3단계를 적용하면 개발 아이의 화면(default)과 쓰기 함수(dev)가 어긋난다. 관리 화면(`play-pipeline.ts` · `admin-catalog.ts`)은 default 그대로 둔다.

## 23차 앱 쪽 확인(c93e9b8bf) — 적용 전 꼭 볼 것

- 앱은 비운영 + `PLAY_DEV_BUNDLE_CHANNEL=dev` + 아이 id 가 있을 때만 `play_active_manifest(p_child)` 를 부른다(service role). 명단 INSERT(4단계)는 개발 서버 env 설정과 짝으로 한다. 명단만 넣고 env 를 안 켜면 쓰기는 dev · 화면은 default 로 어긋나 섬 2 진행이 막힌다. 운영 배포가 같은 DB 를 쓰면 운영 화면에서 그 아이의 쓰기만 dev 로 간다 — 다(eae65f0b)는 운영에서 쓰지 않는다.
- history 누출: 앱 history 는 `status='published'` 행 전부를 읽으므로 release(3단계) 뒤 default 아이도 id·rev 를 지정하면 섬 2 코스 내용을 읽을 수 있다(쓰기는 함수가 막고 퀴즈 정답은 공개 투영에서 지워짐). 24차에 막음: default 채널 history 에서 dev 행이 가리키고 · 지금 default 가 아니고 · `created_by` 가 빈 꾸러미를 뺀다(`created_by` 는 `play_factory_publish` 만 채우고 그 함수는 default 로 옮기므로 「한때 default」의 증거). 25차: 그 규칙의 구멍(출시 이력이 없어 `rollback.sql` 로 dev 행을 지우면 이 꾸러미가 default history 에 다시 나타남)을 2b단계 `release-history.sql` 로 막는다 — 덧붙이기 전용 표 `play_bundle_release_log`(channel · bundle_id · bundle_revision · source trigger/backfill · logged_at) 에 `play_bundle_releases` INSERT/UPDATE 마다 트리거(SECURITY DEFINER)가 한 행을 남기고, UPDATE·DELETE 는 트리거가 막는다. RLS 켬 · 정책 없음 · service_role SELECT 만. 앱(`bundle-server.ts`)은 표가 있으면 「dev 로 나간 적이 있고(이력 또는 지금 행) · default 로 나간 적이 없고 · 지금 default 가 아니고 · created_by 도 없는」 꾸러미만 빼고, 표가 없으면(PGRST205 · 42P01 등 같은 누락 판정) 옛 규칙으로 돌아간다. dev 로 나간 적 없는 꾸러미(예전 default)는 늘 남으므로 default 아이가 묶인 개정을 숨기지 않는다. 백필(2026-12-25 읽기 전용 SELECT 로 미리 본 행): 지금 출시 행 default `colors-race-01-release@1` + legacy default `sound-island-launch@1`·`@2`·`@3`(어느 출시 행도 안 가리킴 · ddl 전 CHECK 가 'default' 만 허락했으므로 출시됐다면 default) = 4행. 남는 가장자리: 2b 를 3단계(release) **뒤**에 적용하면 백필은 지금 dev 행이 가리키는 꾸러미를 dev 로만 남긴다(옛 규칙과 같음) — 그래서 3단계 앞에 둔다. 2b 를 되돌리면(표 DROP) 옛 규칙의 구멍이 돌아온다.
