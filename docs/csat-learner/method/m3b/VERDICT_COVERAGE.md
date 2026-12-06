# M3_VERDICT 반영 대조표 (A1~A10 · B1~B7)

대조 대상: `criteria-v2.2.json`(재현 `node docs/csat-learner/method/m3b/revise-v22.mjs`) · `PROCESS_V2.md` · `PROCESS_PILOT.md`. 2026-12-06 · 검사는 revise-v22 내장 검사 + 별도 스캔(걸음 받침 <25% · 오답 물음 「?」 · 본질 목소리) 재실행으로 확인.

## A. 기준

| # | 판정 요구 | 반영 위치 | 상태 |
|---|---|---|---|
| A1 | 행동 안 바뀌는 「조건」 삭제 | v2.1 `dropped_conditions`(R-TOPIC 1 · R-TITLE 2 · R-BLANK 2 · R-MOOD 1 · R-FACT 2 · R-NOTICE 3 · R-GRAMMAR 6 · R-REFER · R-VOCAB) · V21_CHANGES | 반영 |
| A2 | 절반 넘는 조건 → 걸음/본질/들머리 | 주제 걸음2 · 함축 걸음+오답 물음 · 무관 본질 · 장문 순서 첫 걸음 · 장문 제목 `entry.alt` · 주장 걸음. v2.2 는 15% 초과 조건을 `entry.branches` 로 한 번 더 올림(남은 조건 6개, 모두 ≤15%) | 반영 |
| A3 | 받침 <25% 걸음 → 조건 | 내용 일치 · 장문 일치 · 안내문 걸음 내림(V21). 스캔 결과 <25% 걸음 0. 빈칸 두 개 걸음2 는 1/3=33.3% 라 규칙 밖 — 대신 `provisional` 로 M4 형제 검토 | 반영(빈칸 두 개는 잠정) |
| A4 | 요약 방향 걸음을 본 걸음으로 | R-SUMMARY 걸음(V21) | 반영 |
| A5 | 요지 옆 유형 문장 「필자 판단을 서술한 한 문장」 | R-GIST · R-CLAIM neighbor(V21) | 반영 |
| A6 | 오답 물음 물음꼴 · two_path → extra | 전 유형 `lure_questions[].ask` 「?」 검사 · `extra.two_path` | 반영 |
| A7 | 학습자 칸/근거 칸 분리 | `_meta.learner_fields` 금지 낱말 검사(반례 · R/M 코드 · 표본 · 관문 · 번호 · % 등) 0 · 근거는 basis/note | 반영 |
| A8 | 본질 「출제자는 … 만든다.」 | 26유형 정규식 검사 | 반영 |
| A9 | `myths[]` 숫자와 함께 | 26유형 `myths`(X-BLANK2 0 — 판정 문항 없음) | 반영 |
| A10 | 도표 결손 채워 다시 묶기 · 못 하면 사유 · 소표본 잠정 | **다시 묶음**: 도표 재라벨 두 조(`m1b/label-chart-A.json` · `label-chart-B.json`, holdout 밖 18)를 `gate-m1b-final.mjs` 가 자리표 대신 끼움 → union → m1b-matrix(553→571) → `revise-v22.mjs` 로 R-CHART n 3→21 · 본질/들머리 basis · 걸음 n · 갈래 n · 오답 물음 4개를 data 에서 다시 셈. 두 조 일치 `m1b/chart-agree.mjs`(아래). R-BLANK2 · X-BLANK2 · R-REFER `provisional` 은 그대로 | 반영 — 단 재라벨 방식 주의(아래) |

### A10 도표 — 다시 묶기 (2026-12-06)

