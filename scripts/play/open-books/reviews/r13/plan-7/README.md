# 열리는 책 13차 뒤 — 섬 3 보류 10편 중 r4 통과 7편(U4·U8·U13·U15·U18·U19·U22) DB 쓰기 계획(쓰기 0 · 승인 대기)

이 계획은 DB·Storage·대기열·차례 파일에 아무것도 쓰지 않았다. 계획 앞뒤로 대기열 `queue.json` sha256 `1c82be2f…5296`, `book-order.json` 파일 sha256 `21291096…2e67`(본문 sha `71cdd605…7a3e`) 그대로다.
개발 DB `jajenrevcbmrpaliomxv`. 본보기는 같은 날 적용을 마친 13차 24권 계획 `reviews/r13/plan/`(명령 줄·도구·sha 방식 그대로). 그 디렉터리는 건드리지 않았다.

**계획 sha (`MANIFEST.sha256`의 sha256 · 15파일 · webp·log·README 제외): `d87a4efdce1ecea4fa3b6f58e2c35a2e73aa7c233cf88622f53f1a4cc88319fb`**

## 입력

| 입력 | sha256 | 쓴 것 |
|---|---|---|
| `scripts/play/own-stories/unit-fit3-passed-r13-20261224.json` | `bcd863a0…3e75c` (확인함) | 섬 3 7편 · passed_round 모두 `r4` |
| `reviews/r13/unit-fit3-r4-held-reviews.json` | `b6445433…c37662` | 7편 두 AI pass + question_ok(claude-opus-5-5 · GPT-6). 같은 파일의 U3·U21·U23 fail 은 넣지 않는다 |
| `reviews/r13/unit-fit3-r4-held-stories.json` | — | 7편 글(제목·쪽·질문)이 통과본과 바이트 같음을 `prep-r13b.mjs`가 확인 |
| 그림 꾸러미 `scratchpad/r12/packet3` | — | 13차와 같은 꾸러미(폴더 인자) |

- `prep-r13b.mjs`(새 파일 · prep-r13 꼴)가 통과본 사본 `passed-isl3.json`과 `judges.json`을 만든다. 원본은 바꾸지 않았다.
  - `review` = `{kind:'ai_review', round:4, models:[claude-opus-5-5, GPT-6], reviewers, writer}`. 판정자 model 은 r4 판정 파일 표기(GPT-6) 그대로다(13차 24권은 `GPT-6 Codex`).
  - `first_course`: `unit-fit-check-isl3.mts --json` 결과(`check3.json`) 7/7 OK. U18 은 되짚기 유닛이라 unitMatch false 지만 OK(그 유닛 이전).

## 계획 표

