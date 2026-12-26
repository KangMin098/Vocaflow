# Play 승인 묶음(APPROVAL_QUEUE)

> 이 파일은 **승인 기록이 아니다.** Play 앱 쪽 DB·Storage 쓰기 계획을 한곳에 모아 둔 목록이다(28차 · 2026-12-26).
> 적용은 사용자가 대화에서 SQL 전문·sha256 을 보고 승인한 뒤에만 한다. 삭제·DROP·TRUNCATE·객체 지우기는 따로 명시 승인을 받는다.
> sha 는 이 파일을 쓴 시점(integration 46cc85ac1 위)에 다시 쟀다. 파일이 바뀌면 sha 가 달라지므로 승인 전에 `sha256sum` 으로 다시 대 본다.
> 꼴은 어드민의 `scripts/play/open-books/reviews/APPROVAL_QUEUE.md` 와 같고, 항목마다 「먼저 필요한 것」을 더했다.

| # | 무엇 | 계획 파일 | sha256(앞 16) | 종류 | 상태 |
|---|---|---|---|---|---|
| 1 | 보는 이야기 mp4 버킷 + 올리기 6편 | `docs/vocaflow-2.0/play-approval/r28/play-story-anim-bucket.sql` · `play-story-anim-upload.json` | b42e69f026676dac · 2a978d3236013db5 | Storage 버킷 만들기 + 객체 쓰기 | 계획 · 승인 대기 |
| 2 | 10.4 낱말 읽기 확인 표 `play_decode_checks` | `scripts/db/play-decode-checks/up.sql` · `down.sql` | af14bee030bda5a5 · 9cec1cf07d70cc53 | 표 · RLS · RPC 2 | 계획 · 승인 대기(29차 SQL) |
| 3 | 출시 이력 `play_bundle_release_history` | `scripts/play/bundle/dev-channel/release-history.sql` | 2466f904cd212e0d | 표 · 트리거 | **적용됨(25차)** |
| 4 | R10 첫 읽기 별 — 구매 검사 | `scripts/db/r10-first-read-stars/up-after-dev-channel.sql` | 0fccea136c1b01ae | 함수 바꾸기 | 계획 · 승인 대기 |
| 5 | 섬 2 개발 채널 열기 단계표 | `scripts/play/bundle/dev-channel/*` | 아래 표 | 단계 배포 | 1·2·2b 적용됨 · 3 막힘 |

---

## 1. 보는 이야기 mp4 버킷 + 올리기

- **무엇**: 공개 읽기 버킷 `play-story-anim` 하나(10 MB 상한 · `video/mp4` 만). 그 안 `v1/` 에 오늘의 책 앞 「보는 이야기」 6편을 올린다. mp4 는 `apps/web/public` 에 넣지 않는다.
- **계획 파일**
  - 버킷 SQL `docs/vocaflow-2.0/play-approval/r28/play-story-anim-bucket.sql` — sha256 `b42e69f026676dace12b69e2168254f57b5cb3ca90b24bb8aef734ef621e021c`
  - 올리기 목록 `docs/vocaflow-2.0/play-approval/r28/play-story-anim-upload.json` — sha256 `2a978d3236013db525c2919d62f386f2e933812c32702153e5a3d2a8e583285f`
- **SQL 전문**(한 문장)

  ```sql
  insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values ('play-story-anim', 'play-story-anim', true, 10485760, array['video/mp4'])
  on conflict (id) do nothing;
  ```

