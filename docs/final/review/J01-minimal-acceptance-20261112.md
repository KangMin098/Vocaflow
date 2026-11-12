# J01 최소 수용 승인 패키지 (2026-11-12)

> 상태: **승인 대기**. 이 문서의 권리 분석·Gold 검수는 **AI 조사·ai_review** 이며 사람 결정·권리 판정이 아니다.
> 이 작업에서 DB 쓰기·발행·활성화·push 는 하지 않았다(읽기 SQL 만).

## 0. 재고(읽기 SQL · 2026-11-12)

| 집합 | 회차 | 문항 | 지문 있음 | 정답 있음 | 발행 분석 있는 문항 |
|---|---:|---:|---:|---:|---:|
| 평가원 수능(kice/suneung) | 14 | 1,758 | 1,758 | 1,758 | 382 |
| 평가원 모의평가(kice/mock) | 16 | 1,716 | 1,716 | 1,716 | 420 |
| 교육청 학평(edu_office) | 104 | 4,639 | 4,184 | 4,639 | 2,793 |
| EBS | 0 | — | — | — | — |

- `csat_item_analyses` 상태: published 6,287 · in_review 1,709 · draft 4 (버전 포함 행 수).
- `csat_source_eligibility` 121행은 **ACP 기사 원천**(article_id) 판정이다 — 기출 문항의 권리 기록이 아니다. 기출 문항 단위의 권리 결정 표는 없다.
- 학습자에게 나가는 것: `csat_items_public` 뷰(정답 번호·발문·유형·배점 — **지문·선지 컬럼 없음**), 우리 분석 산문(짧은 인용 포함), 문장 길이 골격. 학습자는 **자기 문제지(PDF)** 를 보고 문장 번호로 답한다(DECISIONS D9·D11, CSAT_LEARNER_DELIVERY §5).
- 이미 학습자에게 열린 것: `knowledge_applications` 의 `claim-support:*` 13건이 **active · 사용자 출시 승인(2026-10-09)** — 2016/2020/2021/2022/2025/2026 수능 20번, M2506/M2606/M2609 20번 등. `learning_task_attempts` 130행(42계정, 대부분 2026-10-10 합성 코호트).

## 1. 선택 문항(1 TASK `claim-support` · 3문항)

| 문항 | 회차 | 유형 | 정답 | 적용(active) | 발행 분석 |
|---|---|---|---:|---|---|
| `2025#20` | 2025학년도 수능 | R-CLAIM | 5 | claim-support:2025-20 | v4 `06ae9609…` |
| `2026#20` | 2026학년도 수능 | R-CLAIM | 2 | claim-support:2026-20 | v4 `a585ae8a…` |
| `M2606#20` | 2026학년도 6월 모평 | R-CLAIM | 2 | claim-support:M2606-20 | v4 `042308db…` |

선택 이유: 평가원 저작(학평 아님) · 이미 출시 승인된 과제 · 서버 채점 경로(§4)가 있는 유일한 기출 과제 · 지문이 필자 주장형 설명문으로 문학·미술 등 제3자 창작물 인용 가능성이 낮다.

## 2. 권리 근거(AI 조사 — 결정 아님)

| 근거 | 내용 | 출처 |
|---|---|---|
| 평가원 저작권 | 문제지 저작권은 평가원, 허락 없는 복제·배포·출판 금지(2차 출처) | https://www.yugacrew.com/yugawiki/수능_기출문제 |
| 공공누리 | 평가원 기출은 공공누리 **제4유형**(출처표시·상업적 이용금지·변경금지)으로 제공(2015 분쟁조정 사례) | https://www.data.go.kr/odmc/trublMdat/mdatCase/board.do?id=50 |
| 출판 허락 관행 | 평가원은 EBS 외 출판사에 기출 사용을 허가하지 않음(2015 보도) | https://www.mt.co.kr/policy/2015/01/20/2015011913490396195 |
| 제3자 저작물 | 문학·미술 작품이 실린 수능 문제를 홈페이지에 게시한 것이 침해라는 판단 확정(2024 대법원) | https://www.daeryunlaw.com/trend/2944 · https://scourt.go.kr/sjudge/1721627857672_145737.pdf |

