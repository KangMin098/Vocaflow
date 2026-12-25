# R10 — 책 별은 처음 끝까지 읽은 한 번만 (DB 구매 확인) · 승인 대기 · 미적용

앱 `apps/web/src/app/kids/_data/rewards.ts` 의 `bookStars(books, FIRST_READ_STARS_FROM)` 과 DB 구매 확인이 같은 별을 세게 한다.
지금 DB 의 두 쓰기 함수(`kids_rewards_write` — 꾸러미 꺼짐 · `play_rewards_write` — 꾸러미 켜짐)는 구매 분기에서 책 별을 옛 규칙(책×KST 날짜 쌍)으로 센다.
기준일 뒤 다시 읽기 별로 구매가 통과하면 앱에서 `spent > earned` 가 되어 보상 화면이 `Invalid reward balance` 로 깨진다.

## 규칙 (앱과 같다)

- 기준일(KST) **전** 완독: 옛 규칙 — 같은 책 하루 한 번.
- 기준일(KST) **부터** 완독: 그 아이×보호자×책의 첫 완독(기준일 전 포함)이 기준일 이후일 때만 한 번.
- 날짜 경계: `(completed_at AT TIME ZONE 'Asia/Seoul')::date` — 앱 `kstDate`(UTC+9) 와 같다.
- 세는 줄: `child_id = p_child AND guardian_id = p_guardian AND completed_at IS NOT NULL` — 앱 `rewards-server.ts ownedRows` 와 같다.

## 기준일 한 곳

| 쪽 | 출처 | 바꾸는 법 |
|---|---|---|
| 앱 | `rewards.ts` `FIRST_READ_STARS_FROM` (다른 곳에 리터럴 없음) | 상수 한 줄 |
| DB | 새 함수 `public.play_book_stars(p_child, p_guardian)` 안 `DATE '2026-12-26'` 한 곳. 두 쓰기 함수는 이 함수를 부른다 | 이 작은 함수만 `CREATE OR REPLACE` (큰 쓰기 함수 본문을 다시 건드리지 않는다 — 개발 채널과의 순서 충돌도 다시 생기지 않는다) |

`first-read-stars-sql.pglite.test.ts` 가 고정한다: 두 up 파일의 DATE 리터럴 = 앱 상수(파일마다 하나), 두 up 파일의 helper 문장이 같은 글자, 네 곳 구매 분기가 helper 를 부르고 옛 집계가 없음, down 본문 md5, 그리고 같은 영수증을 `bookStars` 와 PGlite 의 helper 에 넣어 같은 값(무작위 400줄 + KST 자정 경계).

실제 출시일로 옮길 때: 앱 상수와 helper 리터럴을 같은 커밋에서 바꾼다(테스트가 어긋남을 잡는다). **앞당기지 않는다** — 이미 지난 날로 옮기면 그 사이 다시 읽기 별이 사라져 이미 산 물건 때문에 `spent > earned` 가 될 수 있다. 뒤로 미루는 것은 별이 늘기만 한다.

## 어느 파일을 쓰나

| DB 상태 (적용 직전 `md5(prosrc)` 로 확인) | 적용 | 되돌리기 |
|---|---|---|
| 개발 채널 미적용 — `play_rewards_write` = `964687af2faeeacd32e5d8d5a676205e` | `up.sql` | `down.sql` |
| 개발 채널 `functions.sql` 적용됨 — `play_rewards_write` = `a9eb675ba7c60da7b90ef03e9dff5066` | `up-after-dev-channel.sql` | `down-after-dev-channel.sql` |
| `up.sql` 적용 뒤 개발 채널 `functions.sql` 을 적용 — 개발 채널이 `play_rewards_write` 를 옛 규칙으로 덮는다 | 곧바로 `up-after-dev-channel.sql` 다시 적용(helper·`kids_rewards_write` 는 같은 글자라 그대로) | `down-after-dev-channel.sql` |
| `up-after-dev-channel.sql` 적용 뒤 개발 채널 `functions.rollback.sql` 을 적용 — `play_rewards_write` 가 `964687…`(옛 규칙)로 돌아간다 | `up.sql` 다시 적용 | `down.sql` |

