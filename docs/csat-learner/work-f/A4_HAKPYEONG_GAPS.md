# A-4 고1 · 고2 학력평가 문항 화면의 빈 곳 (작업 F · 2026-11-17)

> 조회만 했다. 공개 상태(학평 분석 발행 = 학습자 뷰 노출)는 바꾸지 않았다.
> 다시 재기: `node scripts/csat/work-f/a4-gaps.mjs` (저장소 루트) → `D:/workspace/work-f-data/research/a4/a4-gaps.json`(요약 · 빈 문항 목록 전부).
> 채울 대상 묶음: `D:/workspace/work-f-data/research/a4/a4-fill-targets.json`.

## 1. 무엇을 「분석할 문항」으로 가리키나 (코드 근거)

| 단계 | 코드 | 조건 |
|---|---|---|
| 기준 | `apps/web/src/lib/csat/map/v5/basis.ts` · `input-only.ts` `trackOfExam` | 고1 기준 = 고1 학력평가 응답지, 고2 기준 = 고2 학력평가 응답지 |
| 넣을 수 있는 회차 | `map/v5/load.ts` (`csat_dx_answer_key`) | 답 키가 있는 회차 — 고1 35회 · 고2 35회(2018년 3월 ~ 2026년 9월) 전부 답 키 있음, 회차당 45문항 |
| 분석할 문항 | `input-only.ts` `wrongItemsOf` | 응답지에서 틀리거나 찍은 문항 — 어느 번호든 될 수 있으므로 **회차의 1~45번 전부**가 대상(3,150문항) |
| 링크를 내나 | `load.ts` `loadItemCells` → `withPage` | `csat_items` 행이 있고 `in_scope=true` · `body_ok=true`. 아니면 「N번 · 분석 자료 없음」 |
| 링크가 열리나 | `/csat/item/[slug]` → `loadCsatItemExplain` | 보류 시험이 아니고(`canRevealItem`) `csat_items_public` 에 있다. 이 뷰는 학평 문항을 **발행 분석이 있을 때만** 싣는다 → 없으면 404 |
| 기능 플래그 | `lib/csat/attempts/entry.ts` `CSAT_JUDGE_FIRST_HAKPYEONG`(기본 꺼짐) | 문항 화면의 「판단 먼저」만 막는다. 화면 자체는 열린다 — 빈 곳으로 세지 않았다 |

(학습지도 v5 자체는 `CSAT_MAP_ENGINE=v5` 스위치 뒤에 있다 — 학습자에게 아직 열리지 않았다.)

## 2. 수

| | 고1 | 고2 | 합 |
|---|---:|---:|---:|
| 회차 | 35 | 35 | 70 |
| 문항(1~45번) | 1,575 | 1,575 | 3,150 |
| 화면이 열림(ok) | 918 | 931 | **1,849** |
| 듣기 1~17번 — 문항 행 없음 | 595 | 595 | 1,190 |
| 독해 18~45번 | 980 | 980 | 1,960 |
| 독해 중 빈 곳 | **62** | **49** | **111** |
| └ 발행 분석 없음 → **링크는 나가는데 404** | 41 | 38 | 79 |
| └ 본문 의심(`body_ok=false`) → 링크 없음 | 21 | 11 | 32 |
| 보류 시험 · 문항 행 없음 · 범위 밖 | 0 | 0 | 0 |

독해 화면 열림 비율: 고1 918/980(93.7%) · 고2 931/980(95.0%).

## 3. 빈 이유 분류와 유형

