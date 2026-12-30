# Play 승인 묶음(APPROVAL_QUEUE)

> 이 파일은 **승인 기록이 아니다.** Play 앱 쪽 DB·Storage 쓰기 계획을 한곳에 모아 둔 목록이다(28차 · 2026-12-26).
> 적용은 사용자가 대화에서 SQL 전문·sha256 을 보고 승인한 뒤에만 한다. 삭제·DROP·TRUNCATE·객체 지우기는 따로 명시 승인을 받는다.
> sha 는 이 파일을 쓴 시점(integration 46cc85ac1 위)에 다시 쟀다. 파일이 바뀌면 sha 가 달라지므로 승인 전에 `sha256sum` 으로 다시 대 본다.
> 꼴은 어드민의 `scripts/play/open-books/reviews/APPROVAL_QUEUE.md` 와 같고, 항목마다 「먼저 필요한 것」을 더했다.

## ⓪ 디스크 — 지워도 되는 것의 후보 (58차 · 2026-12-28 · **사용자 승인 전에는 아무것도 지우지 않는다**)

D: 293G 가운데 남은 자리 **0.7G**(12:40 4.9G → 13:20 0.7G — 다른 작업 공간의 쓰기로 줄고 있다). 읽기만 해서 잰 값(`du -sm`). 저장소 · 커밋된 파일은 넣지 않았다. node_modules 는 pnpm 저장소 링크가 아니라 실제 복사본(파일마다 링크 1)이라 지우면 그만큼 비고, `pnpm install --frozen-lockfile` 로 되살린다. 승인은 줄 번호(예: 「A1 · A2 · C 지워」)로 받는다.

| # | 무엇 | 자리 | 크기 | 되살리기 | 위험 |
|---|---|---|---|---|---|
| A1 | 빌드 캐시 `.next` | `worktrees/Vocaflow-play-integration/apps/web/.next` | 4.5G | 다음 `next build`/`next dev` 가 다시 만든다 | 없음(이 세션 · 개발 서버 꺼 둠) |
| A2 | 빌드 캐시 `.next` | `worktrees/Vocaflow-csat-bundle-samples/apps/web/.next` | 2.8G | 같음 | 없음(마지막 커밋 12-13) |
| A3 | 빌드 캐시 `.next` | `main/apps/web/.next` | 1.7G | 같음 | main 에서 개발 서버를 띄운 세션이 있으면 그 서버가 멈춘다 |
| C1 | 쓰지 않는 작업 폴더 node_modules | `Vocaflow-csat-design-20261125`(11-25 · 미커밋 28) | 1.5G | pnpm install | 그 폴더에서 다시 일하려면 설치 2~4분 |
| C2 | 〃 | `Vocaflow-lecture-a`(11-29 · 미커밋 4) | 1.5G | 〃 | 〃 |
| C3 | 〃 | `Vocaflow-brand-portfolio-20261205`(12-06 · 미커밋 0) | 1.5G | 〃 | 〃 |
| C4 | 〃 | `Vocaflow-lcp15-pg`(12-06 · 미커밋 10) | 1.5G | 〃 | 〃 |
| C5 | 〃 | `Vocaflow-csat-bundle-samples`(12-13 · 미커밋 19) | 1.6G | 〃 | 〃 |
| D1 | 걷기 캡처 · 시험 스크립트(커밋 안 함) | `worktrees/Vocaflow-play-integration/output/play-walk` | 0.55G | 없음(필요한 캡처는 docs/…/walk-57 에 webp 로 커밋됨) | 지난 걷기 원본 png 를 다시 볼 수 없다 |
| D2 | 시험 결과 | `Vocaflow-csat-bundle-samples/apps/web/playwright-report` · `Vocaflow-claude-b-vcp-acp-20261109/apps/web/test-results` | 0.1G | 시험을 다시 돌리면 생긴다 | 없음 |
| D3 | D1(그림) 세션의 커밋 안 된 원본 png 2,917장(60차 추가) | D1 작업 공간 — 위치는 D1 께 확인(구현 쪽 실측 안 함) | 5.26G(조율 수치) | webp+sha 가 커밋돼 있으면 없음 — D1 확인 뒤 | 원본 png 로 다시 뽑을 수 없다 |
| D4 | world-b 가 D: 가득 참 때 C: 로 옮긴 원본 png(60차 추가) | `C:/Users/kille/art-archive-world-b`(live/ 포함) | 2.6G · png 942(60차 실측) | 저장소에 webp q92+manifest 만 있음 | 원본 png 로 다시 뽑을 수 없다 · C: 자리 |

- **결과(14:40)**: 사용자 승인 A1~A3 · C1~C5. 지우기 명령(`rm -rf`)은 이 세션의 도구 권한에서 거절되어 **지우지 못했다**(그 사이 다른 곳에서 비어 남은 자리 35G). 남은 줄: D1 0.55G · D2 0.1G(승인 안 됨).
- **권고: A1 · A2 · C1~C5 · D1 · D2 (약 15.6G)** — 모두 다시 만들 수 있다. A3 는 main 을 쓰는 세션이 없을 때만.
- 넣지 않은 것: 지금 일하는 작업 폴더(play-* · main · 12-20 뒤 커밋)의 node_modules 20.4G — 다른 세션이 쓰고 있다. world-b 는 node_modules 가 3.2G 로 다른 곳의 두 배다(같은 잠금 파일인지 그 세션이 보면 좋다). world-b PNG 2G 는 이미 C: `art-archive-world-b` 로 옮겨졌다.
- 아직 재는 중: 남은 작업 폴더 스물몇 곳의 node_modules · 그림 raw 원본 · 옛 꾸러미 조각(무시되는 파일) — 끝나면 이 표에 줄을 더한다.
- 새 큰 파일 멈춤: 승인 전까지 이 세션은 캡처를 jpg, 그림을 webp 로만 만들고 next build · 개발 서버를 돌리지 않는다.

| # | 무엇 | 계획 파일 | sha256(앞 16) | 종류 | 상태 |
|---|---|---|---|---|---|
| 1 | 보는 이야기 mp4 버킷 + 올리기 6편 | `docs/vocaflow-2.0/play-approval/r28/play-story-anim-bucket.sql` · `play-story-anim-upload.json` | b42e69f026676dac · 46fd6fbde6634b1d | Storage 버킷 만들기 + 객체 쓰기 | **적용됨(53차 · 상시 승인 · v2 6편)** |
| 2 | 10.4 낱말 읽기 확인 표 `play_decode_checks` | `scripts/db/play-decode-checks/up.sql` · `down.sql` | dc95c9a91f034d4f · a72481c9b9c1952c | 표 2 · RLS · RPC 3 | 독립 검토 대기(33차 변경, 미적용) |
| 3 | 출시 이력 `play_bundle_release_log` | `scripts/play/bundle/dev-channel/release-history.sql` | 2466f904cd212e0d | 표 · 트리거 | **적용됨(25차)** |
| 4 | R10 첫 읽기 별 — 구매 검사 | `scripts/db/r10-first-read-stars/up-after-dev-channel.sql` | 0fccea136c1b01ae | 함수 바꾸기 | 계획 · 승인 대기 |
| 5 | 섬 2 개발 채널 열기 단계표 | `scripts/play/bundle/dev-channel/*` | 아래 표 | 단계 배포 | 1·2·2b 적용됨 · 3~5 는 §6 묶음 |
| 6 | **M2 묶음(46차)** — 레벨 경계 고침 · 섬 2 발행(dev) · 개발 아이 · 다 배치 | §6 | 아래 표 | 함수 바꾸기 · 행 넣기 | **적용됨(47차 · 상시 승인)** |
| 7 | M3 섬 3 낱말 관문 | §7 | b08b155884d7751d | 행 넣기 · 고치기 | **적용됨(49차)** |
| 8 | M3 섬 3 개발 출시(나눠 올리기) | §8 | caea9868c21fa6e7 | 표 · 행 넣기 · dev 고치기 | **적용됨(50차)** |
| 9 | M4 섬 4 낱말 관문 | §9 | 7dc58d6a51d9447f | 행 넣기 · 고치기 | **적용됨(50차)** |
| 10 | M4 섬 4 개발 출시(나눠 올리기) | §10 | 39c2b75c4d278952 | 행 넣기 · dev 고치기 | **적용됨(50차)** |
| 11 | M5 섬 5 낱말 관문 | §11 | 5edb9c8e5d5ff3cb | 행 넣기 · 고치기 | **적용됨(52차)** |
| 12 | M5 섬 5 개발 출시(나눠 올리기) | §12 | b1661e05e15e5526 | 행 넣기 · dev 고치기 | **적용됨(52차)** |
| 13 | M6 섬 6 낱말 관문 | §13 | cc257238ef8820c4 | 고치기 · 행 넣기(core) | **적용됨(52차)** |
| 14 | M6 섬 6 개발 출시(나눠 올리기) | §14 | 36d0896cd492eebd | 행 넣기 · dev 고치기 | **적용됨(52차)** |

---

## 1. 보는 이야기 mp4 버킷 + 올리기

- **무엇**: 공개 읽기 버킷 `play-story-anim` 하나(10 MB 상한 · `video/mp4` 만). 그 안 `v1/` 에 오늘의 책 앞 「보는 이야기」 6편을 올린다. mp4 는 `apps/web/public` 에 넣지 않는다.
- **계획 파일**
  - 버킷 SQL `docs/vocaflow-2.0/play-approval/r28/play-story-anim-bucket.sql` — sha256 `b42e69f026676dace12b69e2168254f57b5cb3ca90b24bb8aef734ef621e021c`
  - 올리기 목록 `docs/vocaflow-2.0/play-approval/r28/play-story-anim-upload.json` — sha256 `46fd6fbde6634b1d2f9b2b92853ea9d4ea4b6ba4e9aab6ea8ac759cc03cc3078`(53차 v2 로 다시 뽑음 · 처음 판 2a978d3236013db5 는 v1 — 올리지 않았다)
  - 올리기 스크립트 `scripts/play/story-anim-upload.mjs` — sha256 `a2662e6f2ab5f10007e09275f673714348660a9704f89b35dcdfa2c4554857de`(make: stories.json → 목록 · apply: x-upsert false 로 올리고 공개 주소로 다시 받아 sha 대조. 지우기 없음)
- **SQL 전문**(한 문장)

  ```sql
  insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values ('play-story-anim', 'play-story-anim', true, 10485760, array['video/mp4'])
  on conflict (id) do nothing;
  ```

- **올릴 파일**(53차 v2 · 원본 `Vocaflow-play-world-b/art-src/game/story-anim/` · 기준 `stories.json`(ceb59d45a5) — 앱 `watch-stories.json` 의 파일·sha·시간표와 같다 · 객체 `v1/<파일>` · 헤더 `Content-Type: video/mp4` · `Cache-Control: public, max-age=31536000, immutable` · 덮어쓰기 없음)

  | 이야기 | 파일 | sha256 | 바이트 | 초 |
  |---|---|---|---|---|
  | unit-fit-move-together | i-run-and-i-sit-2d-v3.mp4 | 3e33befe9d7dd5c11c86b389e6fffd4dc90135a8fadc76870ee2715e109d04ed | 5,244,177 | 20.7 |
  | unit-fit-big-small | a-horse-and-a-mouse-2d-v2.mp4 | 089b554c572daf486c5aaa8dcc0b48d77a27c313bcd4017f5e4b693132e01738 | 7,392,485 | 27.9 |
  | unit-fit-my-family | we-are-a-family-2d-v2.mp4 | a5181e47e7518dd3e421f616c89cd99e25aa71fda6dd8f49b8298897c6e98364 | 6,528,233 | 25.3 |
  | unit-fit-dress-up | my-hat-and-my-shoe-2d-v2.mp4 | d417a2517916c93bc1d40a35ff06066e3e7770b8ee20dce087be9216f6e46b62 | 5,533,371 | 25.7 |
  | unit-fit-warm-cold | a-hot-cup-2d-v2.mp4 | a87d1abc409edf77813ff2dc5a6795d72a493036752bffb8569ec0bdaf2df03f | 4,151,437 | 26.1 |
  | unit-fit-feelings | rain-or-sun-2d-v2.mp4 | 969b5ab768b33c8f33229ee145a7ad5fe50d6ad6edd6ca4ac408ef59f731aa92 | 6,140,533 | 26.9 |
  | **합** | 6편 | — | **34,990,236** | — |

- **되돌리기**: (가) 앱 env `PLAY_STORY_VIDEO_BASE` 를 지운다 — 즉시 · 손실 없음 · 앱은 영상 없이 책으로 바로 간다. (나) 객체 지우기 · (다) 버킷 지우기는 Storage API 로(SQL 아님) — **삭제라 따로 명시 승인**.
- **영향**: 새 버킷 하나 · 새 객체 6개. 기존 버킷·표는 건드리지 않는다. 공개 읽기라 주소를 아는 누구나 영상을 본다(아이 개인정보 없음 · 직접 만든 그림).
- **먼저 필요한 것**
  1. 사용자의 버킷 SQL 승인 + 올리기 승인(Storage 쓰기).
  2. 6편 권리 확인 — 모두 Play 가 직접 만든 2D 영상(외부 소스 아님)임을 승인 때 한 번 확인.
  3. 움직임 공장의 「제안 3」(영상 다시 자르기)을 받을지 결정 — 받으면 파일과 sha 가 바뀌므로 그 뒤에 이 목록을 다시 만든다(M5 이야기 날 32% → 약 24%).
  4. 올린 뒤 공개 주소로 다시 받아 sha 대조 → 개발 서버 env 설정 → 오늘의 책 앞 재생을 브라우저로 확인.
- **적용 기록(53차 · 2026-12-27 · 상시 승인)**: 앞 검사 버킷 0 · 객체 0. 버킷 SQL 을 `apply-approved-sql.mjs` 로 적용(sha b42e69f0… 대조) → 뒤 검사 `play-story-anim | true | 10485760 | {video/mp4}`. `story-anim-upload.mjs apply` 로 6편 올림(x-upsert false · 원본 sha 먼저 대조) → 공개 주소로 다시 받아 6/6 sha 일치 · storage.objects 6행(video/mp4 · 바이트 목록과 같음). 지운 것 없음. 남은 것: 개발 서버 env `PLAY_STORY_VIDEO_BASE`(= 목록의 public_base) · `PLAY_MOTION_ENABLED=1` 설정과 브라우저 재생 확인은 하지 않았다(PLAY_LATER). 2 의 권리 확인은 Play 직접 제작(world-b 커밋 ceb59d45a5)이라는 기록만 — 사람 확인 아님.

## 2. 10.4 낱말 읽기 확인 표 `play_decode_checks`

- **상태**: 미적용 · 33차 SQL 변경 · 독립 검토 대기. 29차 승인용 해시는 더 이상 유효하지 않다.
- **목적**: 기록과 별도의 `play_decode_check_issues`에 신뢰할 수 있는 서버가 발급한 낱말과 보기 전체를 고정하고, 정답 위치는 보기에서 계산한다. 제출 함수는 보관된 정답과 답안을 비교해 오답과 정답 수를 계산하고, 제출된 점수·오답과 다르면 거절한다. 보호자는 결과만 읽으며 정답표 접근은 금지한다.
- **중요 전제**: 발급 함수는 service_role 전용이다. **클라이언트가 보낸 낱말·보기나 정답 위치를 그대로 발급해서는 안 된다.** 인증된 서버가 소유권·기존 기록을 읽고 `pickDecodeItems`로 문항을 직접 복원해야 한다. 서버 전용 문항 복원 함수 `apps/web/src/app/kids/_data/decode-check-issuer.ts`는 구현됐으나, 인증·DB 조회·발급·제출 RPC 연결은 아직 없다. 현재 앱은 기기 저장만 한다.
- **계획 파일**:
  - `scripts/db/play-decode-checks/up.sql` — sha256 `dc95c9a91f034d4fb634cf718f40d2a00301dc69de28cb810de82b8692cd017f`
  - `scripts/db/play-decode-checks/down.sql` — sha256 `a72481c9b9c1952c6eacb6572d3cf3250e1dc82c3ddc3e5cf40c59f615b71e36`
- **되돌리기**: down은 함수 3개와 결과·발급 표를 지워 저장된 기록을 삭제한다. 별도 명시 승인 필요.
- **먼저 필요한 것**: 변경된 SQL의 독립 검토, 정확한 SQL 전문과 SHA에 대한 사용자 승인. 서버 경로를 만들 때는 인증·소유권·이전 오답·재전송·동시성 검증이 필요하다. 실제 DB 적용이나 서버 연결은 아직 하지 않았다.

## 3. 출시 이력 `play_bundle_release_log`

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