| # | 무엇 | 파일 | sha256 | 수 |
|---|---|---|---|---|
| ① | library_books 넣기 | `isl3/insert.sql` | `fcf8490f607a0a0c96b889788e47575d0794693824e87f1ae86204acda47560e` | 7행 |
| ① | 되돌리기 | `isl3/rollback.sql` | `5c9369913708c2bc66b19f99e0f8d53dc8051ca3f6b8081058d115dd63062354` | 7행(round `play-open-books-r13b`) + Storage 58객체 |
| ② | 쪽 그림 올리기 목록 | `isl3/uploads.json` | 파일 `4ef592d9…6ef3` · **`[object,sha]` 목록 sha `5293cc969d3c41c28447120d2eb9167b3e8ab9f91a4edd927265b2e2b8c6dc37`** | 쪽 58 · 새로 올릴 객체 58 · 이미 있음 0 · 367,074 B |
| ③ | 꾸러미 계획 | `bundles-plan.json` | **계획 sha `7a501cca1d03385a6c4d545907b6847c0d08da0d88ccf56469720646ed829afb`** (두 번 같음 · 로그 `build-r5-run{1,2}.log` 바이트 같음) · 파일 `85768c9d…818a` | 꾸러미 7 · 카탈로그 넣기 7 · 개발 열기 0 · 실패 0 |
| ③ | 쓰임(책 행 play_usage) | `usage-run{1,2}.log` | **계획 sha `a8f7ccaa9e8bfd00499cb92c453d864b5674160ccff74850bcf0bcad7a7249ce`** (두 번 같음) | 7 |
| ③ | 선택표 | `decisions.json` | `217e9be2e5f0a42423ad6dfcee34b2e704961bc79f2ef0fc1f754902b00ea933` | read_aloud 7 |
| ③ | 되돌리기 | `rollback-bundles.sql` | `628d17dd322aecaf1f633d349c8aa88eed56e2ae5ddb04c392c4080ecceba1c2` | 꾸러미 7 + play_usage 7 |
| ④ | 낭독 범위 섬 3 7편 | `isl3/narration-requests.json` (파일 `c43d4bfa…ae70`) | **scope `c1d5d43ff3a44ae11afa70b95380e7996396d48b1bc6d12339765fa353cd0929`** | 요청 27 · 조각 104 · 장부 재사용 5 · 요청당 문장 ≤4 · 6.8분 · 약 $0.09 · 글 검사 걸림 0 |
| ④ | 새 차례안 | `book-order-r13b.json` | 파일 `ebfd1a85…2b75` · **차례 본문 sha `25af4bdd0db94673125d60e13ee640b7243570ca2270c025181166c812e694f8`** (from `71cdd605…7a3e`) | 7권 더함 · 기존 차례 바뀜 0 |

### ① 책 행

- 고정 id = `fixedUuid(이야기 id)`(13차와 같은 규칙). source_id `own-unitfit3-<unit>`:

  | 유닛 | source_id | id | 쪽 | 낱말 |
  |---|---|---|---|---|
  | U4 | `own-unitfit3-i3-l11-u4` | `e0662d8c-4d75-4224-ae01-6e21121ad271` | 8 | 42 |
  | U8 | `own-unitfit3-i3-l12-u2` | `ed1a000e-35b3-40ec-83ef-581bc3ed638a` | 8 | 59 |
  | U13 | `own-unitfit3-i3-l13-u1` | `bfbbd246-7fab-4c23-bd12-b22eb1cde318` | 10 | 73 |
  | U15 | `own-unitfit3-i3-l13-u3` | `0a9fbe85-4087-4036-a9a3-dd8586f58edd` | 7 | 54 |
  | U18 | `own-unitfit3-i3-l13-u6` | `40787b43-462d-4471-be2c-217463351e79` | 8 | 64 |
  | U19 | `own-unitfit3-i3-l14-u1` | `01f5718c-2de3-424f-b3c8-25c207db09f5` | 9 | 67 |
  | U22 | `own-unitfit3-i3-l14-u4` | `9636a967-908c-4cb5-8382-95941c6ecf41` | 8 | 65 |

- 공통 값은 13차와 같다: source `manual` · license `'Vocaflow original (own work)'` · status `ready`(발행 아님) · age_band `kids` · `ON CONFLICT (source, source_id) DO NOTHING`.
- **round = `play-open-books-r13b`** (`curation_metadata.own_story.round`). 그래서
  - 이 계획의 `rollback.sql`(접두사 `own-unitfit3-%` + round r13b)은 13차 24권(round r13)을 지우지 않는다.
  - 13차 `r13/plan/rollback.sql`(round r13)도 이 7권을 지우지 않는다.
- **미리 조회(읽기만, 12-24 · MCP execute_sql)**:

  | 조회 | 결과 |
  |---|---|
  | `own-unitfit3-%` 행 | 20(13차 섬 3 · 모두 round r13) |
  | round `play-open-books-r13b` 행 | 0 |
  | 고정 id 7 겹침 | 0 |
  | source_id 7 겹침 | 0 |
  | 꾸러미(play_book_bundles) 겹침 | 0 |
  | 카탈로그(imported_book_id · manual source_id) 겹침 | 0 |
  | Storage `own-stories/<7 id>/` 기존 객체 | 0 |

### ② 쪽 그림

