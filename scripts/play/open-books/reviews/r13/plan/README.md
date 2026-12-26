# 열리는 책 13차 — 섬 3 통과 20편 + 섬 2 다시 쓴 4편(U7·U8·U16·U29) DB 쓰기 계획(쓰기 0 · 승인 대기)

이 계획은 DB·Storage·대기열·차례 파일에 아무것도 쓰지 않았다. 계획 뒤에도 대기열 `queue.json` sha256은 `b0b4fcb8…a085`, `book-order.json` sha256은 `dd7e2571…f0d2`(본문 sha `b6862502…`) 그대로다.
개발 DB `jajenrevcbmrpaliomxv`. 본보기는 11차 섬 2 26편 적용(`reviews/r11/plan/`)이다.

**계획 sha (전체 묶음 목록 `MANIFEST.sha256`의 sha256, 32파일): `1cd99e666a97f5033aa5ec24e443f85c41276ac2fd277de3f2fedebae3c9bea6`**

## 입력

| 입력 | sha256 | 쓴 것 |
|---|---|---|
| `scripts/play/own-stories/unit-fit3-passed-20261224.json` | `c1ba3386…be20b2` (확인함) | 섬 3 20편 |
| `reviews/r12/unit-fit2-held-rewrite-stories.json` | `b849a146…5b1e8` (확인함) | 섬 2 4편 최종본 |
| `reviews/r12/unit-fit2-held-rewrite-reviews.json` | `12bd8110…5b84` | 4편 판정. 두 AI pass 회차: U7 r1 · U8 r3 · U16 r2 · U29 r2 |
| 그림 꾸러미 `scratchpad/r12/packet3/packet.json` | — | 두 묶음의 낱말 235칸이 모두 있다. 섬 2 꾸러미 `r11/packet2`와 같은 낱말은 파일 바이트가 같다 |

- `prep-r13.mjs`로 만든 통과본 사본 `passed-isl3.json`·`passed-isl2-rewrite.json`. 원본 파일은 바꾸지 않았다. 사본에 더한 칸:
  - `review` = `{kind:'ai_review', round, models, reviewers, writer}`.
  - `first_course`: 검사기 `unit-fit-check-isl{2,3}.mts --json`의 결과이고, 24/24 OK이다. 원문은 `check2.json`·`check3.json`이다.
- 섬 3 통과본의 `passed_round` 표기와 실제 판정 회차가 다른 편이 다섯 있다(U9·U11·U12·U14·U16).
  - 통과본에는 `r2`로 적혀 있지만 r2 판정이 없다.
  - 그래서 r1 판정을 쓴다. 쪽·질문·제목이 r1과 바이트 같음을 확인했다.

## 계획 표

| # | 무엇 | 파일 | sha256 | 수 |
|---|---|---|---|---|
| ① | library_books 넣기 | `insert.sql` (= `isl2/insert.sql` + `isl3/insert.sql`) | `8b02b78ce24ee3ef00fecc127912671582e0a45ac617fa379cce7cd5a6699fdc` (isl2 `84b31b71…58c2` · isl3 `5a0352ba…b79b`) | 24행 |
| ① | 되돌리기 | `rollback.sql` | `e69db05e3b4eafd219cda338199bc5d59e4b7a9bcc95e2a5fa0f716af486d9ce` (isl2 `b286ff43…bbb0` · isl3 `e248145a…1b83a`) | 24행 + Storage 196객체 |
| ② | 쪽 그림 올리기 목록 | `uploads.json` (= isl2 + isl3) | 파일 `5a8104a4e247c596d997c152e973a45093e9249f148efae0fc405d93568e4ccc` · `[object,sha]` 목록 sha: isl2 `0d6be4eb406d46797d9d6eab5c08de162c1218f779321874038443a35436a592` · isl3 `3fa24ac969b33e6b700a1962d465c62693f357b5cff9f85809961d5117bdc4cb` | 쪽 205 · 객체 196 · 1.50MB |
| ③ | 꾸러미 계획 | `bundles-plan.json` (계획 sha는 build-r5가 낸다) | **계획 sha `9533fd52916995abbb8cd36ee65a1e1ec1f7deec2e585307c23479d90d8b2215`** (두 번 돌려 같음) · 파일 `4be9bc21…cdbf` | 꾸러미 24 · 카탈로그 넣기 24 · 개발 열기 0 · 실패 0 |
| ③ | 쓰임(책 행 play_usage) | `usage-run{1,2}.log` | **계획 sha `f98f0fed9a407f1973473590bc3d8bd77680f5ba90572651f32425901f5bb588`** (두 번 같음) | 24 |
| ③ | 선택표 | `decisions.json` | `a8e772ceac5f6f87fcd2e6b0dcfaae7a0c86475e232dfe2b5f97ea0ae762c827` | read_aloud 24 |
| ③ | 되돌리기 | `rollback-bundles.sql` | `35860fd1f89f055501df6b43f30b99278e7da57cfb5cb59d85ef8b600541220d` | 꾸러미 24 + play_usage 24 |
| ④ | 낭독 범위 섬 2 4편 | `isl2/narration-requests.json` | **scope `47934695dbf08e70f410a3e13a3d4deea24e04eaeaf01beac9489d6dc77a11d6`** | 요청 17 · 조각 62 · 장부 재사용 1 · 4.5분 · 약 $0.06 |
| ④ | 낭독 범위 섬 3 20편 | `isl3/narration-requests.json` | **scope `69c124986b67ed49f0a0ffa910bc28b08ddf1a7bf48b989c0f846688f053ac84`** | 요청 81 · 조각 294 · 장부 재사용 19 · 21.2분 · 약 $0.29 |
| ④ | 새 차례안 | `book-order-r13.json` | 파일 `21291096…2e67` · **차례 본문 sha `71cdd6056f5a675b981f1fc78bd16f411b255f0be87c81ef038547666f297a3e`** (from `b6862502…e270`) | 24권 더함 |

