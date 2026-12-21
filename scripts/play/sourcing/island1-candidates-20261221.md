# 섬 1(구간 가) 읽어 주기 후보 — 2026-12-21 (B3)

- 방법: 읽기 전용 SELECT(쓰기 없음). 권리 = `playLicenseOk`(CC BY, NC·ND·SA 제외) + 카탈로그 `rights.verdict = pass`. 쪽 글 = `illustrations[].alt`.
- 판정: Claude(claude-opus-5-5)와 Codex CLI(`codex exec -s read-only`, 보고 모델 gpt-6.3-astra)가 18권을 따로 판정. 둘 다 통과한 것만 남김.
- 기준: 쪽당 한두 문장 · 그림이 뜻을 받침 · 되풀이 문형 · 아이 안전 · 찾기/세기 고리 가능.

## 숫자

| 항목 | 수 |
|---|---|
| kids + CC BY + 꾸러미 없음(가져온 책) | 28 |
| 판정한 글 있는 후보(연령 미판정 짧은 책 포함) | 18 |
| 두 AI 모두 통과 | **5** |
| 그 가운데 찾기·세기 고리 둘 다 가능 | **4** |
| 목표 | 16 → 30+ (14권 이상 더), 이끎 꾸러미 10+ |

## 합의 통과 5권

| 책 | id | 라이선스 | 카탈로그 단계 | 낱말 | Claude | Codex | 찾기·세기 |
|---|---|---|---|---|---|---|---|
| Egg (book_dash) | 64cadb30 | CC BY 4.0 · pass | - | 25 | 통과: 「My egg? / Not my egg.」 | 통과 | 둘 다 가능 — 맞는 알 찾기·알 세기 |
| Colours (lets_read) | ccf10fa6 | CC BY 4.0 · pass(삽화 제외 표시) | 1 | 45 | 통과: 「Now, her X is 색.」 | 통과 | 둘 다 가능 — 몸 부분·색 찾기 |
| Colours of a rainbow (ASB) | 2ba43555 | CC BY 4.0 · pass | 1 | 115 | 통과: 「The Nth colour is X.」 | 통과 | 둘 다 가능 — 색 물건 찾기·일곱 색 세기 |
| I want to! (book_dash) | 42f3b6eb | CC BY 4.0 · pass | - | 36 | 통과: 같은 세 낱말, 그림이 행동 | 통과 | 갈림(Claude 약함·Codex 불가) — 동작 짝짓기가 맞음 |
| Butterfly and Hornbill (lets_read) | 4ed95c0b | CC BY 4.0 · pass(삽화 제외 표시) | 1 | 145(본문 약 40) | 통과: 「A is smaller than B.」 | 통과 | 둘 다 가능 — 가장 큰/작은 것 찾기·나는 동물 세기 |

## 갈린 2권 (확정 안 함)

- Happy Akai — Claude 통과(한두 문장, 신발이 구체) / Codex 탈락(생각·의도, 문형 없음)
- Protect the Environment — Claude 통과(쪽당 한 문장) / Codex 탈락(되풀이 문형 없음)

## 둘 다 탈락 11권

Knight Times(문형 없음·추격/공격) · Alex's Super Medicine(긴 쪽·약 건네기) · Palesa loves plants(긴 대사) · The Big Juicy Apple(긴 운문·어려운 낱말) · Vayu, the wind(쪽당 3~4문장) · Dancing · Foxy Joxy(속임·발로 차기) · Bounmy Has Changed(질식 악몽) · The cooking game(친구를 죽여 먹음) · Why Hippos Have No Hair(복수로 태움) · The Little Plant(빽빽한 정보글).

## 판정 전에 뺀 것

- 이미 다른 판으로 꾸러미가 있는 중복 6권: Come Back, Cat! · The Best Nest · Hippo Wants to Dance · I Will Help You · The Moon and the Cap · A Beautiful Day
- 보관: Counting cats(중복) · Hello, baby!(비영어)
- 글 없이 들어온 ASB 7권(word_count 0): I like(L1) · Out in the garden(L1) · What do you see?(L2) · Nothing must happen(L2) · All about drums · Baby who cried · Crossing the river
- 본문 없는 L0~2 대기/실패: Snip · Counting Animals · Teeth · Mango Lick! · Goldfish Genius · Picnic on Grass · What Would You Like to Drink? · Paint Day, Plant Day · With You, Ma · Thato's Birthday Surprise · The Very Wiggly Tooth 외 StoryWeaver L1 실패분

## 꾸러미에 넣기 전 막힌 것

1. 가져온 kids CC BY 책이 바닥났다 — 30권에 필요한 14권 이상은 판정이 아니라 **새 본문 가져오기**가 먼저다.
2. ASB 7권은 쪽 글을 다시 받아야 판정할 수 있다(그림만이 아니라 글이 빠진 것일 수 있음).
3. 위 L0~2 대기·실패 11권 이상은 본문이 없다.
4. StoryWeaver L0/1 카탈로그는 권리 hold 2,147 + 미판정 3,167 — 본문 `/read` 401(a5-storyweaver-hold 참고).
5. 합의 5권 가운데 I want to! · Butterfly and Hornbill 은 age_band 가 비어 있어 아이용 판정이 먼저이고, Butterfly 는 마지막 인도네시아어 쪽을 빼야 한다. Colours · Butterfly 의 lets_read 삽화 제외 표시는 기존 꾸러미 167권에도 있어 새 차단은 아니다.