- **올릴 파일**(원본 `art-src/game/story-anim/` · 객체 `v1/<파일>` · 헤더 `Content-Type: video/mp4` · `Cache-Control: public, max-age=31536000, immutable` · 덮어쓰기 없음)

  | 이야기 | 파일 | sha256 | 바이트 | 초 |
  |---|---|---|---|---|
  | unit-fit-move-together | i-run-and-i-sit-2d-v2.mp4 | e7325c8f7d1f8d80a7fe1d984fa4686dd2d9618672a702602f5799fc39be56f2 | 7,035,816 | 32.0 |
  | unit-fit-big-small | a-horse-and-a-mouse-2d-v1.mp4 | 42bf1eddf4aaf258a2ac00dffc094aaecab659272880f5f66ba6c82a9a08a10d | 6,431,571 | 34.1 |
  | unit-fit-my-family | we-are-a-family-2d-v1.mp4 | a8af43475577548bc86249277096abf2adfafb233de5953007199233c1bf3dda | 6,429,867 | 29.8 |
  | unit-fit-dress-up | my-hat-and-my-shoe-2d-v1.mp4 | 137f0d00b53fed79ce61bc19ef929b17872b88e321864e2d260fa7bd29ebb43f | 5,016,820 | 29.6 |
  | unit-fit-warm-cold | a-hot-cup-2d-v1.mp4 | 52b89ff4ce7a1e2a3f0011c4f49886b62606a410a1da2ddbb2ddfef4a747a8ea | 4,257,629 | 30.0 |
  | unit-fit-feelings | rain-or-sun-2d-v1.mp4 | 679fbfaa5c4132c38c4991842b2212a4a1f05dda29f2cc143aa5654b98517217 | 5,895,266 | 31.4 |
  | **합** | 6편 | — | **35,066,969** | — |

- **되돌리기**: (가) 앱 env `PLAY_STORY_VIDEO_BASE` 를 지운다 — 즉시 · 손실 없음 · 앱은 영상 없이 책으로 바로 간다. (나) 객체 지우기 · (다) 버킷 지우기는 Storage API 로(SQL 아님) — **삭제라 따로 명시 승인**.
- **영향**: 새 버킷 하나 · 새 객체 6개. 기존 버킷·표는 건드리지 않는다. 공개 읽기라 주소를 아는 누구나 영상을 본다(아이 개인정보 없음 · 직접 만든 그림).
- **먼저 필요한 것**
  1. 사용자의 버킷 SQL 승인 + 올리기 승인(Storage 쓰기).
  2. 6편 권리 확인 — 모두 Play 가 직접 만든 2D 영상(외부 소스 아님)임을 승인 때 한 번 확인.
  3. 움직임 공장의 「제안 3」(영상 다시 자르기)을 받을지 결정 — 받으면 파일과 sha 가 바뀌므로 그 뒤에 이 목록을 다시 만든다(M5 이야기 날 32% → 약 24%).
  4. 올린 뒤 공개 주소로 다시 받아 sha 대조 → 개발 서버 env 설정 → 오늘의 책 앞 재생을 브라우저로 확인.

## 2. 10.4 낱말 읽기 확인 표 `play_decode_checks`

- **무엇**: 섬 3 끝 「New words!」(낱말 10개 읽기 확인) 결과를 서버에 남긴다. 확인 한 번 = 한 행(아이 · 차례 attempt · UNIQUE).
  - 열: 날짜 · 낱말 10 · 고른 자리 10(0..2 또는 안 고름) · 맞은 수 · 틀린 낱말 · 그때까지 마친 유닛 수 · 보호자 「읽었어요」 낱말(1~5)·시각.
  - `passed` 는 서버 계산 열(`correct >= 8` = 앱 `DECODE_PASS_MIN`). 앱이 보낸 통과를 믿지 않는다.
  - 보호자 세션은 자기 아이 행 SELECT 만(RLS). 쓰기는 SECURITY DEFINER 함수 둘로만(service_role):
    - `play_decode_check_write` — 모양 검사(낱말 서로 다른 소문자 10 · 틀린 낱말이 보인 낱말 안 · 틀린 수 = 10 − 맞은 수) · 아이 소유 · 차례는 앞 확인 바로 다음만 · 같은 내용 재전송은 통과, 다른 내용은 거절.
    - `play_decode_check_mark_read` — 아이마다 한 번(부분 UNIQUE 인덱스) · 그 확인의 낱말 중 1~5개.
- **계획 파일**
  - `scripts/db/play-decode-checks/up.sql` — sha256 `af14bee030bda5a5393530c8f3e7c027c933a2614fdedb5481d3ca4b01c0b141`
  - `scripts/db/play-decode-checks/down.sql` — sha256 `9cec1cf07d70cc5392e50d073da9a14bf85d7621b98216d314e9452f2f8cd19c`