현행 평가원 이용 안내 원문(kice.re.kr)은 이번 조사에서 직접 확인하지 못했다 — **사람 확인 필요**.

문항별 판단(AI):

| 문항 | 지문 성격 | 우리가 내보내는 것 | 위험 |
|---|---|---|---|
| 2025#20 | 게임·학습에 관한 필자 주장 설명문(출처 비공개 · 평가원 작성/각색 추정) | 정답 번호(평가원 공개 정답표) · 우리 분석 산문 · 짧은 인용(≤1문장) | **중** — 지문 미배포라 복제 위험 낮음. 서비스가 유료화되면 4유형 「상업적 이용금지」와 충돌 가능 |
| 2026#20 | 현대 작사가의 문학 기여 주장문(같음) | 같음 | 중 — 같은 이유 |
| M2606#20 | 걱정에 관한 주장문(같음) | 같음 | 중 — 같은 이유 |

핵심: 원문 지문·선지는 서버가 학습자에게 보내지 않는다(학습자 본인 PDF). 남는 쟁점은 ① 분석 속 짧은 인용(저작권법 제28조 인용 범위 — 빌드 시 연속 영어 200자 검사 · `copyright-boundary.integration.test.ts`) ② 평가원 「상업적 이용금지」 조건과 서비스 과금 계획의 관계다.

## 3. Gold 검수(ai_review)

| 문항 | Codex(독립 세션 · `j01-gold-codex-20261112.json`) | Claude(이 세션) |
|---|---|---|
| 2025#20 | 풀이 5 · 유일 · PASS_WITH_FIXES — P1 1(①번 기각 근거가 「주체 부재」에 의존 · 4번 문장의 양보 무시) | 풀이 5 · 유일 · 결함 미발견 → Codex P1 검토 후 동의 |
| 2026#20 | 풀이 2 · 유일 · PASS_WITH_FIXES — P1 4(주어는 Their 가 아니라 Their remarkable works · ③ 「언어 발전≠영문학 발전」 · ⑤ 「반대」 논리 비약) · P2 1 | 풀이 2 · 유일 · 결함 미발견 → 동의 |
| M2606#20 | 풀이 2 · 유일 · PASS_WITH_FIXES — P1 2(③ 4번 문장 양보를 지움 · ⑤ 원인 탐구가 「반대」는 아님) · P2 1 | 풀이 2 · 유일 · **⑤ 함정 라벨 「반대 진술」 부적절(P2)** 독자 발견 → 일치 |

- 정답·유일성: 두 검수 3/3 일치. P0 없음. 검증기 `validate.mjs` OK(인용 문자열이 지문에 그대로 있는지 포함).
- Claude 검수는 분석을 본 뒤의 같은 세션 판단이라 독립성이 낮다 — **독립 검수 근거는 Codex 1건**이다.
- 교정안: `j01-gold-patch-proposed-20261112.json`(NOT_APPLIED). 오답 피드백 6개 줄 · 해설 1줄 · 함정 라벨 2개.
- 검수 작업 폴더(지문 포함 · 저장소 밖): `D:/workspace/vf-j01-gold-20261112`.

## 4. 코드 경로 점검(entry → view → submit → 서버 채점 → 해설·오답 피드백 → 기록 → 재진입)

| 단계 | 경로 | 상태 |
|---|---|---|
| 진입 | `/csat/practice/claim-support?item=` · 풀은 `knowledge_applications` active + 보류(embargo) 제외 + 독립 확인 예약 제외 | 있음 |
| 열람 | 문장 길이 막대(골격) — 지문 글자 없음, 학습자 PDF | 있음 |
| 제출·서버 채점 | `POST /api/csat/practice/attempt` → `submitPractice` 가 주석 키와 `csat_items_public.answer` 로 채점 | 있음 |
| 기록 저장 | `learning_session_apply` → `learning_task_attempts`(정답 키는 저장 뒤에만 응답) | 있음 |
| 해설 | 주장·근거·함정 문장 표시 + `next` 안내 | 있음 |
| **오답 피드백** | 고른 선지가 왜 틀렸는지 — **없었다**(「고른 답 틀림」만) | **이번에 추가** |
| 재진입 | 새로고침 시 `loadMyAttempts`(RLS 본인) → 「최근 기록」 | 있음 |

