# 33차 ③ 확인 — 그림 물음이 그 쪽 그림에 맞는가 (Claude 한 번)

입력 `pq-verify/chunk-NN.json` 의 책마다 `picture_q`(page · en · ko · look_for_ko) 와 그 쪽 그림 `image`. 앞 판정 일부가 그림이 맥락에서 빠진 채 메모로 쓰였다 — 그래서 **그 쪽 그림을 Read 로 열어** 물음의 답이 그 그림에 또렷이 보이는지 본다.

- `match` = 답(look_for_ko 가 말한 색·수·물건·자리)이 그 그림에 또렷이 보인다.
- `fix` = 안 맞음(색이 다름 · 수가 다름 · 그 물건이 그 쪽에 없음 · 무서운/다치는 장면). 이때 `fixed` 에 바로잡은 `picture_q`(같은 모양)를 넣는다 — 같은 쪽에서 맞게 고치거나, `other_pages` 의 다른 쪽 그림을 열어 또렷한 것으로 바꾼다(바꾼 쪽은 반드시 열어 본다). 영어는 짧게 · 그 책 낱말로. 사람 생김새(피부·몸)는 묻지 않는다.

출력 `pq-verify/chunk-NN.out.json` = `{ "model": "claude-opus-5-5", "actor": "claude-pq-verify-r33", "at": "<ISO>", "kind": "ai_review", "items": [ { "bookId": "...", "verdict": "match"|"fix", "note": "<한국어 한 줄>", "fixed": null | { "page": n, "en": "...", "ko": "...", "look_for_ko": "..." } } ] }` — 입력의 모든 책, 같은 차례.
