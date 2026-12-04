---
description: 말로 주문한 도서 소싱 요청 — 후보 탐색·권리 판정·선정·LCP 큐레이션 대기열 적재까지
argument-hint: <주문 — 예: 학생들이 좋아하는 판타지 도서 인기순위로 3개 소스get, 큐레이션해줘>
---

주문: $ARGUMENTS

`scripts/lcp/sourcing/RUNBOOK.md` 를 읽고 S0 → S8 을 끝까지 진행한다. 후보는 카탈로그(`library_seed_catalog`)에서만 나온다 — 외부 수집은 주문에 「없으면 찾아와」가 있을 때만 `plan --live`. 「추천해줘/뭐가 있어/골라줘」 주문은 후보 목록만 보여 주고 끝낸다(candidates_only). 목록 자체를 늘리는 일은 `/book-catalog`. 사용자에게 되묻지 않는다 — S0 해석 결과를 출력하고 권고안으로 진행한다.