> 39차: 아래 기존 manifest는 38차 그림·뜻 불일치로 불합격이다. 수정 후보와 독립 재검수 상태는 이 절의 39차 항목을 본다. 기존 후보로 발행 SQL을 만들지 않는다.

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
  1. 단계 3: 아래 34차 근거에 명시한 미완료 검수를 현재 manifest SHA에 묶어 마친 뒤에만 틀에서 `release.sql`과 SHA를 만든다.
  2. `bundle-server.ts`에 비운영 `PLAY_DEV_BUNDLE_CHANNEL` 및 `play_active_manifest(child)` 연결이 이미 있다. 개발 환경 설정·아이 배정과 실제 경로 검증은 별도다.
  3. 단계 3 → 4 → 5 순서. 각 단계 승인은 따로.

### 34차 발행 전 확인 (2026-12-26)

- 대상 manifest 파일 SHA256 `5d39eacb9503dd96d4e13325a93234eca52e0fffa89e70a823ad9e28f561e815`, 내부 정규화 SHA256 `c4808bc09d6f27c811d524b9cae44999e5841fa8a5d7ed469ff056a1e11f525c`. 이전 검수는 다른 SHA에 대한 AI 검수이므로 이 파일의 통과로 이전하지 않는다.
- 다섯 독립 검수 항목은 모두 **통과 미확정**: `word_picture`(좌표·시트 부분 확인, 전체 대응 미완), `audio`(파일·대본·일부 해시 확인, 실제 청취 미완), `unique_answers`(150개 퀴즈 선택지 확인, 활동 전체와 화면 무작위화 미완), `child_safety`(전체 내용 미검토), `character_style`(최종 그림 전수 및 R17 미검토). 확인하지 않은 것을 통과로 쓰지 않는다.
- 읽기 전용 DB 확인: 기본 활성 꾸러미는 섬 1, 개발 채널 행과 개발 아이 배정은 각각 0. 섬 2 이야기 최신판의 개발 공개 표시는 27/30. 3편에 각 한 문장씩 또렷한 낭독 메타데이터가 없다. 이 확인은 재생·음질·실아이 학습을 보증하지 않는다.
- `play_bundle_release_log`가 실제 이력 표다. `release.sql`은 아직 없으며 SHA도 없다. 독립 검수 후 SQL 전문·정확한 SHA·영향·복구를 제출하고 승인받는다. 개발 아이 배정은 별도 SQL·별도 승인이다. DB·Storage 쓰기는 하지 않았다.
- 35차 추가 근거: 동일 파일 SHA의 30유닛·150코스 참조와 900활동·150퀴즈 문항의 기계적 정답·보기·순서 검사를 회귀 시험으로 남겼다(4개 통과). 앱 준비 계약도 후보 낱말로 만든 시험용 허용 목록을 사용해 통과했으며 실환경 허용 목록이나 안전성의 증거는 아니다. 시각 의미·음성 청취·안전·화면 보기 순서는 이 시험 범위가 아니므로 다섯 검수 통과나 발행 승인이 아니다. 35차 당시 퀴즈의 공개 투영과 화면은 저장된 보기 순서를 유지했다(40차에 화면 순서 보완).
### 38차 독립 검수: 발행 차단 결함

- 현재 manifest 파일 SHA256 `5d39eacb9503dd96d4e13325a93234eca52e0fffa89e70a823ad9e28f561e815`, 정규화 SHA256 `c4808bc09d6f27c811d524b9cae44999e5841fa8a5d7ed469ff056a1e11f525c`의 **`word_picture` 불합격**. `bat`은 뜻 방망이이나 표시 그림은 박쥐(`words-10.webp`, 1행 2열, 파일 SHA256 `e9f0ffd0d6036b5f86a9f2c6bed388f1c8e2840d1f92e7d66c55a9899795bde2`); `top`은 뜻 꼭대기이나 그림은 팽이(`words-11.webp`, 1행 1열, SHA256 `d52cdad06ecf2c1e03063707eb834f1104e66e90a785da6089d8d3d80e79985a`). 실제 표시 경로는 이 두 그림판을 대체하지 않는다.
- `audio`, `unique_answers`, `child_safety`, `character_style`는 전체 통과 미확정. 기계적 보기 검사 통과를 그림 의미나 선택지의 시각적 구별 통과로 전용하지 않는다.
- 기존 뜻을 유지하면 두 그림 칸을 교체하고 표시 파일 SHA를 다시 묶는다. 그림을 유지하고 뜻을 바꾸는 대안은 교육과정과 활동·퀴즈·그림책 설명·이야기의 의미를 함께 재검토해야 한다. 어느 방안이든 콘텐츠 제작과 다른 검수자가 최종 후보와 표시 파일 SHA를 검수하고 다섯 항목을 모두 마쳐야 `release.sql`을 생성한다. 현재 승인 요청이나 DB·Storage 쓰기는 없다.
### 39차: 동음이의어 수정 후보 — 검수 전

- 새 로컬 후보 `scripts/play/bundle/dev-channel/letter-island-release.sense-fix.manifest.json`: 파일 SHA256 `8a3beaac92283c129a940000539b26c1b6270c3fe29c76cb57c9967050dbeb23`, 키 정렬 JSON SHA256 `3c473d16634def4b68e4e87a87507244b1c25b1be9b955187e8464fb084d73d9`.
- `bat`의 뜻을 박쥐, `top`의 뜻을 팽이로 바꿔 기존 그림과 맞추었다. 원본 대비 섬 2 낱말 뜻 30곳과 그림책 대체 설명 10곳만 바뀌었고, 코스 생성기도 같은 뜻으로 고쳤다. 원본 manifest와 그림판은 보존했다. 관련 이야기 문맥과 두 이미지의 의미는 39차 진행 기록 참조.
- 이 세션이 수정 후보를 제작했다. 기존 SHA의 불합격 및 이전 AI 검수는 새 SHA의 판정이 아니며, 제작과 다른 검수자가 실제 그림 파일 SHA와 새 manifest SHA에 묶어 5축을 새로 확인해야 한다. 실제 이야기 그림·음성·아이 화면은 미확인. 지금은 `release.sql`·그 SHA·사용자 발행 승인 모두 없으며, 개발 아이 배정은 별도 범위다.
- 40차 추가 확인: 수정 후보의 섬 2 낱말 228개 전부에 개발 DB상 V0·kid_safe=true 표시가 있다(읽기 전용). 동음이의어의 뜻별 안전이나 5축 독립 검수의 통과는 아니다. 퀴즈 보기의 고정된 세 순환 패턴을 화면 시작 시 문항별 섞기로 보완했다. 이 세션은 후보와 화면 수정 제작자이므로 해당 결과의 독립 검수를 대체하지 않는다.
## 6. M2 섬 2 개발 채널 — 한 번에 묻는 묶음 (46차 · 2026-12-27)

> PLAY_RUN_ORDER(12-27): 섬 2 는 독립 검수를 기다리지 않고 자동 검사와 시험으로 대신한다. 그래서 `review` 는 `kind: automated_checks` · `independent_review: pending` 으로 **그대로** 적는다(AI · 사람 검수로 세지 않는다).
> 모두 개발 프로젝트 `jajenrevcbmrpaliomxv` 만. 삭제 · DROP 없음. 차례: A → B → C → D. 같은 넷을 격리 PostgreSQL 에 그대로 넣은 걷기 시험(`island2-dev-walk.pglite.test.ts`)이 통과했다.

| 차례 | 파일 | sha256 | 하는 일 | 되돌리기 |
|---|---|---|---|---|
| A | `scripts/db/play-level-boundary/up.sql` | 843d77def11cfbdb450550d748df71bfc71f60680f1cd6e999baa9ba3ac1cd98 | `play_require_level_boundary` 본문만 바꿈: 레벨 첫 코스에만 승급 확인 | `down.sql` 0ce6429b1ec5a378e543a6d13b96b8fd57f9863c21384f882d5465946452356d(원래 본문) |
| B | `scripts/play/bundle/dev-channel/release.sql` | ee78b665e0d794af25a75622019c9530fea735ba3adfcb39199ba5d92909835e | `letter-island-release@1` 꾸러미 행 1(manifest 키 정렬 sha 3c473d16634def4b68e4e87a87507244b1c25b1be9b955187e8464fb084d73d9 · 파일 8a3beaac…) + dev 출시 행 1. default 불변 | dev 출시 행 지우기만 가능(**삭제 — 따로 승인**). **꾸러미 행은 영구**(불변 트리거) |
| C | `dev-children.sql` | 129d045e4b2f3a0766a7b646718f3f7e78432decf809cf3f1d16a849dc87f302 | 개발 아이 1명(`eae65f0b…`)을 dev 채널 명단에 | `dev-children.rollback.sql` 2fb9239b…(행 지우기 — 따로 승인) |
| D | `assign-da.sql` | 6b28df6b1570a91b259ed0c5bbcd2e82acb3a718f469b6f12cf56338724921b0 | 그 아이를 `letter-level-1`(start 155)에 보호자 배치 | `assign-da.rollback.sql` 30ec039f…(행 지우기 — 따로 승인) |

- **A 가 왜 필요한가:** 고치기 전 함수는 레벨 첫 유닛의 1~5일 모두에 앞 레벨 승급을 요구한다. D 로 배치한 아이는 1일(=base)만 하고 2일째 `Level promotion assessment required` 로 막힌다(걷기 시험으로 재현). 섬 1 기본 채널 아이는 레벨 1 에서 시작하고, 앞 레벨 승급을 보고 들어서는 아이는 이미 영수증이 있어 영향이 없다.
- **영향:** 실아이 0. 함수 하나 · 행 4.
- **적용 뒤 확인(SELECT):** dev 출시 행 = letter-island-release@1 · default 행 불변 · `play_active_manifest(아이)` id = letter-island-release · 그 아이 배치 start_ordinal 155.
- **승인 전 다시 잴 것:** 위 sha 를 `sha256sum` 으로.

### §6 적용 기록 — 상시 승인(2026-12-27 사용자: 개발 프로젝트의 삭제 아닌 쓰기는 묶음 파일에 적은 뒤 묻지 않고 적용)

- A → B → C → D 를 `scripts/db/apply-approved-sql.mjs`(관리 API · 앞뒤 체크포인트)로 차례대로 적용. 넷 모두 종료 0 · sha 위 표와 같음.
- A: DB 본문 md5 `dc9a285ccb00d8985799489f03574e11` = 파일 본문(대조 통과).
- 확인 SELECT: 출시 행 default `colors-race-01-release@1`(불변) · dev `letter-island-release@1` · 꾸러미 status published · review kind automated_checks · independent_review pending · manifest sha 3c473d16… · `play_active_manifest(eae65f0b…)` = letter-island-release · dev 명단 1명 · D 의 사후 검사(배치 확인) 통과.
- 되돌리기: A 는 down.sql(함수 본문). B·C·D 는 행 지우기라 상시 승인 밖 — 필요하면 따로 묻는다.

## 7. M3 섬 3 낱말 관문 — 상시 승인으로 적용 (49차 · 2026-12-27)

> 섬 3 꾸러미(`phonics-island-release@1` 초안 · 키 정렬 sha e1ff9f49… · 기준 = 발행된 섬 2 3c473d16…) 낱말 389 가운데 113 이 화면 관문(`dictionary_kid_core` 층 0 ∩ `kid_safe` true)을 못 지난다(개발 DB 읽기). 섬 2(20261213150000)와 같은 규칙으로 채운다. 삭제 없음.

| 파일 | sha256 | 하는 일 | 되돌리기 |
|---|---|---|---|
| `scripts/db/play-island3-words/up.sql` | b08b155884d7751d5c19b06ed8f3ebf317da793448df3353a6b7a4dac2db0b31 | 사전 새 행 18(축약형 11 · me him them us these those mr — source manual · kid_safe true) · core 층→0 77 · core 새 행 36(play_curriculum) · kid_safe NULL→true 55. 끝에 113 모두 관문 통과를 확인하고 아니면 전체 취소 | `down.sql` 1e6f9c7e9bf1608a998e5f9fb630e71042f2b371647e7283e34d8a6067616314(층 · kid_safe 되돌리기, 고치기만). 새 행 지우기는 `down-delete.sql` 47199ed168bfc3b8e49f8f13d433e7d31a3843b35700f1ca96fa35d83f39ff04(**삭제 — 따로 승인**) |

- **판정은 에이전트(사람 검수 아님):** 113 모두 교육과정 · 자주 쓰는 낱말 · 그림책 기본 낱말, 기본 뜻만 씀. `kid_safe` false 였던 낱말은 0 이라 뒤집는 것이 없다. M6 뒤 사람 확인 목록(PLAY_LATER)에 올린다.
- **영향:** `shared_dictionary` 18행 늘고(50,974 → 50,992) · 55행 `kid_safe` 채움 · `dictionary_kid_core` 99행. `kid_safe` 를 읽는 앱 코드는 Play 화면 · Play 공장 · 관리 화면뿐(grep 2026-12-27). 새 사전 18행은 사전 검색에 새 낱말로 보인다.

### §7 적용 기록 (49차)

- 처음 실행은 파일 안 낱말 수 검사(117 이라 적었으나 실제 113)에서 멈췄다 — 한 DO 블록이라 아무것도 바뀌지 않았다. 수를 113 으로 고쳐 새 sha `b08b155884d7751d5c19b06ed8f3ebf317da793448df3353a6b7a4dac2db0b31` 로 적용 · 종료 0.
- 확인 SELECT: 섬 3 낱말 389 가운데 관문 못 지남 **0** · 사전 50,992행(새 18) · core 새 행 36 · 층 올림 77.
- 확인 중 발견: `play_phonics_island` 증거 키를 이전 이주 20261225150000(193행)도 쓴다. 이번 up 은 층 0 이 아닌 행만 고쳐 그 193행은 건드리지 않았다. 되돌리기 `down.sql` 은 처음 판이 그 193행까지 되돌릴 뻔해 migration 값으로 좁혔다(새 sha 위 표).

## 8. M3 섬 3 개발 출시 — 상시 승인으로 적용 (50차 · 2026-12-27)

| 파일 | sha256 | 하는 일 | 되돌리기 |
|---|---|---|---|
| `scripts/play/bundle/dev-channel/release-island3.sql` | caea9868c21fa6e70bc14b6605dab8c935a3a8c3d7eb1f2bd085c67481145f21 | `phonics-island-release@1` 꾸러미 행 1(manifest 키 정렬 sha e1ff9f495ed8fc6a65c84e3e8c73c41fb046c35f5abfdd02360cf04687f4d2da · review automated_checks · independent_review pending · media_missing 735) + dev 출시 행을 이 꾸러미로 고침. default 행은 건드리지 않는다 | `release-island3.rollback.sql` 41c27889819e88f368d87993a414be80d57b102be0e67426238f20bec82fa298(dev 를 letter-island-release@1 로 되돌림 — 고치기만). 꾸러미 행 지우기는 따로 승인 |

- **적용 전 상태(SELECT):** default `colors-race-01-release@1` · dev `letter-island-release@1` · `phonics-island-release` 행 없음.
- **영향:** 실아이 0. dev 명단 아이 1명(다)은 섬 2 자리에서 이어 간다(`island3-dev-walk.pglite.test.ts` 3번 시험). 섬 3 화면은 소리 파일이 올 때까지 코스마다 「준비 중」(load-course 관문) — 판 §56.
- **적용 뒤 확인(SELECT):** dev 출시 행 = phonics-island-release@1 · default 불변 · 꾸러미 status published · `play_active_manifest(다)` id = phonics-island-release.

### §8 나눠 올리기 — 관리 API 413(50차)

- 위 파일(3.7 MB)을 그대로 보내자 관리 API 가 `413 request entity too large` 로 거절했다(섬 2 의 2.2 MB 는 통과). 요청 하나라 아무것도 바뀌지 않았다(확인 SELECT: 꾸러미 행 0 · dev 그대로).
- 같은 내용을 `split-release.mjs` 로 나눈다: 승인 파일 안 manifest 원문을 1 MB 아래 넷으로 · 마지막 DO 블록이 이은 원문의 sha256 = e1ff9f49… 일 때만 위와 같은 두 문장을 실행한다(다르면 예외 · 아무것도 안 바뀜).
- 새로 생기는 것: 올림 조각 표 `play_bundle_upload_parts`(RLS 켬 · public/anon/authenticated 권한 없음 · 앱은 읽지 않음)와 그 행 4(3.7 MB). 지우기는 삭제라 따로 승인 — M7 결정지에 올린다.

| 차례 | 파일(`scripts/play/bundle/dev-channel/island3-parts/`) | sha256 |
|---|---|---|
| 1 | stage-ddl.sql | 3f508b45960fb5b240381bbb26744402158856cf260e36540ee240f150da291c |
| 2 | stage-part-1.sql | df9384d62d4e0c4e6f8729e14fd4fcb67237d16c30a592f894ff990f8ac77a9a |
| 3 | stage-part-2.sql | dd2b76146db6a617292de18d8805854bff3240f2e3f3ef8cfb0c39ac6056f57c |
| 4 | stage-part-3.sql | 3e7a31387ecac8406b8e26b271699c66141943084606155846f63b9a468b2b54 |
| 5 | stage-part-4.sql | 5e6c4144ff8e78213fbfbb61d86c02cf0015bca97590fa0524cb17d0fb657741 |
| 6 | stage-finish.sql | 5a1307d8cd35590a116457ab8854ed20162a7ede78625595e9fa935fa16bb26c |

