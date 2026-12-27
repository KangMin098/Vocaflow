# 21차 — 섬 3 보류 3편 마지막 다시 쓰기 (2026-12-25)

사용자 결정: 보류 3편(3-3 th · 3-21 긴 o · 3-23 ou·ow)을 한 번 더 다시 쓴다. 미리 만나기 낱말 최대 3개 허용.
글쓴이 claude-opus-5-5. DB·묶음 생성 없음.

| 편 | 고친 곳 | 미리 만나기 | 검사기 | Claude | Codex(gpt-6.3-astra) |
|---|---|---|---|---|---|
| 3-3 `unit-fit3-i3-l11-u3` | 'snow coat' → 'a blue coat', 날씨→고르기 짝 흐름 | 없음 | OK · 혼자 읽기★ · 파닉스 64.7% | pass | **fail** — 1쪽 'The weather is hot.' 해 그림만으로 더운 날씨 확인 불가 |
| 3-21 `unit-fit3-i3-l14-u3` | 양말·코트 'I need … to go' 삭제, 공원 가기 준비 흐름 | 없음 | OK · 혼자 읽기★ · 파닉스 88.9% | pass | **fail** — 1쪽 'old' 그림 확인 불가 · 7쪽 'Kick the ball low!' 동작 안 보임 |
| 3-23 `unit-fit3-i3-l14-u5` | 사물 나열 → 엄마 생일 꽃 찾기 흐름 | birthday · for | OK · 혼자 읽기 없음(96.9%) · 파닉스 51.4% | **fail** — 2쪽 'My house is in the town.' 위치 안 보임 | **fail** — 같은 2쪽 |

결과: 세 편 모두 두 AI 동시 통과가 아니다 → 13차 규칙대로 계속 보류(선택표·DB에 넣지 않음).

- Claude 판정은 사용자 지시로 글쓴이 세션이 직접 했다 — 독립 판정이 아니다(review-claude-r21.json `independence_note`).
- Codex 는 실제로 실행됨(codex-cli 0.169.0, 주간 한도 내). Gemini 길은 쓰지 않았다.
- Codex 지적은 모두 한 문장 단위(단정 → 생각·물음 말로 바꾸면 되는 종류)다. 추가 다시 쓰기는 사용자 결정 사항.

파일: `stories-isl3-r21.json` · `check-isl3-r21.txt` · `review-claude-r21.json` · `review-codex-r21.json` · `codex-judge-prompt.md` · `codex-r21-run.log`
