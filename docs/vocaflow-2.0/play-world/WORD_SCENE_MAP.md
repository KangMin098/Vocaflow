# 낱말 → 장면 연결표

> 만든 날 2026-12-25 · 판단은 코드 하나(`motion/day/word-scenes.ts`)가 하고, 이 문서는 그 결과다. 규칙이 바뀌면 다시 뽑는다.
> 센 자료는 코드의 코스(`buildIslandOne` · `buildLetterIsland`)다. DB 에 발행된 코스와 같은지는 대조하지 않았다.

## 규칙

1. 방금 끝낸 활동에서 **아이가 다룬 낱말**만. 보기로 스친 낱말은 쓰지 않는다.
2. 하루(코스 하나)에 **둘까지**. 이어진 두 활동 뒤에 잇달아 넣지 않는다.
3. **마지막 활동 뒤에는 넣지 않는다.** 거기는 「한 번 더」 · 유닛 깃발 · 마침 화면의 자리다.
4. 앱은 그 활동의 **첫 응답을 맞혔을 때만** 띄운다(앱 세션이 정함, `6a16cb53e`). 그래서 맞고 틀림을 남기지 않는 활동(카드 보기 · 챈트 · 그림 짝 · 빙고 · 따라 말하기 · 따라 쓰기 · 책) 뒤에는 잡지 않는다. 아래 표는 다 맞힌 날의 모습이다. 상이 아니라 뜻이고, 기록과 보상을 만들지 않는다.
5. 유닛 **첫째 날**에는 sit · sad · leg · mouse · rice 를 먼저 잡는다(`LATE`). 첫 이틀의 끝 자리에만 나와, 그대로 두면 앞선 낱말에 밀려 한 번도 나오지 않는다. 섬 1 의 뜻 장면은 모두 한 번은 나온다(시험이 지킨다).
6. 소리는 그 활동이 이미 쓰는 녹음이다.
7. 2초 안에 준비되지 않으면 보여 주지 않고 넘어간다. 화면을 누르면 끝 모습으로 건너뛴다.

## 어떤 낱말에 어떤 장면

| 장면 | 낱말 |
| --- | --- |
| 날씨 `WeatherWord` | sun · moon · star · rain · snow · wind · hot · cold |
| 동물 `AnimalWord` | horse · cow · bird · fish · mouse · cat · dog · bear |
| 몸 `BodyWordScene` | head · hand · eye · mouth · ear · foot · arm · leg |
| 색 `ColorWordScene` | red · blue · green · yellow · orange · pink · brown · black |
| 동작 `DoWordScene` | run · sit · eat |
| 가족 `FamilyWordScene` | mom · dad · baby · brother · sister · family (앱의 가족 낱말 그림을 그대로 쓴다) |
| 먹을 것 `FoodWordScene` | egg · milk · water · rice |
| 집과 정원 `HomeWordScene` | bed · tree |
| 기분 `FeelWordScene` | happy · sad |
| 크기 `SizeWordScene` | big · small |
| 크레인 `CraneWord` | up · down |
| 굽기 `OvenBake` | bread · cake |
| 세기 `CountScale` | one · two · three · four · five (컵을 올린다 — 첫 유닛에서 만난 물건) |
| 물건 기계 `ItemMachine` | book · cup · hat · bag · box · shoe · car (뜻이 옅어 다른 장면이 없을 때만) |
| 낱말 만들기 `WordBuild` | 글자를 다루는 활동(`letter-tiles` · `missing-letter` · `spell-pick` · `read-pick` · `write-picture`)의 낱말 가운데 한 조각이 한 소리이고 그림이 있는 것 |
| 글자 바꾸기 `WordSwap` | `word-change` 가운데 조각 하나만 바뀌고 두 그림이 다 있는 것 |
| 더 많이 · 건네주기 · 넣기 | more · give · in (섬 3·4 코스가 녹음과 함께 넘기면 나온다) |

