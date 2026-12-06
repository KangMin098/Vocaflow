# STATE — seq 11 방법론 (2026-12-06, Opus 5.5 세션 · 진행 중 · 넘김 아님)
- 단계: **M4b — 잣대 판정 요청**. 진단(M4B_DIAGNOSIS.md): M4 「못 짚음」 45 중 44 는 내 집계 결함(열쇠 locus 1부터 · 문장 나눔 다름). 인용 대조로 고친 M4_HOLDOUT: 근거 짚음 v2 86% · v2.1 88% · v1 83% · 대조 86% · 정밀도 0.50~0.53 — **「12점 차」는 허상 · 이 잣대로는 조를 못 가름 → 관문 「대조 +15」 달성 불가**. 실제 결함 4(ORDER M2106#36 · BLANK M2706#31 · 열쇠 M2609#21 · 미준수 2019#44). 조건 흡수 ≥30% 16곳. v2.2 완료(criteria-v2.2.json · 갈래 들머리 · 남은 조건 6). 2차 holdout 84문항 측정 진행 중(v22 조 3 · 대조조 2 · 근거 k 순위 3개까지 기록 → 잣대가 정해지면 같은 출력으로 다시 채점). **잣대 판정 요청**: 인용 대조 k · 첫 근거 일치 · 정밀도.
- M3 산출: method/criteria-v2.json(26유형 · merge-v2.mjs · holdout id 0 · 조별 --check 통과) · method/PROCESS_V2.md(갈래별 손 단계 · 시범 4문항 · §11 검수 물음 3).
- 옆 유형 대조(m3b/NEIGHBOR_CHECK.md): 25쌍 중 구별 17 · 겹침 7 · **모순 1(CLAIM–GIST 「주장」 용어)** — 제안만 적고 기준 파일 미수정(검수 판정 뒤 반영).
- weak 주요: 관문 미통과 칸 · R-BLANK2 3문항 · X-BLANK2 표본 0 · R-CHART 3 · R-REFER 5 · 오답 굵은 갈래 빈 유형(C 맞댐).
- 관문 M1b 미통과 사유: how · signal 잔 낱말 일치 54~70% · lures 65.8~71.7(R-PURPOSE · R-TITLE · R-VOCAB) — 낱말 개정 금지.
- 실화면 시범: 사용자 지시로 일반 가입 테스트 계정(vf-csat-pilot-…, 자격 .env.csat-pilot.local · 미커밋) → 4문항 LIVE_VERIFIED(PROCESS_PILOT §8): 걸음 0 · 선지 먼저 · 정답 보호 OK · Tab 25+ · 키보드 radiogroup 없음. 주의: M5 적합도조가 2차 holdout 3회차를 정답과 읽음 — 새 풀이조는 격리, v2.2 작성조는 그 파일 미열람.
- 입력 확인 목록: M2006 #36·37 · M2306 #29·30 · 2023 #42 · M1809 #30(그대로).
