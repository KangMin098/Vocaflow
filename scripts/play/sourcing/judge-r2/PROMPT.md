# 섬 1 새 글감 — 두 번째 AI 판정(ai_review, 독립)

입력: `scripts/play/sourcing/island1-new-texts-20261221.json` 의 `candidates[]` (25권). 첫 판정자(Claude)의 판단 칸(find_count_fit · license_clear · commercial · adapt)은 참고하지 말고 원문을 직접 확인해 독립으로 판정한다.

책마다 `url` 원문 페이지(필요하면 같은 사이트의 라이선스 안내)를 직접 열어 확인한다. 읽기만 한다 — 다운로드·가입·로그인·양식 제출 금지. 열리지 않으면 `unknown` 으로 둔다(추측 금지).

판정 칸:
- `license_seen`: 페이지에서 본 라이선스 문구 그대로(짧게) 또는 null
- `license_ok`: CC BY(4.0 또는 3.0) 이고 상업 이용·개작 모두 허용이면 "yes", NC/ND/SA 또는 확인 불가면 "no"/"unknown"
- `island1_aloud`: 섬 1(7~9살 한국 첫 영어 학습자) 읽어 주기에 맞는가 — 쪽당 한두 짧은 문장, 그림이 뜻을 받침, 되풀이 문형. "yes"/"weak"/"no"
- `find_count`: 찾기·세기 놀이(가이드 팩)에 맞는가 "yes"/"weak"/"no"
- `content_ok`: 아이에게 부적절한 내용 없음 true/false
- `why`: 근거 한두 줄(쪽·문장)

출력: `scripts/play/sourcing/judge-r2/codex-answer.json` — `{ "model": "<실제 모델 이름>", "judged_at": "<ISO>", "books": [ { "title", "url", "license_seen", "license_ok", "island1_aloud", "find_count", "content_ok", "why" } ] }` 25권 모두.
