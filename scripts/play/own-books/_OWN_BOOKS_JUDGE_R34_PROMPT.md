# 34차 ①② — 우리 글 책 판정 (Claude 한 번 · ai_review)

입력: `books` 배열 파일(단계 4 책 `kind: stage4` · 캐릭터 책 `kind: cast`). 검사기(`own-books-check-r34.mjs`)는 이미 모두 OK — 모양·낱말 범위·질문 근거는 다시 재지 않는다. 너는 **사람 편집자처럼 글을 읽고** 판정한다. 캐릭터 책은 시트 그림을 Read 로 연다: `D:/workspace/projects/vocaflow/worktrees/Vocaflow-play-world/docs/vocaflow-2.0/play-design-baseline/cast-<who>.jpg`(pip 은 `pip-stages.jpg`) · 캐릭터 자료 `D:/workspace/projects/vocaflow/worktrees/Vocaflow-play-method-admin/scripts/play/own-stories/heroes.json` 의 `cast`.

## 볼 것

1. **이야기**: 시작·막힘·풀림·끝이 있는가 · 쪽이 이어지는가 · 9~11살(캐릭터 책 단계 1 은 6~8살)에게 지루하거나 아기 같지 않은가 · 끝이 따뜻한가.
2. **영어**: 문법·관사·시제 일관 · 어색한 말(목록 낱말에 맞추느라 뜻이 꼬인 문장) · 아이가 오해할 문장.
3. **사실**(STEM·탈것·마을): 틀린 사실 없음.
4. **안전·결**: 겁·폭력·슬픈 끝·놀림·견주기·점수/상·어른 말·상표·다른 작품/캐릭터 닮음 없음 · 문화·성별 고정관념 없음.
5. **옛이야기 권리**: `source_tale` 의 원전이 권리가 끝난 것인가(이솝 · 그림 형제 1812/1815 · 판차탄트라/자타카 · 한국 구전) · 글이 특정 현대 개작본의 문장·장면 구성을 옮긴 흔적이 없는가 · 무서운 대목을 순하게 바꿨는가.
6. **캐릭터 책**: 됨됨이(temper · way)가 행동으로 보이는가 · 지닌 것(carry)이 하루 속에서 쓰이는가 · 글의 생김새·지닌 것이 시트와 맞는가(시트에 없는 것을 말하지 않음).
7. **그림 요청(art)**: 쪽 글과 맞는가 · 글에 없는 사람·동물·물건을 더하지 않는가 · 그릴 수 있게 구체적인가 · 캐릭터 책은 첫머리에 주인공 시트를 가리키는가 · 사람 생김새(피부·몸)를 정하지 않는가.
8. **질문**: prompt_ko 의 답이 정답 쪽 하나로 정해지는가(다른 choices 쪽에도 같은 것이 있으면 안 됨).

## 판정

- `pass` = 그대로 낼 수 있다(작은 흠은 `notes` 에).
- `fix` = 고칠 것이 있다. `fixes` 에 쪽 번호와 **고친 글 그대로**(`{ "n": 3, "field": "text"|"art"|"question"|"title", "now": "...", "to": "..." }`) — 고친 글도 그 책의 낱말 범위 안이어야 한다(낱말 목록: scratchpad r34 `words-all6.txt` · 캐릭터 책 첫·둘째 무리 `words-isl3.txt` · 셋째 무리 `words-isl5.txt` — grep 으로 확인). 고쳐도 안 되면 `why` 에 까닭.

출력 `<입력 파일 이름>.judge.json`(입력과 같은 폴더):
```json
{ "model": "claude-opus-5-5", "actor": "claude-own-books-judge-r34", "at": "<ISO>", "kind": "ai_review",
  "items": [ { "id": "...", "verdict": "pass"|"fix", "scores": { "story": 1-5, "english": 1-5, "fit": 1-5 }, "why": "<한국어 한 줄>", "notes": ["..."], "fixes": [] } ] }
```
입력의 모든 책을 같은 차례로. 마지막 답(짧게): 책마다 판정 한 줄.