- 되돌리기: 6 은 위 `release-island3.rollback.sql`(dev 고치기만). 1~5 는 표 · 행 지우기라 따로 승인.

### §8 적용 기록 (50차)

- 1~6 을 `apply-approved-sql.mjs`(앞뒤 체크포인트)로 차례대로 적용 — 여섯 모두 종료 0 · sha 위 표와 같음.
- 확인 SELECT: default `colors-race-01-release@1`(불변) · dev `phonics-island-release@1` · 꾸러미 status published · manifest sha e1ff9f49…(= 원문) · review automated_checks · independent_review pending · media_missing 735 · 코스 455(섬 1~3) · `play_active_manifest(eae65f0b…)` = phonics-island-release.
- 조각 표: RLS 켬 · anon/authenticated select 권한 없음 · 행 4. 지우기는 M7 결정지.

## 9. M4 섬 4 낱말 관문 — 상시 승인으로 적용 (50차 · 2026-12-27)

| 파일 | sha256 | 하는 일 | 되돌리기 |
|---|---|---|---|
| `scripts/db/play-island4-words/up.sql`(make.cjs 가 꾸러미에서 만듦) | 7dc58d6a51d9447f37f34b09da7f427b9d1b9b6f293488234006220389a3bd71 | 섬 4 낱말 283 을 관문(core 층 0 ∩ kid_safe true)에 지나게: 사전 새 행 11(축약형 5 · aunty exclaimed older taller villager whose) · core 층 0 아닌 행 → 0(이전 층 evidence.play_word_island) · core 없는 행 → 0 · kid_safe NULL → true(field_provenance.play_island4 표시). 끝에 283 모두 통과를 단언 | `down.sql` 1f89a0a2b10461735740485b4bef7683ebc8c2c6088eeb6229add202d3a36493(표시한 행만 층 · kid_safe 되돌림 — 고치기만). 새 행 지우기 `down-delete.sql` 1d2e2757d9b2597752309a3ab074817f6647c463025e569be668a2296dd4e783(삭제 — 따로 승인) |

- **적용 전 실측(SELECT):** 283 가운데 통과 60 · 사전 없음 11 · core 없음 87 · core 층 0 아님 135 · kid_safe NULL 164 · false 0.
- **판정은 에이전트(사람 검수 아님):** 모두 섬 4 그림책 · 교육과정 · 자주 쓰는 낱말의 기본 뜻. false 를 뒤집는 행은 0. 사람 확인은 PLAY_LATER.
- **영향:** 실아이 0. `kid_safe` · `kid_v_level` 을 읽는 Play 화면 · 공장 · 관리 화면에서 이 낱말들이 아이 낱말로 보인다.

### §9 적용 기록 (50차)

- `apply-approved-sql.mjs` 로 적용 — 종료 0 · sha 위와 같음 · 안의 단언(283 모두 통과) 지남.
- 확인 SELECT: 사전 51,003행(새 11) · kid_safe 채움 표시 164 · core 층 올림 135 · core 새 행 87 — 적용 전 실측과 같다.

## 10. M4 섬 4 개발 출시 — 상시 승인으로 적용 (50차 · 2026-12-27)

- 원본: `scripts/play/bundle/dev-channel/release-island4.sql` sha 39c2b75c4d278952ce2d16969656caf371e3b16cbaa183114531a599468a908a(4.8 MB — 관리 API 한도 위라 §8 처럼 나눠 올린다). `word-island-release@1` 꾸러미 행 1(manifest 키 정렬 sha 2c4e5d27363acb161dffc7b1a924aabba420d8433e945b9185c4a7958a461305 · review automated_checks · independent_review pending · media_missing 1441 = 섬 3 소리 735 + 섬 4 소리 674 · 그림 32) + dev 출시 행을 이 꾸러미로 고침. default 는 건드리지 않는다.
- 적용 전 상태(SELECT): dev `phonics-island-release@1` · default `colors-race-01-release@1` · 조각 표 있음(§8 의 stage-ddl 은 다시 넣지 않는다).
- 걷기 시험: `island4-dev-walk.pglite.test.ts` 4/4(같은 release SQL · 30유닛 150코스 30확인 · 섬 2 아이 이어 가기).

| 차례 | 파일(`scripts/play/bundle/dev-channel/island4-parts/`) | sha256 |
|---|---|---|
| 1 | stage-part-1.sql | 11e5e0e85fbdcd8bcdb9f1c87725fa264f15b1aa5a844b4c03b64e035772988b |
| 2 | stage-part-2.sql | e2f1d26caa3dc07e48e5e783ca03fcb9e2994bd334e24184d8a812c7fd9889e2 |
| 3 | stage-part-3.sql | 72a0745684009a6a3536818153d45a7c0945c3dea5a21ed445077f80170b7184 |
| 4 | stage-part-4.sql | 673123ebad2b5d2f836afd6d4e029245702dd8b8e131a5a94c881dbc1665fcf3 |
| 5 | stage-part-5.sql | dcbacd8057d758716601eb6069f0a508bdc2cef6f631e68448045fa21b3a0390 |
| 6 | stage-part-6.sql | ec663a8d3834d7088c0a00e33782c6f7032491058d2a2922c9576ee33a514f35 |
| 7 | stage-finish.sql | 3334ca5984934bfd4e6b984fb26413f012e90ac45ea43866f988489ebcc33e17 |

- 되돌리기: 7 은 `release-island4.rollback.sql` 62b00a47f4df89f4f0d0da42af6f1cd72c06a74760572fd6315cba9bb03eb02b(dev 를 섬 3 으로 — 고치기만). 1~6 조각 행 지우기는 따로 승인(M7).

### §10 적용 기록 (50차)

- 1~7 을 `apply-approved-sql.mjs` 로 차례대로 — 일곱 모두 종료 0 · sha 위 표와 같음.
- 확인 SELECT: default `colors-race-01-release@1`(불변) · dev `word-island-release@1` · status published · manifest sha 2c4e5d27…(= 원문) · automated_checks · pending · media_missing 1441 · 섬 4 · 코스 605 · `play_active_manifest(eae65f0b…)` = word-island-release · 조각 행 phonics 4 + word 6.

## 11. M5 섬 5 낱말 관문 — 상시 승인으로 적용 (52차 · 2026-12-27)

| 파일 | sha256 | 하는 일 | 되돌리기 |
|---|---|---|---|
| `scripts/db/play-island5-words/up.sql`(make.cjs 가 꾸러미에서 만듦) | 5edb9c8e5d5ff3cbcc1fa54870e771fbadd2b900aed575b0e6e7cb2e81d58195 | 섬 5 낱말 175 를 관문(core 층 0 ∩ kid_safe true)에 지나게: 사전 새 행 9(축약형 3 · chicks higher highest nodded smaller won) · core 층 0 아닌 행 → 0(이전 층 evidence.play_sentence_island) · core 없는 행 → 0 · kid_safe NULL → true(field_provenance.play_island5 표시). 끝에 175 모두 통과를 단언 | `down.sql` 85dba520ea7e03236ca2d60732818a680283fc704d5621b532860d04db7be2b6(표시한 행만 층 · kid_safe 되돌림 — 고치기만). 새 행 지우기 `down-delete.sql` 7d4f08a8dd0b6f7eba02fb9334da4ee8359211b712a9a52814aabe18d6152a5f(삭제 — 따로 승인) |

- **적용 전 실측(SELECT):** 175 가운데 통과 19 · 사전 없음 9 · core 없음 53 · core 층 0 아님 94 · kid_safe NULL 122 · false 0.
- **판정은 에이전트(사람 검수 아님):** 모두 섬 5 교육과정 · 자주 쓰는 낱말의 기본 뜻. false 를 뒤집는 행은 0. 사람 확인은 PLAY_LATER.
- **영향:** 실아이 0. `kid_safe` · `kid_v_level` 을 읽는 Play 화면 · 공장 · 관리 화면에서 이 낱말들이 아이 낱말로 보인다.

## 12. M5 섬 5 개발 출시 — 상시 승인으로 적용 (52차 · 2026-12-27)

- 원본: `scripts/play/bundle/dev-channel/release-island5.sql` sha b1661e05e15e55264e85d257e9c28b55cfee1e5604d67d6f17696e15f53ff692(5.9 MB — §8 처럼 나눠 올린다). `sentence-island-release@1` 꾸러미 행 1(manifest 키 정렬 sha f5839b3726e4b673a96eba36c2f27c396c8c8e074d270db93b36547182ae5598 · review automated_checks · independent_review pending · media_missing 2193 = 섬 3 소리 735 + 섬 4 소리 674 · 그림 32 + 섬 5 소리 589 · 그림 163) + dev 출시 행을 이 꾸러미로 고침. default 는 건드리지 않는다.
- 적용 전 상태(SELECT): dev `word-island-release@1` · default `colors-race-01-release@1` · 조각 표 있음(stage-ddl 은 다시 넣지 않는다).
- 걷기 시험: `island5-dev-walk.pglite.test.ts` 4/4(같은 release SQL · 30유닛 150코스 30확인 · 차례 놓기 실림 · 섬 2 아이 이어 가기).

| 차례 | 파일(`scripts/play/bundle/dev-channel/island5-parts/`) | sha256 |
|---|---|---|
| 1 | stage-part-1.sql | 9e6beb86874a91ed49927532a81629c7499336f3e328f70a01f2f1cce7977180 |
| 2 | stage-part-2.sql | 2891e4cd305212089c5967470e9d96d11f1d3c89333efca1f9de07c23d452f67 |
| 3 | stage-part-3.sql | 74f8f62154585e7fe974717303dd2759557108e5010c0845377c8e2c24828dc1 |
| 4 | stage-part-4.sql | 03cebbf788f029014357361c4d96f6b088d875a466a1733f7fcdbd38d73916d1 |
| 5 | stage-part-5.sql | 3240a9519a65d6ba0a866f741736e7a04abdf61d19a8a1b7aea3537c11eee8a7 |
| 6 | stage-part-6.sql | 218881e4e74e328addb8bd8980ea5455e99f7f6d82fa0b918b9d0d67372be945 |
| 7 | stage-part-7.sql | 9761b0bc8fc6dce2513fa5ab848f8c67907ca2488a2bac5c22d3df551843e893 |
| 8 | stage-finish.sql | acd7a2bb3a9266deaf8505d59eb9d8f73cf93a215ac80e43ce76be5d1762ab62 |

- 되돌리기: 8 은 `release-island5.rollback.sql` 52b237a0c542a7393483e0b5852d6cba1f22f623b67a7501178dd665cfa94657(dev 를 섬 4 로 — 고치기만). 1~7 조각 행 지우기는 따로 승인(M7).

### §11 적용 기록 (52차)

- `apply-approved-sql.mjs` 로 적용 — 종료 0 · sha 위와 같음 · 안의 단언(175 모두 통과) 지남.
- 확인 SELECT: 175 모두 통과 · 사전 51,012행(새 9) · kid_safe 채움 표시 122 · core 층 올림 94 · core 새 행 62(core 없음 53 + 새 사전 9) — 적용 전 실측과 같다.

### §12 적용 기록 (52차)

- 1~8 을 `apply-approved-sql.mjs` 로 차례대로 — 여덟 모두 종료 0 · sha 위 표와 같음(finish 안에서 이은 원문 sha = f5839b37… 확인).
- 확인 SELECT: default `colors-race-01-release@1`(불변) · dev `sentence-island-release@1` · status published · manifest_sha256 f5839b37… · automated_checks · pending · media_missing 2193 · 섬 5 · 코스 755 · `play_active_manifest(eae65f0b…)` = sentence-island-release · 조각 행 phonics 4 + word 6 + sentence 7.

## 13. M6 섬 6 낱말 관문 — 상시 승인으로 적용 (52차 · 2026-12-27)

| 파일 | sha256 | 하는 일 | 되돌리기 |
|---|---|---|---|
| `scripts/db/play-island6-words/up.sql`(make.cjs 가 꾸러미에서 만듦) | cc257238ef8820c49c3ac34542904f454ed2e9c726cacb36bc20731b4d83d99f | 섬 6 낱말 140 을 관문(core 층 0 ∩ kid_safe true)에 지나게: 사전 새 행 없음 · core 층 0 아닌 행 → 0(이전 층 evidence.play_story_island) · core 없는 행 → 0 · kid_safe NULL → true(field_provenance.play_island6 표시). 끝에 140 모두 통과를 단언 | `down.sql` df8c20328c9248387ae615fab1835b3dfb792f9d7fdb54744a3de3cd5cc899da(표시한 행만 층 · kid_safe 되돌림 — 고치기만). core 새 행 지우기 `down-delete.sql` 75930a1cd90d15698a26fdb6b3234d0340aaac090a86d9db55e6d6bbfb3c6ed8(삭제 — 따로 승인) |

- **적용 전 실측(SELECT):** 140 가운데 통과 30 · 사전 없음 0 · core 없음 49 · core 층 0 아님 61 · kid_safe NULL 110 · false 0.
- **판정은 에이전트(사람 검수 아님):** 모두 섬 6 교육과정 그림 낱말의 기본 뜻(무섭거나 어른 말은 표에서 x 로 두어 활동에 싣지 않았다). 사람 확인은 PLAY_LATER.
- **영향:** 실아이 0. 이 낱말들이 Play 화면 · 공장 · 관리 화면에서 아이 낱말로 보인다.

## 14. M6 섬 6 개발 출시 — 상시 승인으로 적용 (52차 · 2026-12-27)

- 원본: `scripts/play/bundle/dev-channel/release-island6.sql` sha 36d0896cd492eebd7807389681073427dd4e2bf3f38407ceed36ccb39d8165ad(7.0 MB — §8 처럼 나눠 올린다). `story-island-release@1` 꾸러미 행 1(manifest 키 정렬 sha 24a817545c4ffcb4d0ef2dc898c22c4e6ad4e87587113a47b814536cb9da01ae · review automated_checks · independent_review pending · media_missing 3437 = 섬 3~5 의 2193 + 섬 6 소리 785 · 그림 459) + dev 출시 행을 이 꾸러미로 고침. default 는 건드리지 않는다.
- 적용 전 상태(SELECT): dev `sentence-island-release@1` · default `colors-race-01-release@1` · 조각 표 있음(stage-ddl 은 다시 넣지 않는다) · story 꾸러미 행 0.
- 걷기 시험: `island6-dev-walk.pglite.test.ts` 4/4(같은 release SQL · 30유닛 150코스 30확인 · 다시 말하기 · 다시 쓰기 55날 · 섬 2 아이 이어 가기).

| 차례 | 파일(`scripts/play/bundle/dev-channel/island6-parts/`) | sha256 |
|---|---|---|
| 1 | stage-part-1.sql | 8095d0710d359ede90320b0dd6a8b471722be141c94c448204b9070c2e661c40 |
| 2 | stage-part-2.sql | c9b23527a78f1641c3aca6dae851ff9f9d46e13900893c71b597a981e351061e |
| 3 | stage-part-3.sql | 61d721479341e61101054227a456c59daef10a79f8c29e1c0712869d310f2d78 |
| 4 | stage-part-4.sql | 630c72392ae9c50fd389f8cafc84621d6a616fe4afe9bf1c7dad80da373d8724 |
| 5 | stage-part-5.sql | 9b18f0186ae71ba45178011de019e2017aea509c3ef70db6848826aae69ee2b8 |
| 6 | stage-part-6.sql | bc78a196ff2c14868bcdd53769683b822861b1d8a696424e412fa62b9a724375 |
| 7 | stage-part-7.sql | 3dec0cad3f668e5244178e188b0d45762d510e6b9cd4bcb73a01bb7d9974ae5d |
| 8 | stage-part-8.sql | 4dff1759ac4b81d3f9762dac679f6049b7c0e6257c3cbf5237e46dfab9652bc9 |
| 9 | stage-finish.sql | 5ccc428f81ee72b92b553173c86fe92379f69238f618cfe128bdcd5e3fca6c07 |

- 되돌리기: 9 는 `release-island6.rollback.sql` f1dcfd09acfae41b273ce5b2b4ba8a1077459806815b04cb7f9baecf353c395c(dev 를 섬 5 로 — 고치기만). 1~8 조각 행 지우기는 따로 승인(M7).

### §13 적용 기록 (52차)

- `apply-approved-sql.mjs` 로 적용 — 종료 0 · sha 위와 같음 · 안의 단언(140 모두 통과) 지남.
- 확인 SELECT: 140 모두 통과 · kid_safe 채움 표시 110 · core 층 올림 61 · core 새 행 49 — 적용 전 실측과 같다.

### §14 적용 기록 (52차)