### ① 책 행

- 고정 id 규칙은 11차와 같다: `fixedUuid(이야기 id)`.
- source_id:
  - 섬 3: `own-unitfit3-<unit>` (예: `own-unitfit3-i3-l11-u1`).
  - 섬 2 4편: `own-unitfit2-<unit>` (`i2-l07-u1` · `i2-l07-u2` · `i2-l08-u4` · `i2-l10-u5`).
- 공통 값:
  - source `manual` · license `'Vocaflow original (own work)'` · status `ready`(발행 아님) · age_band `kids`.
  - `curation_metadata.own_story`: round `play-open-books-r13` · review.kind `ai_review` · reviewers `[claude-opus-5-5, GPT-6 Codex]`.
  - `ON CONFLICT (source, source_id) DO NOTHING`.
- **미리 조회(읽기만, 12-24)**:

  | 조회 | 결과 |
  |---|---|
  | `own-unitfit2-%` | 26행(11차) |
  | `own-unitfit3-%` | 0행 |
  | 고정 id 24 겹침 | 0 |
  | 섬 2 4편 source_id 겹침 | 0 |
  | 꾸러미 겹침 | 0 |
  | 카탈로그 겹침 | 0 |
  | Storage 기존 객체 | 0 |

- 되돌리기는 source_id 접두사와 `round='play-open-books-r13'`로 거른다. 그래서 11차 섬 2 26행은 지우지 않는다.

### ② 쪽 그림

- `upload-pages.mjs` 대조(쓰기 없음) 결과:
  - 섬 2 4편: 34쪽, 올릴 것 31.
  - 섬 3 20편: 171쪽, 올릴 것 165.
  - 둘을 합치면 새로 올릴 객체 196이고, Storage에 이미 있는 것은 0이다.
- 대조가 보여 준 `skipped_existing` 3과 6은 같은 그림을 여러 쪽에 쓴 목록 안 중복이다. Storage 조회 결과 기존 객체는 0이다.
- 경로가 `own-stories/<이야기 id>/<sha>.webp`라서 11차 섬 2 객체와 겹치지 않는다.

### ③ 꾸러미·쓰임

- 11차와 같은 길로 계획했다.
  - `bundle-drain export --no-slate --ids <24>`로 청크 4개(6권씩)를 뽑았다.
  - 서브에이전트 둘(이름 0)이 청크를 채웠다.
  - `decisions-r13.mts`로 `decisions.json`을 만들었다.
    - 질문: 이야기의 질문.
    - 판정자: 두 AI pass 회차(`judges.json`).
    - pagesSha: 넣을 행의 쪽.
  - `build-r5.mts`를 dry-run으로 돌렸다.
- 결과:
  - 24권 모두 `checkBundleAgainstBook` 통과.
  - 관문에 남은 것은 `narration.clear_all` 하나뿐.
  - level: 섬 2는 2(구간 나), 섬 3은 3(구간 나).
  - 시리즈: `theme:island-2-units` 4 · `theme:island-3-units` 20(order = 유닛 번호).