추가한 것: 오답이면 저장 뒤 최신 발행 분석 `choice_analysis[n].how_to_reject`·`trap` 을 `feedback.distractor` 로 돌려주고 화면(`data-testid="practice-distractor"`)에 보인다. 정답·보류·분석 없음·읽기 실패는 null(기록은 되돌리지 않음). 우리 산문만 — 원문을 읽지 않는다. 파일: `lib/knowledge/practice.ts` · `practice-server.ts`(`distractorOf`·`pickDistractor`) · `components/knowledge/ClaimPractice.tsx` · 테스트 3건.

참고(이번 범위 밖): `/csat` 세션 경로(`/api/csat/session/record`)는 설계상(D7) 브라우저가 채점한 `correct` 를 받는다 — J01 의 서버 채점 근거로는 쓰지 않는다.

## 5. 필요한 사람 결정(정확히)

1. **권리(E01)**: 평가원 수능·모평 20번 3문항에 대해 「지문 미배포(학습자 본인 문제지) + 정답 번호 + 우리 분석 산문·1문장 이하 인용」 형태의 학습자 제공을 허용하는가. 유료화 시 공공누리 4유형 「상업적 이용금지」 해석(필요하면 평가원 문의)을 별도로 결정. — 결정자: 사용자/권리 승인권자.
2. **Gold(B03)**: 3문항의 정답(5·2·2)과 교정안(§3) 채택 여부. 채택하지 않으면 현재 v4 로 V0 진행 가능(P0 없음)하나 오답 피드백 6줄이 그대로 나간다.

## 6. 필요한 DB 쓰기 · V0 상한 · 되돌리기

**A. Gold 교정 적용(선택 — 결정 2 채택 시)** · 표 `csat_item_analyses` · 3행 INSERT(v5, 기존 v4 그대로 보존):

SQL 전문: [`j01-gold-fix-v5.proposed.sql`](./j01-gold-fix-v5.proposed.sql) — SHA-256 `d7d4c5409605a722e22305b4f26fbf311bcec60fd66b0706f0de0b17f4ffb04f`(LF 기준, 패치 JSON 에서 생성). 한 트랜잭션에 3개 `insert … select … from csat_item_analyses where id = <v4 id> and version = 4` — v4 의 다른 컬럼은 그대로 복사하고 패치 경로만 `jsonb_set`, `version=5 · status='published' · source='gold-fix-j01-20261112'`. `choice_analysis` 배열은 n=1..5 순서(index = n-1)임을 읽기 SQL 로 확인했다. CHECK(status) · UNIQUE(item_id, version) 충족.
영향: 해설·오답 피드백·판단 도구가 v5 를 읽는다. v4 에 결속된 열린 판단 화면은 409(「판본이 바뀌었다」)로 새로 열게 된다.
되돌리기: `delete from csat_item_analyses where source = 'gold-fix-j01-20261112' and version = 5;` — **삭제라 별도 명시 승인 필요**. 그 뒤 v4 가 최신으로 복귀.

**B. 발행·활성화**: 필요 없음 — 3문항의 `claim-support` 적용이 이미 active(2026-10-09 사용자 승인).

**C. V0 실행(J01_LIVE_RUN=1 · 학습자 A · 1회)** — 러너 `apps/web/tests/e2e-live/j01-csat-journey.live.spec.ts`:

| 쓰기 | 상한 |
|---|---|
| `POST /api/csat/practice/attempt` → `learning_task_attempts` +1 · `learning_sessions`/`learning_mutations` 해당 1세션 | 1 |
| `POST /api/csat/practice/view` · `/review` · 그 밖 비-GET | 0 |
| `POST /api/analytics/event` → `funnel_events` | ≤ 30 |

사후 대조: 위 3표의 before/after `count(*) where user_id = <A>` 차이가 상한 이내 + `learning_task_attempts.response->>'option'` = 러너가 고른 번호. 되돌리기: 학습 기록 행 삭제는 하지 않는다(기록은 사실) — 필요 시 합성 계정 표시로 효과 계산 제외.