- `upload-pages.mjs` 대조(쓰기 없음)를 두 번 돌려 같았다: `{"commit":false,"total":58,"to_upload":58,"skipped_existing":0,"failed":0}`.
- 목록 안 중복 객체 0(58쪽 = 58객체). 경로 `own-stories/<이야기 id>/<sha>.webp` 라 13차 객체와 겹치지 않는다.

### ③ 꾸러미·쓰임

- 13차와 같은 길:
  - `bundle-drain export --no-slate --ids <7> --n 7 --size 7 --local-books isl3/rows.json` → 청크 1개(`bundle-own/chunk-00.json`).
  - 이 세션(claude-opus-5-5)이 13차 결정 규칙대로 직접 채웠다(`chunk-00.out.json` · names 0):
    - opening = 그 쪽 글에 있는 Play 범위 낱말(쪽 그림 낱말).
    - words = Play 범위 책 낱말 4~6.
    - 질문 3개 = 「○○는 어느 그림에 있나요?」 · 선택지 = 서로 다른 삽화 3 · 정답 자리 0·1·2 차례. 정답 그림 낱말이 다른 두 선택지 그림 낱말에 없을 때만 골랐다. 이야기 질문과 같은 물음은 피했다.
    - try·home_mission·talk_card(영어 답 Play 범위) · taught = premeet 후보(build-r5 는 유닛 맞춤 편의 이야기 premeet 을 쓴다).
  - `decisions-r13.mts … --sets passed-isl3.json:isl3/rows.json --round '열리는 책 13차 뒤(섬 3 보류 통과 7편)'` → `decisions.json`.
  - `build-r5.mts` dry-run 두 번 · `own-usage-r5.mts` dry-run 두 번.
- 결과:
  - 7권 모두 `checkBundleAgainstBook` 통과. 관문에 남은 것은 `narration.clear_all` 하나뿐.
  - level 3(구간 나) · 시리즈 `theme:island-3-units` · order = 유닛 번호(4·8·13·15·18·19·22).
- **책 행이 아직 DB에 없어서** 계획에는 `--local-books isl3/rows.json`을 썼다(읽기 전용 덧씌우기 · `--commit`과 함께 쓰면 거절).
  - **적용 때는 ① 적용 뒤 이 옵션 없이 다시 계획한다.** 꾸러미 sha 가 `7a501cca…9afb`, 쓰임 sha 가 `a8f7ccaa…49ce`와 같을 때만 쓴다.
  - 13차처럼 카탈로그 새 행은 `library_seed_catalog_source_check`가 manual 을 받지 않으므로 `--except catalog_insert`로 꾸러미만 쓰고, 쓰임은 `own-usage-r5.mts`로 책 행에 둔다.
- `--unit-fit2-extra`는 쓰지 않는다(섬 2 편 없음). `--unit-fit3`에는 7편 사본만 준다.

### ④ 낭독·차례

- 범위: `build-unit-fit.mts`(round r13b · island 3 · prefix `own-unitfit3-`) 두 번 돌린 출력이 바이트 같다(올리기 목록의 `local` 경로 칸만 출력 폴더에 따라 다르다).
  - 요청 27 · 조각 104(되풀이 제외) · 장부 재사용 5 · 약 6.8분 · 어림 $0.09 · 또렷한 벌 clear · 요청당 문장 4 이하.
  - 요청 id 27 중 지금 대기열에 이미 있는 것 0. 같은 열쇠 조각의 별칭(alias)은 `--enqueue` 때 도구가 처리한다.
- **차례**: 섬 3 = 2600 + 유닛 번호 → **2604 · 2608 · 2613 · 2615 · 2618 · 2619 · 2622**. 13차 20권(2601~2630) 사이 빈자리다.
  - 다른 책 차례·열쇠·설정 바뀜 0(대조함). rule `finish-books-r10+isl2-r11+isl2isl3-r13+isl3-r13b` · groups 그대로(isl3 2600 이미 있음).