- **책 행이 아직 DB에 없어서** 계획에는 `--local-books isl2/rows.json,isl3/rows.json`을 썼다. 이 옵션은 넣을 행을 읽기 전용으로 덧씌운다.
  - `--commit`과 함께 쓰면 거절한다.
  - ① 적용 뒤에는 이 옵션 없이 다시 계획한다. 그 sha가 `9533fd52…`와 같아야 쓴다. 쓰임도 마찬가지로 `f98f0fed…`와 같아야 쓴다.
- 11차에서는 카탈로그 넣기가 `library_seed_catalog_source_check`로 거절됐다. 그래서 쓰기는 `--except catalog_insert`로 꾸러미만 하고, 쓰임은 `own-usage-r5.mts`로 책 행에 둔다.

### ④ 낭독·차례

- 범위: 클립 356(문장 조각, 되풀이 제외). 두 범위를 합쳐도 같은 글이 0이라 고유 문장도 356이다.
  - 요청은 98이다(요청당 문장 4 이하, 또렷한 벌 clear).
  - 장부 재사용 20은 클립 수에서 이미 뺐다.
  - 길이 약 25.7분, 어림 $0.35.
- **차례**: 11차 규칙을 그대로 이었다.
  - 섬 2 = 2500 + 유닛 번호: **2507 · 2508 · 2516 · 2529**. 11차 26권 사이의 빈자리다.
  - 섬 3 = **2600 + 유닛 번호(2601~2630)**.
  - 섬 3에 3000+유닛 번호를 쓰지 않은 까닭은 `nonbook_rank`가 3000이기 때문이다. 그렇게 하면 섬 3이 책 없는 조각 뒤로 밀리고, 11차의 「섬 2 책은 책 없는 조각 앞」 규칙과 어긋난다.
  - 결과 순서: 섬 1 후보(≤2024) → 섬 2(2501~2530) → 섬 3(2601~2630) → 책 없는 조각(3000).
  - rule: `finish-books-r10+isl2-r11+isl2isl3-r13` · groups `isl3: 2600`.
- **하루 몫 어림**(지금 대기 320 기준):
  - 섬 2 차례 앞 31 · 11차 섬 2 98 · 그 뒤 191.
  - 생산 몫은 하루 약 70요청이다(100회 설계 = 생산 70 · 고침 20).
  - 섬 2 4편(17요청)은 11차 섬 2 사이에 끼어 12-25~26쯤, 섬 3(81요청)은 그 뒤 12-26~27쯤 생산될 것으로 어림한다.
  - 고침이 붙으면 하루쯤 늦어질 수 있다. 실측이 아니라 어림이다.

## 적용 명령(승인 뒤 · 실행하지 않음 · 순서대로)

모든 명령은 `apps/web`에서 실행한다. `E` = `.env.local`(`--env-file`로만), `T` = `../../node_modules/tsx/dist/cli.mjs`, `P` = `../../scripts/play/open-books/reviews/r13/plan`, `Q` = `D:/workspace/Vocaflow-main-serving/scripts/kids/voice/queue`.

| 단계 | 명령 | 되돌리기 |
|---|---|---|
| ② 그림 | `node --env-file=$E ../../scripts/play/own-stories/upload-pages.mjs $P/isl2/uploads.json --commit` 다음 `… $P/isl3/uploads.json --commit`. 먼저 `uploads.json` sha `5a8104a4…`를 확인한다 | `rollback.sql`의 Storage 줄에 적힌 196객체 삭제(따로 승인) |
| ① 책 행 | `sha256sum $P/insert.sql` = `8b02b78c…9fdc` 확인 → 미리 `own-unitfit3-%` 0행과 고정 id 겹침 0을 다시 조회 → insert.sql 실행(11차와 같이 sha 확인 뒤 적용) | `rollback.sql` (`e69db05e…`, 데이터 삭제라 따로 승인). ③을 적용했다면 `rollback-bundles.sql`부터 |
| ③ 꾸러미 | `node --env-file=$E --tls-max-v1.2 $T --tsconfig tsconfig.json --conditions react-server ../../scripts/play/open-books/build-r5.mts --decisions $P/decisions.json --own $P/bundle-own --asb $P/empty-asb --unit-fit2-extra $P/passed-isl2-rewrite.json --unit-fit3 $P/passed-isl3.json --commit --confirm-sha 9533fd52916995abbb8cd36ee65a1e1ec1f7deec2e585307c23479d90d8b2215 --except catalog_insert --actor <개발 제작자 uid> --backup <파일>`. `--local-books`는 없다. 먼저 같은 명령을 `--commit` 없이 돌려 sha가 같은지 확인한다 | `rollback-bundles.sql` (`35860fd1…`, 따로 승인) |
| ③ 쓰임 | `node --env-file=$E --tls-max-v1.2 $T --tsconfig tsconfig.json ../../scripts/play/open-books/own-usage-r5.mts --decisions $P/decisions.json --commit --confirm-sha f98f0fed9a407f1973473590bc3d8bd77680f5ba90572651f32425901f5bb588 --backup <파일>` | 같은 `rollback-bundles.sql`의 update 줄 |
| ④ 낭독 | `build-unit-fit.mts`를 위 계획 명령 그대로 다시 돌리되 `--enqueue --confirm-sha 47934695…` 를 붙인다(섬 2). 그다음 섬 3을 `--enqueue --confirm-sha 69c12498…`로 넣는다 | 대기열 백업으로 queue.json 되돌림 |
| ④ 차례 | `node scripts/play/open-books/order-r13.mjs --isl2 … --isl3 … --queue-dir $Q --out <새 사본> --commit --confirm-sha 71cdd6056f5a675b981f1fc78bd16f411b255f0be87c81ef038547666f297a3e --backup <파일>`(저장소 뿌리에서). 대기열 잠금 안에서 실행하고, 계획 뒤 차례 파일이 바뀌었으면 멈춘다 | book-order.json을 백업으로 되돌림 |

