# PROCESS_PILOT — PROCESS_V2 시범 4문항 실서버 걷기 (M3_VERDICT B7)

> 2026-12-06 · 워크트리 `Vocaflow-csat-bundle-samples`(브랜치 `feat/csat-bundle-samples`) · 개발 서버 `next dev -p 3017`(이 걷기용으로 띄우고 끝에 내림 · 3000 은 다른 세션 서버라 건드리지 않음).
> 대상: PROCESS_V2 §10 — A `2017#33` · B `2015#36` · C `2017#27` · D `2016#29`. holdout 회차 열람 없음. 코드 · DB · 커밋 없음.
> 캡처: `output/csat-pilot/<slug>-login-redirect.png` 4장(1280 전체 페이지).

## 0. 걷기 결과 요약 — 화면까지 가지 못했다

- `/csat/item/<slug>` 4건 모두 **`307 → /login?next=/csat/item/<slug>`**. `/csat` 은 `lib/auth/protected-routes.ts` `PROTECTED_PREFIXES` 에 있고, 공개 접두사(`/library` · `/fit` · `/arcade` 등)에 기출 학습 경로는 없다. **비로그인 체험 경로가 기출 문항에는 없다.**
- 개발 자동 로그인(`DEV_AUTO_LOGIN`)은 이 서버에서 켜지지 않았다(리다이렉트가 그대로 로그인 화면). 지시대로 가짜 토큰 · 개발 계정 로그인은 쓰지 않았다.
- 그래서 **첫 시도 전 · 공개 후 학습 화면 캡처는 없다.** 캡처 4장은 모두 로그인 화면이다(파일명 `-login-redirect`). 아래 「화면」 칸은 실서버가 아니라 **이 브랜치 소스가 그 문항에 그릴 화면을 읽은 것**이다 — 실화면 확인은 LIVE_UNVERIFIED.

## 1. 소스로 본 현재 경로 (문항별)

`/csat/item/[slug]/page.tsx` 는 `itemFlowFor(id)`(= `CSAT_BUNDLE_SAMPLES` 스위치 + `items/flow.ts` 의 item-v1 자료)가 있으면 **단독 문항 새 과정 `ItemFlow` → `StudyItem`(BundleSteps)** 을, 없으면 옛 해설 극장을 그린다.

| 문항 | item-v1 자료 | `flow.ts` 등록 | 현재 경로 |
|---|---|---|---|
| `2017#33` R-BLANK | 있음(note · case_line · lecture open/transform/lures 2~5) | 있음(`2017.json`) | ItemFlow |
| `2015#36` R-ORDER | 있음(lures · case_line) | 있음(`2015.json`) | ItemFlow |
| `2017#27` R-NOTICE | 있음(support 없음) | 있음 | ItemFlow |
| `2016#29` R-VOCAB | 있음(`items/2016.json` spec item-v1) | **없음 — `FILES` 배열에 `2016.json` import 가 빠져 있다** | **옛 해설 극장으로 떨어짐** (결함 후보 · 아래 §4) |

ItemFlow 의 공통 순서(StudyItem): 첫 유형 권유 「강의와 같이 풀기」 또는 「1 답 번호부터 고르세요」 → `JudgeFirst`(선지 + 근거 문장 + 확신 sure/unsure/guess) → 서버 채점(`submitJudge`) → `pathOf` 세 길(빠른 / 대조 「내가 고른 ⓝ는 지문의 어느 문장을 비틀었을까요?」 / 같이=강의) → 장면(단독 흐름은 `typeScene` 없음 → 일반 `AnswerScene`/`LureScene` 짝 장면) → `TakeawayScene`(takeaway.ts) → 마침.

## 2. 일치 걷기 표 (PROCESS_V2 §12 채움)

강의 = item-v1 `lecture` 조각 순서 · 화면 = 현재 소스 경로 · 분석 = `m1b-matrix.items[id]` · 한 줄 = 판정.

