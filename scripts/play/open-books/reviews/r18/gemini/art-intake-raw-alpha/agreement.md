# 그림 판정 세 모델 일치율 (r18 참고 · 투명 칸을 눕히지 않고 보낸 첫 실행(쓰지 않음))

- 단위: 그림 한 장(낱말 그림 · packet isl3-words-40 · commit ada624976) 20장
- 고른 법: judge-ledger.json 에 codex·claude 판정이 모두 있는 isl3-words-40 그림 40장 중 sha256(그림 sha256) 오름차순 앞 20장(judge.mjs pick) — Claude·Codex 가 어긋난 5장 중 4장(take·alone·home·use)이 들어 있다
- 모델: Claude claude-opus-5-5 · Codex default · Gemini gemini-3.8-flash
- Codex 칸 대응: style·no_text 는 Codex 시트 검사 값(시트 한 장에 하나 · 그림마다 같음), shows·word_from_picture·no_extra·people_ok 는 Codex 칸이 없어 Claude–Gemini 만 셌다.
- 판정: Claude–Gemini verdict 일치 10/20 = 50.0% → 90% 미만: 아직 Codex 를 Gemini 로 바꾸지 않음

| 항목 | Claude–Codex | Claude–Gemini | Codex–Gemini | 세 모델 모두 |
| --- | --- | --- | --- | --- |
| verdict | 16/20 (80.0%) | 10/20 (50.0%) | 6/20 (30.0%) | 6/20 (30.0%) |
| shows | —(비교 없음) | 19/20 (95.0%) | —(비교 없음) | —(비교 없음) |
| word_from_picture | —(비교 없음) | 16/20 (80.0%) | —(비교 없음) | —(비교 없음) |
| no_extra | —(비교 없음) | 17/20 (85.0%) | —(비교 없음) | —(비교 없음) |
| people_ok | —(비교 없음) | 17/20 (85.0%) | —(비교 없음) | —(비교 없음) |
| no_text | 20/20 (100.0%) | 20/20 (100.0%) | 20/20 (100.0%) | 20/20 (100.0%) |
| style | 20/20 (100.0%) | 15/20 (75.0%) | 15/20 (75.0%) | 15/20 (75.0%) |
| **전체(항목 합)** | **56/60 (93.3%)** | **114/140 (81.4%)** | **41/60 (68.3%)** | **41/60 (68.3%)** |

## 그림별 verdict

| 그림 | Claude | Codex | Gemini | 세 모델 |
| --- | --- | --- | --- | --- |
| score | pass | pass | fail | 어긋남 |
| weather | pass | pass | pass | 일치 |
| play | pass | pass | fail | 어긋남 |
| bring | pass | pass | fail | 어긋남 |
| north | pass | pass | fail | 어긋남 |
| sound | pass | pass | fail | 어긋남 |
| shirt | pass | pass | fail | 어긋남 |
| alone | fail | pass | fail | 어긋남 |
| bake | pass | pass | fail | 어긋남 |
| hike | pass | pass | pass | 일치 |
| choose | pass | pass | fail | 어긋남 |
| lunch | pass | pass | pass | 일치 |
| use | fail | pass | fail | 어긋남 |
| take | fail | pass | fail | 어긋남 |
| ship | pass | pass | pass | 일치 |
| oil | pass | pass | fail | 어긋남 |
| home | fail | pass | fail | 어긋남 |
| clean | pass | pass | pass | 일치 |
| beach | pass | pass | pass | 일치 |
| south | pass | pass | fail | 어긋남 |
