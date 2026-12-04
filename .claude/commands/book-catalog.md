---
description: 도서 카탈로그(목록) 갱신 — 소스 목록·인기·매력·권리·판본 묶음을 library_seed_catalog 에 미리 쌓는다(본문 없음)
argument-hint: <말 — 예: 구텐베르크 판타지·모험 인기 500권 목록 갱신해줘>
---

요청: $ARGUMENTS

`scripts/lcp/sourcing/RUNBOOK.md` 의 「카탈로그 갱신」 절을 읽고 harvest → enrich → rights → dedupe → report 를 진행한다. 규칙·명령은 그 런북이 정본이다(여기에 다시 쓰지 않는다).
사용자에게 되묻지 않는다 — 말을 `catalog.mjs` 인자(소스·`--scope`·`--limit`)로 옮긴 결과를 출력하고 dry-run 확인 뒤 `--commit` 으로 진행한다. 주문 처리(후보·선정·적재)는 `/book-source`.