| 이유 | 수 | 유형 | 세부 |
|---|---:|---|---|
| 도표 문항 — 분석 행 없음 | 70 | R-CHART(회차마다 1문항) | 도표 이미지 근거(`csat_review_visual_assets` · `heads`)도 도표 수치(`csat_item_chart_data`)도 0. 발행 트리거 `csat_guard_published` 가 학평 R-CHART 는 현재 도표 이미지가 없으면 발행을 막는다 |
| 일반 문항 — 분석 행 없음 | 4 | R-BLANK 3(H1906G1#31 · #33 · #34) · R-CLAIM 1(H2403G2#20) | 근거 단위 목록(`csat_item_units`)은 있다 — 분석 드레인으로 바로 채울 수 있다 |
| 검수 대기 판 있음 — 독립 검수 3명 pass | 2 | R-GRAMMAR H1803G1#29 · R-FACT H1806G2#27 | 발행 트리거 조건(유효 페르소나 3 · 단위 해시 일치)을 이미 충족 — 남은 것은 발행 전환(= 학평 공개 범위 확대) |
| 검수 대기 판 있음 — pass 2명 | 3 | R-GRAMMAR H1806G2#28 · R-SUMMARY H2503G1#40 · H2603G1#40 | analyst 페르소나가 pass 하지 않았다 — 고친 새 판 또는 재검수 |
| 본문 의심 — 발행 분석 있음 | 26 | R-VOCAB 7 · X-TITLE 4 · R-BLANK 3 · 그 밖 | 주소로 들어가면 화면은 열리지만 지도는 링크를 안 낸다(`body_ok=false` — `scripts/csat/lib-body-suspect.mjs` 판정). 본문을 다시 보고 판정을 고치면 링크가 생긴다 |
| 본문 의심 — 분석 없음 | 6 | H1903G1#28 · H1906G1#32 · #36 · #37 · #38 · #39 | H1906G1 은 31~39번이 몰려 있다 — 그 회차 원문 추출이 깨진 것으로 보인다(본문 복원 먼저) |
| 듣기 1~17번 | 1,190 | — | 문항 행이 없다. 학년 기준 지도는 듣기를 한 덩어리(L0)로 보고, 기출분석에는 듣기 화면이 없다 — B-4 참고 |

회차별(독해 빈 곳만, 괄호 = 도표 · 분석 · 본문): 도표 1문항이 70회 전부에 있고, 그 밖은 아래 회차에만 있다.

```text
H1803G1 29(분석)          H1806G1 29 30(본문)        H1806G2 27 28(분석)
H1809G1 41(본문)          H1811G1 29(본문)           H1811G2 41(본문)
H1903G1 28(본문)          H1906G1 31 33 34(분석) 32 36 37 38 39(본문)
H1906G2 30(본문)          H1911G2 30(본문)           H2006G1 30 40(본문)
H2009G2 23(본문)          H2011G2 30(본문)           H2106G2 18(본문)
H2203G2 30(본문)          H2209G1 27(본문)           H2403G2 20(분석)
H2406G1 41 42(본문)       H2410G1 20 22 24 31 32(본문)  H2410G2 41 42(본문)
H2503G1 40(분석)          H2506G2 32(본문)           H2603G1 28(본문) 40(분석)
H2603G2 37(본문)
```

## 4. 채우려면 필요한 양 (준비까지 — 실행은 리드 지시)

| 묶음 | 문항 | 필요한 것 | 방법(기존 경로) | 막힌 곳 |
|---|---:|---|---|---|
| 일반 분석 새로 | 4 | 분석 1판 + 독립 검수 3인 | `node scripts/csat/analysis-drain-export.mjs --set hakpyeong --redo H1906G1#31,H1906G1#33,H1906G1#34,H2403G2#20` → 에이전트 채움 → validate → `analysis-drain-import.mjs --set hakpyeong`(학평은 in_review 로 들어간다) → `review-drain.mjs` 독립 검수 | 학평 원장 `scripts/csat/data/corpus-hakpyeong.json` 과 작업 폴더가 work-f 공간에 없다(gitignore · main-serving 에 있음) — 실행할 공간을 리드가 정해야 한다 |
| pass 부족 새 판 | 3 | analyst 지적을 반영한 새 판 + 재검수 3인 | 같은 드레인 `--redo` | 없음 |
| 도표 | 70 | 도표 이미지(교육청 문제지 PDF 쪽 → PNG, 관찰 메모 40자 이상) → 이미지 보고 분석 → 독립 검수 3인 | `csat_review_visual_assets` 에 새 행 + head 지정 · `review-drain.mjs` 의 도표 절차 | 도표 이미지 확보 = 원문 PDF 사용(권리 상태 미확인) · head 지정은 기존 행 갱신일 수 있다 → 사용자 결정 |
| 본문 의심 재판정 | 26 + 6 | 본문을 원문과 대조해 `body_ok` 판정 갱신 · 6문항은 본문 복원 후 분석 | `scripts/csat/lib-body-suspect.mjs` 재판정 · 원장 재추출 | `csat_items.body_ok` 갱신 = 기존 행 UPDATE → 작업 F 규칙상 사용자 결정 |
| 발행 전환 | 2(+ 위 전부의 마지막 단계) | `status in_review → published` | 기존 행 UPDATE | **학평 공개 범위가 넓어진다** — 사용자 결정 |

분석 작업량 합: 새 분석 4 + 새 판 3 + 도표 70 = **77판**, 독립 검수 77 × 3 = 231건. 도표 70은 이미지 확보가 선행 조건이다.

## 5. 화면 결함 (트랙 B 요청서로 넘김)

- 지도의 「분석할 문항」 링크 조건(`withPage`)이 **발행 분석 유무를 보지 않는다** — 학평 79문항은 링크가 나가는데 눌러 보면 404 다(`csat_items_public` 이 발행 분석 없는 학평을 싣지 않는다). 지금은 학습지도 스위치가 꺼져 있어 학습자에게 보이지 않지만, 고1 · 고2 기준을 여는 날 회차마다 도표 문항이 404 가 된다. 요청서: `D:/workspace/work-f-data/requests/research.md` R-1.
- 본문 의심 26문항은 반대로 화면이 있는데 링크가 없다(같은 요청서 R-1 에 함께).

## 6. 분석 초안 13판 — 파일까지 준비함 (2026-11-17 · DB 적재 안 함)

> 학평 분석 발행은 사용자 결정(공개 범위)과 묶여 있어 **적재하지 않았다.** 초안은 기존 분석 드레인과 같은 청크 · out 형식이고 기존 검수 게이트를 통과했다.
> 위치: `D:/workspace/work-f-data/research/a4/drafts/` — 그 아래 `scripts/csat/data/corpus-hakpyeong.json`(대상 13문항 원장 · DB 에서 만듦) · `scripts/csat/analysis-drain-hakpyeong/chunk-*.json`(입력 7) · `chunk-*.out.json`(분석 7).
> 만든 도구: `scripts/csat/work-f/a4-drain-export.mjs`(조회만 · `--root` 아래에만 쓴다). 기존 `analysis-drain-export.mjs` 를 그대로 못 쓴 까닭: 원장 · 작업 폴더가 실행 위치 기준 gitignore 경로이고 main-serving 의 원장은 파일럿 6문항뿐이라 대상이 없다(main-serving 에는 쓰지 않는다).

### 6-1. 대상과 판단

| 묶음 | 문항 | 한 일 |
|---|---|---|
| 분석 행 없음 | H1906G1#31 · #33 · #34(R-BLANK) · H2403G2#20(R-CLAIM) | 새 분석 |
| 본문 의심 · 분석 없음 | H1903G1#28(R-GRAMMAR) · H1906G1#32(R-BLANK) · #36 · #37(R-ORDER) · #38 · #39(R-INSERT) | 원문 문제지 PDF(2019년 3월 · 6월 고1)와 대조 — **5문항은 지문 · 선지가 원문과 같다**(각주만 빠짐 · `body_ok` 판정이 지나쳤다). **H1906G1#32 는 선지 ①이 DB 에 `counting from` 으로 잘려 있다(원문 `counting from 0`)** — 원문으로 분석하고 `body_recovered: true` |
| 독립 검수 pass 2 · 새 판 | H1806G2#28 · H2503G1#40 · H2603G1#40 | 앞 판(in_review v1)에 독립 검수 analyst 가 단 revise 소견만 반영 — 함정 라벨 3곳 · 유인 서술 2곳 · H2603G1#40 출제 의도의 어색한 끝 문장 삭제. 나머지는 앞 판 그대로 |

리드 지시의 「새 판 필요 2」는 실측 3문항이다(pass 2 인 in_review 판이 H1806G2#28 · H2503G1#40 · H2603G1#40 셋). 독립 검수 3명 pass 인 2문항(H1803G1#29 · H1806G2#27)은 분석을 고칠 것이 없어 초안에 넣지 않았다 — 남은 것은 발행 전환뿐이다.

### 6-2. 검증

- `analysis-drain-validate.mjs --set hakpyeong --strict --chunk <7개>`(cwd = drafts): **PASS · 오류 0 · 경고 1**(H2503G1#40 함정 2종 — analyst 소견대로 ②도 「반대 진술」로 바꾼 결과라 그대로 둠).
- `analysis-drain-import.mjs --set hakpyeong --chunk <7개>`(미리보기 · `--commit` 없음 · DB 쓰기 없음): **적재 대상 13 · 건너뜀 0** — 근거 단위 목록 해시 · 원문 해시 · 정답 해시가 DB 현재 값과 모두 맞는다.
- 분석의 `reviews`(setter · analyst · tutor)는 **작성자(이 줄)의 자체 점검**이다. 학평 발행 게이트는 이것을 세지 않고 `csat_independent_reviews` 만 센다.

### 6-3. 적재하려면 — 순서 (사용자 결정 1번 뒤 · 리드 지시로)

1. **(먼저 결정)** H1906G1#32 선지 ① 문자열 정정(`csat_items.choices` 기존 행 UPDATE — 사용자 결정). 고치지 않으면 독립 검수자가 블라인드 풀이에서 잘린 선지를 본다. 고치면 원문 해시가 바뀌므로 2번을 그 문항만 다시 한다.
2. 실행 공간 결정 — 학평 원장 · 작업 폴더는 gitignore 다. 둘 중 하나:
   - (가) drafts 를 그대로 쓴다: `cd D:/workspace/work-f-data/research/a4/drafts` 에서 저장소 스크립트를 경로로 부른다(이번 검증과 같은 방식).
   - (나) 공식 작업 폴더로 옮긴다: drafts 의 `chunk-*.json` · `.out.json` 을 main-serving `scripts/csat/analysis-drain-hakpyeong/` 에 복사하고, 대상 13문항을 그 원장에 합친다(원장 덮어쓰기라 main 담당과 조율).
3. `node --env-file=<apps/web/.env.local> <repo>/scripts/csat/analysis-drain-import.mjs --set hakpyeong --chunk <7개> --commit` — 게이트를 다시 돌린 뒤 **새 행 13개를 `in_review` 로** 넣는다(각 문항 최대 version + 1 · 기존 행 무변경 · 발행 시도 안 함).
4. 독립 검수(`scripts/csat/review-drain.mjs`) — 분석 작성자(`analyst_run = work-f-research-20261117-a4`)와 **다른 실행 주체**가 한다.
   - 새 분석 10문항: 페르소나 3 × 블라인드(`start → solve → reveal → submit`) = **30건**
   - 새 판 3문항: 같은 문항 · 페르소나의 최초 블라인드 풀이가 있으므로 `rereview → submit` × 3 페르소나 = **9건**(앞 판의 pass 는 새 판 id 에 이어지지 않는다)
   - 합계 **39건**. 반려가 나오면 그 문항만 고쳐 새 판 → 재검수.
5. 발행 — `review-drain.mjs publish --items <…>`(트리거 `csat_guard_published` 가 유효 페르소나 3 · 근거 단위 해시를 판정). **학평 공개 범위가 넓어지는 단계라 사용자 결정 1번.** 이미 3명 pass 인 H1803G1#29 · H1806G2#27 도 여기서 함께.
6. 지도 링크 — 본문 의심 6문항(+ 발행 분석이 이미 있는 26문항)은 `body_ok` 재판정(기존 행 UPDATE — 사용자 결정) 또는 트랙 B 의 R-1 수정(링크 조건을 「화면이 열리는가」로) 뒤에야 지도에서 링크가 생긴다.

### 6-4. insert 전용 적재 경로 (2026-11-17 · 준비만 — 적재는 리드 확인 뒤)

- 도구: `scripts/csat/work-f/a4-insert.mjs`. `analysis-drain-import.mjs` 를 쓰지 않는다 — 학평 집합에서 draft 로 넣은 뒤 같은 행을 in_review 로 UPDATE 하고 유형 리포트를 upsert 할 수 있어서다. 처음부터 **status in_review 로 insert 만** 한다(`source = 'a4-fill-20261117'` · analyst_run `work-f-research-20261117-a4`).
- 확인하는 것:
  - drafts 폴더 게이트 오류 0
  - 근거 단위 해시 · 원문 해시(input_hash) · 정답 해시가 지금 DB 값과 같을 것
  - version 은 넣기 직전 「모든 행 최대 + 1」
  - `--exclude H1906G1#32`(기본 — 선지 ① 정정 결정 대기)
- 미리보기(`node scripts/csat/work-f/a4-insert.mjs`): 게이트 오류 0 · **넣을 12**(분석 없던 9문항은 v1, 새 판 3문항 H1806G2#28 · H2603G1#40 · H2503G1#40 은 v2) · 건너뜀 1(H1906G1#32). 쓰기는 없다.
- 위험 조사(`A2_EVIDENCE_REVIEW.md` §10): 넣어도, 검수를 붙여도 자동 발행 · 발행 판 강등은 없다. 다만 이 12문항 가운데 9문항은 **발행 판이 아예 없는 문항**이다. 발행하는 순간 학습자 뷰(`csat_items_public`)에 처음 나타난다 — 학평 공개 범위가 넓어지므로 사용자 결정 1번과 묶인다. `review-drain.mjs publish` 를 `--items` 없이 부르면 이 행들도 대상이 된다(3 pass 가 모인 뒤).
- 적재: 리드 확인 뒤 `node scripts/csat/work-f/a4-insert.mjs --commit` → 결과 `D:/workspace/work-f-data/research/a4/a4-insert-report.json`.

### 6-5. 적재 결과 (2026-11-17 22:00 KST · 리드 승인 뒤)

- 실행: `node scripts/csat/work-f/a4-insert.mjs --commit`. 게이트 오류 0을 다시 확인한 뒤 **12행 insert**(건너뜀 1 = H1906G1#32 · 오류 0). 결과 `D:/workspace/work-f-data/research/a4/a4-insert-report.json`.
- 확인(넣기 전후 DB 조회):
  - `source = 'a4-fill-20261117'` 행 **12** · 문항 12(문항당 1행) · status **전부 in_review** · analyst_run `work-f-research-20261117-a4`
  - 분석이 없던 9문항은 v1, H1806G2#28 · H2603G1#40 · H2503G1#40 은 v2
  - **다른 판 불변**: 옛 v1 세 행(in_review · claude-code-drain)은 상태 · 출처 · 작성 시각이 넣기 전과 같다. 13문항 모두 published 행이 넣기 전에도 뒤에도 0이다. H1906G1#32 는 행이 생기지 않았다.
- 학습자 화면은 바뀌지 않는다. 13문항 모두 발행 분석이 없어 문항 화면은 여전히 404다.
- 남은 것:
  - 독립 검수 12 × 3 = 36건(review-drain)
  - H1906G1#32 선지 ① 정정 결정
  - 발행. 9문항은 발행하는 순간 처음 공개되므로 사용자 결정 1번과 묶인다. `review-drain publish` 는 반드시 `--items` 와 함께 부른다(요청 R-6).

### 6-6. 독립 검수 입력 (2026-11-17 · 파일만)

- `D:/workspace/work-f-data/research/a4/review-input/`: review-drain 청크 2개(8 + 4문항) · `index.json` · `README.md`(명령). 도구는 `scripts/csat/work-f/a2-review-input.mjs --source a4-fill-20261117`.
- 사전 검사 `review-drain.mjs precheck --items <12>`(읽기만): 실패 0. 필요한 검수 36건.
- 실행 id 겹침(`csat_review_runs` 조회): 이 12문항의 기존 실행은 옛 v1 세 문항의 `vf-20261025-*-t6` 블라인드 9개뿐이다. 검수자 `work-f-a2rev-*-20261117` 은 실행이 없어 **겹치지 않는다**.

### 6-7. 독립 검수 결과 (2026-11-17)

- **3 pass = 12 / 12**(setter · analyst · tutor 각 12 pass). 새 블라인드 9문항 풀이 일치 9/9(세 페르소나). rereview 3문항은 부모 풀이 · 로컬 선풀이 모두 3/3. 상세 `A2_EVIDENCE_REVIEW.md` §12-7.
- tutor 가 문항 데이터 이상을 적었다: H1906G1#38 · #39 — passage 가 주어진 문장 구분 없이 시작하고, choices 가 ①~⑤ 대신 본문 조각이다. 요청 R-8 에 묶었다.
- 발행은 사용자 결정 뒤다(9문항 첫 공개).