- 값: `scripts/csat/method/m4/chart-fill/` holdout 밖 18개(16 완전 · 2020_25 · M1809_24 `partial`). 출처 `public.csat_item_chart_data`(verified).
- 라벨: 도표 재라벨 두 조 A · B 각 18문항(`chart_unverified: false`). `gate-m1b-final.mjs` 가 `label2-*` 의 「도표 미확인」 자리표를 이 두 파일로 갈아 끼운다(재실행 안전 · 2차 예비 제외 유지). 다른 유형 관문 결과 변화 0(R-NOTICE 합산만 n 44→62, 통과 유지).
- 두 조 일치(`m1b/chart-agree.result.json`, n=18): 정답 선지 18/18(100%) · 정답 키와도 A 18/18 · B 18/18. 칸별 굵은/잔 너그러운 모두 100%(entry · must_do · how · signal), 주 값 완전 일치 entry 100 · must_do 66.7 · how 100 · signal 72.2.
- R-CHART(v2.2): n 21 · 본질 「출제자는 도표 값의 크기·증감 방향을 뒤집거나 범위·값을 바꿔 말해 선지를 만든다.」 · how 잔 대소·증감 방향 뒤집음 17 · 적용 범위 6 · 값 바꿈 4 · 옆 항목 옮겨 붙임 3 → 오답 물음 4개 · 걸음 n 대소 비교 21 · 묶음 쪼개기 9 · 갈래 「글로 풀린 표」 2/21 · 「순위 변화」 2/21. `provisional` 해제(규칙: 굵은 <75 · 잔 <70 · 정답 선지 <90 이면 유지) — 근거는 `R-CHART.extra.rebind`.
- **주의(라벨 방식)**: 원 풀이(solve-A/B)에 도표 값이 없어 두 조 모두 chart-fill 값으로 **정답을 직접 판단**했다. LABEL_BRIEF 가 뜻하는 「풀이 말에서 라벨」이 아니다. 높은 일치는 같은 도표 값을 본 결과이기도 해 독립 풀이 근거로는 약하다 — `weak` · `extra.rebind.caveat` 에 남김. 오답 굵은 갈래는 여전히 비어(정답 외 선지는 참 진술) 오답 물음은 정답 선지의 how 잔 낱말로 받쳤다.
- 남은 것: `myths[].numbers.all_*` 은 m2b/myths.json(553 기준) 그대로 — 이번에 다시 세지 않음.

## B. PROCESS

| # | 판정 요구 | 반영 위치 | 상태 |
|---|---|---|---|
| B1 | entry 80% 이상 유형은 고르기 대신 안내 한 줄 + 실제 대상 짚기 | PROCESS_V2 §0 · §1.1 표(18유형 · 유형별 짚을 대상) | 반영 |
| B2 | 걸음 = 사라지는 비계 ①②③ · 걸음 받은 시도 숙달 미산입 | §0 · §6 · §11-1 | 반영 |
| B3 | D 축 이름 문항 말로 · `axis` 일감 | §2.A D 행 · §5(M5 일감 206문항, 받침 2=116) | 반영 |
| B4 | 「바뀐 한 가지」 칸 = 원장 lures 갈래 이름 | §2.A 장면 행 · §7 | 반영 |
| B5 | C 성분 맞대기는 의심 선지 하나만 쪼개기 · 나머지 한 번 · 「없음」 | §2.C C2 · C3 | 반영 |
| B6 | 강의 · 화면 한 줄 묶음(§7 열) | §7 열 「강의 순서 = 화면 순서」. **이번에 보강**: v2.2 로 `conditions` 가 대부분 비어 맺음의 「조건 하나」 원천을 `entry.branches[i].ask` → `conditions` 순으로 정함 | 반영(보강) |
| B7 | 시범 4문항 실서버 걷기 · 캡처 · 판정 · 일치 걷기 표 | PROCESS_PILOT §2 · §8(실화면 LIVE_VERIFIED, 테스트 학습자 1 계정) · **이번에** PROCESS_V2 §12 빈 틀에 PILOT 참조 추가 | 반영 |

## 이번에 바꾼 파일

- (A10 다시 묶기) `m1b/gate-m1b-final.mjs` 도표 재라벨 끼움 · `m1b/chart-agree.mjs`(새) · `m3b/revise-v22.mjs` 「A10 R-CHART 다시 묶기」 블록 · 재생성 `union-m1b.json` · `gate-m1b-final.result.json` · `m1b-matrix.json` · `M1B_DISTRIBUTION.md` · `criteria-v2.2.json` · `V22_CHANGES.md` · 원장 `apps/web/src/lib/csat/method/ledger/criteria.json`.
- `m3b/revise-v22.mjs` — (이전) A10 블록(holdout 밖 chart-fill 만 열고 union 라벨 유무를 세어 `R-CHART.extra.input_gap` · `provisional` 기록, 잠정 4유형 검사). 두 번 돌려 같은 결과(재실행 안전) · 기존 검사 전부 통과 · R-CHART.extra 밖 변화 0.
- `criteria-v2.2.json` · `m3b/V22_CHANGES.md` — 위 스크립트 재생성.
- `PROCESS_V2.md` — §7 아래 B6 보강 한 단락 · §12 PILOT 참조.
