# everyEn Play — 나중에 목록 (D3 이야기 영상 줄)

- 2026-12-27 D3: 섬 1 이야기 영상 v2 여섯 편 완료(`retime.py`, 커밋 ceb59d45a). 길이 20.7~27.9초라 목표 22~25초를 양쪽으로 조금 벗어난다(꼬리만 자르는 방식의 한계).
- 남은 아홉 편(sky-things · colors · numbers · animals · my-room · body-friends · breakfast · hands-help · feet-go): 쪽 그림 전부 통과, 낭독도 꾸러미 narration_v2 에 문장 전부 있음 — 대응표 `art-src/game/story-anim/narration-plan.json`(책 id · 문장 url · sha256 · 초). 굽는 일은 편마다 오려낼 상자와 장면 코드(`cuts4.py`·`four.py` 식)가 새로 드는 일이라 한 스크립트로 못 굽는다. 틀(장면 종류)을 정한 뒤 밤에 돌린다.
- 섬 2: 쪽 그림이 전부 통과한 이야기가 아직 없다(snack-party 1/6, 나머지 0). 그림 줄(D1) 뒤로 넘긴다.
- 올리기 목록: mp4 는 git 밖. 새 판 파일명·sha256 은 `stories.json` 에 있다.
- 2026-12-27 17:35 방향 전환(D3): 놀이 개발판(소리 잇기 여섯 쌍 · 태엽새 공방 · 놀이 10·11)은 지금 상태로 두고 넓히지 않는다. 놀이는 D2 가 맡는다.
- 300초 수집 · 완청 측정 · 독립 검토 · 실기기 확인은 하지 않는다(나중에). 수집물 `output/play-world-b/`(83MB)는 git 밖이다.
- 2026-12-27 18:10 D3 → 섬 5 그림 맡음(차례 놓기 장면 + 낱말 그림). 목록: `art-src/game/scenes-isl5/scenes.json`(활동 34 · 장면 102 · 서로 다른 (낱말, 문장) 44쌍), `art-src/game/words-isl5/words.json`(낱말 그림 54, 그중 장면 낱말 43). 문장 틀은 Look at the X.(56) · I can X.(32) · It is X.(14) 셋뿐이라 장면 그림 = 그 낱말의 수달 그림 한 장이고, 102 파일은 44장을 복사해 채운다. 그리기 전체는 낱말 그림 54 + 장면 낱말 1 ≈ 아홉 칸 시트 여섯~일곱 장.
- **막힘(18:10)**: Claude in Chrome 확장이 연결되지 않아 ChatGPT 웹에서 그릴 수 없다. 연결되면 `words-isl4/HANDOFF.md` 의 말로 이어서 시작한다. 다른 모델 판정과 자동 검사는 그 뒤.