DRY(`J01_DRY=1`)는 쓰기 0(분석 이벤트 포함 브라우저 차단)으로 「맞춰 보기」 앞에서 멈춘다. 이번 작업에서는 RUN·DRY 모두 실행하지 않았다.

## 사람 결정 (2026-11-12 · 사용자 대화)

- E01 권리: 「비상업 범위로 승인」 — 평가원 3문항(2025#20 · 2026#20 · M2606#20)을 지문 미배포 + 정답 번호 + 우리 해설·오답 피드백(인용 한 문장 이하) 형태로 무료 제공 범위에서만. 유료화 전 평가원 문의·재결정.
- B03 Gold: 「Gold 채택 + 교정 적용 + V0」 — 정답 5 · 2 · 2 채택(Codex 독립 검수 3/3 일치는 ai_review).
- 교정 SQL(v5) 적용 시도 → DB 가드 `csat_guard_published()` 가 「서로 다른 페르소나 3인의 pass」 를 요구해 거부, **0행**. 가드를 만족하는 경로를 다시 제안받는다.
- V0 DRY 1차: 학습자 A 연습 화면은 처음 보는 문항을 직접 확인용으로 아껴 「연습할 문항이 없어요」 — 러너 진입 경로 수정 중. 쓰기 0.

## 7. 후속(2026-11-12 · Team Lead 지적 2건)

### 7-1. v5 교정 SQL 실패 원인과 수정안(미적용)
- 원인: `csat_guard_published()`(BEFORE INSERT/UPDATE OF status…) — 평가원 문항은 `csat_analysis_reviews` 에 **같은 analysis_id 의 서로 다른 persona(setter·analyst·tutor) 3인 verdict='pass'** 가 있어야 published 가 된다. v4 는 각 3행(2026-09-13 드레인의 AI 페르소나 검수)으로 통과했다. 새 v5 id 에는 리뷰가 없어 0행.
- 수정안: [`j01-gold-fix-v5.proposed.sql`](./j01-gold-fix-v5.proposed.sql) — SHA-256 `bdcc4919dc17b895c7eaa1fbaee9af686b9bbe04e835409a1dbc0381e46537ee`. 한 트랜잭션: ① v5 3행을 `in_review` 로 INSERT ② `csat_analysis_reviews` 9행(3문항×setter/analyst/tutor · pass · findings 에 「AI 페르소나 검수(사람 아님) · Codex ai_review 반영」 명시) ③ `update … set status='published' where source='gold-fix-j01-20261112' and version=5` 3행. 기대 행 수 3·9·3.
- 되돌리기(삭제 — 별도 명시 승인): `delete from csat_item_analyses where source='gold-fix-j01-20261112' and version=5;` — 리뷰 9행은 FK `ON DELETE CASCADE` 로 함께 지워진다. v4 가 다시 최신.

### 7-2. 러너 진입 수정 — 실제 첫 시도 경로
- `/csat/practice` 는 처음 보는 확인 문항을 예약(#281)해 학습자 A 에게 「연습할 문항이 없어요(13개 예약)」를 보였다 — 첫 시도의 진입이 아니다.
- 실제 진입: 학습 지도 → 「…번으로 직접 확인」 → `/csat/item/<slug>?check=1#principle` → 「직접 확인하기」 → 주장·근거·관계 → 「확인하기」(`POST /api/csat/item/<slug>/task` 서버 채점 · 기록).
- 학습자 A 의 지도가 내놓은 확인 링크(DRY 실측): `2026-22`(선지 대응) · **`2022-20`(주장과 근거 · r.central_meaning)** · `2026-31`(근거 위치). 패키지 3문항(2026/2025/M2606 20번)은 지도가 내놓지 않는다 → 러너는 **2022#20** 을 쓰고 evidence.entry 에 `inSelectedSet:false` 로 남긴다.
- 따라서 V0 대상 문항은 **2022#20**(2022학년도 수능 · R-CLAIM · `claim-support:2022-20` active)이다. 이 문항은 §3 Gold 검수 대상이 아니었다 — V0 전에 같은 방식의 Gold 확인 1건 또는 「2022#20 으로 V0」 사람 확인이 필요하다.
- 확인 과제 결과 화면은 주장·근거·관계 판정만 보인다. 고른 선지별 오답 피드백(§4 추가분)은 `/csat/practice` 경로에만 있다 — 문항 화면의 해설 극장(정답 공개)이 오답 설계를 보인다.
- 쓰기 상한(RUN): task ≤1 · judgment ≤1 · reveal ≤1 · analytics ≤30 · 그 밖 0(화면이 여는 `PUT /api/csat/state` 는 막힌다 — 보내지 않음).
- DRY 결과: `DRY_SELECTORS_PASS` — 문장 7개, 보낸 쓰기 0(막힌 것 analytics 7 · PUT /api/csat/state 1).

## 적용 기록 (2026-11-12 · 사용자 승인 「적용」 · 「2022#20 진행」)

- v5 교정(SQL SHA bdcc4919…): csat_item_analyses v5 **3행 published** · csat_analysis_reviews **9행**(setter·analyst·tutor pass, findings 에 「AI 페르소나 검수(사람 아님)」 명시) — v4 보존. 되돌리기(v5 삭제 · 리뷰 연동 삭제)는 별도 승인.
- V0 대상: 지도가 학습자 A 에게 내놓는 2022#20(같은 주장과 근거 과제) — 같은 비상업 · 지문 미배포 범위. Gold 는 Codex 독립 검수 일치 시 채택, 불일치면 중단.

### 7-3. 2022#20 Gold 확인(ai_review · 2026-11-12)
- 대상: V0 진입 문항 `2022#20`(2022학년도 수능 · R-CLAIM) · 최신 발행 분석 **v5**(읽기 SQL).
- Codex 독립 세션: [`j01-gold-codex-2022-20-20261112.json`](./j01-gold-codex-2022-20-20261112.json) — 풀이 **5** · 유일 · `csat_items.answer = csat_items_public.answer = 5` 와 일치 · **PASS_WITH_FIXES** · P0 0 · P1 1 · 검증기 OK.
  - P1: `choice_analysis[n=2].why_tempting` 이 첫 문장 표현을 「business goals」로 적었으나 지문은 **business objectives**. 의미는 같고 정답·기각 논리에는 영향 없음 — 해설 극장의 ② 「끌리는 이유」 한 줄에 그대로 보인다.
- Claude(같은 세션 · 참고): 정답 5 동의, 같은 P1 동의, 그 밖 결함 미발견.
- 판단: **P0 없음 · 정답 일치 → V0 진행 가능**(조건부 승인 조건 충족). P1 교정은 v6 + 페르소나 리뷰 3행이 필요한 DB 쓰기라 V0 와 분리한 선택 후속(별도 승인).

## V0 결과 (2026-11-12 · J01 LIVE_VERIFIED — 2022#20 범위)

- 학습자 A: 학습 지도 → 「직접 확인」(2022#20 · r.central_meaning) → 문항 열람(원문 글자 미전송, 문장 7개 막대) → 확인 과제 제출 → **서버 채점**(오답 · outcome inserted) → 해설 · 오답 설계 → 새로고침 재진입 기록 유지 → 지도 복귀, **6/6 PASS**. 증거 `.vfc-runs/j01-csat-20261112-030706`.
- SQL 전후: learning_task_attempts +1 · learning_sessions +1 · learning_exposures 0 · workspace_delivery_attempt 0 · funnel A +13(≤30) · 삭제 0. 화면 자동 저장 `PUT /api/csat/state` 는 승인 밖이라 브라우저에서 차단(4건).
- Gold: Codex 독립 검수 정답 5 일치(P0 0 · P1 1: ② why_tempting 「business goals」→ 지문 「business objectives」, 선택 후속).

## 후속 적용 (2026-11-12 · 사용자 대상별 승인)

- 2022#20 분석 v6 공개(② 「business goals」→「business objectives」) · AI 페르소나 검수 3행 · v5 보존.
- (함께) Supabase advisor 치명 경고 해소: `textbook_shelf_stats_meta` RLS 활성화(정책 없음 · anon/사용자 권한 0 · 정의자 함수 경유 동작 불변, /library/textbooks 200 확인).
