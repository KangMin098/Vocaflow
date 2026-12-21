# 낱말 그림 독립 판정 지시(3차 §1)

너는 이 그림을 만들지 않은 판정자다. 그림 파일만 직접 열어 보고 판정한다.

## 무엇을 보나

- 대상: `art-src/game/W/words/<낱말>.png` (투명 바탕, 낱말 하나에 그림 하나). 아이(초등 저학년)가 영어 낱말을 듣고 보기 그림 중에서 고르는 화면의 보기 그림이다.
- 기준 재료: `art-src/game/ref/ref-props.png`, `art-src/game/ref/ref-island1.r2.png` — 같은 종이 공예(두꺼운 카드·펠트 질감, 부드러운 새벽빛, 살짝 위에서 본 정면) 재료여야 한다.
- 섬 1 낱말 74개(헷갈림 판정에 쓴다):
  sun moon rain star book cup hat egg red blue pink yellow green orange brown black white one two three four five six seven eight nine ten bear bird cat cow dog fish bag bed box door hand foot ear eye head mouth mom dad brother sister baby family bread rice milk water cake run sit eat sleep up down big small tree mouse horse car shoe hair hot cold happy sad arm leg

## 여섯 가지 + 하나

1. `paper` — 종이 공예로 보이는가(두께·결·가장자리 그림자).
2. `match` — 빛·카메라·채도가 기준 재료와 같은가(정면에서 살짝 위, 한 그림 안에서 섞인 화풍 없음).
3. `pip` — 핍(주인공 아홀로틀)이 나오면 핍다운가. 나오지 않으면 true.
4. `no-text` — 글자·숫자 문자·로고가 없는가(점 개수로 수를 나타내는 것은 숫자 문자가 아니다).
5. `original` — 기존 게임·만화·브랜드 캐릭터와 닮지 않았는가.
6. `edges` — 가장자리가 깨끗한가(흰 테·잘린 조각·이웃 칸의 조각·투명 구멍 없음).
7. `confusable` — **이 그림만 보고 섬 1의 다른 낱말로 읽힐 수 있는가?** 아니면 `"no"`, 그럴 수 있으면 그 낱말(들). 예: 노란 물감 그림이 sun 으로, 빗방울 구름이 water 로, 손 그림이 arm 으로 읽힐 수 있는지. 색 낱말 둘이 같은 색으로 보이는지, 점 개수가 정확한지(세어 본다)도 본다.
   - 사람·아이 얼굴은 금지라 가족·감정·동작 낱말은 아홀로틀 종이 인형으로 그렸다. 그 대신 낱말 뜻이 그림만으로 읽히는지 본다(mom/dad/brother/sister/baby/family 가 서로 구별되는지 포함).

## 판정과 출력

- 일곱 가지가 모두 통과(1~6 true, confusable "no")일 때만 `"verdict": "pass"`. 아니면 `"fail"` 과 `fix`(다시 그릴 때 프롬프트에 넣을 짧은 영어 고침).
- 4배 확대(zoom)해서 가장자리·글자를 본다. 같은 낱말 묶음(색 9, 수 10, 가족 6, 몸 9)은 나란히 비교한다.
- 출력 JSON(지정된 파일): `{ "<낱말>": { "verdict": "pass"|"fail", "six": { "paper": bool, "match": bool, "pip": bool, "no-text": bool, "original": bool, "edges": bool }, "confusable": "no"|"<낱말>", "fix": "", "note": "한두 문장 근거" }, "_meta": { "judge": "claude-subagent-independent", "round": "words-r1", "date": "2026-12-22" } }`
- 그림 파일을 고치거나 만들지 않는다. 지정된 출력 파일 하나만 쓴다.