- **하루 몫 어림**(지금 대기 queued 418 기준 · 차례 값만 센 거친 어림 · 실측 아님):
  - 7권 차례 앞 153 · 7권 차례 범위(2604~2622, 13차 섬 3 일부 포함) 48 · 그 뒤 217.
  - 생산 몫 하루 약 70요청이면 이 7권은 12-26~27쯤 생산될 것으로 어림한다. 고침이 붙으면 하루쯤 늦어질 수 있다.

## 적용 명령(승인 뒤 · 실행하지 않음 · 순서대로)

모든 명령은 `apps/web`(이 작업 트리)에서 실행한다. `E` = `.env.local`(`--env-file`로만 · 이 계획은 `D:/workspace/Vocaflow-main-serving/apps/web/.env.local`로 돌렸다), `T` = `../../node_modules/tsx/dist/cli.mjs`, `P` = `../../scripts/play/open-books/reviews/r13/plan-7`, `Q` = `D:/workspace/Vocaflow-main-serving/scripts/kids/voice/queue`, `PK` = 그림 꾸러미 폴더 `scratchpad/r12/packet3`.

| 단계 | 명령 | 되돌리기 |
|---|---|---|
| ② 그림 | `node --env-file=$E --tls-max-v1.2 ../../scripts/play/own-stories/upload-pages.mjs $P/isl3/uploads.json --commit`. 먼저 `[object,sha]` 목록 sha `5293cc96…6dc37`(또는 파일 `4ef592d9…6ef3`)를 확인한다 | `isl3/rollback.sql`의 Storage 줄에 적힌 58객체 삭제(따로 승인) |
| ① 책 행 | `sha256sum $P/isl3/insert.sql` = `fcf8490f…7560e` 확인 → 미리 round r13b 0행 · 고정 id/source_id 겹침 0을 다시 조회 → insert.sql 실행(13차와 같이 sha 확인 뒤 적용) | `isl3/rollback.sql` (`5c936991…2354`, 데이터 삭제라 따로 승인). ③을 적용했다면 `rollback-bundles.sql`부터 |
| ③ 꾸러미 | 먼저 `--commit` 없이 `--local-books` 없이 같은 명령을 돌려 sha 가 같은지 본다. 그다음 `node --env-file=$E --tls-max-v1.2 $T --tsconfig tsconfig.json --conditions react-server ../../scripts/play/open-books/build-r5.mts --decisions $P/decisions.json --own $P/bundle-own --asb $P/empty-asb --unit-fit3 $P/passed-isl3.json --commit --confirm-sha 7a501cca1d03385a6c4d545907b6847c0d08da0d88ccf56469720646ed829afb --except catalog_insert --actor <개발 제작자 uid> --backup <파일>` | `rollback-bundles.sql` (`628d17dd…a1c2`, 따로 승인) |
| ③ 쓰임 | `node --env-file=$E --tls-max-v1.2 $T --tsconfig tsconfig.json ../../scripts/play/open-books/own-usage-r5.mts --decisions $P/decisions.json --commit --confirm-sha a8f7ccaa9e8bfd00499cb92c453d864b5674160ccff74850bcf0bcad7a7249ce --backup <파일>` (먼저 `--commit` 없이 sha 확인) | 같은 `rollback-bundles.sql`의 update 줄 |
| ④ 낭독 | 아래 계획 명령의 `build-unit-fit.mts` 줄에 `--enqueue --confirm-sha c1d5d43ff3a44ae11afa70b95380e7996396d48b1bc6d12339765fa353cd0929` 를 붙인다(대기열 잠금 안에서 넣고 그 27요청만 approved) | 대기열 백업으로 queue.json 되돌림 |
| ④ 차례 | 저장소 뿌리에서 `node scripts/play/open-books/order-r13.mjs --isl3-only --isl3 scripts/play/open-books/reviews/r13/plan-7/passed-isl3.json --queue-dir $Q --rule-tag isl3-r13b --out <새 사본> --commit --confirm-sha 25af4bdd0db94673125d60e13ee640b7243570ca2270c025181166c812e694f8 --backup <파일>`. 대기열 잠금 안에서 실행하고, 계획 뒤 차례 파일이 바뀌었으면 멈춘다(지금 본문 sha `71cdd605…`에서만 이 sha 가 나온다) | book-order.json을 백업으로 되돌림 |