- 1~9 를 `apply-approved-sql.mjs` 로 차례대로 — 아홉 모두 종료 0 · sha 위 표와 같음.
- 확인 SELECT: default `colors-race-01-release@1`(불변) · dev `story-island-release@1` · published · manifest_sha256 24a81754… · automated_checks · pending · media_missing 3437 · 섬 6 · 코스 905 · `play_active_manifest(eae65f0b…)` = story-island-release · 조각 행 phonics 4 + word 6 + sentence 7 + story 8.

## 15. 섬 3~6 브라우저 하루 보기 — 개발 아이 레벨 옮기기 (55차 · 2026-12-27 · 상시 승인)

- 대상: 개발 DB `play_level_assignments` 에 행 넣기만(지우기 없음). 아이 `eae65f0b…`(검사2차-다초2 · 개발 채널 명단의 유일한 아이) · 보호자 `4820844c…`. 보호자가 「레벨 고르기」로 넣는 행과 같은 꼴(`source guardian` · `start_ordinal` = 그 레벨 첫 코스 차례).
- 차례: 섬 3 → 섬 4 → 섬 5 → 섬 6 을 하나씩 넣고 그때마다 브라우저로 하루를 본 뒤, 끝에 섬 2(letter-level-1 · 155 · 그 전 자리)로 되돌리는 행을 하나 더 넣는다.
- 영향: 그 아이의 다음 코스 자리만 바뀐다. 이미 쌓인 진행 · 확인 기록은 그대로. 운영 0.
- 복구: 마지막 되돌림 행(아래 다섯째)으로 그 전 자리로 돌아간다. 행 자체를 지우는 것은 삭제라 하지 않는다.

| # | SQL | sha256 |
|---|---|---|
| phonics-level-1 | `insert into public.play_level_assignments(id,child_id,guardian_id,level_id,source,start_ordinal) values (gen_random_uuid(),'eae65f0b-c39d-4b0b-81b7-27dbfbcf2381','4820844c-7887-4209-9d0f-e66be804a8c5','phonics-level-1','guardian',305);` | 80d80a71232acd23a5643aad23da01d39addf91dd51357b917085aaed3436917 |
| word-level-1 | `insert into public.play_level_assignments(id,child_id,guardian_id,level_id,source,start_ordinal) values (gen_random_uuid(),'eae65f0b-c39d-4b0b-81b7-27dbfbcf2381','4820844c-7887-4209-9d0f-e66be804a8c5','word-level-1','guardian',455);` | 183489d4b585db57beed8948a6aceb49edf2436bad14d6d5b5bbe03a2fc33506 |
| sentence-level-1 | `insert into public.play_level_assignments(id,child_id,guardian_id,level_id,source,start_ordinal) values (gen_random_uuid(),'eae65f0b-c39d-4b0b-81b7-27dbfbcf2381','4820844c-7887-4209-9d0f-e66be804a8c5','sentence-level-1','guardian',605);` | f4067bcdd5a7bb0f7a613a14694722863df61f6dd1e4acd3b1e3db7030c079a9 |
| story-level-1 | `insert into public.play_level_assignments(id,child_id,guardian_id,level_id,source,start_ordinal) values (gen_random_uuid(),'eae65f0b-c39d-4b0b-81b7-27dbfbcf2381','4820844c-7887-4209-9d0f-e66be804a8c5','story-level-1','guardian',755);` | 9eed84812d0d7a554039458a7956690814349b410f28eb27ad6f92a48cc3d94a |
| letter-level-1 | `insert into public.play_level_assignments(id,child_id,guardian_id,level_id,source,start_ordinal) values (gen_random_uuid(),'eae65f0b-c39d-4b0b-81b7-27dbfbcf2381','4820844c-7887-4209-9d0f-e66be804a8c5','letter-level-1','guardian',155);` | b5db10f73c394ec85916ff99cc929a2cc648c19d7224d3f57c5defb3122c0e03 |

## 16. 화면 꾸러미 고르기를 가볍게 — play_active_bundle_key (55차 · 2026-12-27 · 상시 승인)

- 까닭: 섬 3 브라우저 보기에서 개발 아이 홈이 「발행한 코스를 확인하지 못했어요」로 깨졌다. 원인 `play_active_manifest` RPC 가 7.5 MB 본문을 돌려주다 statement timeout(57014).
- SQL: `scripts/play/bundle/dev-channel/active-key.sql` sha256 `5e1cd26b33f1fb1c718dbec897fcc1b21828f0f26d86baffd0728abc7dbd2b99` — 함수 하나 만들기(같은 고르기 · id·revision 만) · service_role 만 실행.
- 영향: 새 함수 하나. 표 · 행 · 기존 함수는 그대로. 쓰기 함수들은 계속 play_active_manifest.
- 복구: `active-key.rollback.sql` sha256 `efd9081d939cb274142f031d16b5679b2740629536c8d3f6f624236928608ffe`(DROP — 삭제라 따로 승인). 앱은 함수가 없으면 옛 RPC 로 돌아가므로 그대로 둬도 된다.
- §15 더함: 섬마다 하루 보기 전에 `scripts/play/walk-days/shift-day-da.sql`(sha256 `ec3836139739fcd89815e53e6e6c4216cd4bcc3f68140883d076c3d933a43c70` · 같은 아이 · 기록 시각을 하루 앞으로 · 고치기만)을 한 번씩 돌린다(오늘 이미 코스를 마쳐 새 코스가 안 열림). 복구: 시각만 당겨진 것이라 되돌림 없음(12-24 승인 때와 같음).

### §15 · §16 적용 결과 (55차 · 2026-12-27 22:48 KST)

- §16 `play_active_bundle_key` 적용 · 확인: 개발 아이 → story-island-release rev 1, 다른 아이 → colors-race-01-release. 앱 홈 timeout 사라짐(책장 다시 시도 버튼 90초 0회).
- §15 배정 넣기 다섯 모두 적용(개발 아이 eae65f0b… 한 명): phonics 305(12:21Z) · word 455(13:08Z) · sentence 605(13:32Z) · story 755(13:38Z) · letter 155 되돌림(13:48Z — 마지막 배정이 처음과 같음).
- shift-day 세 번(phonics · word · sentence 앞) — 마지막 마침 시각 2026-12-24 07:45Z. 삭제 0.

## 17. M7 #14 · #15 — 사용자 승인(2026-12-27 · 끝 질문에서 「둘 다 승인」)

- #14 삭제(명시 승인): `scripts/play/bundle/dev-channel/m7-14-delete-phonics-parts.sql` sha256 `f78bdc090f8501a9fc64f85c434d2c8bcb69bb54651341640054ecb0716c05d3` — phonics-island-release rev 1 조각 1~4(3,473,351자). 꾸러미는 published · 바꿀 수 없음 트리거로 잠겨 조각을 다시 읽지 않는다. 복구: `scripts/play/bundle/dev-channel/island3-parts/stage-part-1~4.sql` 을 다시 돌리면 같은 조각이 다시 생긴다(꾸러미는 그대로).
- 범위 밖: 그 뒤 섬 4~6 올림이 남긴 조각 21행(word 6 · sentence 7 · story 8 · 약 18 MB)은 승인 범위가 아니어서 두었다 — 지우려면 따로 승인.
- #15 기록: `scripts/play/bundle/dev-channel/m7-15-record-migration.sql` sha256 `8e01126ab2b316ad8e5ed487f1739245c68b82a98caf88aa360960629988e72d` — schema_migrations 에 한 줄(이미 적용된 마이그레이션). 복구: 그 한 줄 지우기(삭제라 따로 승인).
- 적용 결과(2026-12-27): 조각 phonics 0 남음 · 전체 21 남음 · 꾸러미 published 그대로 · schema_migrations `20261221100000 play_method_alignment` 한 줄.

## 18. M7 #1 승급 도움 — play_assessment_receipts 칸 셋 · play_expansion_write 바꾸기 (56차 · 2026-12-28 · 상시 승인)

- 까닭: 사용자 결정(M7 1) — 두 번 못 넘으면 도움 화면 한 번, 그 뒤 「도움 받음」 4점 통과.
- SQL: `supabase/migrations/20261228090000_play_promotion_support.sql` sha256 `7dda332fe426301ef23efb4a33f9762042d6dc03320b52b4d48860bc695916b2` — 칸 더하기(assisted · support_answers · support_completed_at, 기본값) · 검사 제약 하나 · 함수 바꾸기(새 작업 assessment_support · 셋째 시도부터 도움 끝 확인 · assisted 적기).
- 영향: 기존 행은 기본값(assisted=false · 도움 빈 칸). 다른 작업(favorite · praise · level · placement)은 같은 글. 지우는 것 없음.
- 복구: `_rollback_20261228090000_play_promotion_support.sql` sha256 `dfb4d2fa403495a2fcd91a8138fa688112ac1e73bd2d08c6ec622bb269e2dc37` — ① 함수를 바꾸기 전 정의로(바꾸기). ② 칸 지우기는 DROP 이라 따로 승인(주석).

## 19. 섬 4~6 유닛 이야기 90편 — 소리 없이 개발 혼자 읽기 (56차 · 2026-12-28 · 상시 승인)

- 무엇: `play_book_bundles` 책마다 새 revision(draft) 1행 넣기(solo_read 층 · bands = 그 섬 구간 · usage_judges AI 한 번) → `setDevRelease(release)` 로 그 행의 elements 에 release 'dev' · dev_gates ['solo_read'] 고치기. 대상 = `docs/vocaflow-2.0/PLAY_UNIT_STORY_BOOKS_ISL4-6.json` 90권만. 지우기 0 · 운영 0.
- 도구: `scripts/play/open-books/solo-unit-stories-r56.mts`(sha256 `823b17485b53422402e0f0b5fd4f83945299ad70af67c63936e708bc73aadd73`) · 계획 sha `3c62f80202b0dcd0757867b938d95c3e96c62e2229bf0820849d003fed4f3dba`(마른 실행: 90 통과 · 섬 4 30 · 5 30 · 6 30) · actor `cc8cf2ed-6f27-49c9-903a-8da8e05d2db8`(앞선 혼자 읽기 층과 같은 관리자).
- 되돌리기: 책마다 `setDevRelease(<새 행 id>, <sha>, 'unrelease')` — 개발 책장에서 빠진다. 앞 revision 은 그대로 남는다(새 행을 지우는 것은 이 승인 밖). 백업 `scripts/play/open-books/reviews/r56/solo-unit-backup.json`(책 id · 앞 revision · 앞 sha).
- 결과: 2026-12-28 00:4x~00:51Z — 아이 `a66dbdbf-4a8a-4c5a-a32f-9b457cc1de4d` 앱 화면으로 만듦(학년 칸 없음) · 학년 칸은 보상 꺼짐이라 보호자 화면에 숨어 있어 SQL 로 grade=3(한 행 · 한 칸) · 시작 정하기 1/5(짐작) → receipt placement:sound-level-1:1:1 · assignment sound-level-1 · placement · 0. 판정: 초3 도 섬 1 첫 칸에서 시작(M7 가 17번).
- 결과(2026-12-28 적용): saved 90 · released 90 · 거절 0 · 계획 sha 같음. DB 확인 — 섬 4 30/30 · 5 30/30 · 6 30/30 이 release 'dev' + dev_gates ['solo_read'] · bands 3-4 / 5-6 · 다른 발행 표시 0. 백업 파일 `reviews/r56/solo-unit-backup.json`.

## 20. 개발 아이 자리 되돌림(56차 · 12-28 · 상시 승인 · 행 넣기만)

- 까닭: 55차 걷기 때 개발 아이 eae65f0b… 를 story-level-1(755)에 둔 채 끝났다(12-27 19:06Z). 처음 자리 letter-level-1(155)로 되돌린다.
- SQL(§15 표의 되돌림 행 그대로): `insert into public.play_level_assignments(id,child_id,guardian_id,level_id,source,start_ordinal) values (gen_random_uuid(),'eae65f0b-c39d-4b0b-81b7-27dbfbcf2381','4820844c-7887-4209-9d0f-e66be804a8c5','letter-level-1','guardian',155);` · sha256 `b5db10f73c394ec85916ff99cc929a2cc648c19d7224d3f57c5defb3122c0e03`
- 복구: story-level-1 755 행을 같은 꼴로 하나 더 넣는다(§15 표). 행은 지우지 않는다.
- 결과: 적용 1행 — letter-level-1 · 155 · 2026-12-27 21:40:16Z(가장 최근 배정). 끝.

## 21. 섬 4·5 유닛 이야기 쪽 그림 → papercut 새 그림(주인공 Bix) (57차 · 2026-12-28 · 상시 승인 · 지우기 0)

- 대상: 개발 DB `jajenrevcbmrpaliomxv` 만. 섬 4·5 자체 이야기 60편(미발행 · release 'dev' 혼자 읽기) 중 **48편 378쪽**(섬 4 24 · 섬 5 24). 섬 6 은 새 쪽 그림이 없어 손대지 않음. 섬 1~3 · 운영 0.
- 그림: `art-src/game/story-isl45/<id>/pN.png`(최종 쪽만 · `.r1.png` 탈락 초안 제외 · fixes.json 74쪽 고침 반영) → webp quality 82 · 1536x1024(`deliver.py` 규칙) · 내용 주소.
- 판정: 쪽마다 새 webp sha 를 결속한 AI 글·그림 대조(claude-opus-5-5 · actor `claude-pages57-review-1~4` · 그린 쪽 · 그림 판정자와 다른 세션). 60편 중 12편 보류(쪽 fail 3 · 질문 보기 두 정답 4 · 일관성 5) — 보류 편은 옛 그림 그대로.
- 쓰기: ① Storage `book-reader-assets/own-stories/<id>/<webp sha256>.webp` 새 객체 378개(74,040,056 바이트 · `upsert:false` · 덮지 않음) ② `library_books.illustrations` 48행 — 쪽마다 url · sha256 새 것 + `art` 출처(alt · idx · words 그대로) ③ `play_book_bundles` 48행 `play_book_bundle_save` 새 revision(draft) — solo_read.text_picture_judges · usage_judges 에 새 쪽 sha 판정 1건씩 더함(옛 판정 남김) · release/dev_gates 빼고 저장 → `setDevRelease(release)` 로 관문 다시 돌려 연다.
- 도구 · 기록: `scripts/play/open-books/reviews/r57-isl45-pages/`(swap-isl45.mts sha256 `57d92ecc611cdd26c73f663390573875d242c90c4debcf70d9ee860d28bb4434` · uploads.json `198724fec1b8072432a8e63d0b754af99c6f47bbc882d3a9a07f78887d5d9bd1` · swap-plan.json `d772e929fa2780b93aadad575f096c85bb58c11d0f0687a925ed110d2b49f87c` · answer-1~4.json) · **계획 sha `c299c1c4bc64f2f9ae4c53a5395336e6661693a40d775f338bf4887546ad97d6`** · actor `cc8cf2ed-6f27-49c9-903a-8da8e05d2db8`(§19 와 같음).
- 되돌리기: 백업 `scripts/play/open-books/reviews/r57-isl45-pages/backup-before.json`(48책 앞 illustrations 전체 · 꾸러미 앞 행 전체 elements). ① `update library_books set illustrations = <백업 값>` ② 백업 elements(release 뺀 것)로 `savePlayBundle` 새 revision → `setDevRelease(release)`. 옛 Storage 객체는 그대로 있어 앞 주소가 바로 산다. 새 객체는 남겨도 무해(지우기는 이 승인 밖).
- 결과: (적용 뒤 아래에 적는다)
- 결과(2026-12-27T23:51Z 적용): Storage 올림 378 · 건너뜀 0 · 실패 0 → 책 행 48 · 꾸러미 새 revision 48(r2→r3) · 개발 다시 열기 48 · 거절 0 · 계획 sha 같음. 백업 `backup-before.json`(393,074 바이트 · sha256 `16b9cff29a9f729307c7d3c1d22482cd633401b67c1915f8b59586a2f3f9838d`). DB 확인 — 섬 4·5 각 30/30 release 'dev' + dev_gates ['solo_read'] · 새 그림 각 24편. 표본(l16-u1 7쪽 · l22-u1 8쪽) 모든 쪽 HTTP 200 · 바이트 sha = 행 sha · devGateFor 걸림 0.

## 22. 주인공 브라우저 걷기 — 개발 아이 레벨 옮기기 (57차 · 2026-12-28 · 상시 승인 · 행 넣기만)