- **검증**: `apps/web/src/app/kids/_data/__tests__/decode-checks-sql.pglite.test.ts` 5 통과(격리 WASM PostgreSQL · Supabase 에 붙지 않음) — 앱 `scoreDecodeCheck` 와 서버 `passed` 같음 · service_role 만 쓰기 · 차례 · 재전송 · 모양 거절 · 남의 아이 거절 · 보호자 한 번 · RLS 읽기만 · down 이 다 지움.
- **되돌리기**: down.sql — `DROP FUNCTION` ×2 · `DROP TABLE`(쌓인 확인 기록 삭제) — **따로 명시 승인**.
- **영향**: 새 표 하나 · 새 함수 둘. 기존 표·함수는 건드리지 않는다. 앱에는 아직 이 표에 쓰는 길이 없다(지금처럼 기기 저장) — 표를 넣어도 화면 동작은 그대로다.
- **먼저 필요한 것**
  1. 독립 검토(HIGH · 아이 기록 쓰기 · RLS) — 제작(Claude)과 다른 검토자.
  2. 사용자 승인(SQL 전문 + 위 sha).
  3. 그 뒤 앱 서버 쓰기 길(기기 기록 → RPC · 실패하면 기기 기록 유지)을 따로 만든다 — 이 SQL 의 함수 서명에 맞춘다.
  4. 확인 결과와 복습 영수증을 잇는 `play_review_receipts.source` 열은 이 SQL 에 넣지 않았다(필요해지면 따로).
  5. 섬 3 이 발행돼야 실제 아이에게 열린다(섬 3 꾸러미 draft).

## 3. 출시 이력 `play_bundle_release_history`

- **무엇**: 개발 채널 꾸러미 출시·되돌림을 남기는 표와 트리거.
- **계획 파일**: `scripts/play/bundle/dev-channel/release-history.sql` — sha256 `2466f904cd212e0ddc18f3307c2fdbabfcb6d8a32e586ca813961930297263e5`
- **되돌리기**: `release-history.rollback.sql` — sha256 `f29703eb1653bfb5845d8f5aefe6ab05cba996fc2eb3eb367e1efa06405902a8`(DROP — 따로 명시 승인).
- **상태**: **25차에 적용됨**(PLAN.md 단계 2b). 다시 적용하지 않는다.
- **먼저 필요한 것**: 없음. 5번 단계 3 이 첫 출시 행을 쓸 때 이 표가 함께 쓰인다.

## 4. R10 첫 읽기 별 — 구매 검사

- **무엇**: 앱은 기준일(KST 2026-12-26)부터 「처음 끝까지 읽은 한 번만」 책 별을 준다(`rewards.ts` `FIRST_READ_STARS_FROM`). DB 의 두 쓰기 함수(`kids_rewards_write` · `play_rewards_write`)는 구매 분기에서 아직 옛 규칙(책×날짜)으로 센다 — 이대로면 다시 읽기 별로 산 물건 때문에 앱이 `spent > earned` 로 깨질 수 있다. 새 helper `play_book_stars` 를 두고 두 함수의 구매 확인이 그것을 부르게 한다. 근거·파일 고르기 표: `scripts/db/r10-first-read-stars/README.md`. 27차 대조에서 옛·새 규칙 합 72 = 72(기준일 전 기록만 있는 지금은 별 수가 같다).
- **계획 파일**(단계 2 가 적용됐으므로 `-after-dev-channel` 판만 쓴다)
  - `scripts/db/r10-first-read-stars/up-after-dev-channel.sql` — sha256 `0fccea136c1b01ae0868479ca94bb384254b4dac13671478b7144e3aa58f41a2`
  - `down-after-dev-channel.sql` — sha256 `4e4651c21d5a3f45756e6e5a60c69c1ec69a7d0ebf4778246932287ee7b17178`
  - (쓰지 않음) `up.sql` ebc1c3c62352f7b0e9f4ca6c0d67648c618e137c4ebac459a0b75d0874e74307 · `down.sql` 78993f97d4f8fbcb6de32ac82316b9eb2e6bd2f79610aa1d25e7f2fe778b49e5 — 개발 채널 함수가 들어가기 전 판
