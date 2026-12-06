# STATE — seq 11 방법론 (2026-12-06, Opus 5.5 세션 · 진행 중 · 넘김 아님)

- 단계: M1b 관문 1회 계산 끝 → **미통과(25유형 중 R-GRAMMAR · X-REFER 만 통과)**. 다음: 낱말 v2 → 48판 재라벨 → 관문 2회.
- 라벨: label-A/B 24회차 × 2조 = 48판(라벨용 낱말 사본 vocab-m1b.label.json · 근거 id 비노출). 기타 라벨 소수 · type_defaults 0 · 낱말 밖 값 0.
- 관문(gate-m1b.mjs → gate-m1b.result.json): 2차 예비(2023 · M2409 · 2018) · 도표 미확인 제외, 유형별·너그러운 일치(주+부) 기준.
- 주 실패: lures 일치 51~71%(R-SUMMARY · R-INSERT · R-IMPLY · R-BLANK 최저) · lures 한 값 >15%(R-VOCAB 51 · X-ORDER 32 · R-MOOD 31 · X-TITLE 27) · entry 일치 낮음 · signal 일치(R-IMPLY 40 · X-TITLE 55).
- must_do 엄격 일치 30~50%(너그러운 83~100%) — 주 집합 크기 차이. how 한 값: R-SUMMARY 62.5 >60.
- 새어 든 1차 라벨(label0) 대조: 일치 75.4 vs 깨끗한 라벨 75.1 — 누설이 일치율을 부풀리지 않았다.
- v2 근거: 라벨러 겹침 쌍(낱말만 겹친 다른 영역↔같은 소재 다른 측면 등) · 기타(재귀대명사 · 비례 구문 · 등급 바꿈 등) · entry 규칙(걸음 1 중간 시작 → null 이 조마다 갈림).
- 입력 확인 목록: M2006 #36·37 · M2306 #29·30 · 2023 #42 · M1809 #30(그대로).