- 대상: 개발 DB `play_level_assignments` 행 넣기만. 아이 `eae65f0b…`(검사2차-다초2) · 보호자 `4820844c…`. SQL 은 §15 표의 행과 글자까지 같다(sha 도 같다).
- 차례: word-level-1 455(섬 4 · sha `183489d4…c33506`) → story-level-1 755(섬 6 · sha `9eed8481…d94a`) → 끝에 letter-level-1 155(섬 2 · 처음 자리 · sha `b5db10f7…0e03`).
- 영향: 그 아이의 다음 코스 자리만. 쌓인 진행 · 확인 기록 그대로. 주인공 값은 기기(브라우저)에만 — DB 에 안 쓴다. 운영 0.
- 복구: 마지막 되돌림 행(letter-level-1 155). 행은 지우지 않는다.
- 결과: word-level-1 455 1행 — 2026-12-28 00:13:26Z(섬 4 걷기 · 사용자 조율로 걷기 멈춤). story-level-1 755 1행 — 01:21:00Z(섬 6 걷기). 되돌림 letter-level-1 155 1행 — 01:26:48Z(마지막 행 · 다음 코스 자리 원래대로). 걷기 중 개발 서버를 PLAY_DEV_BUNDLE_CHANNEL=dev 없이 띄운 첫 두 번은 섬 1 꾸러미로 보였다(앱 탓 아님 · 다시 띄워 걸음). 주인공 값은 §23 뒤로 서버 칸 hero_picks 에도 남는다(이 아이 picks pip·kol·vox · me kol · say 「I am blue.」 — 개발 아이라 그대로 둔다).

## 23. 주인공 · 지은 말 서버 칸 — kids_child_profiles.hero_picks + set_kids_child_hero_picks (57차 · 2026-12-28 · 상시 승인 · 사용자 조율 ①)

- 대상: 개발 DB 만. `supabase/migrations/20261228120000_kids_child_hero_picks.sql`(56차 제안 76de682d… 를 조율대로 고침 — say · met · at · 함수 더함) · sha256 `67b89311ffc8a7fa041f965c48f81460ac0cb29450fef2547b2b3ed8c12e0d62`.
- 내용: null 가능 jsonb 칸 하나(picks · me · say · met · at 만 · 1024 바이트 이하 · 횟수 · 점수 없음) + 보호자 본인 아이만 쓰는 함수(at 이 늦을 때만 바꿈 · 남은 값 돌려줌 · authenticated 만 실행). 기존 행 · 읽기 RLS 그대로.
- 복구: 앱 동기화를 끄면 칸은 남고 쓰이지 않는다(지우지 않는 길). 칸 · 함수 지우기는 `_rollback_20261228120000_kids_child_hero_picks.sql` — DROP 이라 이 승인 밖, 따로 명시 승인.
- 결과: 적용 2026-12-28 00:28Z(apply_migration kids_child_hero_picks) — 칸 1 · 채운 행 0 · 함수 실행 authenticated 예 · anon 아니오.

## 24. 중간에서 시작하는 아이 걷기 — 새 검사 아이 「검사57-초3」 하나 (57차 · 2026-12-28 · 상시 승인 · 넣기 · 고치기만 · 사용자 조율 ④)

- 대상: 개발 DB. 보호자 `4820844c…`(검사 보호자 계정) 아래 아이 하나를 **앱 화면으로** 만든다 — `create_kids_child_profile`(이름 「검사57-초3」 · 얼굴 seed · 동의 참) → 학년 3 은 보호자 화면 또는 `set_kids_child_grade(p_child, 3)`(본인 아이만 · update 한 칸).
- 그 뒤 브라우저로 처음 열기 → 시작 정하기(placement) 다섯 문항 → `play_expansion_write('assessment')` 가 `play_assessment_receipts` 1행 · `play_level_assignments` 1행을 넣는다(함수 규칙 그대로).
- SQL 고정문 없음(앱 함수 호출만) — 호출 목록 sha256 은 아래 결과에 적는다. 영향: 새 아이 하나에 묶인 행만. 다른 아이 · 운영 0.
- 복구: 지우지 않는다(삭제는 승인 밖). 걷기 뒤 학년을 null 로 되돌리지 않고 이름에 「검사57」을 남겨 검사 아이로 구분한다.
- 결과: (적용 뒤 아래에 적는다)

## 25. 섬 6 유닛 이야기(주인공 Ren) · 섬 3 뒤 절반(핍) 쪽 그림 → 새 그림 (58차 · 2026-12-28 · 상시 승인 · 지우기 0)

- 대상: 개발 DB `jajenrevcbmrpaliomxv` 만. 섬 6 자체 이야기 30편(release 'dev' 혼자 읽기) 중 **24편 183쪽** · 섬 3 레벨 14~15 10편(읽어 줄 책 · 대부분 미발행 · l15-u2 만 dev) 중 **9편 55쪽**. 섬 1·2 · 섬 3 앞 절반 · 섬 4·5 · 운영 0. 섬 1 고친 쪽(story-isl1b)은 연결 안 함(새 판 길 대기).
- 그림: 섬 6 `art-src/game/story-isl6/<id>/pN.webp`(1536x1024 · manifest.json webp sha 대조) · 섬 3 `art-src/game/story-isl3b/<id>/pN.png` → webp quality 82 · 1536x1024(r57 규칙 · png 는 커밋 안 함) · 내용 주소.
- **쪽 단위**(r57 과 다른 점): 그림 판정(만들지 않은 Codex 모델 gpt-6-luna · 그 편 마지막 시도) 통과 + 이 회차 검수(claude-opus-5-5 · actor `claude-pages58-review-1~4` · 쪽마다 webp sha 결속) 통과 쪽만 바꾼다. 떨어진·없는 쪽 55쪽은 옛 그림(목록 `swap-plan.json` kept_pages). 질문 보기 두 정답 · 일관성 · 낱말 뜻 탈락 편은 전부 옛 그림(섬 6 6편 · 섬 3 1편). 섬 3 새 1쪽 8장은 판정 접촉 시트가 ref/ 의 D1 1쪽을 봤기 때문에 「판정 없음」 → 옛 1쪽.
- 쓰기: ① Storage `book-reader-assets/own-stories/<id>/<webp sha256>.webp` 새 객체 238개(94,530,626 바이트 · `upsert:false` · 덮지 않음) ② `library_books.illustrations` 33행 — 바뀐 쪽만 url · sha256 새 것 + `art` 출처(alt · idx · words · 다른 쪽 그대로) ③ `play_book_bundles` 33행 `play_book_bundle_save` 새 revision(draft) — 섬 6: solo_read.text_picture_judges · usage_judges 에 새 쪽 sha claude 판정 1건씩 · 섬 3: read_aloud.text_picture_judges 에 claude + gpt-6-luna 그림 판정 2건(aiAgreed) · 옛 판정 남김 · release/dev_gates 빼고 저장 → 개발에 열려 있던 25권만 `setDevRelease(release)`. 계획은 관문 이유가 하나라도 새로 늘면 그 편을 뺀다(늘어난 편 0).
- 도구 · 기록: `scripts/play/open-books/reviews/r58-isl36-pages/`(swap-isl36.mts sha256 `b4d614c5942de66c69d37d9e673f592a9553583edad07dbe5fefa096f5dc40af` · uploads.json `d78ef5b20003223c87d291ccc2557202f323369b695c6a0b3c0eca2ca5a25a3c` · swap-plan.json `8f505479d029d3093c03d15de31cd8c3c367266777a9cd445469611a6e27f2f0` · pages.json `c8434ce2dfa0edaae7bae13011ef8f59b18d220b4ae145c20ad232474671550f` · answer-1~4.json) · **계획 sha `0163daaf358b0d4892e816a4d9284d8ac507a94f12b5f42b5fed09b09eec8f49`** · actor `cc8cf2ed-6f27-49c9-903a-8da8e05d2db8`(§19 · §21 과 같음).
- 되돌리기: 백업 `scripts/play/open-books/reviews/r58-isl36-pages/backup-before.json`(33책 앞 illustrations 전체 · 꾸러미 앞 행 전체 elements · 앞 revision 섬 6 r2/r3 · 섬 3 r1). ① `update library_books set illustrations = <백업 값>` ② 백업 elements(release 뺀 것)로 `savePlayBundle` 새 revision → 앞에 열려 있던 책만 `setDevRelease(release)`. 옛 Storage 객체는 그대로라 앞 주소가 바로 산다. 새 객체는 남겨도 무해(지우기는 이 승인 밖).
- 결과(2026-12-28 적용): Storage 새 객체 238개는 앞 작업자가 이미 올려 두었다(upload-pages.mjs 대조: 238 있음 · 새로 올림 0). 계획을 다시 뽑아 sha `0163daaf…8f49` 같음(파일 sha 넷 그대로) → `--commit`: 책 행 · 꾸러미 새 revision **33권**(섬 6 24편 183쪽 · 섬 3 9편 55쪽 · 옛 그림 쪽 55 · 전부 옛 그림 7편) · 개발에 다시 연 책 **24/25**. 거절 1: 「My Sport at the Store」(unit-fit3-i3-l15-u2) — `narration.audit_missing`(듣기 판정 기록 없음 · 쪽 그림과 무관한 앞서 있던 관문) → 새 revision 은 draft 로 남아 개발에서 닫힘. 다시 열기는 narration-audit.mts 기록 뒤 read-aloud-release-r6.mts. 섬 1·2 손댄 행 0. 백업 `backup-before.json` sha256 `16b872d666196668718c4b5cc0f12c1dcef411cd5593b7c58c9282bb9855ef1e`.

## 26. 캐릭터 책 zig 꾸러미에 cedar 문장 낭독(narration_v2 clear) — 새 revision (59차 · 2026-12-28 · 상시 승인 · 지우기 0)

- 대상: 개발 DB `jajenrevcbmrpaliomxv` 만. DB 에 든 캐릭터 책 3권(own-book-own-cast-zig · lum · vox) 가운데 clear 낭독이 없는 **zig 1권**(책 `3653603d-26e9-404b-bb5e-12c5097d5fcf` · 꾸러미 r1 draft). lum · vox 는 이미 clear 53 · 54문장(건너뜀). 나머지 9권은 DB 에 책 행이 없다(이 작업 밖).
- 쓰기: `savePlayBundle`(→ `play_book_bundle_save`) 새 revision 2(draft · submit 안 함) — 앞 elements 그대로 + `narration_v2`(draftDirection 문장 17 · 문장마다 clear = map-nb cedar Storage 주소 · file sha256 · 초 · audio_source `openai_tts`) + `narration_sets ['clear']`. 공개(dev release) 안 함 — zig 는 p7 쪽 어긋남(§95)으로 열지 않는다.
- 도구 · 기록: `scripts/play/own-books/own-books-narration-r59.mts` sha256 `cb7f819b2499f0cf8020bd4fe7a82604e741d1c806f3d1dc5e56b9983dc7e501` · 지도 = feat/play-method-admin `scripts/play/sound/r37/map/map-nb.json`(1,575줄) · 계획 `scripts/play/own-books/r59/narration-plan.json` sha256 `788a6b0443e70ec8bc36fad3e0e0a4c3e3e791c9ae1691b7f8412815d84ccdbb` · **계획 sha `44f3fcb5fb91d070fb45fc14cdcb14058a42f29f78b7a2b555776b225bd91a33`** · actor `cc8cf2ed-6f27-49c9-903a-8da8e05d2db8`.
- 되돌리기: 백업 `scripts/play/own-books/r59/backup-before.json`(sha256 `355b8b38de6ddbd5f9891acc46b4173ba43f03a2087293098c99e05fa6a80dd3` · r1 elements 전체) → 그 elements 로 `savePlayBundle` 새 revision. r1 행은 그대로 남는다.
- 결과(2026-12-28 적용): 계획 sha 같음 → zig 꾸러미 **revision 2** 저장(draft · 문장 17 모두 clear cedar). 공개 안 함. 손댄 다른 행 0.

## 27. 섬 1·2 새 판 isl12-e2 — story-island-release@2 를 개발 채널에만 (60차 · 2026-12-28 · 상시 승인 · 넣기 · 고치기만 · 지우기 0)

- 대상: 개발 DB `jajenrevcbmrpaliomxv` 만. 새 판 길(PLAY_EDITION_UPGRADE_PATH): @1 행을 덮지 않고 같은 id 의 **새 revision 2** 행을 넣고 `play_bundle_releases` dev 행만 @1 → @2. default(`colors-race-01-release@1`) · 운영 · 발행 섬 1 코스 0. 코스 · 유닛 · 퀴즈 id 와 revision 은 @1 과 같다(905 · 181 · 181 — 이어 하기).
- 판 내용(`manifest.edition`): ① 섬 1 유닛 이야기 쪽 그림 D3 `story-isl1b` 208쪽 중 **마지막 판정(gpt-6-luna) 통과 177쪽**(30권) — 떨어진 31쪽은 옛 그림 · 쪽 글 sha256 결속 ② D1 「섬 2 이야기」 14편 = 섬 1 이야기와 같은 id 라 D3 판을 씀(섬 2 자체 이야기 새 그림 없음) ③ 소리 지도 `r37-g12`(admin `fe1105f47e` map-g12 · cedar 준비 4,344 · 앱 경로 4,343) — 판이 지도 이름으로 소리를 고른다 ④ 섬 1 물음 15 새 안(admin q15 proposals · 옛 물음 sha 결속).
- 쓰기: Storage `book-reader-assets/editions/isl12-e2/unit-fit-<id>/<webp sha>.webp` 새 객체 177개(57,906,634 바이트 · `upsert:false`) → `release.sql`(INSERT … SELECT @1 · @1 sha 같을 때만 + dev UPDATE).
- 도구 · 기록: `scripts/play/edition/isl12-e2/` — release.sql sha256 `c56ea4cbd6a11f1410f0e1d9943ffc51a8ddea554e1a12713640d9f0a99be0ae` · release.rollback.sql `1ab3b60b96a97adb00655c3b2ece8aec74feacc67b639a242acdb0140f65f264` · 새 manifest sha `e0df7d6398276917e1749ccde46d991d55717c98b3676f2535bc16c088222d7a` · **계획 sha `b2f9eabb793fd0fc52528c9e441d3a1d82d7cdcc1a48a36c6e5725416dc56976`**.
- 되돌리기: `release.rollback.sql`(dev 행을 @1 로 · 고치기만). @2 행은 불변 행이라 남는다(지우기는 따로 승인). Storage 새 객체는 남겨도 무해. 앱은 판 칸이 없으면 옛 판 그대로 보인다.
- 결과(2026-12-28 20:05 적용): Storage 새 객체 **177개 올림**(있던 것 0 · 실패 0) → `apply-approved-sql.mjs` sha `c56ea4cb…0ae` 같음 → `story-island-release@2` 행 넣음(manifest sha `e0df7d63…2d7a` · 판 `isl12-e2` · 그림 30권 177쪽 · 물음 15 · 소리 경로 4,343) · dev 행 @1 → @2. 확인 SELECT: default 는 `colors-race-01-release@1` 그대로 · @2 에서 판 칸을 뺀 본문 = @1 본문(revision 빼고 같음). 개발 아이 기록(코스 시작 6 · 진행 24 · 활동 영수증 24 · 퀴즈 영수증 4)이 가리키는 코스 · 유닛 모두 @2 에 있다(빠짐 0). 지운 것 0.

## 28. 운영 · 미실행 · 승인 대기 — Play 운영 올리기 SQL (60차 · 2026-12-28 · 운영 프로젝트 · 개발 아님)

- 계획 한 장: [PLAY_PROD_ROLLOUT](./PLAY_PROD_ROLLOUT.md). 이 절의 SQL 은 **아무것도 실행하지 않았다**. 승인 전 적용 금지.
- 파일 정본: `docs/vocaflow-2.0/play-approval/prod-r60/`. sha256 은 파일 바이트 그대로(LF).

### P1 버킷 셋 — `p1-buckets.sql`

- sha256 `b876ce5b07028c1d8adad55180cc22b5d9824c1aace4bc1c8b83aa2145d7f32e`

```sql
-- docs/vocaflow-2.0/play-approval/prod-r60/p1-buckets.sql
-- 운영 · 미실행 · 승인 대기. 대상: 운영 프로젝트(개발 jajenrevcbmrpaliomxv 아님).
-- Play 버킷 셋을 개발과 같은 설정으로 만든다. 이미 있으면 건드리지 않는다.
-- 앞 검사: select id, public, file_size_limit, allowed_mime_types from storage.buckets where id in ('play-book-audio','play-story-anim','book-reader-assets');
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('play-book-audio', 'play-book-audio', true, 10485760, array['audio/mpeg','audio/mp4','audio/ogg','audio/webm','audio/wav']),
  ('play-story-anim', 'play-story-anim', true, 10485760, array['video/mp4']),
  ('book-reader-assets', 'book-reader-assets', true, 5000000, array['image/webp','image/jpeg','image/png','image/gif'])
on conflict (id) do nothing;
```

### P2 운영 default 판 옮기기 — `p2-release-default.sql`

- sha256 `dd21152903a48e53b1953579a37d34e27a9380c1c39f7f0d75db96d3089178de`