| 문항 | 강의 | 화면 | 분석 | 한 줄 |
|---|---|---|---|---|
| `2017#33` (A+D) | open → transform → lures ②③④⑤ (유형 myths 여는 말 없음 · 원장 id 참조 없음) | 답 먼저 → 공개 → 짝 장면 → takeaway. A1 빈칸 조건 짚기 · D 방향(축 이름 고르기) · A2 축 문장 짚기 **없음**. 선지는 처음부터 열림 | entry 빈칸 조건 2 · must_do 관계로 방향 2 + 재진술 1 · ⑤ 방향·극성 뒤집기 2 · two_path ②④ | 걸음 0/3 · 순서 불일치(선지가 걸음보다 먼저) |
| `2015#36` (B) | open → transform → lures ①②③⑤ | 답 먼저 → 공개 → 짝 장면(고리 `chain` 장면은 묶음 typeScene 에만 · 단독 흐름엔 없음). B1 받을 말 · B2 받는 말 짚기 · B3 고리 잇기 **없음** | entry 받을 말·열 말 2 · must_do 받는 말 잇고 차례 2 · 받을 말 없이 잇기 다수 · two_path ①⑤ | 걸음 0/3 · 장면 갈래 불일치(고리 없음) |
| `2017#27` (C) | open → transform → lures | 답 먼저 → 공개 → 짝 장면. C1 맞댈 성분 · C2 성분 칸 · C3 같음/어긋남 **없음**(`calc` 장면도 단독 흐름엔 없음) | entry 맞댈 항목 2 · must_do 성분 쪼개 맞대기 2 · 한 성분 바꾸기 / 방향·극성 · two_path ①④ | 걸음 0/3 · 「건너뛰기 쉬운 자리」 칸 없음 |
| `2016#29` (D) | item-v1 에 open/transform/lures 있으나 **흐름 미등록이라 쓰이지 않음**(옛 극장은 `lecture-data/2016.json` 강의) | 옛 해설 극장(판단 먼저 `judgeFirstEligible` 경로 가능) · D1 두 진술 · D2 관계 · D3 방향 **없음** | entry 판정 기준 2 · must_do 관계로 방향 2 · how 낱말 극성 뒤집기 2 · two_path ① | 걸음 0/3 · 새 과정 자체에 못 들어감 |

## 3. 현재 화면에 이미 있는 것 / 없는 것 (M5 구현 일감)

**이미 있는 것(PROCESS_V2 가 그대로 쓰는 것)**
- 정답 보호 뼈대: 첫 응답 `initial` / 판단 뒤 `reveal` 분리(`loadTheaterAnswer` · `answerWithheld` · `hasAnswerExposure`) — §9 유지 항목.
- 3 첫 시도(선지 + 확신 3단) · 4 서버 채점 · 근거 문장 짚기(`JudgeFirst` `onSentence` — 문장 단위 짚기 입력이 이미 있다).
- 공개 뒤 세 길과 대조 길 「어느 문장을 비틀었을까요?」(§6 오답 물음의 전신) · 짝 장면 · 가져갈 한 줄 · 종이 시험지 힌트(NO_PAPER_HINT).
- 걸음 바뀜 초점: `ItemFlow` 마침 시 `h2 tabIndex=-1` 로 초점 이동.

