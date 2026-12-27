# 그림 판정 세 모델 일치율 (r18 · 섬 3 낱말 그림 20장)

- 단위: 그림 한 장(낱말 그림 · packet isl3-words-40 · commit ada624976) 20장
- 고른 법: judge-ledger.json 에 codex·claude 판정이 모두 있는 isl3-words-40 그림 40장 중 sha256(그림 sha256) 오름차순 앞 20장(judge.mjs pick) — Claude·Codex 가 어긋난 5장 중 4장(take·alone·home·use)이 들어 있다
- 모델: Claude claude-opus-5-5 · Codex default · Gemini gemini-3.8-flash
- Codex 칸 대응: style·no_text 는 Codex 시트 검사 값(시트 한 장에 하나 · 그림마다 같음), shows·word_from_picture·no_extra·people_ok 는 Codex 칸이 없어 Claude–Gemini 만 셌다.
- 판정: Claude–Gemini verdict 일치 15/20 = 75.0% → 90% 미만: 아직 Codex 를 Gemini 로 바꾸지 않음
- 참고: Codex 는 시트(4×4) 그림을, Claude·Gemini 는 앱 자리 낱말 그림(webp)을 보고 판정했다. 투명 칸을 눕히지 않고 보낸 첫 실행은 숨은 분홍 조각을 「깨짐」으로 보아 Claude–Gemini verdict 10/20 — 쓰지 않고 art-intake-raw-alpha/ 에 남김. Gemini 는 temperature 0 에서도 같은 그림 판정이 바뀔 수 있다(south: 첫 실행 fail · 이번 pass).

| 항목 | Claude–Codex | Claude–Gemini | Codex–Gemini | 세 모델 모두 |
| --- | --- | --- | --- | --- |
| verdict | 16/20 (80.0%) | 15/20 (75.0%) | 11/20 (55.0%) | 11/20 (55.0%) |
| shows | —(비교 없음) | 19/20 (95.0%) | —(비교 없음) | —(비교 없음) |
| word_from_picture | —(비교 없음) | 16/20 (80.0%) | —(비교 없음) | —(비교 없음) |
| no_extra | —(비교 없음) | 20/20 (100.0%) | —(비교 없음) | —(비교 없음) |
| people_ok | —(비교 없음) | 20/20 (100.0%) | —(비교 없음) | —(비교 없음) |
| no_text | 20/20 (100.0%) | 20/20 (100.0%) | 20/20 (100.0%) | 20/20 (100.0%) |
| style | 20/20 (100.0%) | 19/20 (95.0%) | 19/20 (95.0%) | 19/20 (95.0%) |
| **전체(항목 합)** | **56/60 (93.3%)** | **129/140 (92.1%)** | **50/60 (83.3%)** | **50/60 (83.3%)** |

## 그림별 verdict

| 그림 | Claude | Codex | Gemini | 세 모델 |
| --- | --- | --- | --- | --- |
| score | pass | pass | fail | 어긋남 |
| weather | pass | pass | pass | 일치 |
| play | pass | pass | pass | 일치 |
| bring | pass | pass | fail | 어긋남 |
| north | pass | pass | fail | 어긋남 |
| sound | pass | pass | fail | 어긋남 |
| shirt | pass | pass | pass | 일치 |
| alone | fail | pass | fail | 어긋남 |
| bake | pass | pass | pass | 일치 |
| hike | pass | pass | pass | 일치 |
| choose | pass | pass | pass | 일치 |
| lunch | pass | pass | fail | 어긋남 |
| use | fail | pass | fail | 어긋남 |
| take | fail | pass | fail | 어긋남 |
| ship | pass | pass | pass | 일치 |
| oil | pass | pass | pass | 일치 |
| home | fail | pass | fail | 어긋남 |
| clean | pass | pass | pass | 일치 |
| beach | pass | pass | pass | 일치 |
| south | pass | pass | pass | 일치 |