```sql
-- docs/vocaflow-2.0/play-approval/prod-r60/p2-release-default.sql
-- 운영 · 미실행 · 승인 대기. 운영 default 채널을 story-island-release@2(판 isl12-e2)로 옮긴다.
-- 조건: 지금 default 가 colors-race-01-release@1 이고, @2 행이 같은 manifest sha 로 이미 들어 있을 때만. 아니면 0행.
update public.play_bundle_releases r
   set bundle_id = 'story-island-release', bundle_revision = '2'
 where r.channel = 'default'
   and r.bundle_id = 'colors-race-01-release' and r.bundle_revision = '1'
   and exists (select 1 from public.play_content_bundles b
                where b.id = 'story-island-release' and b.revision = '2'
                  and b.manifest_sha256 = 'e0df7d6398276917e1749ccde46d991d55717c98b3676f2535bc16c088222d7a');
```

### P2 되돌리기 — `p2-release-default.rollback.sql`

- sha256 `27e3bd8e5c29ccf7152cebed9e7ce568367985a4424d9f8bf7ea7b7b9e49d587`

```sql
-- docs/vocaflow-2.0/play-approval/prod-r60/p2-release-default.rollback.sql
-- 운영 · 미실행 · 승인 대기. p2 되돌리기 — default 를 colors-race-01-release@1 로. 고치기만 · 지우기 0.
update public.play_bundle_releases
   set bundle_id = 'colors-race-01-release', bundle_revision = '1'
 where channel = 'default' and bundle_id = 'story-island-release' and bundle_revision = '2';
```

### P3 Play 경계 REVOKE(막힘) — `p3-revoke.sql`

- sha256 `38f0e43cdc3639773df122283feba57de93bab8a99283287982f64b18c436d0c`

```sql
-- docs/vocaflow-2.0/play-approval/prod-r60/p3-revoke.sql
-- 운영 · 미실행 · 승인 대기 · 막힘: 앱이 아래 네 표 쓰기를 RPC 로 옮긴 뒤에만(M7 13).
-- authenticated 의 직접 쓰기 · 기타 권한을 거둔다. 읽기(SELECT)와 RLS 정책은 그대로.
revoke insert, update, delete on public.kids_course_progress from authenticated;
revoke insert, update on public.kids_play_hub_state from authenticated;
revoke insert, update, delete on public.play_guide_moments from authenticated;
revoke insert on public.play_output_confirmations from authenticated;
revoke references, trigger on public.kids_child_profiles, public.kids_course_progress, public.kids_play_hub_state,
  public.play_book_reads, public.play_guide_moments, public.play_output_confirmations, public.play_unit_checks from authenticated;
```

### P3 되돌리기 — `p3-revoke.rollback.sql`

- sha256 `782d022ae0f3a59a1aa94c1299c34c44996d8b196ac7c1453d50513fdc15fffc`

```sql
-- docs/vocaflow-2.0/play-approval/prod-r60/p3-revoke.rollback.sql
-- 운영 · 미실행 · 승인 대기. p3 되돌리기 — 거둔 권한을 그대로 돌려준다.
grant insert, update, delete on public.kids_course_progress to authenticated;
grant insert, update on public.kids_play_hub_state to authenticated;
grant insert, update, delete on public.play_guide_moments to authenticated;
grant insert on public.play_output_confirmations to authenticated;
grant references, trigger on public.kids_child_profiles, public.kids_course_progress, public.kids_play_hub_state,
  public.play_book_reads, public.play_guide_moments, public.play_output_confirmations, public.play_unit_checks to authenticated;
```

## 29. 62차 브라우저 걷기 — 새 검사 아이 검사62-섬1 을 섬 1 레벨 끝 앞까지 당기기 (62차 5 · 2026-12-29 · 상시 승인 · 넣기 · 고치기만 · 지우기 0)

- 대상: 개발 프로젝트 · 보호자 검사 계정의 새 아이 `검사62-섬1`(b6d30f39-977e-40b2-a179-cd67a69ceb94, 걷기 화면의 「프로필 만들기」로 만든 1행) 한 아이만. 다른 아이 · 다른 표는 건드리지 않는다.
- 파일: `docs/vocaflow-2.0/play-approval/r62-walk/advance-<T>.sql` — 섬 1 코스 ordinal T 앞까지(레벨 마지막 코스 하나는 브라우저로 걷는다). 각 파일은 ① 오늘(KST) 마친 코스 행의 completed_at 을 2026-01-01+ordinal 일로 옮기고(하루 한 번 완료 제약) ② 없는 코스 완료 행 ③ 없는 단원 확인 통과 행(발행 꾸러미 정답 5/5)을 넣는다. 승급 평가 기록은 넣지 않는다(브라우저로 푼다).
- sha256: advance-29 `33bcdac83014c590068f33aef4c04ffdc389f724a2fd3cd906db2a851e1bb06f` · advance-59 `de94759bb2cb4089ad11d91fc450b56ce508d2ec1e9f62dbbef3e79c1d7e014b` · advance-89 `84e2cad529e87ded10c23d99e3ccd3b429a801c3eb3e04203c4a84a04276c89a` · advance-119 `fe823777facca6c150e92586f139815357afd1137cd73ad1466076de3d55f5f6` · advance-149 `44c751def2bf5f2864455542dc52e4f98311a365e62277bfdf1b1051e7887ca9` · advance-154 `5091dee2e4c960006378ec341989f837b42315596e4a29fc53d110f38bdb66b6`
- 되돌리기: 이 아이의 행만 지우면 된다(`child_id = 'b6d30f39-…'` 의 kids_curriculum_progress · kids_curriculum_quiz_receipts · play_assessment_receipts). 지우기라 따로 명시 승인 전에는 하지 않는다 — 검사 전용 새 아이라 남겨 두어도 다른 아이에 영향이 없다.
- 덧붙임(같은 날): 첫 아이의 단원 확인 화면에서 걷기 도구가 정답을 못 맞혀(시도 11회 · 도움 기록) 그 아이는 레벨 1 단원 확인에서 멈췄다. 승급 · 레벨 마침 · 섬 마침을 보려고 두 번째 새 아이 `검사62-섬1b`(d37ac2b3-4ced-43de-8a26-19b4d716c05a)를 같은 방법으로 만들고, 레벨 끝(코스 30 · 60 · 90 · 120 · 155 와 그 유닛 단원 확인 통과)까지 넣는다. 승급 평가는 브라우저로 푼다. 파일 `advance-b30/b60/b90/b120/b155.sql` · sha256 `ab08fd6f94ebc9fe5df077ea540db3836ac8e3385b2b0c9570d53641ad981474` · `77d766866b0941fc73d1ad24f2b516d8791f39e347ee232497f7d633bd96e462` · `9cdc25cd89dee00ca29ee8fa778f800b6cf8dbacd7a3afa3b6be6f190957aa42` · `7b75a5df52c5fa815f847096a2117706c21a3d4f5f7a0baa1422b5919b1d4636` · `d296bff022511b04aa05eff2f907ff8dbb2b8e6b6ea00dc2601e46f78a7854e8`. 되돌리기는 위와 같다(이 아이 행만 · 지우기라 별도 승인).

## 30. 63차 3 — 주인공 · 말벗 움직임 그림 묶음을 개발 Storage 에 올리기 (2026-12-29 · 상시 승인 · 넣기만 · 지우기 0)

- 버킷: `book-reader-assets`(공개 · 이미 있음 · webp 허용 · 한 파일 5 MB 한도 — play-story-anim 은 mp4 만 받아 바꿈) · 앞머리 `play-motion/v1/` · 대상 3 갈래 `anime/hero/`(주인공 자세 판 12 — 열 벌 + 새 ari-2 · ari-3) · `anime/still/`(멈춘 자세 192 — 12 벌 × 16) · `anime/friend/`(말벗 판 58 — 29 × 두 모습).
- 개수 262 · 크기 31,620,908 바이트(약 30.2 MB) · 목록 `apps/web/src/lib/play-world/motion/motion-bundle.json` sha256 `2ed9161ca2eb303b08d7eef5e71d5372d4bf0f8e136ba096ae746cefabf47374`.
- 앱은 PLAY_FRIENDS === '1' 일 때만 이 주소로 읽는다(꺼지면 지금 그대로 public 그림). 새 ari-2 · ari-3 판은 저장소에 넣지 않는다(Storage 만).
- 되돌리기: 같은 이름으로 다시 올리면 덮인다(upsert). 지우기는 따로 명시 승인 전에는 하지 않는다.
- 결과(같은 날): 262 / 262 올림 · 실패 0 · 31,620,908 바이트. 첫 시도(play-story-anim)는 mime 거부로 0 건이 올라 남은 것이 없다.

## 31. 63차 8 브라우저 걷기 — 29의 검사62-섬1b 를 레벨 4 끝 · 섬 1 끝까지 당기기 (2026-12-29 · 상시 승인 · 넣기 · 고치기만 · 지우기 0)

- 대상: 29와 같은 검사 아이 `검사62-섬1b`(d37ac2b3-4ced-43de-8a26-19b4d716c05a) 한 아이만. 적용 전 상태: 코스 완료 90행 · 승급 L1(1차 1/5 · 2차 5/5) · L2 · L3 통과.
- 파일(29에서 sha256 기록 · 바뀜 없음): `play-approval/r62-walk/advance-b120.sql` `7b75a5df52c5fa815f847096a2117706c21a3d4f5f7a0baa1422b5919b1d4636` → 레벨 4 승급은 브라우저로 → `advance-b155.sql` `d296bff022511b04aa05eff2f907ff8dbb2b8e6b6ea00dc2601e46f78a7854e8` → 섬 마침은 브라우저로.
- 되돌리기: 29와 같다(이 아이 행만 · 지우기라 별도 승인).
- 결과(같은 날): 적용은 두 파일 가운데 아직 없는 행만(파일의 `where not exists` 와 같은 결과) — b120 뒤 코스 완료 120행 · 단원 확인 +6, b155 뒤 155행 · 단원 확인 +7. 브라우저로 푼 것: 레벨 4 승급 5/5 · 레벨 5 승급 1차 2/5(걷기 도구 잘못) · 2차 5/5. 끔 걷기에서 검사62-섬1 이 브라우저로 단원 확인과 레벨 1 승급(5/5)을 남겼다. 지우기 0.

## 32. 64차 — 책 완독 별 얼리기(검수 03 · 2026-12-29 · 상시 승인 · 함수 바꾸기만 · 지우기 0 · DROP 0)

- 대상: 개발 프로젝트 함수 3 — 새 helper `public.play_book_stars(uuid,uuid)`(완독 시각 < 2026-12-29T00:00:00+09:00 만 센다 · 그 전 규칙 그대로) · `kids_rewards_write`(md5 ed6cc7bf…) · `play_rewards_write`(md5 a9eb675b…)의 구매 분기 옛 책 별 집계식 한 줄을 helper 호출로(동적 replace · 한 번만 맞을 때만 · 아니면 예외로 전체 되돌림).
- 영향: 그 시각부터의 완독은 별 0. 기록 행은 그대로(보고용). 적용 전 확인: 그 시각 뒤 완독 2행 = 검사 아이 b6d30f39-… 한 아이 · 산 물건 0 → 잔액이 쓴 별보다 작아지는 아이 0.
- 파일: `scripts/db/r64-book-stars-freeze/up.sql` sha256 `ad3dba88f1def03edd96d6874b8e907f25a650cada50d584aee532ebf6734aca` · 되돌리기 `down.sql` sha256 `ba9981c134f29edc71ae759c0d414bb21c74d6366b1757c0b6c53b5f53bd211e`(helper 호출 → 옛 집계식 · helper 는 남김).
- 결과(같은 날): apply_migration `r64_book_stars_freeze`(up.sql 본문 · BEGIN/COMMIT 빼고) 성공. 뒤 md5(prosrc): kids_rewards_write `1829f1e8188619e70e0c1af4fd1103fe` · play_rewards_write `75b9981695ddbbf85e209677524f822d` · play_book_stars `0527593cb93b1bd62bf9544c27b169e4`. 두 함수 모두 helper 호출 1 · 옛 집계식 0. 지우기 0.

## 64차 4A — 섬 여는 영상 · 효과 · 주인공 둘째 자세 판 · 큰 피규어 돌려 보기를 개발 Storage 에 올리기 (2026-12-29 · 상시 승인 · 넣기만 · 지우기 0 · 버킷 설정 바꿈 없음)

- 버킷 `play-story-anim`(공개 · mp4 · 10 MB) 앞머리 `island-open/v1/` — 섬 여는 영상 6(`isl1~6.mp4`, 8초 · 주인공 없음).
- 버킷 `book-reader-assets`(공개 · webp/jpeg · 5 MB) 앞머리 `play-motion/v1/` — `island-open/isl1~6.jpg`(영상 첫 정지 그림 6) · `fx/<이름>.webp`(효과 판 12) · `anime/hero2/<벌>.webp`(둘째 자세 판 12) · `goods/pip-scene-spin.webp` · `goods/tug-scene-spin.webp`(큰 피규어 여덟 장 이은 판 2 — 앞의 48 굿즈 그림은 D2 가 이미 public 에 넣어 다시 올리지 않음).
- 개수 38 · 크기 37,429,292 바이트(약 35.7 MB) · 목록 `apps/web/src/lib/play-world/motion/media-r64.json` sha256 `b9ac0ebe7dadfdc8854197e5474340c6685fab0490989820819e0d61929ef6e2` · 실행 `scripts/play/r64-media.mjs plan|upload`.
- 앱은 PLAY_FRIENDS === '1' 일 때만 읽는다. 되돌리기: 같은 이름으로 다시 올리면 덮인다(upsert). 지우기는 따로 명시 승인 전에는 하지 않는다.
- 결과(같은 날): 38 / 38 올림 · 실패 0 · 37,429,292 바이트. 지우기 0.

## 64차 4B — 선실 · 항구 가게 배경과 소품, Ren 말벗 판을 개발 Storage 에 올리기 (2026-12-29 · 상시 승인 · 넣기만 · 지우기 0 · 버킷 설정 바꿈 없음)

- 버킷 `book-reader-assets`(공개 · webp · 5 MB) 앞머리 `play-motion/v1/` — `goods-room/flat-cabin1~3.webp` · `goods-room/flat-harbor-shop.webp`(배경 4) · `goods-room/items/<이름>.webp`(소품 51 — deco 18 · item 6 · prop 27, 원본 `art-src/game/anime-world/items` 이 public 에 없어 올린다) · `anime/friend/ren-a.webp` · `ren-b.webp`(63차 30 에서 빠진 Ren 판 2 — public 의 것 그대로).
- 개수 57 · 크기 11,335,432 바이트(약 10.8 MB) · 목록 `apps/web/src/lib/play-world/friends/goods-art.json` sha256 `a18ddb8ddcfb23132c2a8b00aeaee1be9706aa1f7ad27b26e7dfd95a3d8f631b` · `motion-bundle.json`(Ren 두 줄 더함) sha256 `81d5a6742554209eeb0a968e6a182d2f5b2d79ae2504bc6bba79bdf6c2f2a151` · 실행 `scripts/play/r64-goods-art.mjs plan|upload`.
- 낱말 그림 503 · 친구 눈 감은 60 · 섬 4~6 이야기 쪽 595 는 D1 · D3 가 이미 public 에 넣어 올리지 않는다(그 자리 그대로 읽음).
- 앱은 PLAY_FRIENDS === '1' 일 때만 읽는다. 되돌리기: 같은 이름으로 다시 올리면 덮인다(upsert). 지우기는 따로 명시 승인 전에는 하지 않는다.
- 결과(같은 날): 57 / 57 올림 · 실패 0 · 11,335,432 바이트. 지우기 0.

## 64차 5 브라우저 걷기 — 새 검사 아이 검사64-섬1 을 섬 1 마지막 코스 앞까지 당기기 (2026-12-29 · 상시 승인 · 넣기 · 고치기만 · 지우기 0)

- 대상: 보호자 검사 계정의 새 아이 `검사64-섬1`(36b833d3-14f9-46b6-a503-857c9d6bf34a, 걷기 화면의 「프로필 만들기」로 만든 1행) 한 아이만. 다른 아이 · 다른 표는 건드리지 않는다.
- 파일: `docs/vocaflow-2.0/play-approval/r64-walk/advance-154-promo.sql` sha256 `435306984e7a40937823a173ba140c96439b8146ebd90c2681b0291639a193d9` — 62차 `advance-154.sql`(대장 29)의 아이 id 만 바꾼 것 ① 오늘(KST) 마친 코스 행 completed_at 을 2026-01-01+ordinal 일로 옮김 ② 섬 1 코스 ordinal 0..153 가운데 없는 행 ③ 없는 단원 확인 통과 행(5/5) + ④ 레벨 1~4 승급 통과 행(`play_assessment_receipts` · 5/5 · 검사62-섬1b 가 브라우저로 낸 답과 같음) 가운데 없는 것. 레벨 5 승급 · 섬 마침 · 섬 2 첫 코스는 브라우저로 걷는다.
- 왜: 개발 서버가 다른 작업의 HMR 로 한 화면 컴파일에 수 분씩 걸려 154 코스 · 승급 4 를 브라우저로 걷기 어렵다.
- 되돌리기: 이 아이의 행만 지우면 된다(`child_id = '36b833d3-…'` 의 kids_curriculum_progress · kids_curriculum_quiz_receipts · play_assessment_receipts). 지우기라 따로 명시 승인 전에는 하지 않는다.
- 결과(같은 날): `scripts/db/apply-approved-sql.mjs`(sha 대조 · 관리 API)로 적용. 뒤 이 아이 코스 완료 154행 · 단원 확인 30행 · 승급 통과 4행(레벨 1~4). 지우기 0. 섬 1 첫 코스(ordinal 0)는 그 전에 브라우저로 열었으나 개발 서버가 코스 화면을 6분 넘게 띄우지 못해 걷지 못했다.
- 덧붙임(같은 날 · 같은 아이 · 고치기만): 브라우저로 마지막 코스(ordinal 154)를 마친 뒤 하루 한 번 제약으로 단원 확인 · 레벨 5 승급을 이어 걷지 못해, 오늘 마친 행의 날짜만 옮긴다 — `play-approval/r64-walk/shift-today.sql` sha256 `0c6014442914a00703145829cb2f2444c87fd4abf2c324efa10997061a77f868`(위 파일의 ① 과 같은 한 문장). 되돌리기: 그 행의 completed_at 을 오늘로 되돌리면 된다(지우기 없음).
- 결과(같은 날): shift-today 적용 · 1행 날짜 옮김 · 지우기 0.