`kids_rewards_write` 는 어느 경우나 현재 `ed6cc7bf168e88d66033ccc2cd5654e4` → R10 `1829f1e8188619e70e0c1af4fd1103fe`.

## sha256 · 본문 md5

| 파일 | sha256 | 함수 본문 md5 |
|---|---|---|
| `up.sql` | `ebc1c3c62352f7b0e9f4ca6c0d67648c618e137c4ebac459a0b75d0874e74307` | play_book_stars `e613a047c8eeebf845dbeab1ecbf5173` · kids_rewards_write `1829f1e8188619e70e0c1af4fd1103fe` · play_rewards_write `1e5f5f77a04b7e84a39292df902348f1` |
| `down.sql` | `78993f97d4f8fbcb6de32ac82316b9eb2e6bd2f79610aa1d25e7f2fe778b49e5` | kids_rewards_write `ed6cc7bf168e88d66033ccc2cd5654e4` · play_rewards_write `964687af2faeeacd32e5d8d5a676205e` (현재 DB) |
| `up-after-dev-channel.sql` | `0fccea136c1b01ae0868479ca94bb384254b4dac13671478b7144e3aa58f41a2` | play_book_stars `e613a047c8eeebf845dbeab1ecbf5173` · kids_rewards_write `1829f1e8188619e70e0c1af4fd1103fe` · play_rewards_write `75b9981695ddbbf85e209677524f822d` |
| `down-after-dev-channel.sql` | `4e4651c21d5a3f45756e6e5a60c69c1ec69a7d0ebf4778246932287ee7b17178` | kids_rewards_write `ed6cc7bf168e88d66033ccc2cd5654e4` · play_rewards_write `a9eb675ba7c60da7b90ef03e9dff5066` (개발 채널 functions.sql) |

본문은 원본 문장을 글자 그대로 잘라 구매 줄 하나만 바꿨다 — `play_rewards_write` 는 DB 처럼 CRLF/LF 섞인 그대로, `kids_rewards_write` 는 LF 그대로. 이 폴더 `.gitattributes` 가 `*.sql -text` 로 줄끝을 지킨다.
역슬래시·굽은 따옴표 없음(`apply-approved-sql.mjs --check-only` 통과).

```
node --tls-max-v1.2 scripts/db/apply-approved-sql.mjs scripts/db/r10-first-read-stars/up.sql ebc1c3c62352f7b0e9f4ca6c0d67648c618e137c4ebac459a0b75d0874e74307 r10-first-read-stars \
  --rollback scripts/db/r10-first-read-stars/down.sql 78993f97d4f8fbcb6de32ac82316b9eb2e6bd2f79610aa1d25e7f2fe778b49e5
```

## 되돌릴 수 없는 것 · 데이터 영향

- 함수 본문 변경과 새 helper 는 되돌릴 수 있다. 표·행·색인·정책은 바꾸지 않는다. 권한: 두 쓰기 함수는 `CREATE OR REPLACE` 라 소유자·ACL(service_role 만)·SECURITY DEFINER·search_path 그대로. helper 는 SECURITY INVOKER · STABLE · `PUBLIC,anon,authenticated` 회수 · service_role 만 실행.
- down 파일의 `DROP FUNCTION public.play_book_stars(uuid,uuid)` 는 DROP 이다 — 함수 하나만 지우고 행은 없다. 그래도 정책상 DROP 은 따로 명시 승인한다. 두 쓰기 함수 본문을 먼저 되돌린 뒤 지우므로 부르는 곳이 남지 않는다.
- 적용 자체는 지금 잔액을 바꾸지 않는다: 2026-12-25 읽기 전용 조회에서 완독 76줄(아이×보호자 64쌍) 모두 기준일 전이고, 쌍마다 옛 규칙 = 새 규칙(합 72 = 72).
- 되돌린 뒤에는 기준일 뒤 다시 읽기 별로 산 물건이 생길 수 있고, 그 구매 행은 남는다(앱은 그 아이 보상 화면에서 `spent > earned`). 기준일 뒤에 되돌리기를 쓰려면 앱 규칙도 함께 되돌린다.
- **창**: 앱 R10 이 나간 뒤 DB 적용 전에 기준일이 지나면, 그 사이 DB 는 다시 읽기 별 구매를 받는다. 기준일 전에 적용하거나 기준일을 출시일로 옮긴다.