## 날마다 무엇이 나오나

숫자는 몇째 활동 뒤인지다. 「1 sun」은 첫 활동을 마친 뒤 해가 뜬다는 뜻이다.

### 섬 1 — 150일 가운데 146일, 장면 152번

| 유닛 | 1일 | 2일 | 3일 | 4일 | 5일 |
| --- | --- | --- | --- | --- | --- |
| 하늘과 내 물건 `sky-things` | 1 sun | 1 rain | 1 book | 1 hat | 1 red · 3 egg |
| 색깔 정원 `colors` | 1 red | 1 blue | 1 yellow | 1 green | 1 orange |
| 하나부터 열까지 `numbers` | 1 one · 3 two | 1 three · 3 four | 1 five | — | — |
| 동물 친구들 `animals` | 1 bear | 1 cat | 1 dog | 1 fish | 1 bird · 3 moon |
| 내 방에서 `my-room` | 3 bed | 3 bed | 2 book | 1 cup | 1 book |
| 소풍 되짚기 `first-picnic` | 2 moon | 2 one | 2 bag | 1 cup · 3 moon | 1 bag |
| 내 몸 친구 `body-friends` | 2 hand | 2 ear | 2 head | 1 mouth | 1 head |
| 우리 가족 `my-family` | 2 mom | 2 brother | 2 baby | 1 family | 1 baby |
| 아침 식탁 `breakfast` | 3 rice | 2 milk | 2 egg | 1 cake | 1 egg |
| 같이 움직여 `move-together` | 3 sit | 2 eat | 2 up | 1 down | 1 up |
| 크고 작은 세상 `big-small` | 2 big | 2 tree | 2 horse | 2 horse | 1 horse |
| 하루 되짚기 `everyday-review` | 2 hand | 2 bread | 2 big | 1 small | 1 big |
| 외출 준비 `dress-up` | 2 hat | 2 bag | 2 head | 1 foot | 1 head |
| 동물의 집 `animal-homes` | 3 mouse | 2 cat | 2 cow | 1 bird | 1 cow |
| 따뜻하고 시원해 `warm-cold` | 2 hot | 2 sun | 2 milk | 1 water | 1 milk |
| 마음 날씨 `feelings` | 3 sad | 2 family | 2 mom | 1 dad | 1 mom |
| 정원 산책 `garden-trip` | 2 tree | 2 yellow | 2 rain | 2 rain | 1 rain |
| 바깥 되짚기 `outside-review` | 2 hat | 2 horse | 2 happy | 1 tree | 1 happy |
| 손으로 함께 `hands-help` | 2 hand | 3 arm | 2 cup | 2 cup | 1 cup |
| 발로 출발 `feet-go` | 3 leg | 2 run | 2 up | 1 down | 1 up |
| 보고 들어요 `look-listen` | 2 eye | 2 mouth | — | 1 hand | — |
| 낮에서 밤으로 `night-day` | 2 sun | 2 star | 2 bed | 1 baby | 1 bed |
| 간식 잔치 `snack-party` | 2 cake | 2 milk | 2 egg | 1 happy | 1 egg |
| 함께 되짚기 `together-review` | 3 leg | 2 eye | 2 cake | 1 happy | 1 cake |
| 알록달록 내 방 `color-room` | 2 red | 2 green | 2 bed | 2 bed | 1 bed |
| 소풍에서 세기 `count-picnic` | 2 one | 2 three | 2 cup | 1 bread | 1 cup |
| 가족 나들이 `family-trip` | 2 family | 2 dad | 2 car | 1 tree | 1 car |
| 동물 다시 듣기 `animal-sounds` | 2 bear | 2 horse | 2 fish | 1 cow | 1 fish |
| 반대말 놀이 `opposite-play` | 2 up | 2 big | 2 hot | 1 cold | 1 hot |
| 소리 섬 되짚기 `island-review` | 2 red | 2 family | 2 cold | 1 happy · 3 family | 1 cold |