**없는 것(M5 일감)**
1. **1 들머리 · D 방향 · 2 굵은 걸음 단계 전체** — StudyItem 은 「답 번호부터」로 시작한다. 걸음 단계 컴포넌트 + 걸음 입력 기록 API(판정 미반환).
2. **선지 잠금**(`aria-disabled` + 「걸음을 마치면 열려요」) — 지금은 첫 화면부터 선지가 열려 있다.
3. 문항별 `axis` 자료(A · D) — 2017#33 · 2016#29 에 필요(§5 M5 작성 일감 206건 중).
4. 단독 흐름의 갈래 장면 — B 고리 · C 같음/어긋남 칸 · D 두 칸. 지금 `itemFlowDef` 는 `typeScene` 을 넘기지 않아 4문항 모두 일반 짝 장면이다.
5. 오답 물음을 `criteria-v2.lure_questions` 에서 · `two_path` 두 줄(4문항 모두 two_path 있음) — 지금 대조 물음은 고정 문구 하나.
6. 가져갈 한 줄 원천을 `takeaway.ts` → `criteria-v2.method/conditions` 로.
7. 강의 여는 말 = 유형 `myths` · 조각에 원장 id 참조 — 현재 lecture 조각은 손으로 쓴 글.
8. 걸음 받은 시도 숙달 미산입 표시(§6 B2) · 사라지는 비계(②·③).
9. **`items/flow.ts` `FILES` 에 `2016.json` 추가** — 그래야 D 시범이 새 과정에 들어온다(§4).
10. 비로그인 체험으로 기출 1문항을 걸을 수 있는 경로(SD-R0 「비로그인 체험→가입」) — 없으면 시범 실화면 확인에 개발 계정 로그인 승인이 필요하다.

## 4. 발견 — `2016.json` 미등록

`apps/web/src/lib/csat/items/flow.ts` 의 import · `FILES` 에 `y2015 · y2017 · y2018 …` 는 있으나 **`2016` 이 없다**. `items/2016.json` 은 spec `item-v1` 이고 최근 커밋 `0b14056b0 fix(csat): 2016 화법 3차` 로 손질됐다. 그대로면 2016 회차 문항은 단독 새 과정 · 강의 조각이 쓰이지 않는다. 의도된 보류인지 누락인지 확인 필요(이 걷기에서는 고치지 않았다 — 코드 수정 금지).

## 5. 정답 보호 관찰

- 실서버: 로그인 리다이렉트라 응답 본문 검사 불가.
- 소스: 단독 흐름 `publicBundleOf` 는 문항 label · 판본 · 문장 길이 · judgeable 만 싣고, 정답 · 근거 · lureSpots 는 `submitJudge`/`skipToReveal` 응답(`reveal`)으로만 온다. PROCESS_V2 §6 의 새 요구(걸음 입력 판정 미반환 · 축 이름만 · 성분 칸 경계 무관)는 걸음이 없으니 아직 해당 없음. M5 에서 걸음 API 를 더할 때 같은 분리를 지켜야 한다.

## 6. 키보드 초점 관찰

- 실서버(로그인 화면, 4문항 동일): Tab 8회 = 로고 → 테마 전환 → 회원가입 → 입력 2 → 비밀번호 보기 → 로그인 → 비밀번호 찾기. 학습 화면 초점은 관찰 못 함.
- 소스: 판단 단계에 `radiogroup` · 걸음 제목 초점 이동 · `aria-live` 걸음 알림이 없다(§8 요구). 초점 이동은 ItemFlow 마침 1곳뿐.

## 7. 판정

**B7 시범 실서버 걷기: 미완(BLOCKED — 로그인).** 기출 학습 경로는 보호 라우트이고 비로그인 체험이 없어 4문항 학습 화면을 실제로 열지 못했다. 소스로 대면 4문항 모두 PROCESS_V2 의 손 걸음(들머리 · D · 굵은 걸음)이 0이고 선지가 먼저 열려 「강의 순서 = 화면 순서」(§7) 기준으로 **현재 화면은 불일치** — 예상된 결과이며 M5 일감은 §3 1~8. 별도로 `2016.json` 미등록(§4)은 D 시범을 새 과정 밖으로 떨어뜨리는 실제 결함 후보다. 실화면 캡처는 개발 학습자 계정 로그인 사용 승인 또는 체험 경로가 생긴 뒤 다시 걷는다.

## 4-1. 확인(리드) — `2016.json` 미등록은 결함이 아니다
`apps/web/src/lib/csat/items/__tests__/presubmit-leak.test.ts` 가 「지정 회차가 모두 등록되어 있다 (2016 · 2021 제외)」로 **두 회차의 미등록을 의도로 고정**한다. 위 §3-9 · §4 의 「결함 후보」는 취소한다. D 시범 문항은 등록 회차의 R-VOCAB 문항으로 바꿔 다시 걷는다(M5).