## 말벗 움직임 그림 — 2026-12-29 · 했다

사용자 대화 「DB,스토리지, PUSH ,, main 통합」과 후속 「잠금해제」 범위. 그림 660개를 `book-reader-assets/play-motion/friends-motion/20261229-v1/`, 검수 MP4 60개를 `play-story-anim/play-motion/friends-motion/20261229-v1/`에 새로 올렸다. 총 720개·185,104,894바이트, 공개 GET SHA-256 720/720 일치. 기존 객체 덮어쓰기·삭제·버킷 정책 변경 없음. 별도 DB 표/행 변경 불필요: 코드 자산 목록으로 연결하며 Storage 객체 메타데이터만 Storage API가 기록했다. 상세 `PLAY_FRIENDS_MOTION_ASSETS.md`, 파일별 경로/해시/좌표/잔여 차이는 `apps/web/src/lib/play-world/motion/friends-motion-bundle.json`. 그림 품질 미승인 상태를 보존하고 기존 운영 그림·스위치는 바꾸지 않았다.

## 섬 마침·항해 영상과 대표 그림을 개발 Storage에 올림 (2026-12-29)

- 새 파일만 올렸다. 공개 버킷 play-story-anim의 island-close/v1/isl{1…6}.mp4 6편과 island-sail/v1/sail{1…5}.mp4 5편은 74,204,017바이트다.
- book-reader-assets의 play-motion/v1/island-close/isl{1…6}.jpg와 play-motion/v1/island-sail/sail{1…5}.jpg는 첫 정지 그림 11장, 4,373,945바이트다.
- 공개 주소에서 22개를 읽어 원본과 SHA-256 및 형식을 대조했다. 작업 폴더 _sail29/islands.json 목록 SHA-256은 087237c49789e4d02f9877f515dcaecd8aae203c47bac64ffa1eab28e874164e다.
- 앱은 말벗 장면에서만 읽는다. 복구할 때는 장면 연결을 되돌린다. SQL 쓰기, 버킷 변경, 덮어쓰기, 삭제는 없었다.

### Codex 움직임 · 개발 Storage 5개 업로드 완료

새 경로에 썼고 다시 받아 SHA-256을 확인했다. DB 행 변경은 없다.

- `video/play-motion/codex-motion/f80002971b9ee7c1/anime-first-pick.mp4`
- `video/play-motion/codex-motion/f99c597bafb35862/anime-friend.mp4`
- `video/play-motion/codex-motion/f61d42f28ce562ac/anime-grow.mp4`
- `video/play-motion/codex-motion/b228d28fbd4fdeaa/grow-friend.mp4`
- `video/play-motion/codex-motion/3a25b71fe30c9547/hero1-grow.mp4`

### Codex 움직임 · 개발 Storage 1개 업로드 완료

새 경로에 썼고 다시 받아 SHA-256을 확인했다. DB 행 변경은 없다.

- `video/play-motion/codex-motion/cebebb054355ddbd/story-isl1-close.mp4`

### Codex 움직임 · 개발 Storage 59개 업로드 완료

새 경로에 썼고 다시 받아 SHA-256을 확인했다. DB 행 변경은 없다.

- `book-reader-assets/play-motion/codex-motion/795dd797afee9951/bim-a.webp`
- `book-reader-assets/play-motion/codex-motion/05e51bc833ff703b/bim-b.webp`
- `book-reader-assets/play-motion/codex-motion/80210a0356aa1f73/bix-a.webp`
- `book-reader-assets/play-motion/codex-motion/07e39899932f6ffa/bix-b.webp`
- `book-reader-assets/play-motion/codex-motion/993d9768782463d1/dov-a.webp`
- `book-reader-assets/play-motion/codex-motion/b133208138a6c40e/dov-b.webp`
- `book-reader-assets/play-motion/codex-motion/164d58243d6f1208/fen-a.webp`
- `book-reader-assets/play-motion/codex-motion/d0f899337e7bcce4/fen-b.webp`
- `book-reader-assets/play-motion/codex-motion/da1b7155a7160467/fub-a.webp`
- `book-reader-assets/play-motion/codex-motion/7832f2f9a2b61e68/fub-b.webp`
- `book-reader-assets/play-motion/codex-motion/7819930b7fb14f45/gav-a.webp`
- `book-reader-assets/play-motion/codex-motion/f099f14b3a9dc8ad/gub-a.webp`
- `book-reader-assets/play-motion/codex-motion/6241ef3a4c1f6e11/gub-b.webp`
- `book-reader-assets/play-motion/codex-motion/5c0bbfc677c5ea10/gus-keeper.webp`
- `book-reader-assets/play-motion/codex-motion/b6b3dfb0f581423d/hev-a.webp`
- `book-reader-assets/play-motion/codex-motion/0db8fcef3731bfbf/hev-b.webp`
- `book-reader-assets/play-motion/codex-motion/2a822b90c43f1c26/hum-keeper.webp`
- `book-reader-assets/play-motion/codex-motion/18f6c23be5ceccf2/jot-a.webp`
- `book-reader-assets/play-motion/codex-motion/7a2ab33698b27c48/jot-b.webp`
- `book-reader-assets/play-motion/codex-motion/ed6119227fa8f0ae/kol-a.webp`
- `book-reader-assets/play-motion/codex-motion/c42be80ff763085e/kol-b.webp`
- `book-reader-assets/play-motion/codex-motion/f902316bdde5aaee/lod-a.webp`
- `book-reader-assets/play-motion/codex-motion/2d13aaed54928a5d/lod-b.webp`
- `book-reader-assets/play-motion/codex-motion/60becdc4c79d0d0c/lok-keeper.webp`
- `book-reader-assets/play-motion/codex-motion/026b7350d86eedbb/lum-a.webp`
- `book-reader-assets/play-motion/codex-motion/2b6e01c546a80eb1/mip-a.webp`
- `book-reader-assets/play-motion/codex-motion/8db5f51a3afc86fb/mip-b.webp`
- `book-reader-assets/play-motion/codex-motion/d8422609db97fdc2/mox-a.webp`
- `book-reader-assets/play-motion/codex-motion/2738dbfb500bddc7/mox-b.webp`
- `book-reader-assets/play-motion/codex-motion/d1ce01a722a6af8d/mub-a.webp`
- `book-reader-assets/play-motion/codex-motion/28f7ac8a12e6fe30/mub-b.webp`
- `book-reader-assets/play-motion/codex-motion/f25564501950a9f7/nok-a.webp`
- `book-reader-assets/play-motion/codex-motion/b1f7606fb90f1c21/nok-b.webp`
- `book-reader-assets/play-motion/codex-motion/7d3697c598fd7d34/pem-keeper.webp`
- `book-reader-assets/play-motion/codex-motion/246ea22bd0401fb1/pip-a.webp`
- `book-reader-assets/play-motion/codex-motion/df1b7de7c52b8b73/pip-b.webp`
- `book-reader-assets/play-motion/codex-motion/54f4f245d627c212/ren-a.webp`
- `book-reader-assets/play-motion/codex-motion/9d0deb9bea892593/rok-a.webp`
- `book-reader-assets/play-motion/codex-motion/47c96e415c2e6831/rok-b.webp`
- `book-reader-assets/play-motion/codex-motion/7f6734183526ac3c/rup-a.webp`
- `book-reader-assets/play-motion/codex-motion/a4127cc4f5c9378d/rup-b.webp`
- `book-reader-assets/play-motion/codex-motion/4e6327749223ecd1/tam-keeper.webp`
- `book-reader-assets/play-motion/codex-motion/317de573a589b891/tav-a.webp`
- `book-reader-assets/play-motion/codex-motion/2e32cfb2e471492a/tav-b.webp`
- `book-reader-assets/play-motion/codex-motion/ca0142df25d5e68d/teb-a.webp`
- `book-reader-assets/play-motion/codex-motion/31442e8eac107256/teb-b.webp`
- `book-reader-assets/play-motion/codex-motion/18499068156df409/tob-a.webp`
- `book-reader-assets/play-motion/codex-motion/2f3ebdade59d0c6f/tug-a.webp`
- `book-reader-assets/play-motion/codex-motion/f283f308279f2d9c/tug-b.webp`
- `book-reader-assets/play-motion/codex-motion/afa7e3bb8041a940/vox-a.webp`
- `book-reader-assets/play-motion/codex-motion/0986c9fe5d5a6778/vun-a.webp`
- `book-reader-assets/play-motion/codex-motion/1bf799145c090cc9/vun-b.webp`
- `book-reader-assets/play-motion/codex-motion/d212d46616631e06/wem-a.webp`
- `book-reader-assets/play-motion/codex-motion/dccedbaca1135327/wen-keeper.webp`
- `book-reader-assets/play-motion/codex-motion/177bd888a9210fd7/wim-a.webp`
- `book-reader-assets/play-motion/codex-motion/982773310819e060/zig-a.webp`
- `book-reader-assets/play-motion/codex-motion/acad1cd0da027687/zig-b.webp`
- `book-reader-assets/play-motion/codex-motion/a7c7ae66d065ed5e/zin-keeper.webp`
- `book-reader-assets/play-motion/codex-motion/884963c918ecbd54/zun-a.webp`

### Codex 움직임 · 개발 Storage 1개 업로드 완료

새 경로에 썼고 다시 받아 SHA-256을 확인했다. DB 행 변경은 없다.

- `video/play-motion/codex-motion/4045e346fdb0b712/anime-words.mp4`

### Codex 움직임 · 개발 Storage 1개 업로드 완료

새 경로에 썼고 다시 받아 SHA-256을 확인했다. DB 행 변경은 없다.

- `video/play-motion/codex-motion/d5f73e83b1fd67e7/hero-moves.mp4`

### Codex 움직임 · 개발 Storage 2개 업로드 완료

새 경로에 썼고 다시 받아 SHA-256을 확인했다. DB 행 변경은 없다.

- `video/play-motion/codex-motion/bcd4333af5b9b378/friend-two-ways.mp4`
- `video/play-motion/codex-motion/82f70e5ee485d3eb/friends-isl1.mp4`

### Codex 움직임 · 개발 Storage 1개 업로드 완료

새 경로에 썼고 다시 받아 SHA-256을 확인했다. DB 행 변경은 없다.

- `book-reader-assets/play-motion/codex-motion/50b70fa3110cb885/zun-b.webp`

### Codex 움직임 · 개발 Storage 54개 업로드 완료

새 경로에 썼고 다시 받아 SHA-256을 확인했다. DB 행 변경은 없다.

- `video/play-motion/codex-motion/e44cec04a66a6931/story/isl1-l1.mp4`
- `video/play-motion/codex-motion/fab3e4f19b82e0c4/story/isl1-l3.mp4`
- `video/play-motion/codex-motion/0674b17fe9bf8628/story/isl1-l4.mp4`
- `video/play-motion/codex-motion/ee5721e5893edcf3/story/isl1-close.mp4`
- `video/play-motion/codex-motion/57062309641b0cdc/story/isl2-l1.mp4`
- `video/play-motion/codex-motion/9f57195892171e12/story/isl2-l2.mp4`
- `video/play-motion/codex-motion/89b807a9f082c07c/story/isl2-l3.mp4`
- `video/play-motion/codex-motion/2f2b150b0141b924/story/isl2-l4.mp4`
- `video/play-motion/codex-motion/1d621883052b1e2e/story/isl2-l5.mp4`
- `video/play-motion/codex-motion/f722ef8ca28379e9/story/isl3-l1.mp4`
- `video/play-motion/codex-motion/78e7021f6b3f64b2/story/isl3-l3.mp4`
- `video/play-motion/codex-motion/a69fd5a60201d3a9/story/isl3-l4.mp4`
- `video/play-motion/codex-motion/9bf7078f9a36d903/story/isl3-l5.mp4`
- `video/play-motion/codex-motion/829df6998b119e83/story/isl4-l1.mp4`
- `video/play-motion/codex-motion/e1364c6120170b3b/story/isl4-l2.mp4`
- `video/play-motion/codex-motion/9629f2df265f0b80/story/isl4-l4.mp4`
- `video/play-motion/codex-motion/d420cbd3d96b7587/story/isl4-l5.mp4`
- `book-reader-assets/play-motion/codex-motion/af1e9a44a57c62d5/tob-b.webp`
- `video/play-motion/codex-motion/f4033eabab11e916/story/isl5-l1.mp4`
- `video/play-motion/codex-motion/e8fb4bafe85a81e9/story/isl5-l2.mp4`
- `video/play-motion/codex-motion/eefffa141a5936f1/story/isl5-l3.mp4`
- `video/play-motion/codex-motion/def5d27f8a212e12/story/isl5-l4.mp4`
- `video/play-motion/codex-motion/acc853d24b5b6969/story/isl6-l5.mp4`
- `book-reader-assets/play-motion/codex-motion/30c20fd96ded1f7c/wem-b.webp`
- `video/play-motion/codex-motion/8a18c08ae66c3af8/story/isl1-open.mp4`
- `video/play-motion/codex-motion/73e222552cb9ce42/story/isl1-open-ari3.mp4`
- `video/play-motion/codex-motion/7302e852e4dead0a/story/isl1-l2.mp4`
- `video/play-motion/codex-motion/6fe49a76b371a131/story/isl1-l5.mp4`
- `video/play-motion/codex-motion/9ab8b2c3617f42c4/story/isl2-open.mp4`
- `video/play-motion/codex-motion/a24a65afe86056f1/story/isl2-open-ari3.mp4`
- `video/play-motion/codex-motion/cb71e10e3a45a8a4/story/isl2-close.mp4`
- `video/play-motion/codex-motion/2c186a2e9eb60e77/story/isl3-open.mp4`
- `video/play-motion/codex-motion/505346e7f94039cd/story/isl3-open-ari3.mp4`
- `video/play-motion/codex-motion/5a27d23977529086/story/isl3-l2.mp4`
- `video/play-motion/codex-motion/2e4ddde10095d10c/story/isl3-close.mp4`
- `video/play-motion/codex-motion/93cb946e763d0f4f/story/isl4-open.mp4`
- `video/play-motion/codex-motion/796684254ca81aab/story/isl4-open-ari3.mp4`
- `video/play-motion/codex-motion/d1945a3b3ddce4e4/story/isl4-l3.mp4`
- `video/play-motion/codex-motion/1afdd464cb1f519d/story/isl4-close.mp4`
- `video/play-motion/codex-motion/7e4af3e4a85a56cc/story/isl5-l5.mp4`
- `video/play-motion/codex-motion/dc04569fbc0c0baf/story/isl5-open.mp4`
- `video/play-motion/codex-motion/e1300898bb190551/story/isl5-open-ari3.mp4`
- `video/play-motion/codex-motion/621a88f96ac7c62d/story/isl5-close.mp4`
- `video/play-motion/codex-motion/ce6c632b9c958c82/story/isl6-l1.mp4`
- `video/play-motion/codex-motion/f6d7aaee22f97ab1/story/isl6-l2.mp4`
- `video/play-motion/codex-motion/183503466a009dd9/story/isl6-l3.mp4`
- `video/play-motion/codex-motion/af973a0c3e4ff689/story/isl6-l4.mp4`
- `video/play-motion/codex-motion/29bb97b12e3011ba/story/isl6-l5.mp4`
- `video/play-motion/codex-motion/e5fdb8c2d5ec27a0/home-life-isl1.mp4`
- `video/play-motion/codex-motion/031dda6e3796a4e0/goods-moves.mp4`
- `video/play-motion/codex-motion/d80bcf5e07028638/story/isl6-open.mp4`
- `video/play-motion/codex-motion/03af628054fda006/story/isl6-open-ari3.mp4`
- `video/play-motion/codex-motion/601779b19e24c72e/story/isl6-close.mp4`
- `video/play-motion/codex-motion/e1cc52fbcca8c59a/book-open-done.mp4`

