# 낱말 → 장면 연결표

> 만든 날 2026-12-25 · 판단은 코드 하나(`motion/day/word-scenes.ts`)가 하고, 이 문서는 그 결과다. 규칙이 바뀌면 다시 뽑는다.
> 센 자료는 코드의 코스(`buildIslandOne` · `buildLetterIsland`)다. DB 에 발행된 코스와 같은지는 대조하지 않았다.

## 규칙

1. 방금 끝낸 활동에서 **아이가 다룬 낱말**만. 보기로 스친 낱말은 쓰지 않는다.
2. 하루(코스 하나)에 **둘까지**. 이어진 두 활동 뒤에 잇달아 넣지 않는다.
3. **마지막 활동 뒤에는 넣지 않는다.** 거기는 「한 번 더」 · 유닛 깃발 · 마침 화면의 자리다.
4. 앱은 그 활동의 **첫 응답이 틀렸을 때만** 건너뛴다. 맞고 틀림이 없는 활동(카드 보기 · 챈트 · 그림 짝 · 빙고 · 따라 말하기) 뒤에도 띄운다(앱 세션이 28차에 정함, 게시판 14). 따라 쓰기와 책 읽기 뒤에는 잡지 않는다. 아래 표는 하나도 틀리지 않은 날의 모습이다. 상이 아니라 뜻이고, 기록과 보상을 만들지 않는다.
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
| 달걀판 `NumberWordScene` | six · seven · eight · nine · ten (다섯 칸 두 줄) |
| 물건 기계 `ItemMachine` | book · cup · hat · bag · box · shoe · car (뜻이 옅어 다른 장면이 없을 때만) |
| 낱말 만들기 `WordBuild` | 글자를 다루는 활동(`letter-tiles` · `missing-letter` · `spell-pick` · `read-pick` · `write-picture`)의 낱말 가운데 한 조각이 한 소리이고 그림이 있는 것 |
| 글자 바꾸기 `WordSwap` | `word-change` 가운데 조각 하나만 바뀌고 두 그림이 다 있는 것 |
| 더 많이 · 건네주기 · 넣기 | more · give · in (섬 3·4 코스가 녹음과 함께 넘기면 나온다) |

## 날마다 무엇이 나오나

숫자는 몇째 활동 뒤인지다. 「1 sun」은 첫 활동을 마친 뒤 해가 뜬다는 뜻이다.

### 섬 1 — 150일 가운데 150일, 장면 298번

