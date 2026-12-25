# 낱말 → 장면 연결표

> 만든 날 2026-12-25 · 판단은 코드 하나(`motion/day/word-scenes.ts`)가 하고, 이 문서는 그 결과다. 규칙이 바뀌면 다시 뽑는다.
> 센 자료는 코드의 코스(`buildIslandOne` · `buildLetterIsland`)다. DB 에 발행된 코스와 같은지는 대조하지 않았다.

## 규칙

1. 방금 끝낸 활동에서 **아이가 다룬 낱말**만. 보기로 스친 낱말은 쓰지 않는다.
2. 하루(코스 하나)에 **둘까지**. 이어진 두 활동 뒤에 잇달아 넣지 않는다.
3. **마지막 활동 뒤에는 넣지 않는다.** 거기는 「한 번 더」 · 유닛 깃발 · 마침 화면의 자리다.
4. 맞고 틀림과 상관없다. 상이 아니라 뜻이고, 기록과 보상을 만들지 않는다.
5. 소리는 그 활동이 이미 쓰는 녹음이다.
6. 2초 안에 준비되지 않으면 보여 주지 않고 넘어간다. 화면을 누르면 끝 모습으로 건너뛴다.

## 어떤 낱말에 어떤 장면

| 장면 | 낱말 |
| --- | --- |
| 날씨 `WeatherWord` | sun · moon · star · rain · snow · wind · hot · cold |
| 동물 `AnimalWord` | horse · cow · bird · fish · mouse · cat · dog · bear |
| 크레인 `CraneWord` | up · down |
| 굽기 `OvenBake` | bread · cake |
| 세기 `CountScale` | one · two · three · four · five (컵을 올린다 — 첫 유닛에서 만난 물건) |
| 물건 기계 `ItemMachine` | book · cup · hat · bag · box · shoe · car (뜻이 옅어 다른 장면이 없을 때만) |
| 낱말 만들기 `WordBuild` | 글자를 다루는 활동(`letter-tiles` · `missing-letter` · `spell-pick` · `read-pick` · `write-picture`)의 낱말 가운데 한 조각이 한 소리이고 그림이 있는 것 |
| 글자 바꾸기 `WordSwap` | `word-change` 가운데 조각 하나만 바뀌고 두 그림이 다 있는 것 |
| 더 많이 · 건네주기 · 넣기 | more · give · in (섬 3·4 코스가 녹음과 함께 넘기면 나온다) |

## 날마다 무엇이 나오나

숫자는 몇째 활동 뒤인지다. 「1 sun」은 첫 활동을 마친 뒤 해가 뜬다는 뜻이다.

### 섬 1 — 150일 가운데 104일, 장면 170번

| 유닛 | 1일 | 2일 | 3일 | 4일 | 5일 |
| --- | --- | --- | --- | --- | --- |
| 하늘과 내 물건 `sky-things` | 1 sun | 1 rain · 4 star | 1 book · 4 cup | 1 hat | — |
| 색깔 정원 `colors` | — | — | — | — | 4 star |
| 하나부터 열까지 `numbers` | 1 one · 3 two | 1 three · 3 four | 1 five | — | — |
| 동물 친구들 `animals` | 1 bear · 4 bird | 1 cat · 4 cow | 1 dog · 4 sun | 1 fish | 1 bird · 3 moon |
| 내 방에서 `my-room` | 1 bag · 5 box | 2 box | 1 box · 3 book | 1 cup · 4 book | 2 cup · 5 book |
| 소풍 되짚기 `first-picnic` | 1 moon · 5 one | 2 one · 5 dog | 1 one · 3 dog | 3 moon · 5 dog | 2 moon · 5 bag |
| 내 몸 친구 `body-friends` | — | — | — | — | — |
| 우리 가족 `my-family` | — | — | — | — | — |
| 아침 식탁 `breakfast` | 1 bread | — | — | 1 cake | 2 bread · 4 cake |
| 같이 움직여 `move-together` | — | — | 1 up | 1 down · 4 up | 1 up · 3 down |
| 크고 작은 세상 `big-small` | — | 5 mouse | 1 mouse · 3 horse | 2 horse · 5 mouse | 1 horse · 3 car |
| 하루 되짚기 `everyday-review` | 1 bread | 2 bread | 1 bread | — | — |
| 외출 준비 `dress-up` | 1 hat · 3 shoe | 2 bag · 5 shoe | 1 bag | — | 2 hat |
| 동물의 집 `animal-homes` | 1 horse · 3 mouse | 2 cat · 5 dog | 1 dog · 3 cow | 1 bird · 4 cow | 2 bird · 5 cow |
| 따뜻하고 시원해 `warm-cold` | 1 hot · 3 cold | 2 sun · 5 rain | 1 sun · 3 rain | 5 rain | 2 hot |
| 마음 날씨 `feelings` | — | — | — | — | — |
| 정원 산책 `garden-trip` | 1 bird | 3 bird · 5 sun | 1 sun · 3 rain | 2 rain · 5 sun | 1 rain · 3 car |
| 바깥 되짚기 `outside-review` | 1 horse · 5 hat | 2 horse · 5 cold | 1 horse · 3 cold | 5 cold | 2 hat |
| 손으로 함께 `hands-help` | 1 box | 2 box · 5 book | 1 book · 3 cup | 2 cup · 5 book | 1 cup |
| 발로 출발 `feet-go` | — | — | 1 up | 1 down · 4 up | 1 up · 3 down |
| 보고 들어요 `look-listen` | — | — | — | — | — |
| 낮에서 밤으로 `night-day` | 1 sun · 3 moon | 2 star · 5 moon | 1 star | — | 2 sun |
| 간식 잔치 `snack-party` | 1 cake · 3 bread | 3 bread | — | — | 2 cake |
| 함께 되짚기 `together-review` | — | 5 moon | 1 moon · 3 cake | 2 cake · 5 moon | 1 cake |
| 알록달록 내 방 `color-room` | — | — | — | 1 box | 2 box |
| 소풍에서 세기 `count-picnic` | 1 one · 3 two | 2 three · 5 four | 1 three · 3 four | 1 bread · 5 four | 2 one · 4 bread |
| 가족 나들이 `family-trip` | — | — | 1 car | 2 car | 1 car |
| 동물 다시 듣기 `animal-sounds` | 1 bear · 3 bird | 2 horse · 5 mouse | 1 mouse · 3 fish | 1 cow · 4 fish | 2 cow · 5 fish |
| 반대말 놀이 `opposite-play` | 1 up · 3 down | 3 down | 1 hot | 1 cold · 4 hot | 2 cold · 5 hot |
| 소리 섬 되짚기 `island-review` | 1 two | 3 two · 5 horse | 1 horse · 3 cold | 2 cold · 5 horse | 1 cold |

