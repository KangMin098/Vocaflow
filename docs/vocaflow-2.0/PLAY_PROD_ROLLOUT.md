# everyEn Play — 운영 올리기 계획 한 장 (60차 · 2026-12-28)

> 이 문서는 계획이다. 운영에는 아무것도 하지 않았다. 숫자는 개발 DB `jajenrevcbmrpaliomxv` 를 읽기만 해서 쟀다(2026-12-28).
> SQL 전문과 sha256: [승인 묶음 §28](./PLAY_APPROVAL_QUEUE.md#28-운영--미실행--승인-대기--play-운영-올리기-sql-60차--2026-12-28--운영-프로젝트--개발-아님) · 파일 `play-approval/prod-r60/`.
> 결정 근거: [PLAY_M7_DECISIONS](./PLAY_M7_DECISIONS.md) 점검표 · [새 판 길](./PLAY_EDITION_UPGRADE_PATH.md).

## 요약 상자

| | |
|---|---|
| **승인하는 것** | ① 운영 Storage 에 버킷 셋 만들기와 파일 올리기 ② 운영 default 판을 `story-island-release@2`(판 `isl12-e2`)로 옮기기 ③ 운영 플래그 넷 켜기 ④ (나중) Play 경계 REVOKE |
| **걸리는 시간** | 사람 확인을 뺀 손일 약 3~4시간(대부분 파일 올리기). 사람 확인(낱말 표 · 섬 2 검수)은 따로 반나절~하루 |
| **되돌릴 수 없는 것** | 없음에 가깝다. 다만 ① 운영 아이가 새 판으로 남긴 기록(진행 · 영수증)은 지우지 않는다 — 판을 되돌려도 기록은 남는다 ② 올린 파일을 지우는 것은 따로 삭제 승인이다(남겨도 해 없음) |
| **아직 막힌 것** | 사람 확인 넷(아래 0단계) · 운영 소리 출처(Gemini · 모름은 운영 불가) · REVOKE 는 앱 쓰기 4곳을 RPC 로 옮긴 뒤 · 운영 DB 에 Play 마이그레이션 44개가 들어갔는지 아직 모름 · 이 세션은 Vercel env 와 운영 DB 를 보지 못한다 |

## 스위치 넷과 그 밖의 값

코드에서 확인했다(`apps/web/src/app/kids/_data/*-server.ts`). 넷 다 값이 `'1'` 일 때만 켜진다. **값이 없으면 꺼짐**이 지금 기본이다.

| 스위치 | 켜는 값 | 지금 기본 | 하는 일 |
|---|---|---|---|
| `KIDS_CURRICULUM_ENABLED` | `1` | 꺼짐 | 코스 · 유닛 · 섬 길 (`curriculum-server.ts`) |
| `PLAY_BUNDLES_ENABLED` | `1` | 꺼짐 | DB 꾸러미(판)로 콘텐츠를 읽기 (`bundle-server.ts`) |
| `KIDS_REWARDS_ENABLED` | `1` | 꺼짐 | 보상 · 방 꾸미기 (`rewards-server.ts`) |
| `PLAY_MOTION_ENABLED` | `1` | 꺼짐 | 움직임 부품 · 보는 이야기 (`motion-server.ts`) |

함께 정할 값:

- `PLAY_STORY_VIDEO_BASE` — 보는 이야기 mp4 주소. 없으면 보는 이야기를 건너뛴다. 운영 값 = `https://<운영 프로젝트>.supabase.co/storage/v1/object/public/play-story-anim/v1`.
- `PLAY_START_FINDER` — 중간 시작 자리 찾기(M7 17). 값이 없으면 운영 배포에서 꺼짐. 켜려면 `1`. **사용자 결정 남음.**
- `PLAY_DEV_BUNDLE_CHANNEL` — 운영에서는 넣지 않는다. 넣어도 운영 빌드에서는 늘 꺼진다(`devBundleChannelOpen`).

## 단계 (모두 7단계)

| # | 할 일 | 먼저 끝낼 사람 확인 | 시간(근거) | 되돌리기 |
|---|---|---|---|---|
| 0 | **사람 확인** — M7 9 낱말 509 + 사전 새 행 20 훑기 · 9 에 붙은 뜻 헷갈림 17줄 · M7 10 섬 2 다섯 축 검수 · 섬 1·2 cedar 소리 들어 보기(M7 0 권고) | — | 반나절~하루(509줄 + 17줄 눈으로 · 섬 2 검수 한 번) | 해당 없음 |
| 1 | **운영 DB 준비 확인** — Play 마이그레이션 44개(`supabase/migrations` 의 play · kids 파일)가 운영에 들어갔는지 `schema_migrations` 로 본다. 빠진 것은 따로 승인 | 0 | 30분(목록 대조) | 읽기만이라 없음 |
| 2 | **버킷 셋 만들기** — SQL P1(`play-book-audio` · `play-story-anim` · `book-reader-assets`, 개발과 같은 크기 한도 · 형식) | 1 | 1분 | 있던 버킷은 건드리지 않는다. 새 버킷이 비어 있으면 남겨도 해 없음(지우기는 따로 승인) |
| 3 | **파일 올리기**(`upsert:false` · sha256 대조) — 아래 표 | 0(소리 출처) · 2 | 약 2~3시간. 근거: 개발 소리 12,974개 1.70 GB · 그림 2,469개 0.26 GB · 영상 6개 35 MB. 한 파일 약 0.3~0.5초 + 전송 | 올린 파일은 남겨도 해 없음. 앱은 판이 가리키는 파일만 읽는다 |
| 4 | **꾸러미 행 옮기기** — 개발 `play_content_bundles` 의 `story-island-release` @1 · @2 행(@2 manifest sha `e0df7d63…2d7a`)을 운영에 넣는다. 운영 소리 검사(`scripts/play/rights/production-audio-check.mts`)를 먼저 통과해야 한다. 넣는 SQL 은 그때 manifest 에서 만들어 §28 에 덧붙인다(지금은 없음) | 0 · 3 | 1시간(내보내기 · 검사 · 넣기) | 새 행은 불변 행이라 남는다. default 가 가리키지 않으면 아이에게 안 보인다 |
| 5 | **운영 default 판 옮기기** — SQL P2(지금 default 가 `colors-race-01-release@1` 이고 @2 sha 가 같을 때만 옮김) | 4 | 1분 | P2 되돌리기 SQL(1분 · 고치기만). 아이 기록은 남고 같은 코스 id 라 이어 간다(§27 확인) |
| 6 | **플래그 넷 켜기 + `PLAY_STORY_VIDEO_BASE`** (Vercel 운영 env · 다시 배포) | 5 · M7 11 사용자 결정 | 15분(env 넣기 + 배포 한 번) | env 를 지우고 다시 배포(10분). 꺼지면 운영 Play 는 지금처럼 닫힌다 |
| 7 | **Play 경계 REVOKE** — SQL P3 | 앱이 쓰기 4곳(`kids_course_progress` · `kids_play_hub_state` · `play_guide_moments` · `play_output_confirmations`)을 RPC 로 옮긴 뒤 · M7 13 | 1분 + 앱 작업 별도 | P3 되돌리기 SQL(GRANT · 1분) |

### 3단계에 올릴 파일 (개발에서 잰 값)

| 버킷 | 개발 전체 | 운영에 올릴 것 | 주의 |
|---|---|---|---|
| `play-story-anim` | 6개 · 34,990,236 B | 6개 전부(`v1/` · 표 `play-approval/r28/play-story-anim-upload.json` · sha 6) | 영상 낭독이 Gemini 면 운영 불가(R34 story_videos 「아니오」) — 낭독 출처 먼저 확인 |
| `play-book-audio` | 12,974개 · 1,697,979,646 B | `openai/` 9,014개 · 1,085,933,776 B (cedar · openai_tts) | 나머지 3,960개 · 약 612 MB(책 id 폴더)는 출처가 openai_tts · human · licensed 일 때만. Gemini · 모름은 올리지 않는다 |
| `book-reader-assets` | 22,669개 · 2,997,860,585 B | Play 판이 쓰는 것: `editions/` 177개 57,906,634 B · `own-stories/` 2,254개 196,510,252 B · `own-books/` 38개 9,213,766 B | 그 밖(`reader-illustrations` · 공개 도서 소스 약 19,000개 · 2.7 GB)은 플랫폼 독서용. 운영에 이미 있는지 먼저 본다 |

## SQL (전문은 §28)

| 이름 | 파일 | sha256 | 상태 |
|---|---|---|---|
| P1 버킷 셋 | `p1-buckets.sql` | `b876ce5b07028c1d8adad55180cc22b5d9824c1aace4bc1c8b83aa2145d7f32e` | 승인 대기 |
| P2 default 판 옮기기 | `p2-release-default.sql` | `dd21152903a48e53b1953579a37d34e27a9380c1c39f7f0d75db96d3089178de` | 승인 대기 · 4단계 뒤 |
| P2 되돌리기 | `p2-release-default.rollback.sql` | `27e3bd8e5c29ccf7152cebed9e7ce568367985a4424d9f8bf7ea7b7b9e49d587` | 되돌릴 때만 |
| P3 REVOKE | `p3-revoke.sql` | `38f0e43cdc3639773df122283feba57de93bab8a99283287982f64b18c436d0c` | **막힘** · 앱 RPC 뒤 |
| P3 되돌리기 | `p3-revoke.rollback.sql` | `782d022ae0f3a59a1aa94c1299c34c44996d8b196ac7c1453d50513fdc15fffc` | 되돌릴 때만 |

권한 근거(개발 읽기 2026-12-28): Play 표 33개 모두 RLS 켜짐 · anon 권한 0. authenticated 가 직접 쓰는 표 4(위 7단계). `REFERENCES · TRIGGER` 가 남은 표 7. `play_bundle_releases` 읽기 정책이 `true` 인 것(중간 위험)은 판 이름만 보이므로 이번 계획에서 고치지 않는다.

## 승인 뒤 차례 한 줄

0 사람 확인 → 1 운영 DB 확인 → 2 버킷 → 3 파일 → 4 꾸러미 행 → 5 default 판 → 6 플래그 → (나중) 7 REVOKE.
