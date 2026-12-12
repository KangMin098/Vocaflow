# A-10 도표 값 채움 — chart_unverified 21문항 (2026-12-06)

대상: `scripts/csat/method/m1b/union-m1b.json` 에서 type R-CHART · `chart_unverified: true` 인 21문항.
원천: 개발 DB `public.csat_item_chart_data`(읽기만) — KICE 문제지 도표를 판독해 `apps/web/scripts/csat-virtual/chart-load.mts` 로 적재한 표(verified=true 행만 존재). 문항 원본(`m1b/in/*.json`)에는 도표 본문이 없고 도표 아래 설명 문장만 있다.

**채움 18 / 21** (파일명은 `#` → `_`: 예 `2015_25.json`). 각 파일에 제목 · 형식 · 단위 · chart_text · categories · series · partial · 출처.

| 사유 | 수 | 문항 |
|---|---|---|
| 채움(완전 수치) | 16 | 2014A#32 · 2014B#29 · 2015#25 · 2016#24 · 2017#24 · 2021#25 · 2022#25 · 2024#25 · 2025#25 · M2006#25 · M2206#25 · M2309#25 · M2406#25 · M2506#25 · M2509#25 · M2606#25 |
| 채움(partial — 수치 라벨 없음, 막대 눈대중 포함) | 2 | 2020#25 · M1809#24 |
| 안 채움 — holdout 회차(지시로 열지 않음) | 3 | 2018#24 · 2023#25 · M2409#25 |

holdout 3문항도 같은 DB 표에 verified 행이 있음은 목록 조회(item_id·제목 수준)로 확인했다 — 값은 읽지 않았다. holdout 해제 시 같은 경로로 채울 수 있다.
partial 2문항은 선지 판정에 쓰기 전 `notes` 를 확인할 것(눈대중 값으로 근소 비교 선지를 판정하면 오판 위험).
