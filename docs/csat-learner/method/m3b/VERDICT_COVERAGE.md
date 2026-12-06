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
| A10 | 도표 결손 채워 다시 묶기 · 못 하면 사유 · 소표본 잠정 | **이번에 보강**: `R-CHART.extra.provisional` + `extra.input_gap`(아래). R-BLANK2 · X-BLANK2 · R-REFER `provisional` 은 이미 있었고 검사에 추가 | 부분 — 다시 묶기 못 함(사유 아래) |

### A10 도표 — 다시 묶지 못한 사유

- 값: `scripts/csat/method/m4/chart-fill/` holdout 밖 18개(2014A_32 · 2014B_29 · 2015_25 · 2016_24 · 2017_24 · 2020_25 · 2021_25 · 2022_25 · 2024_25 · 2025_25 · M1809_24 · M2006_25 · M2206_25 · M2309_25 · M2406_25 · M2506_25 · M2509_25 · M2606_25). 출처 `public.csat_item_chart_data`(KICE 문제지 도표 판독 · verified). 16개는 완전, 2020_25 · M1809_24 는 `partial`(라벨 없는 축 눈금 근삿값 — 진술 검증은 순위·눈금선으로 성립한다고 적힘).
- 막힌 곳: 굵은 갈래 다시 묶기는 두 조 라벨(`m1b/union-m1b.json` → `m1b-matrix.json`)을 받침으로 센다. 이 18문항의 라벨은 **18/18 모두 「도표 미확인」 자리표**(entry 빈칸 · must_do/how/signal/lures 가 자리표뿐)라 값만 채워서는 셀 것이 없다. 한 사람이 값으로 정답만 맞춰 n 을 늘리면 두 조 독립 받침 규칙을 깬다.
- 다시 묶는 조건: chart-fill 값을 넣은 입력으로 M1b 라벨 두 조(label-A · label-B)를 다시 내고 union → m1b-matrix 를 다시 만든 뒤 `revise-v22.mjs` 를 다시 돌린다(n 3 → 21 예상). 스크립트가 그때 `labels_missing` 를 0 으로 다시 센다.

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

- `m3b/revise-v22.mjs` — A10 블록(holdout 밖 chart-fill 만 열고 union 라벨 유무를 세어 `R-CHART.extra.input_gap` · `provisional` 기록, 잠정 4유형 검사). 두 번 돌려 같은 결과(재실행 안전) · 기존 검사 전부 통과 · R-CHART.extra 밖 변화 0.
- `criteria-v2.2.json` · `m3b/V22_CHANGES.md` — 위 스크립트 재생성.
- `PROCESS_V2.md` — §7 아래 B6 보강 한 단락 · §12 PILOT 참조.