최종 검수 대상은 영상 61편과 WebP 62개다. 섬 6 다섯째 만남은 `29bb97b12e3011ba/story/isl6-l5.mp4`를 쓴다. 앞서 올린 `acc853d24b5b6969/story/isl6-l5.mp4`는 비교용 이전 판이다. 검수 영상은 무음이다.

### Codex 그림 · 등대지기/Hum 및 섬 2·3 굿즈 개발 Storage 납품

했다: 등대지기 6명×5자세 및 Hum 4단계(새 그림 33장+기존 잠 원본 복사 1장), 섬 2·3 굿즈 각 30품목과 피규어 각 40방향을 제작·직접 검수하고 개발 Storage에 올렸다. 결과는 저장소 밖 play-codex-out/keepers-motion·goods-isl2·goods-isl3에 보존했다.

개발 book-reader-assets의 최종 선택 이미지 300개(48+126+126)를 공개 GET으로 다시 받아 SHA-256·바이트 일치를 확인했다. 아래 경로는 덮어쓰기 없는 내용 해시 경로다.

- 7개: book-reader-assets/play-motion/keepers-motion/tam/4b40abf1f6e1c9c22b2a065b45366d0e62dd156700f9359a9b70cf39e89fc945/
- 7개: book-reader-assets/play-motion/keepers-motion/gus/31e533a94b1211309f8a333366a826760e62528f1b944d1fe99c3a7247e88773/
- 7개: book-reader-assets/play-motion/keepers-motion/wen/b2f7eac6d79eef3bfe8d9af00686a19f06af45c8bee01b1af529219ab5bbd3b9/
- 7개: book-reader-assets/play-motion/keepers-motion/lok/a5fe2838012934e057b00fd1a240f94658b5aefcd3a1f87c3185f3cab55b2972/
- 7개: book-reader-assets/play-motion/keepers-motion/zin/e7f581b70b15a034dbfabb9110c6511835cabc46618363f5c7c77adcaa610ed6/
- 7개: book-reader-assets/play-motion/keepers-motion/pem/05edb207dbb4f97ac12339e9b88dcb4a2fb0fbe6c9e067a1b1531244995c9c25/
- 6개: book-reader-assets/play-motion/keepers-motion/hum/e44c217a0328fb2a27a6d5f03dab0e092b413a7e7fe3b2eda2973684d7c9cfa8/
- 섬 2 126개: book-reader-assets/play-motion/goods-isl2/6177bd8cc2a6193e519c7fafcf094a0ac7dd62ad3a25046a9da3c4935a2b100a/
- 섬 3 126개: book-reader-assets/play-motion/goods-isl3/d89a42d2551d236afa3cd197140ec457c4e8f88d1fbca53f08d8e6a5a26f7624/

각 README와 generation/size/validation/storage-uploads.json에 생성 원본·측정·잔여 차이·업로드 증거를 기록했다. atlas는 낱장 RGBA와 대조했다. 굿즈 manifest 12개는 버킷의 application/json 거부로 로컬에만 보존했다. Hum 보정 전 6객체도 삭제하지 않고 보존하며 최종 사용 목록에서 제외했다. 새로 쓴 객체는 누적 306개이고 최종 선택은 300개다.

품질 전체 통과가 아니다: 머리 ±3% 전량 확증, 무늬/장식 수·위치, 상품 회전의 물리적 일관성에 남은 차이가 있어 qualityApproved=false를 유지했다. 운영 스위치·발행 코스·DB 행은 바꾸지 않았다. b2와 추가 책 자세는 다른 실행의 제작을 보존했으며 이 세션의 산출물에 포함하지 않는다.

검증: 이미지 크기·alpha·파일 해시 및 검수판 직접 확인. 문서만 main에 기록하므로 앱 시험·tsc는 실행하지 않았다. 원격 push·PR·Actions는 최신 LOCAL_FAST 지시에 따라 하지 않았다.

묶음 끝 · 2026-12-29 20:20

## 움직임 M7 · 개발 Storage

4개를 올리고 다시 받아 SHA-256 일치를 확인했다.

- video/play-motion/codex-motion/51a48b79a0276c80/anime-first-pick.mp4
- video/play-motion/codex-motion/52ce5cbc05ab8270/friend-two-ways.mp4
- video/play-motion/codex-motion/be373188f4e98731/hero-moves.mp4
- video/play-motion/codex-motion/f5eb5e1ca75fa3cb/hero-twelve.mp4

## 움직임 M8 · 개발 Storage

4개를 올리고 다시 받아 SHA-256 일치를 확인했다.

- video/play-motion/codex-motion/9bcc9a62c47263a7/learn-day-isl1.mp4
- video/play-motion/codex-motion/673da27f4e5204f0/how-six.mp4
- video/play-motion/codex-motion/4d7f36075428209a/answers.mp4
- video/play-motion/codex-motion/6f02ec82781600df/word-scenes-isl1.mp4

## 움직임 M9ART · 개발 Storage

38개를 올리고 다시 받아 SHA-256 일치를 확인했다.

- book-reader-assets/play-motion/codex-motion/49431cc1deca810c/mip-b.webp
- book-reader-assets/play-motion/codex-motion/18568c90bdd9cea5/pip-b.webp
- book-reader-assets/play-motion/codex-motion/59942553c0e283a3/gav-b.webp
- book-reader-assets/play-motion/codex-motion/de07f8b8763ccd12/habit-bim.webp
- book-reader-assets/play-motion/codex-motion/abf6d5ad70532943/habit-bix.webp
- book-reader-assets/play-motion/codex-motion/c8e65b345af10a15/habit-dov.webp
- book-reader-assets/play-motion/codex-motion/f89ce66074249886/habit-fen.webp
- book-reader-assets/play-motion/codex-motion/e5516495bb771a53/habit-fub.webp
- book-reader-assets/play-motion/codex-motion/3dc03064e25da425/habit-gav.webp
- book-reader-assets/play-motion/codex-motion/1909a8484eaa9b98/habit-gub.webp
- book-reader-assets/play-motion/codex-motion/adce10b5045f793d/habit-hev.webp
- book-reader-assets/play-motion/codex-motion/8ccf90a8542b8a6a/habit-jot.webp
- book-reader-assets/play-motion/codex-motion/87e1442d4816a0e4/habit-kol.webp
- book-reader-assets/play-motion/codex-motion/5b8eb975147ce9ea/habit-lod.webp
- book-reader-assets/play-motion/codex-motion/07662dee3dbd685d/habit-lum.webp
- book-reader-assets/play-motion/codex-motion/6757e00d90c1ca06/habit-mip.webp
- book-reader-assets/play-motion/codex-motion/2309b483d51a9615/habit-mox.webp
- book-reader-assets/play-motion/codex-motion/1b76f2aaa1849f01/habit-mub.webp
- book-reader-assets/play-motion/codex-motion/6ab2ed375a9d655c/habit-nok.webp
- book-reader-assets/play-motion/codex-motion/32fb518d256ad0e7/habit-pip.webp
- book-reader-assets/play-motion/codex-motion/fe7761aa5d220d69/habit-ren.webp
- book-reader-assets/play-motion/codex-motion/bd842f49a8b753ea/habit-rok.webp
- book-reader-assets/play-motion/codex-motion/421064ff6117ebbe/habit-rup.webp
- book-reader-assets/play-motion/codex-motion/1942bad4ecb9bf07/habit-tav.webp
- book-reader-assets/play-motion/codex-motion/3da2efd344e023fc/habit-teb.webp
- book-reader-assets/play-motion/codex-motion/1432415849d6d7ec/habit-tob.webp
- book-reader-assets/play-motion/codex-motion/0297083b154025a4/habit-tug-sleep.webp
- book-reader-assets/play-motion/codex-motion/8790edf03a3041ae/habit-tug.webp
- book-reader-assets/play-motion/codex-motion/2b3a8dd542acacca/habit-vox.webp
- book-reader-assets/play-motion/codex-motion/1ad816a3e96fb5dd/habit-vun.webp
- book-reader-assets/play-motion/codex-motion/72d329262e2480ea/habit-wem.webp
- book-reader-assets/play-motion/codex-motion/9ccd74d9ec13df29/habit-wim.webp
- book-reader-assets/play-motion/codex-motion/510eb586d70ffe1c/habit-zig.webp
- book-reader-assets/play-motion/codex-motion/ff4952a8f321d9fe/habit-zun.webp
- book-reader-assets/play-motion/codex-motion/fb851d80039894aa/lum-b.webp
- book-reader-assets/play-motion/codex-motion/d647e685f6c22645/ren-b.webp
- book-reader-assets/play-motion/codex-motion/3a210b4261d21f71/vox-b.webp
- book-reader-assets/play-motion/codex-motion/f1b9a96003c1b769/wim-b.webp

## 움직임 M9 · 개발 Storage

8개를 올리고 다시 받아 SHA-256 일치를 확인했다.

- video/play-motion/codex-motion/d7ac9e4a476dde83/book-open-done.mp4
- video/play-motion/codex-motion/fce590026a60f5de/book2-open.mp4
- video/play-motion/codex-motion/5b910ac015c0278e/habits-isl1.mp4
- video/play-motion/codex-motion/99db57678d81e086/habits-isl2.mp4
- video/play-motion/codex-motion/1ca1eb67c818c573/habits-isl3.mp4
- video/play-motion/codex-motion/69e4392d4dd15af9/habits-isl4.mp4
- video/play-motion/codex-motion/997574c3484d6db3/habits-isl5.mp4
- video/play-motion/codex-motion/5b9c48fe69ed5c34/habits-isl6.mp4

## 움직임 M10 · 개발 Storage

7개를 올리고 다시 받아 SHA-256 일치를 확인했다.

- video/play-motion/codex-motion/9aa2c2cd3f997b06/grow-isl3.mp4
- video/play-motion/codex-motion/a4ac4ff1a7ec28e3/grow-isl5.mp4
- video/play-motion/codex-motion/0ab85b39e9be315d/keeper-lights.mp4
- video/play-motion/codex-motion/7c41bcdbb62107d2/diary-pages.mp4
- video/play-motion/codex-motion/b6693d8612056369/sail6.mp4
- video/play-motion/codex-motion/cce74ca823dc2747/diary6.mp4
- video/play-motion/codex-motion/256917bd62cd0a25/wake-and-sail.mp4

## 움직임 M10ART · 개발 Storage

24개를 올리고 다시 받아 SHA-256 일치를 확인했다.

- book-reader-assets/play-motion/codex-motion/bc28c764994b95ec/diary-i1-kit.webp
- book-reader-assets/play-motion/codex-motion/191015a1f2dde215/diary-i1-jun.webp
- book-reader-assets/play-motion/codex-motion/3a1e633ca2f23105/diary-i1-mo.webp
- book-reader-assets/play-motion/codex-motion/b1f6c96bde60b389/diary-i1-ari.webp
- book-reader-assets/play-motion/codex-motion/c0e51cf3c774b569/diary-i2-kit.webp
- book-reader-assets/play-motion/codex-motion/da9021d2f78a6a85/diary-i2-jun.webp
- book-reader-assets/play-motion/codex-motion/ea714a7044e4d139/diary-i2-mo.webp
- book-reader-assets/play-motion/codex-motion/3e76371f05a65e74/diary-i2-ari.webp
- book-reader-assets/play-motion/codex-motion/918528502a1697bf/diary-i3-kit.webp
- book-reader-assets/play-motion/codex-motion/0ca0b9a4761e2fb8/diary-i3-jun.webp
- book-reader-assets/play-motion/codex-motion/c483272fceca80a1/diary-i3-mo.webp
- book-reader-assets/play-motion/codex-motion/8b8088d328ed518b/diary-i3-ari.webp
- book-reader-assets/play-motion/codex-motion/21b8cb98656130e2/diary-i4-kit.webp
- book-reader-assets/play-motion/codex-motion/74a37c90f775f1cd/diary-i4-jun.webp
- book-reader-assets/play-motion/codex-motion/5a44a8b272aec4f8/diary-i4-mo.webp
- book-reader-assets/play-motion/codex-motion/55d9a9ec91ded7dd/diary-i4-ari.webp
- book-reader-assets/play-motion/codex-motion/a571c9b0f358ba84/diary-i5-kit.webp
- book-reader-assets/play-motion/codex-motion/cb8da8d823b7ea6e/diary-i5-jun.webp
- book-reader-assets/play-motion/codex-motion/25f5762bf02913e1/diary-i5-mo.webp
- book-reader-assets/play-motion/codex-motion/966f218ed373cec1/diary-i5-ari.webp
- book-reader-assets/play-motion/codex-motion/126fdc20d1ad6bb2/diary-i6-kit.webp
- book-reader-assets/play-motion/codex-motion/88c21b82850a750f/diary-i6-jun.webp
- book-reader-assets/play-motion/codex-motion/0bd11e30fe17136c/diary-i6-mo.webp
- book-reader-assets/play-motion/codex-motion/2017c5bfa19f6b33/diary-i6-ari.webp

## 2026-12-30 · M12~M16 · 움직임 · 개발 Storage에 올리고 다시 받아 확인했다

영상 12편, 검수 그림 3장, 앱용 WebP 16개를 새 경로에 올렸다. 아래 31개는 내려받은 바이트의 SHA-256이 원본과 일치한다. 두 통합 시연은 전송 한도에 맞춰 영상만 압축한 -web 사본이다. 로컬 납품 원본은 별도로 보존했다. 코스·학습 DB와 운영 환경은 바꾸지 않았다.

- video/play-motion/codex-motion/7a551164755392f0/m12-book-open-done.mp4
- video/play-motion/codex-motion/fad617728eb028bf/m12-goods-moves.mp4
- book-reader-assets/play-motion/codex-motion/f2a8dd77a01712df/hero-twelve-all.jpg
- book-reader-assets/play-motion/codex-motion/73dec82b9f3edea1/joins-open.jpg
- book-reader-assets/play-motion/codex-motion/976c6680e6156b6d/joins-close.jpg
- video/play-motion/codex-motion/9a30657ab99d5694/story/isl1-open.mp4
- video/play-motion/codex-motion/e78c20fdb46d3dc7/story/isl1-l1.mp4
- video/play-motion/codex-motion/28392d5c8be2993d/story/isl1-close.mp4
- video/play-motion/codex-motion/a9adf6f5bd9f679e/story/isl1-l2.mp4
- video/play-motion/codex-motion/40bbab2ad7e04312/story/isl1-l3.mp4
- video/play-motion/codex-motion/f6bf894735d2e232/story/isl1-l4.mp4
- video/play-motion/codex-motion/26768a393225fcd5/story/isl1-l5.mp4
- video/play-motion/codex-motion/74b61184dbf8973c/habits-isl1-sound.mp4
- video/play-motion/codex-motion/2997c3ea0677fea8/isl1-whole-kit-web.mp4
- video/play-motion/codex-motion/13f73852450c7b80/isl1-whole-ari-web.mp4
- book-reader-assets/play-motion/codex-motion/1d6aad2718cc20b1/bim-b.webp
- book-reader-assets/play-motion/codex-motion/300faa154a4f3472/dov-b.webp
- book-reader-assets/play-motion/codex-motion/d1c48b163a3e82c0/fub-b.webp
- book-reader-assets/play-motion/codex-motion/352a90f6fae59978/gub-b.webp
- book-reader-assets/play-motion/codex-motion/085482b7d11ed6e9/gus-keeper.webp
- book-reader-assets/play-motion/codex-motion/9e68ca1d90c8fc40/hev-b.webp
- book-reader-assets/play-motion/codex-motion/1dc265a58ab67096/jot-b.webp
- book-reader-assets/play-motion/codex-motion/e3a1cc8b01a767f8/mip-b.webp
- book-reader-assets/play-motion/codex-motion/bf5a15efe6a815ef/mub-b.webp
- book-reader-assets/play-motion/codex-motion/d0ff91963d1b3167/nok-b.webp
- book-reader-assets/play-motion/codex-motion/b9ef6369a590c926/pip-b.webp
- book-reader-assets/play-motion/codex-motion/042dd5c4c25b3ac4/teb-b.webp
- book-reader-assets/play-motion/codex-motion/a1aac71a7eb63a93/tug-b.webp
- book-reader-assets/play-motion/codex-motion/28813a205895e9aa/vun-b.webp
- book-reader-assets/play-motion/codex-motion/dba5db2c3f4a365d/wem-b.webp
- book-reader-assets/play-motion/codex-motion/0e1a5dcda477002b/zig-b.webp

이전 버릇 영상 1편도 개발 Storage에 남겼다. 글자가 나타난 시점에 맞춰 2프레임 앞당긴 74b61184dbf8973c가 최종본이다.
- video/play-motion/codex-motion/0d14bea16a2ee457/habits-isl1-sound.mp4