### 섬 2 — 150일 가운데 40일, 장면 46번

| 유닛 | 1일 | 2일 | 3일 | 4일 | 5일 |
| --- | --- | --- | --- | --- | --- |
| s 소리 `i2-l06-u1` | 5 snow | — | 4 snow | — | 1 snow · 4 sun |
| a 소리 `i2-l06-u2` | — | — | — | — | 3 hat |
| t 소리 `i2-l06-u3` | — | — | 4 two | 4 two | — |
| p 소리 `i2-l06-u4` | — | — | — | — | — |
| i·n 소리 `i2-l06-u5` | — | — | — | — | 4 fish |
| s a t p i n 되짚기 `i2-l06-u6` | — | — | — | — | — |
| c·k 소리 `i2-l07-u1` | — | — | 4 cow | 1 cold · 4 cow | 3 cold |
| e 소리 `i2-l07-u2` | — | — | — | — | — |
| h 소리 `i2-l07-u3` | — | — | — | 1 hat · 4 horse | 4 hot |
| r·m 소리 `i2-l07-u4` | — | — | — | 4 rain | — |
| d 소리 `i2-l07-u5` | — | — | — | — | 3 down |
| c k e h r m d 되짚기 `i2-l07-u6` | — | — | — | — | — |
| g 소리 `i2-l08-u1` | — | — | — | — | — |
| o 소리 `i2-l08-u2` | — | — | 4 hot | — | 3 hot |
| u 소리 `i2-l08-u3` | — | — | 4 cup | 4 up | — |
| l·f 소리 `i2-l08-u4` | — | — | — | — | — |
| b 소리 `i2-l08-u5` | — | — | 4 book | 4 bear | — |
| g o u l f b 되짚기 `i2-l08-u6` | — | — | — | — | — |
| j·z 소리 `i2-l09-u1` | — | — | — | — | — |
| w·v 소리 `i2-l09-u2` | 1 wind | — | 4 wind | — | 4 wind |
| y·x·qu 소리 `i2-l09-u3` | — | — | — | 1 box | 3 box |
| 글자 이름 A~M `i2-l09-u4` | — | — | — | 1 dog · 4 hat | — |
| 글자 이름 N~Z `i2-l09-u5` | — | — | — | 4 sun | — |
| j z w v y x qu · 글자 이름 되짚기 `i2-l09-u6` | 5 wind | — | — | — | — |
| 짧은 a 이어 읽기 `i2-l10-u1` | — | — | 2 hat · 4 cat | 4 hat | — |
| 짧은 i 이어 읽기 `i2-l10-u2` | — | 3 big | — | — | — |
| 짧은 o 이어 읽기 `i2-l10-u3` | — | 3 hot | 3 hot | — | 4 box |
| 짧은 u 이어 읽기 `i2-l10-u4` | 3 up | 3 run | — | 2 run · 4 cup | 4 cup |
| 짧은 e 이어 읽기 `i2-l10-u5` | — | — | 2 bed | — | 2 leg |
| CVC 이어 읽기 되짚기 `i2-l10-u6` | — | — | — | — | — |

섬 3 은 그림이 있는 낱말이 거의 없어 150일 가운데 2일뿐이다. 그림이 생기면 `WordBuild` · `WordSwap` 이 저절로 는다.

## 아직 장면이 없는 낱말 — 다음에 만들 차례

섬 1 에서 장면이 붙지 못한 활동을 낱말로 셌다(괄호 = 활동 수, 많은 차례).

mom(25) · baby(23) · head(22) · family(22) · dad(19) · hand(18) · happy(18) · eye(17) · egg(16) · mouth(16) · milk(16) · ear(15) · bed(14) · foot(13) · water(13) · big(13) · small(13) · hair(13) · green(11) · run(11) · tree(11) · leg(11) · red(10) · blue(10) · yellow(9) · brother(9) · sit(8) · sister(6) · eat(6) · sad(6)

(숫자는 묶음 O 에서 다시 셌다. 마지막 활동은 빼고, 한 활동에서 한 낱말을 한 번만 셌다. 앞 판의 숫자와는 세는 법이 조금 달라 바로 견주지 않는다.)

- **비어 있는 유닛 넷:** body-friends · my-family · feelings · look-listen.
- 묶어 보면 **몸**(head · hand · eye · mouth · ear · foot · hair · leg), **가족**(mom · baby · family · dad · brother · sister), **먹을 것**(egg · milk · water), **크기**(big · small), **기분**(happy · sad) 차례로 크다.
- 가족은 사람 얼굴 없이 어떻게 보일지(앱이 쓰는 가족 그림을 그대로 쓸지) 먼저 정해야 한다.
