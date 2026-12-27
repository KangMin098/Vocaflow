# everyEn Play — 나중에 목록 (D3 이야기 영상 줄)

- 2026-12-27 D3: 섬 1 이야기 영상 v2 여섯 편 완료(`retime.py`, 커밋 ceb59d45a). 길이 20.7~27.9초라 목표 22~25초를 양쪽으로 조금 벗어난다(꼬리만 자르는 방식의 한계).
- 남은 아홉 편(sky-things · colors · numbers · animals · my-room · body-friends · breakfast · hands-help · feet-go): 쪽 그림 전부 통과, 낭독도 꾸러미 narration_v2 에 문장 전부 있음 — 대응표 `art-src/game/story-anim/narration-plan.json`(책 id · 문장 url · sha256 · 초). 굽는 일은 편마다 오려낼 상자와 장면 코드(`cuts4.py`·`four.py` 식)가 새로 드는 일이라 한 스크립트로 못 굽는다. 틀(장면 종류)을 정한 뒤 밤에 돌린다.
- 섬 2: 쪽 그림이 전부 통과한 이야기가 아직 없다(snack-party 1/6, 나머지 0). 그림 줄(D1) 뒤로 넘긴다.
- 올리기 목록: mp4 는 git 밖. 새 판 파일명·sha256 은 `stories.json` 에 있다.
- 2026-12-27 17:35 방향 전환(D3): 놀이 개발판(소리 잇기 여섯 쌍 · 태엽새 공방 · 놀이 10·11)은 지금 상태로 두고 넓히지 않는다. 놀이는 D2 가 맡는다.
- 300초 수집 · 완청 측정 · 독립 검토 · 실기기 확인은 하지 않는다(나중에). 수집물 `output/play-world-b/`(83MB)는 git 밖이다.
- 2026-12-27 18:10 D3 → 섬 5 그림 맡음(차례 놓기 장면 + 낱말 그림). 목록: `art-src/game/scenes-isl5/scenes.json`(활동 34 · 장면 102 · 서로 다른 (낱말, 문장) 44쌍), `art-src/game/words-isl5/words.json`(낱말 그림 54, 그중 장면 낱말 43). 문장 틀은 Look at the X.(56) · I can X.(32) · It is X.(14) 셋뿐이라 장면 그림 = 그 낱말의 수달 그림 한 장이고, 102 파일은 44장을 복사해 채운다. 그리기 전체는 낱말 그림 54 + 장면 낱말 1 ≈ 아홉 칸 시트 여섯~일곱 장.
- **막힘(18:10)**: Claude in Chrome 확장이 연결되지 않아 ChatGPT 웹에서 그릴 수 없다. 연결되면 `words-isl4/HANDOFF.md` 의 말로 이어서 시작한다. 다른 모델 판정과 자동 검사는 그 뒤.
- **2026-12-27 18:5x 섬 5 그림(D3, Codex 그림 생성)**: 낱말 그림 55장(아홉 칸 시트 일곱 장, 장당 58~86초) → `art-src/game/words-isl5/pics/*.webp` 480² 투명 · 장면 102 파일(44장 합성+복사) → `art-src/game/scenes-isl5/out/<장면 이름>.webp` 960×640(섬 5 책상 무대 위 낱말 그림).
- 첫 시도 통과: 시트 7장 중 6장. 고친 것: 역 하나(시계 문양 → 시계 없이 다시, 둘째 시도 통과). 자동 검사(빈 칸·칸 넘음·크기·가장자리) 55/55 통과, 다른 모델(gpt-6-luna, ai_review) 55/55 통과 — 판정자가 내 접촉 시트의 번호와 회색 바탕을 그림 글자·바탕으로 읽어 지침에 두 줄을 더해 다시 돌렸다.
- 하지 않은 것: 장면 102장 자체의 별도 판정(통과한 그림 + 기존 무대 합성이라 생략), 앱 화면에 넣어 보기, 자산 표 등록(구현 세션 몫). 원본 시트(raw/ 13MB)도 커밋에 들어 있다. 재현: `words-isl5/gen.mjs` → `cut.py` → `judge.mjs`, `scenes-isl5/compose.py`.
- **2026-12-27 19:40 D3 맡은 것(게시판 대신 여기)**: 섬 3 낱말 그림 남은 133(`words-isl3b`) · 섬 2 큰 판 29(`words-isl2-large`) · 섬 6 차례 놓기 장면 360(`scenes-isl6`, D1 의 낱말 그림 106 위에 합성 — D1 은 장면을 하지 않는다고 확인) · 섬 6 낱말 그림 5(engine furniture pattern press valley, `words-isl6b` — D1 의 106 에 빠져 있었다). Codex 사용량 60% 중단 조건은 사용자가 없앴다(19:30).
- 섬 6 장면: 338/360 합성·커밋. 나머지 22 는 위 다섯 낱말 그림이 나오면 `python compose.py` 한 번.
- 섬 6 낱말판 `words-NN.webp` 7장은 앱 목록 차례(STORY_ISLAND_ART_ORDER)가 있어야 맞게 짠다 — 아직 안 했다.
- **섬 2 큰 그림 29(`words-isl2-large`, 2026-12-27)**: 29장 그림 33분(한 장 약 68초). 자동 검사 28/29 통과(`train` 만 원본 1774×887 — 짧은 변 1024 미만, 정사각으로 한 번 다시 그린다). 다른 모델(gpt-6-luna, ai_review) 29/29 통과. 1024² 투명 webp 는 `pics/`, 원본 raw 는 커밋에 넣지 않았다. 재현: `gen.mjs` → `post.py` → `judge.mjs`.