| 유닛 | 1일 | 2일 | 3일 | 4일 | 5일 |
| --- | --- | --- | --- | --- | --- |
| 하늘과 내 물건 `sky-things` | 1 sun | 1 rain · 4 star | 1 book · 4 cup | 1 hat · 4 egg | 1 red · 4 blue |
| 색깔 정원 `colors` | 1 red · 4 pink | 1 blue · 4 brown | 1 yellow · 4 black | 1 green | 1 orange · 4 star |
| 하나부터 열까지 `numbers` | 1 one · 3 two | 1 three · 3 four | 1 five · 3 six | 1 seven · 3 eight | 1 nine · 4 ten |
| 동물 친구들 `animals` | 1 bear · 4 bird | 1 cat · 4 cow | 1 dog · 4 sun | 1 fish · 4 red | 1 bird · 4 blue |
| 내 방에서 `my-room` | 1 bed · 5 bag | 3 bed · 5 box | 1 box · 3 book | 1 cup · 4 book | 2 cup · 5 book |
| 소풍 되짚기 `first-picnic` | 1 moon · 3 red | 2 one · 5 dog | 1 one · 3 dog | 3 moon · 5 dog | 2 moon · 5 bag |
| 내 몸 친구 `body-friends` | 1 hand · 3 foot | 2 ear · 5 eye | 1 eye · 3 head | 1 mouth · 4 head | 2 mouth · 5 head |
| 우리 가족 `my-family` | 1 mom · 3 dad | 2 brother · 5 sister | 1 sister · 3 baby | 1 family · 4 baby | 2 family · 5 baby |
| 아침 식탁 `breakfast` | 1 rice · 5 bread | 2 milk · 5 water | 1 water · 3 egg | 1 cake · 4 egg | 2 cake · 5 egg |
| 같이 움직여 `move-together` | 1 sit · 5 run | 2 eat · 5 sit | 1 eat · 3 up | 1 down · 4 up | 2 down · 5 up |
| 크고 작은 세상 `big-small` | 1 big · 3 small | 2 tree · 5 mouse | 1 mouse · 3 horse | 2 horse · 5 mouse | 1 horse · 3 big |
| 하루 되짚기 `everyday-review` | 1 hand · 3 mom | 2 bread · 5 run | 1 run · 3 big | 1 small · 4 big | 2 small · 5 big |
| 외출 준비 `dress-up` | 1 hat · 3 shoe | 2 bag · 5 shoe | 1 head · 3 bag | 1 foot · 4 head | 1 head · 3 foot |
| 동물의 집 `animal-homes` | 1 mouse · 5 horse | 2 cat · 5 dog | 1 dog · 3 cow | 1 bird · 4 cow | 2 bird · 5 cow |
| 따뜻하고 시원해 `warm-cold` | 1 hot · 3 cold | 2 sun · 5 rain | 1 rain · 3 milk | 1 water · 4 milk | 2 water · 5 milk |
| 마음 날씨 `feelings` | 1 sad · 5 happy | 2 family · 5 baby | 1 baby · 3 mom | 1 dad · 4 mom | 2 dad · 5 mom |
| 정원 산책 `garden-trip` | 1 tree · 3 bird | 2 yellow · 5 sun | 1 sun · 3 rain | 2 rain · 5 sun | 1 rain · 3 tree |
| 바깥 되짚기 `outside-review` | 1 horse · 5 hat | 2 horse · 5 cold | 1 cold · 3 happy | 1 tree · 4 happy | 1 happy · 3 tree |
| 손으로 함께 `hands-help` | 1 hand · 3 arm | 3 arm · 5 box | 1 book · 3 cup | 2 cup · 5 book | 2 hand · 5 cup |
| 발로 출발 `feet-go` | 1 leg · 5 foot | 2 run · 5 sit | 1 sit · 3 up | 1 down · 4 up | 2 down · 5 up |
| 보고 들어요 `look-listen` | 1 eye · 3 ear | 2 mouth · 5 head | 1 mouth · 3 head | 1 hand · 5 head | 2 eye · 4 hand |
| 낮에서 밤으로 `night-day` | 1 sun · 3 moon | 2 star · 5 moon | 1 star · 3 bed | 1 baby · 4 bed | 2 baby · 5 bed |
| 간식 잔치 `snack-party` | 1 cake · 3 bread | 2 milk · 5 water | 1 water · 3 egg | 1 happy · 4 egg | 2 happy · 5 egg |
| 함께 되짚기 `together-review` | 1 leg · 5 arm | 2 eye · 5 moon | 1 moon · 3 cake | 1 happy · 4 cake | 2 happy · 5 cake |
| 알록달록 내 방 `color-room` | 1 red · 3 blue | 2 green · 5 yellow | 1 yellow · 3 bed | 2 bed · 5 yellow | 1 bed · 3 red |
| 소풍에서 세기 `count-picnic` | 1 one · 3 two | 2 three · 5 four | 1 three · 3 four | 1 bread · 5 four | 2 one · 4 bread |
| 가족 나들이 `family-trip` | 1 family · 3 mom | 2 dad · 5 baby | 1 dad · 3 baby | 1 tree · 5 baby | 2 family · 4 tree |
| 동물 다시 듣기 `animal-sounds` | 1 bear · 3 bird | 2 horse · 5 mouse | 1 mouse · 3 fish | 1 cow · 4 fish | 2 cow · 5 fish |
| 반대말 놀이 `opposite-play` | 1 up · 3 down | 2 big · 5 small | 1 small · 3 hot | 1 cold · 4 hot | 2 cold · 5 hot |
| 소리 섬 되짚기 `island-review` | 1 red · 3 two | 2 family · 5 horse | 1 horse · 3 cold | 3 family · 5 horse | 2 happy · 5 cold |

### 섬 2 — 150일 가운데 61일, 장면 69번

