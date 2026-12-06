# STATE — seq 11 방법론 (2026-12-06, Opus 5.5 세션 · **M1b 관문 판정 대기** · 넘김 아님)
- 단계: M1b 관문 2회(label2 48판) 미통과 5/25(R-FACT · R-GRAMMAR · R-NOTICE · X-FACT · X-REFER) → 낱말 v3(vocab-m1b-v3 · LABEL_BRIEF v3) 만듦 · 재라벨 추정도 5/25 → 재라벨 보류.
- 원인(v3-analysis.json): lures 주 값 갈림 751건 = 규칙 결함 189 · 라벨러 잡음 80 · **두 조 why 자체가 다름 482**(규칙 5 「두 방식이 겹친 문항」 후보 · 목록 수록). 낱말 규칙으로는 lures 엄격 75% 에 못 닿음(v3 적용 42~59% · 겹친 문항 빼면 66~81%).
- 검수 세션 결정 필요(하나): ① lures 를 「겹친 문항 제외 일치」로 판정 ② 주+부 너그러운 일치로 판정(관문 1회 방식) ③ 지금 기준 유지 → 풀이조 3조 추가로 다수결. 결정 전 M2 확정 · M3 착수 안 함(11:45 7항).
- v3 가 고친 것: X-VOCAB · R-IMPLY must_do 70% 초과 해소 · how 일치(R-SUMMARY 50→85 · R-TITLE 60.9→73.9). 새 문제: R-SUMMARY how 한 값 87.5% · R-INSERT · R-PURPOSE · R-GIST · R-TITLE lures 한 값 >15%.
- 표본 작아 낱말로 안 풀림: R-BLANK2 · R-CHART · R-REFER.
- 2회 판정: lures 주 값끼리 비교 · 2차 예비 · 도표 미확인 제외 · type_defaults 0 · 낱말 밖 값 0 · 덮인 주 값 0.
- 입력 확인 목록: M2006 #36·37 · M2306 #29·30 · 2023 #42 · M1809 #30(그대로).