### 섬 2 — 150일 가운데 19일, 장면 19번

| 유닛 | 1일 | 2일 | 3일 | 4일 | 5일 |
| --- | --- | --- | --- | --- | --- |
| s 소리 `i2-l06-u1` | — | — | — | — | 1 snow |
| a 소리 `i2-l06-u2` | — | — | — | — | — |
| t 소리 `i2-l06-u3` | — | — | — | — | — |
| p 소리 `i2-l06-u4` | — | — | — | — | — |
| i·n 소리 `i2-l06-u5` | — | — | — | — | — |
| s a t p i n 되짚기 `i2-l06-u6` | — | — | — | — | — |
| c·k 소리 `i2-l07-u1` | — | — | — | 1 cold | — |
| e 소리 `i2-l07-u2` | — | — | — | 1 leg | — |
| h 소리 `i2-l07-u3` | — | — | — | 1 hat | — |
| r·m 소리 `i2-l07-u4` | — | — | — | — | — |
| d 소리 `i2-l07-u5` | — | — | — | — | — |
| c k e h r m d 되짚기 `i2-l07-u6` | — | — | — | — | — |
| g 소리 `i2-l08-u1` | — | — | — | — | — |
| o 소리 `i2-l08-u2` | — | — | — | — | — |
| u 소리 `i2-l08-u3` | — | — | — | — | — |
| l·f 소리 `i2-l08-u4` | — | — | — | — | — |
| b 소리 `i2-l08-u5` | — | — | — | — | — |
| g o u l f b 되짚기 `i2-l08-u6` | — | — | — | — | — |
| j·z 소리 `i2-l09-u1` | — | — | — | — | — |
| w·v 소리 `i2-l09-u2` | — | — | — | — | — |
| y·x·qu 소리 `i2-l09-u3` | — | — | — | 1 box | — |
| 글자 이름 A~M `i2-l09-u4` | — | — | — | 1 dog | — |
| 글자 이름 N~Z `i2-l09-u5` | — | — | — | — | — |
| j z w v y x qu · 글자 이름 되짚기 `i2-l09-u6` | — | — | — | — | — |
| 짧은 a 이어 읽기 `i2-l10-u1` | — | — | 2 hat | — | — |
| 짧은 i 이어 읽기 `i2-l10-u2` | — | 3 big | — | 3 sit | — |
| 짧은 o 이어 읽기 `i2-l10-u3` | — | 3 hot | 3 hot | — | 4 box |
| 짧은 u 이어 읽기 `i2-l10-u4` | 3 up | 3 run | — | 2 run | 4 cup |
| 짧은 e 이어 읽기 `i2-l10-u5` | — | — | 2 bed | 3 red | 2 leg |
| CVC 이어 읽기 되짚기 `i2-l10-u6` | — | — | — | — | — |

섬 3 은 그림이 있는 낱말이 거의 없어 150일 가운데 2일뿐이다. 그림이 생기면 `WordBuild` · `WordSwap` 이 저절로 는다.

## 아직 장면이 없는 낱말 — 다음에 만들 차례

섬 1 의 활동에 나오는데 장면이 없는 낱말을 셌다(괄호 = 활동 수, 많은 차례).

hair(3) · nine(2) · door(2) · six(1) · seven(1) · eight(1)

(숫자는 묶음 U 에서 다시 셌다.)

- **비어 있는 유닛 없음.** 비어 있는 날은 넷이다: `numbers` 4·5일(seven·eight·nine), `look-listen` 3·5일(hair).
- 섬 2 는 새 낱말(sand · nose · house …)의 뜻 장면이 거의 없어 19일뿐이다. 섬 3 은 그림이 있는 낱말이 거의 없다.
- hair 는 핍도 동물 친구도 보여 줄 머리카락이 없어 만들지 않았다.