17시 예약은 차례 sha를 본다. 차례를 바꾸면 11차처럼 예약을 다시 만들어야 한다.

계획 명령(재현) — `apps/web`:
```
node ../../scripts/play/open-books/prep-r13.mjs …   # 저장소 뿌리: --check2 $P/check2.json --check3 $P/check3.json --out $P
node $T --tsconfig tsconfig.json ../../scripts/play/own-stories/build-unit-fit.mts $P/passed-isl2-rewrite.json <packet3> $P/isl2 --queue-dir $Q --round play-open-books-r13 --island 2 --prefix own-unitfit2- --tag '13차(섬 2 다시 쓴 4편)' --store-glob '{unit-fit2-i2-l07-u1,unit-fit2-i2-l07-u2,unit-fit2-i2-l08-u4,unit-fit2-i2-l10-u5}' --label '섬 2 다시 쓴 유닛 맞춤 4편 clear · 요청당 문장 4 이하 (열리는 책 13차 ④)' --rows-out $P/isl2/rows.json
node $T --tsconfig tsconfig.json ../../scripts/play/own-stories/build-unit-fit.mts $P/passed-isl3.json <packet3> $P/isl3 --queue-dir $Q --round play-open-books-r13 --island 3 --prefix own-unitfit3- --tag '13차(섬 3 통과 20편)' --store-glob 'unit-fit3-*' --label '섬 3 유닛 맞춤 20편 clear · 요청당 문장 4 이하 (열리는 책 13차 ④)' --rows-out $P/isl3/rows.json
node --env-file=$E --tls-max-v1.2 $T --tsconfig tsconfig.json --conditions react-server ../../scripts/play/bundle/bundle-drain.mts export --no-slate --ids <24 id> --n 24 --size 6 --dir $P/bundle-own --local-books $P/isl2/rows.json,$P/isl3/rows.json
node $T --tsconfig tsconfig.json ../../scripts/play/open-books/decisions-r13.mts $P
build-r5.mts … --local-books …   /   own-usage-r5.mts … --local-books …   (위 표의 명령에서 --commit 류를 빼고 --local-books 를 더한 것)
```
build-unit-fit 두 번 돌린 출력은 바이트까지 같았다.

## 도구 변경(미커밋 · 기본값 동작 그대로)

- `own-stories/build-unit-fit.mts`: `--rows-out` 옵션을 더했다(넣을 행 JSON).
- `open-books/local-books-overlay.mts` 새 파일: 계획 전용 읽기 덧씌우기. 쓰기·rpc·storage를 막는다.
- `bundle/bundle-drain.mts` · `open-books/build-r5.mts` · `open-books/own-usage-r5.mts`: `--local-books`를 더했다. `--commit`과 함께 쓰면 거절한다.
- `build-r5.mts`: `--unit-fit2-extra`와 `--unit-fit3`을 더했다. 섬 3은 level 3이고 시리즈는 `theme:island-3-units`이다.
- 새 파일: `open-books/prep-r13.mjs` · `open-books/decisions-r13.mts` · `open-books/order-r13.mjs`(order-r11의 `ISL2_BASE`·`fixedUuid`를 다시 씀).