- **되돌리기**: down 판 — 안의 `DROP FUNCTION` 은 **따로 명시 승인**. `play_record_book_read` 는 바꾸지 않는다.
- **영향**: 함수 정의만 바뀐다. 표·행은 그대로.
- **먼저 필요한 것**
  1. 사용자 승인(SQL 전문 + 위 sha).
  2. 적용 직전 `md5(prosrc)` 로 `play_rewards_write` = `a9eb675ba7c60da7b90ef03e9dff5066`(개발 채널 판)인지 확인 — 아니면 README 표대로 다른 파일.
  3. 적용 앞뒤로 같은 아이 표본의 별 합을 재서 실DB 에서 같은지 다시 확인.
  4. 실제 출시일로 기준일을 옮긴다면 앱 상수와 helper 리터럴을 같은 커밋에서(앞당기지 않는다).

## 5. 섬 2 개발 채널 열기 단계표

계획 정본: `scripts/play/bundle/dev-channel/PLAN.md` §4. 기본 채널 행과 `colors-race-01-release@1` 은 건드리지 않는다.

| 단계 | 파일 | sha256 | 상태 |
|---|---|---|---|
| 1 | ddl.sql | fd4857d5c8bf119166f4f70a0baff3ee3a73c6ebe53db7c3936f3cedd9c20ae6 | 적용됨 |
| 1 되돌리기 | rollback.sql | 3a6e21922ac5910fbd5298cf9a03638df1db608b606225f4c599cad735f1b235 | — |
| 2 | functions.sql | 3352e7580210c1401f49a476d4b89b0b97c9314f8918f53e0d0670509f9c7811 | 적용됨 |
| 2 되돌리기 | functions.rollback.sql | 75365484fb1cb2a961638f204aaf636a9dc1a5adf168b2d90e3b83db91ab07ea | — |
| 2b | release-history.sql | 2466f904cd212e0ddc18f3307c2fdbabfcb6d8a32e586ca813961930297263e5 | 적용됨 |
| 3 | release.sql | **아직 없음** — 틀 `release.sql.template` d3d4a387a4d01e76f2c3662d904c855e1d2c29d9313ef147bb53e20fc2b0fc5c | 막힘 |
| 4 | dev-children.sql | 129d045e4b2f3a0766a7b646718f3f7e78432decf809cf3f1d16a849dc87f302 | 대기 |
| 4 되돌리기 | dev-children.rollback.sql | 2fb9239b91323fe799b0a90dfba1ca950ffa0449885f973a35e72687039b6a32 | — |
| 5 | assign-da.sql | 6b28df6b1570a91b259ed0c5bbcd2e82acb3a718f469b6f12cf56338724921b0 | 대기 |
| 5 되돌리기 | assign-da.rollback.sql | 30ec039f81cb5987bc5254974776a889bcf92c25631b1c0179095e1eaae32a3d | — |
| 꾸러미 | manifest 파일 | 5d39eacb9503dd96d4e13325a93234eca52e0fffa89e70a823ad9e28f561e815 | manifest 안 sha c4808bc09d6f27c811d524b9cae44999e5841fa8a5d7ed469ff056a1e11f525c |

- **되돌리기**: 단계마다 위 rollback 파일. DROP·행 지우기가 든 것은 **따로 명시 승인**.
- **영향**: 단계 3 은 영구 꾸러미 행 하나를 쓴다. 단계 4·5 는 개발 아이 계정만 개발 채널에 붙인다(실아이 0).
- **먼저 필요한 것**
  1. 단계 3: 새 manifest sha 에 묶인 독립 검토(Codex · 2026-12-27 07:33 이후 사용량 회복 뒤). 검토 뒤 틀에서 `release.sql` 을 만들고 sha 를 이 표에 적는다.
  2. `bundle-server.ts` 가 아직 기본 채널만 읽는다 — 개발 채널 읽기 코드가 먼저 main 에 들어가야 단계 4·5 가 화면에 보인다.
  3. 단계 3 → 4 → 5 순서. 각 단계 승인은 따로.