| 유닛 | 1일 | 2일 | 3일 | 4일 | 5일 |
| --- | --- | --- | --- | --- | --- |
| s 소리 `i2-l06-u1` | 5 snow | — | 4 snow | 4 sit | 1 snow · 4 sun |
| a 소리 `i2-l06-u2` | — | — | 4 black | 4 family | 4 family |
| t 소리 `i2-l06-u3` | — | — | 4 two | 4 ten | — |
| p 소리 `i2-l06-u4` | — | — | 4 pink | — | 3 pink |
| i·n 소리 `i2-l06-u5` | — | — | 4 big | — | 3 nine |
| s a t p i n 되짚기 `i2-l06-u6` | — | — | — | — | — |
| c·k 소리 `i2-l07-u1` | — | — | 4 cow | 1 cold · 4 cow | 3 cold |
| e 소리 `i2-l07-u2` | — | — | 4 egg | 1 leg · 4 ten | 4 leg |
| h 소리 `i2-l07-u3` | — | — | — | 1 hat · 4 hand | 4 hot |
| r·m 소리 `i2-l07-u4` | — | — | — | 4 rice | 3 run |
| d 소리 `i2-l07-u5` | — | — | — | — | 3 down |
| c k e h r m d 되짚기 `i2-l07-u6` | — | — | — | — | — |
| g 소리 `i2-l08-u1` | — | — | — | — | 3 green |
| o 소리 `i2-l08-u2` | — | — | 4 hot | — | 3 hot |
| u 소리 `i2-l08-u3` | — | — | 4 cup | 4 up | — |
| l·f 소리 `i2-l08-u4` | — | — | 4 family | 4 foot | — |
| b 소리 `i2-l08-u5` | — | — | 4 book | 4 bear | 4 bed |
| g o u l f b 되짚기 `i2-l08-u6` | — | — | — | — | — |
| j·z 소리 `i2-l09-u1` | — | — | — | — | — |
| w·v 소리 `i2-l09-u2` | 1 wind | — | 4 wind | 4 water | 4 wind |
| y·x·qu 소리 `i2-l09-u3` | — | — | 4 yellow | 1 box · 4 yellow | 3 box |
| 글자 이름 A~M `i2-l09-u4` | — | — | — | 1 dog · 4 hat | — |
| 글자 이름 N~Z `i2-l09-u5` | — | — | 4 pink | 4 sun | 4 nine |
| j z w v y x qu · 글자 이름 되짚기 `i2-l09-u6` | 5 wind | — | — | — | — |
| 짧은 a 이어 읽기 `i2-l10-u1` | — | — | 2 hat · 4 cat | 4 sad | — |
| 짧은 i 이어 읽기 `i2-l10-u2` | — | 3 big | 4 sit | 3 sit | — |
| 짧은 o 이어 읽기 `i2-l10-u3` | — | 3 hot | 3 hot | — | 4 box |
| 짧은 u 이어 읽기 `i2-l10-u4` | 3 up | 3 run | — | 2 run · 4 cup | 4 cup |
| 짧은 e 이어 읽기 `i2-l10-u5` | — | — | 2 bed | 3 red | 2 leg |
| CVC 이어 읽기 되짚기 `i2-l10-u6` | — | — | — | — | — |

섬 3 은 그림이 있는 낱말이 거의 없어 150일 가운데 2일뿐이다. 그림이 생기면 `WordBuild` · `WordSwap` 이 저절로 는다.

## 아직 장면이 없는 낱말 — 다음에 만들 차례

섬 1 의 활동에 나오는데 장면이 없는 낱말을 셌다(괄호 = 활동 수, 많은 차례).

hair(17) · door(13) · sleep(12) · white(1)

(숫자는 묶음 V 에서 다시 셌다. 맞고 틀림이 없는 활동도 센다.)

- **섬 1 은 150일 모두 장면이 있다.**
- hair 는 핍도 동물 친구도 보여 줄 머리카락이 없어 만들지 않았다. white 는 칠해도 달라지지 않아 만들지 않았다.

섬 2 는 새 낱말의 뜻 장면이 거의 없다. 많이 다루는 차례: exercise(13) · drum(11) · uncle(11) · elephant(10) · gold(10) · jacket(10) · wall(10) · queen(10) · gum(10) · toy(9) · page(9) · park(9) · nose(9) · face(9) · doll(9) · rock(9) · animal(8) · nurse(8) · key(8) · grass(8) · bee(8) · juice(8) · jam(8) · fix(8) · banana(8) · radio(8) · kid(8) · bus(8) · album(7) · tire(7)