17시 예약은 차례 sha를 본다. 차례를 바꾸면 13차처럼 예약을 다시 만들어야 한다.

계획 명령(재현):
```
# Vocaflow-play-method/apps/web (읽기·실행만)
node ../../node_modules/tsx/dist/cli.mjs --conditions=react-server --tsconfig tsconfig.json ../../../Vocaflow-play-method-admin/scripts/play/own-stories/unit-fit-check-isl3.mts ../../../Vocaflow-play-method-admin/scripts/play/own-stories/unit-fit3-passed-r13-20261224.json --json > <plan-7>/check3.json
# 저장소 뿌리
node scripts/play/open-books/prep-r13b.mjs --check3 scripts/play/open-books/reviews/r13/plan-7/check3.json --out scripts/play/open-books/reviews/r13/plan-7
# apps/web
node $T --tsconfig tsconfig.json ../../scripts/play/own-stories/build-unit-fit.mts $P/passed-isl3.json $PK $P/isl3 --queue-dir $Q --round play-open-books-r13b --island 3 --prefix own-unitfit3- --tag '13차 뒤(섬 3 보류 통과 7편)' --store-glob '{unit-fit3-i3-l11-u4,unit-fit3-i3-l12-u2,unit-fit3-i3-l13-u1,unit-fit3-i3-l13-u3,unit-fit3-i3-l13-u6,unit-fit3-i3-l14-u1,unit-fit3-i3-l14-u4}' --label '섬 3 보류 다시 쓴 유닛 맞춤 7편 clear · 요청당 문장 4 이하 (열리는 책 13차 뒤 ④)' --rows-out $P/isl3/rows.json
node --env-file=$E --tls-max-v1.2 ../../scripts/play/own-stories/upload-pages.mjs $P/isl3/uploads.json
node --env-file=$E --tls-max-v1.2 $T --tsconfig tsconfig.json --conditions react-server ../../scripts/play/bundle/bundle-drain.mts export --no-slate --ids <7 id> --n 7 --size 7 --dir $P/bundle-own --local-books $P/isl3/rows.json
node $T --tsconfig tsconfig.json ../../scripts/play/open-books/decisions-r13.mts $P --sets passed-isl3.json:isl3/rows.json --round '열리는 책 13차 뒤(섬 3 보류 통과 7편)'
node --env-file=$E --tls-max-v1.2 $T --tsconfig tsconfig.json --conditions react-server ../../scripts/play/open-books/build-r5.mts --decisions $P/decisions.json --own $P/bundle-own --asb $P/empty-asb --unit-fit3 $P/passed-isl3.json --local-books $P/isl3/rows.json --plan-out $P/bundles-plan.json
node --env-file=$E --tls-max-v1.2 $T --tsconfig tsconfig.json ../../scripts/play/open-books/own-usage-r5.mts --decisions $P/decisions.json --local-books $P/isl3/rows.json
# 저장소 뿌리
node scripts/play/open-books/order-r13.mjs --isl3-only --isl3 scripts/play/open-books/reviews/r13/plan-7/passed-isl3.json --queue-dir $Q --out scripts/play/open-books/reviews/r13/plan-7/book-order-r13b.json --rule-tag isl3-r13b
```

## 도구 변경(미커밋 · 기본값 동작 그대로)

- `open-books/prep-r13b.mjs` 새 파일: 7편 통과본 사본·판정자(r4 판정 · 글 바이트 대조).
- `open-books/decisions-r13.mts`: `--sets <passed>:<rows>,…` · `--round` 옵션. 없으면 13차 24권 그대로다(기본 실행 출력 sha `a8e772ce…c827` = 13차 `decisions.json`과 같음을 확인).
- `open-books/order-r13.mjs`: `--isl3-only`(섬 2 없이) · `--rule-tag`(rule 꼬리 · 기본 `isl2isl3-r13`). 없으면 13차 동작 그대로다.
