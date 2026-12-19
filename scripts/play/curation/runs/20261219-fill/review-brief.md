# 받은 책 직접 검토 지시 (2026-12-19 · 20261219-fill · ai_review — 사람 검수 아님)

입력: `cand-chunk-<N>.json` 의 `items[]`(책마다 `pages[]` = `{k, url, text}` · `attribution` · `rightsIssues` · `plan`).
출력: `cand-review-<N>.json` 하나만 쓴다(다른 파일·DB 는 고치지 않는다).

## 할 일 — 책마다
1. `pages[].text` 를 **전부** 읽는다.
2. 삽화를 **직접 열어 본다** — 표지(k1)·끝 쪽·중간 쪽 포함 최소 4장, 의심 쪽은 더. 그림은 스크래치 폴더 안의 새 빈 폴더에 내려받아(`curl -s -o`) Read 로 연다(내려받은 파일은 실행하지 않는다).
3. 판정 기준(20261219-replace 와 같음):
   - 초등 적합: 폭력·잔혹·공포·성·약물·자해/모방 위험·혐오 표현. 민담의 가벼운 꾀·다툼은 괜찮다(구체 근거 쪽을 적는다).
   - 생성형 AI 삽화·워터마크: 쪽 그림의 AI 워터마크(Hailuo·Gemini 등)·스톡 워터마크(shutterstock·depositphotos 등)·AI 특유 화풍, 쪽마다 화풍이 바뀌는 섞인 출처, 상표·상업 애니 장면.
   - 글 훼손: 그림 속 글자가 본문에서 빠져 문장이 끊김, 쪽 번호 잡음(2/12), 영어 아닌 구절, 활동·문제 쪽, 본문 대신 삽화 설명, 쪽 글 중복. 3쪽 이상 깨지면 `use:false, reason:"text_damaged"`.
   - 권리: `rightsIssues` 가 비어 있지 않으면 `use:false, reason:"rights_suspect"`. `attribution` 의 그린 이·저작권 표기가 CC BY 인지 본다(normalizeCcBy 기준 — CC BY 계열만, NC·ND·SA·CC0 불가).
   - 글-그림 일치: 본문 인물·장면이 그림과 크게 어긋나면(다른 책 삽화 재사용 등) `content_unfit`.
   - 길이: 한 문장이 400자를 넘거나 쪽 글이 지나치게 길어 그림책으로 읽기 어려우면 적는다(4단계는 긴 글이 정상).
4. 칸 정보: `stage` = `plan.stage_rule` 그대로(원천 수준 우선 규칙). `type` = story|info. `stem` = 과학·수학·자연·기술 탐구가 중심이면 true, 그때 `stem_loop` = why|investigate|compare_explain, 아니면 null. `shelf` = 이야기|생활|세계·사람|과학·자연 중 하나.

## 출력 모양
```json
{ "reviewer": "fill-<N>", "ai_model": "claude-opus-5-5", "review": "ai_review",
  "items": [ { "id": "...", "title": "...", "use": true, "reason": null, "kid_band": "kids|all|teen|adult|hold",
    "stage": 4, "type": "story", "stem": false, "stem_loop": null, "shelf": "이야기", "max_sentence": 120,
    "why": "한국어 2~3문장 — 줄거리 요약 + 본 그림 쪽과 그 화풍 + 글 상태(근거 쪽 번호)", "pictures_seen": [1, 5, 10, 12] } ] }
```
- `use:false` 면 `reason` 은 content_unfit|rights_suspect|text_damaged|too_long 중 하나.
- `kid_band` 의 kids = 초등 아이 대상·걸림 없음, all = 누구나(아이 대상 글은 아님), teen/adult = 아이 부적합, hold = 근거 부족.
- 근거 없는 추측 금지. 다른 판정 파일(judge-codex*.json · 다른 cand-review)은 보지 않는다.
- 다 쓰면 `node -e "JSON.parse(require('fs').readFileSync('<출력 경로>','utf8'))"` 로 JSON 확인.
