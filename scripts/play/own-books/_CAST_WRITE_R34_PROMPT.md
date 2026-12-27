# 34차 ② — 열두 캐릭터의 책 글쓴이 지시 (작가 Claude · 2026-12-28)

목적: 아이가 무리를 만나는 장면(첫 무리 = 처음 · 둘째 무리 = 섬 3 마침 · 셋째 무리 = 섬 5 마침) 뒤 **열린 바다 책장 맨 앞**에 놓일 책. 캐릭터마다 짧은 책 한 권 — **그 캐릭터의 됨됨이와 지닌 것이 드러나는 하루**. 아이는 소리 없이 혼자 읽는다. 너는 글만 쓴다. 저장소·DB·네트워크를 바꾸지 않는다.

## 캐릭터

`D:/workspace/projects/vocaflow/worktrees/Vocaflow-play-method-admin/scripts/play/own-stories/heroes.json` 의 `cast.<이름>` — `name` · `animal` · `temper`(curious 호기심 · brave 씩씩 · calm 차분 · playful 장난) · `anchors`(생김새 닻 넷) · `look` · `carry`(지닌 것) · `way`(몸짓·버릇).
시트 그림도 Read 로 열어 본다: `D:/workspace/projects/vocaflow/worktrees/Vocaflow-play-world/docs/vocaflow-2.0/play-design-baseline/cast-<이름>.jpg`(핍은 `pip-stages.jpg`) · 열둘 한 장 `cast-groups.jpg`. **글에 쓰는 생김새·지닌 것은 시트에 실제로 있는 것만**(뿔 모양 · 깃털 색 · 연 · 등불 …). 사람 아님 — 동물 친구다.

## 낱말 (검사기가 그대로 잰다 — 유닛 맞춤 이야기와 같은 판정)

| 무리 | 캐릭터 | 단계 | 낱말 범위 파일(scratchpad r34) |
|---|---|---|---|
| 첫 무리 | Pip · Tug · Fen · Zig | 1 | `words-isl3.txt`(섬 3 끝 배운 낱말 + 기능어 39) |
| 둘째 무리 | Bix · Rok · Kol · Jot | 2 | `words-isl3.txt`(섬 3 마침에 만난다) |
| 셋째 무리 | Ren · Lum · Vox · Wim | 3 | `words-isl5.txt`(섬 5 마침에 만난다) |

파일 = `C:/Users/kille/AppData/Local/Temp/claude/ab709ecb0589c9ae/97589042-002c-4bd2-882f-a81d850d8126/scratchpad/r34/words-isl3.txt` · `words-isl5.txt`(한 줄에 한 낱말 · grep 으로 확인).
- 목록 낱말 + 복수·3인칭 -s/-es/-ies 만 같은 낱말로 센다. **-ed · -ing · 불규칙 꼴(has · went · said …)은 목록에 그 꼴이 있을 때만.** 줄임꼴은 풀어서 센다(don't → do + not · it's → it + is).
- 캐릭터 이름: 그 무리와 앞 무리의 이름은 쓸 수 있다(둘째 무리 책에 Pip 이 친구로 나와도 된다 · 앞선 주인공은 지닌 것을 들지 않는다).
- `premeet` 셋까지 — 지닌 것 낱말처럼 꼭 필요한 것만(예: feather · pinwheel · lantern). 되도록 0~2. 목록에 있으면 premeet 가 아니다.

## 모양

| 단계 | 겉 낱말(책 전체) | 쪽 | 쪽마다 문장 | 문장당 겉 낱말 |
|---|---|---|---|---|
| 1 | 50~144 | 6~10 | 1~2 | 8 이하 |
| 2 | 145~319 | 8~12 | 1~3 | 10 이하 |
| 3 | 320~739 | 10~16 | 1~4 | 12 이하 |

- 단계는 낱말 수로 정해진다 — 단계 2 는 145 이상, 단계 3 은 320 이상이어야 한다(가운데를 겨냥: 단계 1 ≈ 90 · 2 ≈ 200 · 3 ≈ 420).
- 3인칭(`Tug runs up the hill.`), 주인공 이름이 글에 나온다. 지금 시제가 쉽다.
- **됨됨이가 행동으로 보이게**: curious = 먼저 다가가 들여다보고 묻는다 · brave = 먼저 해 보고 남을 부른다 · calm = 가만히 보고 작게 움직이고 적는다 · playful = 빙글 돌고 장난으로 끝낸다. `way` 의 몸짓을 쪽 그림에 쓴다.
- **지닌 것이 하루 속에서 쓰인다**(Zig 의 바람개비가 바람을 알려 줌 · Lum 의 등불이 어두운 곳을 비춤 · Kol 의 공책 …). 하루의 흐름: 아침 → 일 하나 → 작은 막힘 → 됨됨이로 풂 → 저녁·잠. 끝은 따뜻하게.
- 겁·폭력·슬픈 끝·견주기·점수 없음. 상표·다른 작품 이름 없음. 사람 이름 없음.
- 쪽마다 `art` = 그 쪽 그림 요청(한국어 · 400자 이하): 첫머리에 `주인공 <Name>(시트 cast-<이름>.jpg 닻 그대로)` 를 쓰고 몸짓·표정·장소·물건. 글에 없는 것을 더하지 않는다. 앞 무리 친구가 나오면 그 시트 이름도 적는다.
- 질문 하나(책장 모양 — 근거 문장이 쪽 글에 그대로):
```json
"question": { "prompt_ko": "바람개비는 어느 그림에 있었나요?", "choices": [0, 3, 6], "answer": 1, "evidence": { "illustration": 3, "basis": "text", "quote": "Zig has a pinwheel." } }
```
  `choices` = 쪽 자리(0부터) 2~3 · 서로 그림이 다른 쪽 · `evidence.illustration` = `choices[answer]` · `quote` 160자 이하.

## 출력 · 스스로 검사

`C:/Users/kille/AppData/Local/Temp/claude/ab709ecb0589c9ae/97589042-002c-4bd2-882f-a81d850d8126/scratchpad/r34/books/cast-g<무리 1|2|3>.json`:
```json
{ "writer": "<실제 모델 이름>", "books": [
  { "id": "own-cast-<이름>", "kind": "cast", "who": "<이름 소문자>", "theme": "feelings", "title": "<영어 제목 · 목록 낱말과 이름만>", "title_ko": "<한국어 제목>",
    "summary_ko": "<줄거리 두 줄>", "premeet": [], "pages": [ { "n": 1, "text": "...", "art": "..." } ], "question": { ... } } ] }
```
`theme` 은 닫힌 목록 하나(`animals` · `family_friends` · `nature` · `feelings` · `school_play` · `home_town` · `stem` · `food` · `vehicles`). 모든 책이 `OK` 가 될 때까지 고친다:
```
node D:/workspace/projects/vocaflow/worktrees/Vocaflow-play-method-admin/scripts/play/own-books/own-books-check-r34.mjs <출력 파일>
```
마지막 답(짧게): 책마다 검사기 한 줄 · 쓴 premeet 와 까닭 · 열어 본 시트 그림 수.
