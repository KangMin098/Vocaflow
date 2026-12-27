# Play 자주 쓰는 낱말 갈래 — 배치 안(14차 계산 · 설계 초안)

근거: `scripts/play/open-books/frequent-words.mts`(읽기만 · 시각 주입 2026-12-24T00:00:00.000Z) → `scripts/play/open-books/reviews/r14/frequent-words.md`·`.json`. 코스 파일·DB 는 바꾸지 않았다 — 이 문서는 넣을 낱말과 자리만 정한다.

## 무엇을 하나

- 575권(쪽 글 있는 책)에서 코스 1,597 낱말과 기능어 42 밖에서 가장 자주 나오는 낱말 **300개**를 섬 3~5 가르치는 유닛에 **유닛당 넷씩**(빈도 순 · 앞 유닛부터) 더한다.
- 함께 **기본형 묶기**(굽은 따옴표 정규화 · said·went 같은 불규칙 표 · -ed·-ing·-s 원형)를 책 판정 셈에 넣는 것이 전제다 — 낱말만 더하고 셈을 앱 그대로 두면 이 숫자가 나오지 않는다(아래 표 「묶기만」 참조).
- **섬 1~2 코스(발행됨)는 그대로다.** 낱말·활동·순서 어느 것도 바꾸지 않는다.
- 되짚기 유닛 15개(i3-l11-u6 · i3-l12-u6 · i3-l13-u6 · i3-l14-u6 · i3-l15-u6 · i4-l16-u6 · i4-l17-u6 · i4-l18-u6 · i4-l19-u6 · i4-l20-u6 · i5-l21-u6 · i5-l22-u6 · i5-l23-u6 · i5-l24-u6 · i5-l25-u6)에는 넣지 않는다(새 낱말 0 인 복습 유닛).

## 권고 묶음의 효과(코스 기준 재고)

| | 섬1 | 섬2 | 섬3 | 섬4 | 섬5 | 섬6 | 안 나옴 | 나(40) | 다(80) | 라 섬6(60) | 열린 바다(150) |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 12차 원래 셈 | 48 | 1 | 6 | 2 | 0 | 0 | 518 | 7 (−33) | 2 (−78) | 0 (−60) | 3 (−147) |
| 묶기만 | 48 | 1 | 6 | 2 | 1 | 0 | 517 | 7 (−33) | 3 (−77) | 0 (−60) | 4 (−146) |
| 묶기 + 50 | 48 | 1 | 6 | 3 | 4 | 2 | 511 | 7 (−33) | 7 (−73) | 2 (−58) | 11 (−139) |
| 묶기 + 100 | 48 | 1 | 6 | 4 | 5 | 4 | 507 | 7 (−33) | 9 (−71) | 4 (−56) | 15 (−135) |
| 묶기 + 150 | 48 | 1 | 6 | 6 | 7 | 7 | 500 | 7 (−33) | 13 (−67) | 7 (−53) | 22 (−128) |
| 묶기 + 200 | 48 | 1 | 6 | 6 | 8 | 10 | 496 | 7 (−33) | 14 (−66) | 10 (−50) | 23 (−127) |
| **권고: 묶기 + 300** | 48 | 1 | 6 | 6 | 20 | 21 | 473 | 7 (−33) | 26 (−54) | 21 (−39) | 41 (−109) |

**어느 묶음도 재고 최소를 채우지 못한다.** 300 까지는 물론, 넘친 낱말을 유닛마다 다섯째·여섯째…로 돌려 넣어 N=3000 까지 훑어도 라 섬6 만 N=1206 에서 채우고(유닛당 17~18 낱말 — 비현실) 나·다·열린 바다는 끝까지 못 채운다. 그래서 권고 = 유닛당 넷 규칙으로 넣을 수 있는 최대 **300개**(자리 300 꽉 채움). 낱말 갈래는 다·라·열린 바다의 「일부」를 푸는 수단이고, 나머지는 책 쪽(짧고 쉬운 책 확보·자체 이야기)으로 풀어야 한다.

## 남는 것(권고 묶음 시점)

- 섬 6 끝에도 안 나오는 책 473권(묶기만 517권) — 섬 6 끝 혼자 읽기 커버리지 중앙값 89%(묶기만 81.8%) · 95% 이상 64권 · 90% 이상 206권.
- 그 책들의 모르는 토큰 18689 은 낱말 5541개에 흩어져 있다 — 절반을 덮는 데 781개, 80% 에 2363개가 든다(긴 꼬리). 위 30: anansi×86(6권) · gogo×60(11권) · amma×56(15권) · ghum×56(1권) · aku×55(2권) · moru×54(1권) · bhaiya×50(4권) · india×43(20권) · thabi×40(2권) · anna×37(4권) · chomnan×37(1권) · t×37(10권) · pa×36(7권) · sathae×36(1권) · thembi×35(1권) · tine×34(1권) · jojo×33(2권) · albertina×32(1권) · kavya×32(2권) · arjun×31(3권) · mkhize×31(2권) · lajjo×30(1권) · akku×29(1권) · cikizwa×29(1권) · mary×29(4권) · ranj×29(1권) · sania×29(1권) · tito×29(1권) · meera×28(3권) · jabu×27(2권).
- 나(섬 2~3): 섬 3 끝 코스까지 안 나온 책 520권 중 읽어 주기 뜻 낱말 비율 90% 이상 1권 · 85% 이상 2권 · 바닥 80% 이상 5권(중앙값 43.9%). 섬 3 에 넣는 낱말(앞 100개)로는 나 구간이 늘지 않는다 — 섬 3 끝 배운 낱말 498+α 로 95% 가 되는 책이 거의 없다. 가까운 책: My Body(90.9%) · Small and Big(85%) · Rain(84.6%) · Counting animals(83.3%) · Farm animals(80%) · Cat & Dog and the Hat(79%) · Let's Count Legs ★(77.8%) · Run, Run, Run!(76.3%).
- 이름 몫(참고 · 고유명사 추정 꼴을 아는 것으로): 묶기 + 300 에서 나 섬2~3 8 (−32) · 다 섬4~5 46 (−34) · 라 섬6 46 (−14) · 열린 바다 78 (−72) · 안 나옴 427권. 고유명사를 알아도 모두 채우지는 못한다. 훑기(고유명사 앎)로 구간별 처음 채우는 N: 나 섬2~3 못 채움(최대 9) · 다 섬4~5 800 · 라 섬6 420 · 열린 바다 760.
- 라 섬6: 낱말을 섬 3~5 에만 넣으면 책이 섬 6 보다 앞(섬 5)에서 열리는 몫이 늘어 섬 6 첫 등장은 천천히만 는다 — 섬 6 구간은 섬 6 유닛 낱말 또는 섬 6 수준 책으로 채우는 것이 맞다.

## 유닛마다 넣을 넷

| 섬-유닛 | 유닛 | 끝 코스 | 넣을 낱말(순위·총 빈도·책 수) | 파닉스 규칙 참고 |
|---|---|---:|---|---|
| 3-1 | sh 낱말 (`i3-l11-u1`) | 310 | me(1·684·225권), them(2·447·195권), him(3·314·130권), don't(4·295·145권) | sh 소리: 0/4 맞음 · 나머지는 규칙 밖 — 자주 보는 말(통글자)로 |
| 3-2 | ch 낱말 (`i3-l11-u2`) | 315 | oh(5·232·119권), more(6·224·126권), us(7·205·107권), i'm(8·179·93권) | ch 소리: 0/4 맞음 · 나머지는 규칙 밖 — 자주 보는 말(통글자)로 |
| 3-3 | th 낱말 (`i3-l11-u3`) | 320 | everyone(9·163·98권), these(10·147·92권), teacher(11·140·42권), can't(12·135·81권) | th 소리: 1/4 맞음 (these) · 나머지는 규칙 밖 — 자주 보는 말(통글자)로 |
| 3-4 | 두 글자 섞기 낱말 (`i3-l11-u4`) | 325 | best(13·133·81권), something(14·130·73권), through(15·128·81권), different(16·125·73권) | 섞기 유닛(3a sh·ch·th·ck·ng 섞어 읽기(wh는 섬 4 사이트 워드 what·who·where로)) — 정한 한 철자 규칙 없음 |
| 3-5 | k 소리 낱말 (`i3-l11-u5`) | 330 | mama(17·124·34권), colour(18·108·42권), birthday(19·98·30권), special(20·94·49권) | k 소리: 1/4 맞음 (colour) · 나머지는 규칙 밖 — 자주 보는 말(통글자)로 |
| 3-7 | ng·nk 낱말 (`i3-l12-u1`) | 340 | beautiful(21·92·59권), didn't(22·89·55권), really(23·86·59권), mr(24·86·20권) | ng·nk 소리: 0/4 맞음 · 나머지는 규칙 밖 — 자주 보는 말(통글자)로 |
| 3-8 | l 이어 소리 낱말 (`i3-l12-u2`) | 345 | i'll(25·84·52권), you're(26·81·49권), ma(27·80·27권), sometimes(28·78·45권) | l 이어 소리: 0/4 맞음 · 나머지는 규칙 밖 — 자주 보는 말(통글자)로 |
| 3-9 | r 이어 소리 낱말 (`i3-l12-u3`) | 350 | most(29·76·51권), crocodile(30·72·17권), goat(31·70·25권), turtle(32·70·13권) | r 이어 소리: 1/4 맞음 (crocodile) · 나머지는 규칙 밖 — 자주 보는 말(통글자)로 |
| 3-10 | s 이어 소리 낱말 (`i3-l12-u4`) | 355 | hen(33·68·8권), outside(34·65·51권), grandpa(35·65·10권), maya(36·65·7권) | s 이어 소리: 0/4 맞음 · 나머지는 규칙 밖 — 자주 보는 말(통글자)로 |
| 3-11 | 끝 이어 소리 낱말 (`i3-l12-u5`) | 360 | tortoise(37·64·10권), those(38·63·41권), mango(39·63·20권), papa(40·63·19권) | 끝 이어 소리: 0/4 맞음 · 나머지는 규칙 밖 — 자주 보는 말(통글자)로 |
| 3-13 | a_e 낱말 (`i3-l13-u1`) | 370 | bonda(41·63·3권), everything(42·62·49권), angry(43·62·34권), butterfly(44·62·19권) | a_e 소리: 0/4 맞음 · 나머지는 규칙 밖 — 자주 보는 말(통글자)로 |
| 3-14 | i_e 낱말 (`i3-l13-u2`) | 375 | grandma(45·62·12권), better(46·61·47권), bigger(47·61·29권), snail(48·60·13권) | i_e 소리: 0/4 맞음 · 나머지는 규칙 밖 — 자주 보는 말(통글자)로 |
| 3-15 | o_e 낱말 (`i3-l13-u3`) | 380 | lay(49·59·32권), quickly(50·58·46권), later(51·57·44권), suddenly(52·55·49권) | o_e 소리: 0/4 맞음 · 나머지는 규칙 밖 — 자주 보는 말(통글자)로 |
| 3-16 | u_e·e_e 낱말 (`i3-l13-u4`) | 385 | anything(53·55·47권), himself(54·55·37권), horn(55·55·17권), finally(56·54·49권) | u_e·e_e 소리: 0/4 맞음 · 나머지는 규칙 밖 — 자주 보는 말(통글자)로 |
| 3-17 | 마법의 e 모음 낱말 (`i3-l13-u5`) | 390 | crow(57·54·18권), feather(58·53·19권), pumpkin(59·53·7권), couldn't(60·52·37권) | 섞기 유닛(3b 마법의 e 섞어 읽기) — 정한 한 철자 규칙 없음 |
| 3-19 | ai·ay 낱말 (`i3-l14-u1`) | 400 | firefly(61·52·8권), creature(62·50·29권), feeling(63·49·23권), someone(64·48·37권) | ai·ay 소리: 0/4 맞음 · 나머지는 규칙 밖 — 자주 보는 말(통글자)로 |
| 3-20 | ee·ea 낱말 (`i3-l14-u2`) | 405 | cannot(65·48·35권), dear(66·48·30권), grandmother(67·47·19권), coconut(68·47·17권) | ee·ea 소리: 1/4 맞음 (dear) · 나머지는 규칙 밖 — 자주 보는 말(통글자)로 |
| 3-21 | 긴 o 낱말 (`i3-l14-u3`) | 410 | sparrow(69·47·9권), herself(70·46·30권), won't(71·46·28권), golden(72·46·11권) | 긴 o 소리: 2/4 맞음 (sparrow·golden) · 나머지는 규칙 밖 — 자주 보는 말(통글자)로 |
| 3-22 | oo·ew 낱말 (`i3-l14-u4`) | 415 | enjoy(73·45·32권), trunk(74·45·19권), kota(75·45·2권), flap(76·44·15권) | oo·ew 소리: 0/4 맞음 · 나머지는 규칙 밖 — 자주 보는 말(통글자)로 |
| 3-23 | ou·ow 낱말 (`i3-l14-u5`) | 420 | eagle(77·44·14권), ha(78·43·14권), doesn't(79·42·33권), bicycle(80·42·14권) | ou·ow 소리: 0/4 맞음 · 나머지는 규칙 밖 — 자주 보는 말(통글자)로 |
| 3-25 | ar 낱말 (`i3-l15-u1`) | 430 | favourite(81·41·29권), kitten(82·41·7권), bucket(83·40·15권), warthog(84·40·9권) | ar 소리: 1/4 맞음 (warthog) · 나머지는 규칙 밖 — 자주 보는 말(통글자)로 |
| 3-26 | or 낱말 (`i3-l15-u2`) | 435 | poori(85·40·1권), happily(86·39·34권), everywhere(87·38·31권), hungry(88·38·28권) | or 소리: 1/4 맞음 (poori) · 나머지는 규칙 밖 — 자주 보는 말(통글자)로 |
| 3-27 | er·ir·ur 낱말 (`i3-l15-u3`) | 440 | die(89·38·24권), i've(90·37·26권), okay(91·37·26권), glow(92·37·12권) | er·ir·ur 소리: 0/4 맞음 · 나머지는 규칙 밖 — 자주 보는 말(통글자)로 |
| 3-28 | oi·oy·aw·au·al 낱말 (`i3-l15-u4`) | 445 | wonderful(93·36·32권), carefully(94·36·31권), roar(95·36·27권), loudly(96·36·26권) | oi·aw·al 소리: 0/4 맞음 · 나머지는 규칙 밖 — 자주 보는 말(통글자)로 |
| 3-29 | 끝 y 낱말 (`i3-l15-u5`) | 450 | farmer(97·36·15권), giggle(98·35·24권), aren't(99·35·22권), faster(100·35·20권) | 끝 y 소리: 0/4 맞음 · 나머지는 규칙 밖 — 자주 보는 말(통글자)로 |
| 4-1 | 여럿이면 -s (`i4-l16-u1`) | 460 | deer(101·35·15권), alien(102·35·4권), doof(103·35·1권), hatchu(104·35·1권) | 파닉스 규칙 유닛 아님(자주 보는 말 + 복수 -s) — 자주 보는 말·낱말로 넣음 |
| 4-2 | -es 붙는 말 (`i4-l16-u2`) | 465 | isn't(105·34·30권), baba(106·34·13권), mat(107·34·7권), you'll(108·33·29권) | 파닉스 규칙 유닛 아님(자주 보는 말 + 복수 -es) — 자주 보는 말·낱말로 넣음 |
| 4-3 | a와 an (`i4-l16-u3`) | 470 | rooster(109·33·7권), lovely(110·32·29권), insect(111·32·19권), princess(112·32·2권) | 파닉스 규칙 유닛 아님(자주 보는 말 + a/an) — 자주 보는 말·낱말로 넣음 |
| 4-4 | this·that (`i4-l16-u4`) | 475 | dirty(113·31·15권), scientist(114·31·11권), dr(115·31·6권), sniffle(116·31·1권) | 파닉스 규칙 유닛 아님(자주 보는 말 + 가까이·멀리) — 자주 보는 말·낱말로 넣음 |
| 4-5 | 문장 첫 대문자 (`i4-l16-u5`) | 480 | anyone(117·30·28권), onto(118·30·24권), sigh(119·30·23권), we're(120·30·20권) | 파닉스 규칙 유닛 아님(자주 보는 말 + 대문자·마침표) — 자주 보는 말·낱말로 넣음 |
| 4-7 | -ing 동작 (`i4-l17-u1`) | 490 | whose(121·30·14권), owl(122·30·12권), ripe(123·30·11권), mummy(124·30·10권) | 파닉스 규칙 유닛 아님(자주 보는 말 + 지금 하는 동작 -ing) — 자주 보는 말·낱말로 넣음 |
| 4-8 | -ed 지난 일 (`i4-l17-u2`) | 495 | vulture(125·30·6권), jungle(126·29·16권), baboon(127·29·5권), wow(128·28·22권) | 파닉스 규칙 유닛 아님(자주 보는 말 + 지난 일 -ed) — 자주 보는 말·낱말로 넣음 |
| 4-9 | 물음표 문장 (`i4-l17-u3`) | 500 | grey(129·28·13권), aeroplane(130·28·6권), dragon(131·28·3권), sandy(132·28·2권) | 파닉스 규칙 유닛 아님(자주 보는 말 + 묻는 문장) — 자주 보는 말·낱말로 넣음 |
| 4-10 | 반대말 짝 (`i4-l17-u4`) | 505 | building(133·27·23권), disappear(134·27·22권), shiny(135·27·21권), fat(136·27·20권) | 파닉스 규칙 유닛 아님(자주 보는 말 + 반대말) — 자주 보는 말·낱말로 넣음 |
| 4-11 | 같은 소리 다른 철자 (`i4-l17-u5`) | 510 | biggest(137·27·17권), buffalo(138·27·14권), crawl(139·27·14권), needle(140·27·6권) | 파닉스 규칙 유닛 아님(자주 보는 말 + 소리 같고 철자 다른 말) — 자주 보는 말·낱말로 넣음 |
| 4-13 | 합쳐진 낱말 (`i4-l18-u1`) | 520 | dove(141·27·5권), rhino(142·26·8권), treasure(143·26·8권), computer(144·26·7권) | 파닉스 규칙 유닛 아님(합성어 나누기) — 자주 보는 말·낱말로 넣음 |
| 4-14 | 두 마디 낱말 (`i4-l18-u2`) | 525 | jar(145·26·7권), puff(146·26·7권), squirrel(147·26·7권), handshape(148·26·1권) | 파닉스 규칙 유닛 아님(두 음절로 나눠 읽기) — 자주 보는 말·낱말로 넣음 |
| 4-15 | 소리 안 나는 글자 (`i4-l18-u3`) | 530 | agreed(149·25·22권), closer(150·25·22권), nearby(151·25·21권), slowly(152·25·21권) | 파닉스 규칙 유닛 아님(kn·wr·mb·gh) — 자주 보는 말·낱말로 넣음 |
| 4-16 | 부드러운 c·g (`i4-l18-u4`) | 535 | easy(153·25·19권), older(154·25·19권), hop(155·25·15권), mine(156·25·15권) | 파닉스 규칙 유닛 아님(c=/s/ · g=/dʒ/) — 자주 보는 말·낱말로 넣음 |
| 4-17 | 무리 짓기 (`i4-l18-u5`) | 540 | aunty(157·25·10권), sir(158·25·9권), being(159·25·8권), pea(160·25·7권) | 파닉스 규칙 유닛 아님(같은 무리 낱말 분류) — 자주 보는 말·낱말로 넣음 |
| 4-19 | 때 낱말 (`i4-l19-u1`) | 550 | camel(161·25·6권), hippo(162·25·6권), whip(163·25·6권), ape(164·25·4권) | 파닉스 규칙 유닛 아님(시간 낱말) — 자주 보는 말·낱말로 넣음 |
| 4-20 | 자리 낱말 (`i4-l19-u2`) | 555 | funny(165·24·20권), hey(166·24·20권), everybody(167·24·17권), lucky(168·24·17권) | 파닉스 규칙 유닛 아님(장소 낱말) — 자주 보는 말·낱말로 넣음 |
| 4-21 | 사람 낱말 (`i4-l19-u3`) | 560 | somewhere(169·24·16권), spin(170·24·16권), meeting(171·24·14권), less(172·24·13권) | 파닉스 규칙 유닛 아님(사람 낱말) — 자주 보는 말·낱말로 넣음 |
| 4-22 | 마음 낱말 (`i4-l19-u4`) | 565 | cricket(173·24·12권), sneeze(174·24·11권), electricity(175·24·9권), villager(176·24·8권) | 파닉스 규칙 유닛 아님(느낌·생각 낱말) — 자주 보는 말·낱말로 넣음 |
| 4-23 | 날씨·자연 (`i4-l19-u5`) | 570 | important(177·23·22권), crop(178·23·18권), tasty(179·23·12권), mum(180·23·8권) | 파닉스 규칙 유닛 아님(날씨·자연 낱말) — 자주 보는 말·낱말로 넣음 |
| 4-25 | 수 11~100 (`i4-l20-u1`) | 580 | naughty(181·23·7권), rectangle(182·23·7권), papaya(183·23·6권), gram(184·23·3권) | 파닉스 규칙 유닛 아님(큰 수) — 자주 보는 말·낱말로 넣음 |
| 4-26 | 학교 낱말 (`i4-l20-u2`) | 585 | o'clock(185·23·2권), clap(186·22·17권), beak(187·22·16권), longer(188·22·16권) | 파닉스 규칙 유닛 아님(학교·교과 낱말) — 자주 보는 말·낱말로 넣음 |
| 4-27 | 먹는 것 (`i4-l20-u3`) | 590 | spider(189·22·14권), thirsty(190·22·14권), bye(191·22·10권), yam(192·22·7권) | 파닉스 규칙 유닛 아님(식사·음식 낱말) — 자주 보는 말·낱말로 넣음 |
| 4-28 | 놀이·운동 (`i4-l20-u4`) | 595 | cluck(193·22·6권), kg(194·22·2권), wasn't(195·21·21권), they're(196·21·16권) | 파닉스 규칙 유닛 아님(놀이·운동 낱말) — 자주 보는 말·낱말로 넣음 |
| 4-29 | 우리 마을 (`i4-l20-u5`) | 600 | celebrate(197·21·14권), myself(198·21·13권), exclaimed(199·21·12권), cloth(200·21·9권) | 파닉스 규칙 유닛 아님(마을·직업 낱말) — 자주 보는 말·낱말로 넣음 |
| 5-1 | 좋아하는 것 말하기 (`i5-l21-u1`) | 610 | raw(201·21·6권), la(202·21·3권), tamarind(203·21·2권), anymore(204·20·19권) | 파닉스 규칙 유닛 아님(문형 I like ~.) — 자주 보는 말·낱말로 넣음 |
| 5-2 | 가진 것 말하기 (`i5-l21-u2`) | 615 | themselves(205·20·18권), exactly(206·20·17권), we'll(207·20·17권), won(208·20·14권) | 파닉스 규칙 유닛 아님(문형 I have ~.) — 자주 보는 말·낱말로 넣음 |
| 5-3 | 소개하기 (`i5-l21-u3`) | 620 | leader(209·20·12권), practise(210·20·12권), shark(211·20·11권), thunder(212·20·11권) | 파닉스 규칙 유닛 아님(문형 This is ~.) — 자주 보는 말·낱말로 넣음 |
| 5-4 | 모습 말하기 (`i5-l21-u4`) | 625 | mosquito(213·20·6권), mamma(214·20·5권), thief(215·20·5권), rhyme(216·20·3권) | 파닉스 규칙 유닛 아님(문형 It is ~.) — 자주 보는 말·낱말로 넣음 |
| 5-5 | 할 수 있는 것 (`i5-l21-u5`) | 630 | tick(217·20·3권), careful(218·19·19권), allow(219·19·18권), anywhere(220·19·18권) | 파닉스 규칙 유닛 아님(문형 I can ~.) — 자주 보는 말·낱말로 넣음 |
| 5-7 | 부탁·능력 묻기 (`i5-l22-u1`) | 640 | frown(221·19·17권), nearly(222·19·16권), noisy(223·19·14권), higher(224·19·12권) | 파닉스 규칙 유닛 아님(문형 Can you ~?) — 자주 보는 말·낱말로 넣음 |
| 5-8 | 원하는 것 (`i5-l22-u2`) | 645 | neighbour(225·19·11권), elder(226·19·9권), grumpy(227·19·9권), chameleon(228·19·5권) | 파닉스 규칙 유닛 아님(문형 I want ~.) — 자주 보는 말·낱말로 넣음 |
| 5-9 | 있는 것 말하기 (`i5-l22-u3`) | 650 | metre(229·19·5권), bo(230·19·4권), fibre(231·19·2권), colourful(232·18·17권) | 파닉스 규칙 유닛 아님(문형 There is ~.) — 자주 보는 말·낱말로 넣음 |
| 5-10 | 자리 묻고 답하기(in·on·under) (`i5-l22-u4`) | 655 | healthy(233·18·15권), march(234·18·14권), cave(235·18·13권), steal(236·18·11권) | 파닉스 규칙 유닛 아님(문형 Where is ~?) — 자주 보는 말·낱말로 넣음 |
| 5-11 | 무엇인지 묻기 (`i5-l22-u5`) | 660 | object(237·18·10권), monster(238·18·9권), army(239·18·8권), kite(240·18·8권) | 파닉스 규칙 유닛 아님(문형 What is this?) — 자주 보는 말·낱말로 넣음 |
| 5-13 | 수 묻기 (`i5-l23-u1`) | 670 | suck(241·18·8권), thread(242·18·8권), granny(243·18·5권), guava(244·18·5권) | 파닉스 규칙 유닛 아님(문형 How many ~?) — 자주 보는 말·낱말로 넣음 |
| 5-14 | 기분 말하기 (`i5-l23-u2`) | 675 | woof(245·18·5권), fabric(246·18·2권), gms(247·18·1권), pht(248·18·1권) | 파닉스 규칙 유닛 아님(문형 I am ~.) — 자주 보는 말·낱말로 넣음 |
| 5-15 | 좋아하는지 묻기 (`i5-l23-u3`) | 680 | tock(249·18·1권), feast(250·17·16권), actually(251·17·15권), smaller(252·17·15권) | 파닉스 규칙 유닛 아님(문형 Do you like ~?) — 자주 보는 말·낱말로 넣음 |
| 5-16 | 함께 하자고 말하기 (`i5-l23-u4`) | 685 | haven't(253·17·14권), state(254·17·12권), learnt(255·17·11권), itself(256·17·10권) | 파닉스 규칙 유닛 아님(문형 Let's ~.) — 자주 보는 말·낱말로 넣음 |
| 5-17 | 시각 말하기 (`i5-l23-u5`) | 690 | soap(257·17·10권), lizard(258·17·8권), sniff(259·17·6권), beep(260·17·5권) | 파닉스 규칙 유닛 아님(문형 What time is it?) — 자주 보는 말·낱말로 넣음 |
| 5-19 | 요일 말하기 (`i5-l24-u1`) | 700 | petal(261·17·4권), peanut(262·17·3권), either(263·16·16권), whenever(264·16·15권) | 파닉스 규칙 유닛 아님(문형 What day is it?) — 자주 보는 말·낱말로 넣음 |
| 5-20 | 날씨 말하기 (`i5-l24-u2`) | 705 | yourself(265·16·15권), especially(266·16·13권), famous(267·16·13권), frighten(268·16·13권) | 파닉스 규칙 유닛 아님(문형 How is the weather?) — 자주 보는 말·낱말로 넣음 |
| 5-21 | 색 묻기 (`i5-l24-u3`) | 710 | activity(269·16·12권), juicy(270·16·12권), receive(271·16·12권), sleepy(272·16·12권) | 파닉스 규칙 유닛 아님(문형 What color is it?) — 자주 보는 말·낱말로 넣음 |
| 5-22 | 지금 하는 일 (`i5-l24-u4`) | 715 | we've(273·16·12권), laughter(274·16·11권), entire(275·16·10권), parrot(276·16·10권) | 파닉스 규칙 유닛 아님(문형 I'm ~ing.) — 자주 보는 말·낱말로 넣음 |
| 5-23 | 하는 일 묻기 (`i5-l24-u5`) | 720 | wound(277·16·9권), buzz(278·16·8권), donkey(279·16·8권), produce(280·16·8권) | 파닉스 규칙 유닛 아님(문형 What are you doing?) — 자주 보는 말·낱말로 넣음 |
| 5-25 | 다른 사람 소개 (`i5-l25-u1`) | 730 | beam(281·16·7권), caw(282·16·4권), spear(283·16·4권), cabbage(284·16·2권) | 파닉스 규칙 유닛 아님(문형 He/She is ~.) — 자주 보는 말·낱말로 넣음 |
| 5-26 | 가는 곳 말하기 (`i5-l25-u2`) | 735 | mielie(285·16·2권), realise(286·15·14권), sadly(287·15·14권), born(288·15·13권) | 파닉스 규칙 유닛 아님(문형 I go to ~.) — 자주 보는 말·낱말로 넣음 |
| 5-27 | 하루 일과 (`i5-l25-u3`) | 740 | tickle(289·15·13권), chew(290·15·12권), discover(291·15·10권), seek(292·15·10권) | 파닉스 규칙 유닛 아님(문형 I get up at ~.) — 자주 보는 말·낱말로 넣음 |
| 5-28 | 하지 말자고 말하기 (`i5-l25-u4`) | 745 | web(293·15·10권), lightning(294·15·8권), cattle(295·15·7권), highest(296·15·7권) | 파닉스 규칙 유닛 아님(문형 Don't ~.) — 자주 보는 말·낱말로 넣음 |
| 5-29 | 할 일 말하기 (`i5-l25-u5`) | 750 | worm(297·15·7권), chicks(298·15·5권), seller(299·15·5권), germ(300·15·4권) | 파닉스 규칙 유닛 아님(문형 I will ~.) — 자주 보는 말·낱말로 넣음 |

## 근사·가정

- 코스 차례 = 12차 course-fit-isl456 그대로(섬 1 DB 운영 manifest · 섬 2·3 앱 buildLetterIsland/buildPhonicsIsland · 섬 4~6 【근사】 CURRICULUM_UNITS newWords 를 유닛 5번째 코스에 더함 · 905코스 · 섬 끝 배운 낱말 74·247·498·847·1222·1597 확인).
- 12차 원래 셈 = 앱 readAloudChoice·bookCoverage 를 그대로 불러 다시 셈 — 섬별 첫 등장 {"island1":48,"island2":1,"island3":6,"island4":2,"island5":0,"island6":0,"never":518} 가 12차와 같음을 확인. 이 파일의 엔진을 앱 셈 모드로 돌린 결과도 575권 모두 같음(첫 읽어 주기·첫 혼자 읽기 코스).
- 판정 기준은 12차 그대로: 섬 1~3 코스 = 읽어 주기 95%(readAloudChoice — 기능어 39 뺀 뜻 낱말 · 바닥 80% · 미리 만나기 셋 이하) 또는 혼자 읽기 98%(bookCoverage — 기능어 42 는 분모에만), 섬 4~6 코스 = 혼자 읽기 98% 만.
- 묶기 셈(앱 셈 아님): 굽은 따옴표 ’‘ → ' · 앞뒤 따옴표 떼기 · 끝 's 떼기 · 낱말이 아래 후보 중 하나라도 알면 앎 — 불규칙 표(IRREGULAR, 파일에 있음) · -s/-es/-ies(앱과 같음) · -ied→y · -ed(e 꼴·떼기·겹자음) · -ing(+e·떼기·겹자음). 새 규칙(-ed·-ing)은 기능어 기본형을 만들지 않고(shed→she 막음) 떼고 남은 줄기가 너무 짧으면 쓰지 않는다(used→us 막음). -eed 낱말·명사로 굳은 -ing(building·morning·evening·thing 등 ED_KEEP·ING_KEEP)은 묶지 않는다. 비교급 -er/-est·-ly·대명사 꼴(me·him·them·us)·줄임꼴(don't·i'm — 앞뒤 떼지 않음)은 묶지 않는다.
- 따옴표 정규화는 ’ ‘ 와 그 밖의 어포스트로피 꼴(ʼ ` ´)까지 ' 로 바꾼다. 빈도표의 묶음 열쇠만 sometimes·always·clothes 같은 꼴은 낱말 그대로 둔다(KEY_KEEP — 알기 판정은 그대로). I'm·I'll·I've 와 Mr·Mrs·Ms·Dr 는 늘 대문자라도 고유명사로 보지 않는다.
- (참고) 고유명사 앎 줄·훑기 = 고유명사 추정 꼴을 처음부터 아는 것으로 둔 민감도. 앱 셈에는 이런 처리가 없다 — 이름이 막는 몫을 가르기 위해서만 쓴다.
- 혼자 읽기 묶기 셈에서는 불규칙 기본형이 기능어 42(do·have·be)면 그 꼴(did·had·were)을 안다. 읽어 주기 묶기 셈에서는 앱처럼 배운 낱말만 앎(기능어 39 는 분모에서 빠질 뿐).
- 빈도표 = 묶기 셈 혼자 읽기 토큰(기능어 42 제외)에서 코스 1,597 낱말(섬 6 끝 배운 낱말)로 알 수 없는 토큰을 묶음 열쇠(불규칙 기본형 → 말뭉치에 실제로 나오는 규칙 기본형 → 낱말 그대로)로 모음. 고유명사 추정(말뭉치 어디서도 소문자로 시작하지 않음)·한 글자는 순위에서 뺌(properTop 에 따로).
- 넣는 자리 = 섬 3~5 가르치는 유닛 75개(섬 3 의 되짚기 5 · 섬 4 되짚기 5 · 섬 5 되짚기 5 = 15유닛 제외 — 되짚기 유닛은 새 낱말 0 인 복습 유닛이라). 유닛당 4 → 300자리. 빈도 순으로 앞 유닛부터 넷씩(1~4위 → 섬3 첫 유닛 …). 300개를 넘으면 다섯째·여섯째…를 앞 유닛부터 하나씩 돌려 넣는다(훑기 N>300 만 해당).
- 넣은 낱말은 그 유닛 끝(5번째) 코스에서 배운 낱말이 된다(섬 4~5 12차 근사와 같은 규칙 · 섬 3 도 같은 규칙으로 둠 — 실제 활동에 넣으면 그 유닛 1~4일째에 앞당겨질 수 있다).
- 섬 1~2 코스(발행됨)는 그대로. 다만 묶기 셈은 섬 1~2 책 판정에도 적용되므로 가 구간 수는 셈 방식 때문에 바뀔 수 있다(코스 변경 아님).
- 구간(코스 기준): 가 = 첫 등장 섬 1 · 나 = 섬 2~3 · 다 = 섬 4~5 · 라 섬6 = 섬 6(band-stock BANDS 의 섬 묶음 그대로 · 최소 30·40·80·60). 한 책은 처음 나오는 섬 한 곳에만 센다.
- 열린 바다(코스 기준 · 최소 150) = 섬 6 끝 코스(905)의 아는 낱말로 혼자 읽기 98% 가 되는 책 중 쓰임 판정에 open 구간이 있는 책(band-stock usesOpenSea · loadStockBooks 의 play_usage). 섬 구간과 겹쳐 센다(앱 bandsOf 와 같이 한 책이 두 줄에). 12차는 재고 수 없이 「쓰임 open 404 중 섬 6 끝에도 안 나오는 400」만 적었다(남은 4 중 1권은 섬 1~3 읽어 주기로만 나오고 혼자 읽기 98% 는 안 됨) → 이 정의로 12차 원래 셈 열린 바다 = 3. 「섬 6 끝까지 어떤 길로든 나오는 책 중 쓰임 open」은 JSON table[].sea_any_open. 쉬운 책 최소(100)는 재지 않음.
- 재고는 「가진 책」 기준(권리·낭독·관문 조건 무시) — 앱 band-stock 의 개발 열림 수가 아니다.
- 본문 없음(page_words 없음) 꾸러미는 575권 밖 — 지금 130권(12차 때 106권 · 그 뒤 쪽 글 없는 꾸러미가 늘었음). 쪽 글 있는 575권은 12차와 같은 책이고 12차 원래 셈의 책별 첫 코스도 모두 같다(대조함).

- 파닉스 참고는 섬 3 유닛의 앱 철자 패턴(phonics-island.ts PATTERNS 사본)에 낱말이 맞는지 정규식으로만 본 것 — 소리(IPA) 검증이 아니다. 규칙 밖 낱말은 「자주 보는 말」(통글자)로 가르친다는 전제.
- 실제 학습 효과·아이 반응은 재지 않았다(코스 기준 「가진 책」이 열리는 수만).

## 15차 — 유닛별 활동 형식 제안(추가 · 위 배치는 그대로)

근거: 15차 `scripts/play/open-books/names-listen.mts` → `reviews/r15/names.md`·`listen-threshold.md`. 이름 규칙(문장 가운데 늘 대문자 · 소문자 0 · 사전 낱말 아님)을 적용해 300 을 다시 골랐지만 **위 배치 300 과 한 낱말도 다르지 않다**(위 300 은 모두 어딘가에 소문자로 나오거나 사전 낱말). 그래서 아래는 위 배치 그대로에 형식만 붙인다.

### 형식(학습 화면은 텍스트 덤프가 아니라 고르기·잇기·비교로)

| 코드 | 형식 | 아이가 하는 일 |
|---|---|---|
| P | 그림 카드 고르기 | 소리를 듣고 그림 2~4장 중 고르기 → 맞히면 그 그림이 문장 속에 들어간 한 줄을 듣는다 |
| A | 동작 고르기·따라 하기 | 동작 그림 둘 중 고르기 → 그 동작을 몸으로 하고 말해 보기(말하기는 채점하지 않음) |
| S | 문장 속 듣고 고르기 | 그림 장면 + 짧은 문장을 듣고 빈칸에 맞는 낱말 고르기(보기 2~3) — 그림으로 못 가르치는 말 |
| R | 따라 말하기 + 짝 잇기 | 듣고 따라 말하기 → 줄임꼴과 풀어 쓴 꼴(don't ↔ do not) 짝 잇기 |
| C | 두 장면 비교 | 두 그림을 보고 「더 ~한 쪽」·「~하게 하는 쪽」 고르기 → 기본형과 잇기(big ↔ bigger) |
| F | 가족·부름말 이름표 | 가족 그림에 부름말 카드를 잇기 → 그 부름말로 시작하는 대사 듣기 |
| N | 소리 흉내 잇기 | 소리를 듣고 낸 동물·물건 고르기 → 책에서 그 소리가 나온 장면 보기 |

- 한 유닛의 넷은 한 묶음에서 형식이 섞이게 둔다(같은 형식만 넷이면 지루함). 그림 카드(P)도 낱말 → 그림 한 번으로 끝내지 않고 그 낱말이 든 책 문장 한 줄로 되돌려 들려준다(책에서 다시 만나기 위함).
- them·through·different 처럼 그림이 없는 말은 S(문장 속 듣고 고르기) — 보기 문장은 그 낱말이 실제로 나온 책 문장에서 짧게 줄여 쓴다. 정답·근거는 미리 정해 둔 것만 채점한다(자유 서술·말하기 채점 없음 · 탐색/클릭은 숙달에 넣지 않음).
- 키보드: 보기는 방향키·숫자키로 고르고, 짝 잇기는 「고르기 → 고르기」 두 번으로 잇는다(끌어 놓기만 두지 않음).
- ✱ = 한두 책에만 나오는 소리·약어·이름 닮은 꼴 — 300 결정은 두되, 실제 넣을 때 아래 바꿔 넣기 후보로 바꿀지 검토할 낱말.

| 섬-유닛 | 유닛 | 넷과 형식 | 활동 묶음 제안 |
|---|---|---|---|
| 3-1 | sh 낱말 | me S · them S · him S · don't R | 문장 속 듣고 고르기: me·them·him / 따라 말하기 + 짝 잇기: don't |
| 3-2 | ch 낱말 | oh R · more S · us S · i'm R | 따라 말하기 + 짝 잇기: oh·i'm / 문장 속 듣고 고르기: more·us |
| 3-3 | th 낱말 | everyone S · these S · teacher P · can't R | 문장 속 듣고 고르기: everyone·these / 그림 카드 고르기: teacher / 따라 말하기 + 짝 잇기: can't |
| 3-4 | 두 글자 섞기 낱말 | best C · something S · through S · different S | 두 장면 비교: best / 문장 속 듣고 고르기: something·through·different |
| 3-5 | k 소리 낱말 | mama F · colour P · birthday P · special S | 가족·부름말 이름표: mama / 그림 카드 고르기: colour·birthday / 문장 속 듣고 고르기: special |
| 3-7 | ng·nk 낱말 | beautiful P · didn't R · really S · mr F | 그림 카드 고르기: beautiful / 따라 말하기 + 짝 잇기: didn't / 문장 속 듣고 고르기: really / 가족·부름말 이름표: mr |
| 3-8 | l 이어 소리 낱말 | i'll R · you're R · ma F · sometimes S | 따라 말하기 + 짝 잇기: i'll·you're / 가족·부름말 이름표: ma / 문장 속 듣고 고르기: sometimes |
| 3-9 | r 이어 소리 낱말 | most S · crocodile P · goat P · turtle P | 문장 속 듣고 고르기: most / 그림 카드 고르기: crocodile·goat·turtle |
| 3-10 | s 이어 소리 낱말 | hen P · outside S · grandpa F · maya✱ P | 그림 카드 고르기: hen·maya / 문장 속 듣고 고르기: outside / 가족·부름말 이름표: grandpa |
| 3-11 | 끝 이어 소리 낱말 | tortoise P · those S · mango P · papa F | 그림 카드 고르기: tortoise·mango / 문장 속 듣고 고르기: those / 가족·부름말 이름표: papa |
| 3-13 | a_e 낱말 | bonda✱ P · everything S · angry P · butterfly P | 그림 카드 고르기: bonda·angry·butterfly / 문장 속 듣고 고르기: everything |
| 3-14 | i_e 낱말 | grandma F · better C · bigger C · snail P | 가족·부름말 이름표: grandma / 두 장면 비교: better·bigger / 그림 카드 고르기: snail |
| 3-15 | o_e 낱말 | lay S · quickly C · later S · suddenly S | 문장 속 듣고 고르기: lay·later·suddenly / 두 장면 비교: quickly |
| 3-16 | u_e·e_e 낱말 | anything S · himself S · horn P · finally S | 문장 속 듣고 고르기: anything·himself·finally / 그림 카드 고르기: horn |
| 3-17 | 마법의 e 모음 낱말 | crow P · feather P · pumpkin P · couldn't R | 그림 카드 고르기: crow·feather·pumpkin / 따라 말하기 + 짝 잇기: couldn't |
| 3-19 | ai·ay 낱말 | firefly P · creature P · feeling S · someone S | 그림 카드 고르기: firefly·creature / 문장 속 듣고 고르기: feeling·someone |
| 3-20 | ee·ea 낱말 | cannot S · dear S · grandmother F · coconut P | 문장 속 듣고 고르기: cannot·dear / 가족·부름말 이름표: grandmother / 그림 카드 고르기: coconut |
| 3-21 | 긴 o 낱말 | sparrow P · herself S · won't R · golden P | 그림 카드 고르기: sparrow·golden / 문장 속 듣고 고르기: herself / 따라 말하기 + 짝 잇기: won't |
| 3-22 | oo·ew 낱말 | enjoy S · trunk P · kota✱ P · flap A | 문장 속 듣고 고르기: enjoy / 그림 카드 고르기: trunk·kota / 동작 고르기·따라 하기: flap |
| 3-23 | ou·ow 낱말 | eagle P · ha R · doesn't R · bicycle P | 그림 카드 고르기: eagle·bicycle / 따라 말하기 + 짝 잇기: ha·doesn't |
| 3-25 | ar 낱말 | favourite S · kitten P · bucket P · warthog P | 문장 속 듣고 고르기: favourite / 그림 카드 고르기: kitten·bucket·warthog |
| 3-26 | or 낱말 | poori✱ P · happily C · everywhere S · hungry P | 그림 카드 고르기: poori·hungry / 두 장면 비교: happily / 문장 속 듣고 고르기: everywhere |
| 3-27 | er·ir·ur 낱말 | die S · i've R · okay S · glow A | 문장 속 듣고 고르기: die·okay / 따라 말하기 + 짝 잇기: i've / 동작 고르기·따라 하기: glow |
| 3-28 | oi·oy·aw·au·al 낱말 | wonderful S · carefully C · roar A · loudly C | 문장 속 듣고 고르기: wonderful / 두 장면 비교: carefully·loudly / 동작 고르기·따라 하기: roar |
| 3-29 | 끝 y 낱말 | farmer P · giggle A · aren't R · faster C | 그림 카드 고르기: farmer / 동작 고르기·따라 하기: giggle / 따라 말하기 + 짝 잇기: aren't / 두 장면 비교: faster |
| 4-1 | 여럿이면 -s | deer P · alien P · doof✱ N · hatchu✱ N | 그림 카드 고르기: deer·alien / 소리 흉내 잇기: doof·hatchu |
| 4-2 | -es 붙는 말 | isn't R · baba F · mat P · you'll R | 따라 말하기 + 짝 잇기: isn't·you'll / 가족·부름말 이름표: baba / 그림 카드 고르기: mat |
| 4-3 | a와 an | rooster P · lovely S · insect P · princess✱ P | 그림 카드 고르기: rooster·insect·princess / 문장 속 듣고 고르기: lovely |
| 4-4 | this·that | dirty P · scientist P · dr F · sniffle✱ N | 그림 카드 고르기: dirty·scientist / 가족·부름말 이름표: dr / 소리 흉내 잇기: sniffle |
| 4-5 | 문장 첫 대문자 | anyone S · onto S · sigh A · we're R | 문장 속 듣고 고르기: anyone·onto / 동작 고르기·따라 하기: sigh / 따라 말하기 + 짝 잇기: we're |
| 4-7 | -ing 동작 | whose S · owl P · ripe P · mummy F | 문장 속 듣고 고르기: whose / 그림 카드 고르기: owl·ripe / 가족·부름말 이름표: mummy |
| 4-8 | -ed 지난 일 | vulture P · jungle P · baboon P · wow R | 그림 카드 고르기: vulture·jungle·baboon / 따라 말하기 + 짝 잇기: wow |
| 4-9 | 물음표 문장 | grey P · aeroplane P · dragon P · sandy✱ P | 그림 카드 고르기: grey·aeroplane / 그림-낱말 짝 잇기(넷 한꺼번에 · 앞 둘 되짚기): grey·aeroplane·dragon·sandy |
| 4-10 | 반대말 짝 | building P · disappear A · shiny P · fat P | 그림 카드 고르기: building·shiny·fat / 동작 고르기·따라 하기: disappear |
| 4-11 | 같은 소리 다른 철자 | biggest C · buffalo P · crawl A · needle P | 두 장면 비교: biggest / 그림 카드 고르기: buffalo·needle / 동작 고르기·따라 하기: crawl |
| 4-13 | 합쳐진 낱말 | dove P · rhino P · treasure P · computer P | 그림 카드 고르기: dove·rhino / 그림-낱말 짝 잇기(넷 한꺼번에 · 앞 둘 되짚기): dove·rhino·treasure·computer |
| 4-14 | 두 마디 낱말 | jar P · puff N · squirrel P · handshape✱ P | 그림 카드 고르기: jar·squirrel·handshape / 소리 흉내 잇기: puff |
| 4-15 | 소리 안 나는 글자 | agreed S · closer C · nearby S · slowly C | 문장 속 듣고 고르기: agreed·nearby / 두 장면 비교: closer·slowly |
| 4-16 | 부드러운 c·g | easy S · older C · hop A · mine S | 문장 속 듣고 고르기: easy·mine / 두 장면 비교: older / 동작 고르기·따라 하기: hop |
| 4-17 | 무리 짓기 | aunty F · sir F · being S · pea P | 가족·부름말 이름표: aunty·sir / 문장 속 듣고 고르기: being / 그림 카드 고르기: pea |
| 4-19 | 때 낱말 | camel P · hippo P · whip A · ape P | 그림 카드 고르기: camel·hippo·ape / 동작 고르기·따라 하기: whip |
| 4-20 | 자리 낱말 | funny P · hey R · everybody S · lucky P | 그림 카드 고르기: funny·lucky / 따라 말하기 + 짝 잇기: hey / 문장 속 듣고 고르기: everybody |
| 4-21 | 사람 낱말 | somewhere S · spin A · meeting P · less S | 문장 속 듣고 고르기: somewhere·less / 동작 고르기·따라 하기: spin / 그림 카드 고르기: meeting |
| 4-22 | 마음 낱말 | cricket P · sneeze A · electricity P · villager P | 그림 카드 고르기: cricket·electricity·villager / 동작 고르기·따라 하기: sneeze |
| 4-23 | 날씨·자연 | important S · crop A · tasty P · mum F | 문장 속 듣고 고르기: important / 동작 고르기·따라 하기: crop / 그림 카드 고르기: tasty / 가족·부름말 이름표: mum |
| 4-25 | 수 11~100 | naughty P · rectangle P · papaya P · gram✱ P | 그림 카드 고르기: naughty·rectangle / 그림-낱말 짝 잇기(넷 한꺼번에 · 앞 둘 되짚기): naughty·rectangle·papaya·gram |
| 4-26 | 학교 낱말 | o'clock R · clap A · beak P · longer C | 따라 말하기 + 짝 잇기: o'clock / 동작 고르기·따라 하기: clap / 그림 카드 고르기: beak / 두 장면 비교: longer |
| 4-27 | 먹는 것 | spider P · thirsty P · bye R · yam P | 그림 카드 고르기: spider·thirsty·yam / 따라 말하기 + 짝 잇기: bye |
| 4-28 | 놀이·운동 | cluck N · kg✱ P · wasn't R · they're R | 소리 흉내 잇기: cluck / 그림 카드 고르기: kg / 따라 말하기 + 짝 잇기: wasn't·they're |
| 4-29 | 우리 마을 | celebrate A · myself S · exclaimed S · cloth P | 동작 고르기·따라 하기: celebrate / 문장 속 듣고 고르기: myself·exclaimed / 그림 카드 고르기: cloth |
| 5-1 | 좋아하는 것 말하기 | raw P · la✱ P · tamarind✱ P · anymore S | 그림 카드 고르기: raw·la·tamarind / 문장 속 듣고 고르기: anymore |
| 5-2 | 가진 것 말하기 | themselves S · exactly S · we'll R · won S | 문장 속 듣고 고르기: themselves·exactly·won / 따라 말하기 + 짝 잇기: we'll |
| 5-3 | 소개하기 | leader P · practise S · shark P · thunder P | 그림 카드 고르기: leader·shark·thunder / 문장 속 듣고 고르기: practise |
| 5-4 | 모습 말하기 | mosquito P · mamma F · thief P · rhyme S | 그림 카드 고르기: mosquito·thief / 가족·부름말 이름표: mamma / 문장 속 듣고 고르기: rhyme |
| 5-5 | 할 수 있는 것 | tick N · careful S · allow S · anywhere S | 소리 흉내 잇기: tick / 문장 속 듣고 고르기: careful·allow·anywhere |
| 5-7 | 부탁·능력 묻기 | frown A · nearly S · noisy P · higher C | 동작 고르기·따라 하기: frown / 문장 속 듣고 고르기: nearly / 그림 카드 고르기: noisy / 두 장면 비교: higher |
| 5-8 | 원하는 것 | neighbour P · elder S · grumpy P · chameleon P | 그림 카드 고르기: neighbour·grumpy·chameleon / 문장 속 듣고 고르기: elder |
| 5-9 | 있는 것 말하기 | metre P · bo✱ P · fibre P · colourful P | 그림 카드 고르기: metre·bo / 그림-낱말 짝 잇기(넷 한꺼번에 · 앞 둘 되짚기): metre·bo·fibre·colourful |
| 5-10 | 자리 묻고 답하기(in·on·under) | healthy P · march P · cave P · steal A | 그림 카드 고르기: healthy·march·cave / 동작 고르기·따라 하기: steal |
| 5-11 | 무엇인지 묻기 | object S · monster P · army P · kite P | 문장 속 듣고 고르기: object / 그림 카드 고르기: monster·army·kite |
| 5-13 | 수 묻기 | suck A · thread P · granny F · guava P | 동작 고르기·따라 하기: suck / 그림 카드 고르기: thread·guava / 가족·부름말 이름표: granny |
| 5-14 | 기분 말하기 | woof N · fabric✱ P · gms✱ P · pht✱ P | 소리 흉내 잇기: woof / 그림 카드 고르기: fabric·gms·pht |
| 5-15 | 좋아하는지 묻기 | tock✱ N · feast P · actually S · smaller C | 소리 흉내 잇기: tock / 그림 카드 고르기: feast / 문장 속 듣고 고르기: actually / 두 장면 비교: smaller |
| 5-16 | 함께 하자고 말하기 | haven't R · state S · learnt S · itself S | 따라 말하기 + 짝 잇기: haven't / 문장 속 듣고 고르기: state·learnt·itself |
| 5-17 | 시각 말하기 | soap P · lizard P · sniff A · beep N | 그림 카드 고르기: soap·lizard / 동작 고르기·따라 하기: sniff / 소리 흉내 잇기: beep |
| 5-19 | 요일 말하기 | petal P · peanut P · either S · whenever S | 그림 카드 고르기: petal·peanut / 문장 속 듣고 고르기: either·whenever |
| 5-20 | 날씨 말하기 | yourself S · especially S · famous S · frighten P | 문장 속 듣고 고르기: yourself·especially·famous / 그림 카드 고르기: frighten |
| 5-21 | 색 묻기 | activity S · juicy P · receive S · sleepy P | 문장 속 듣고 고르기: activity·receive / 그림 카드 고르기: juicy·sleepy |
| 5-22 | 지금 하는 일 | we've R · laughter P · entire S · parrot P | 따라 말하기 + 짝 잇기: we've / 그림 카드 고르기: laughter·parrot / 문장 속 듣고 고르기: entire |
| 5-23 | 하는 일 묻기 | wound P · buzz N · donkey P · produce S | 그림 카드 고르기: wound·donkey / 소리 흉내 잇기: buzz / 문장 속 듣고 고르기: produce |
| 5-25 | 다른 사람 소개 | beam P · caw N · spear P · cabbage P | 그림 카드 고르기: beam·spear·cabbage / 소리 흉내 잇기: caw |
| 5-26 | 가는 곳 말하기 | mielie✱ P · realise S · sadly C · born S | 그림 카드 고르기: mielie / 문장 속 듣고 고르기: realise·born / 두 장면 비교: sadly |
| 5-27 | 하루 일과 | tickle A · chew A · discover S · seek S | 동작 고르기·따라 하기: tickle·chew / 문장 속 듣고 고르기: discover·seek |
| 5-28 | 하지 말자고 말하기 | web P · lightning P · cattle P · highest C | 그림 카드 고르기: web·lightning·cattle / 두 장면 비교: highest |
| 5-29 | 할 일 말하기 | worm P · chicks P · seller P · germ P | 그림 카드 고르기: worm·chicks / 그림-낱말 짝 잇기(넷 한꺼번에 · 앞 둘 되짚기): worm·chicks·seller·germ |

형식 수(300): 그림 카드 고르기 134 · 문장 속 듣고 고르기 78 · 따라 말하기 + 짝 잇기 25 · 동작 고르기·따라 하기 20 · 두 장면 비교 17 · 가족·부름말 이름표 15 · 소리 흉내 잇기 11 · ✱ 20

바꿔 넣기 후보(빈도 301위부터 · 8권 이상 · 줄임꼴·god·ms 뺌 · 같은 수): mistake(14·13권) · nobody(14·13권) · nodded(14·11권) · scold(14·11권) · taller(14·11권) · claw(14·9권) · palm(14·8권) · snap(14·8권) · fetch(13·13권) · gently(13·13권) · powerful(13·13권) · excitement(13·12권) · harvest(13·12권) · splash(13·12권) · tummy(13·11권) · yard(13·10권) · sibling(13·9권) · sting(13·9권) · dancer(13·8권) · pond(13·8권)

### 이 결정 셋과 함께 볼 수(15차)

- 이름은 모르는 낱말로 세지 않음: 이름 1298꼴 — 표본 30 오분류 2/30(6.7%) · 빈도 위 60 오분류 0/60. 자세히 `reviews/r15/names.md`.
- 이름 앎 + 300 + 묶기(들으며 읽기 없음): 섬별 첫 등장 48·1·7·10·27·40·442(마지막 = 안 나옴) · 다 37 · 라 섬6 40 · 열린 바다 66.
- 섬 4부터 낭독 있는 책 들으며 읽기: 권고 문턱 95% — 낭독이 생길 수 있는 책 전부 가정에서 다·라·바다를 함께 채우는 가장 높은 문턱. 지금 낭독 있는 69권으로는 어느 문턱도 못 채우고 약 80권 낭독을 더해야 한다. 나(섬 2~3)는 이 결정과 무관하게 −32 그대로. 자세히 `reviews/r15/listen-threshold.md`.
- 실제 학습 효과·아이 반응은 재지 않았다(형식은 설계 제안).

## 16차 — 300 확정안(추가 · 위 절은 그대로)

근거: `scripts/play/open-books/frequent-300-final.mts`(읽기만 · DB SELECT 만 · 시각 주입 2026-12-24T00:00:00.000Z) → `reviews/r16/frequent-300-final.md`·`.json`, 판정 파일 `reviews/r16/frequent-300-decide.json`. 사용자 결정(16차): 이름은 모르는 낱말로 세지 않음 · 300 을 섬 3~5 에 · 섬 4부터 낭독 있는 책은 들으며 읽기 95%. 이름 판정·빈도 순위·300 은 15차 575권 기준으로 고정했고, 그 뒤 쪽 글이 생긴 섬 2 자체 이야기 10권은 평가에만 넣었다.

- **확정 목록**: `scripts/play/open-books/reviews/r16/frequent-300-final.json` — sha256 `1f5238b4ac5134d7f992e3a0073b580aefc4c4801261b93d502258f8aa60c6d6` · 300낱말 = 섬 3~5 가르치는 유닛 75개 × 넷(되짚기 15유닛 · 섬 1~2 코스 자리 0). 필드 word · island · unit · unit_label · unit_title · format · kind · books · tokens · rank · replaced_from.
- **✱ 20 판정: 바꿈 18 · 둠 2.** 바꾼 낱말은 그 ✱ 자리(같은 유닛 · 같은 배움 코스)에 넣었다. 대체 = 15차 순위 301위부터 차례로(8권 이상 · 줄임꼴 wouldn't·you've · god · ms · seeing 뺌) 앞 18개를 파닉스 규칙·유닛 주제·형식 섞임에 맞게 나눔.

| ✱ | 섬-유닛 | 갈래 · 까닭 | 판정 → 대체(형식) |
|---|---|---|---|
| maya | 3-10 | 이름 닮은 꼴(7권 · 대부분 사람 이름 Maya) | → scold A (s 이어 소리 맞음) |
| bonda | 3-13 | 이름 닮은 꼴(3권 · Devi and Bonda) | → mistake S (a_e 맞음) |
| kota | 3-22 | 지역 말(남아공 빵 · 2권) | → splash N |
| poori | 3-26 | 지역 말(인도 음식 · 1권) | → yard P |
| doof · hatchu | 4-1 | 소리 흉내(각 1권) | → claw P · sibling F (대개 -s 꼴) |
| princess | 4-3 | 2권이지만 보통 낱말 · 그림으로 가르침 | **둠** |
| sniffle | 4-4 | 소리 흉내 꼴(1권) | → palm P |
| sandy | 4-9 | 이름 닮은 꼴(28토큰 중 27 이 Sandy 아저씨) | → nobody S |
| handshape | 4-14 | 한 책 전용 말(수어 알파벳) | → tummy P (두 마디) |
| gram | 4-25 | 단위 · 인도 gram(병아리콩)과 뜻 갈림 | → taller C |
| kg | 4-28 | 단위 약어(2권) | → fetch A |
| la · tamarind | 5-1 | 노래 소리(3권) · 지역 과일(2권) | → harvest A · gently C |
| bo | 5-9 | 이름 · 소리 조각(사전 낱말 아님) | → usual S |
| fabric | 5-14 | 2권이지만 보통 낱말 · 그림으로 가르침 · 4-29 cloth 와 이음 | **둠** |
| gms · pht | 5-14 | 단위 약어 · 엔진 소리(각 1권) | → excitement S · powerful S |
| tock | 5-15 | 소리 흉내(1권 · tick 은 5-5 에) | → snap N |
| mielie | 5-26 | 지역 말(남아공 옥수수 · 2권) | → nodded A |

바꾼 15유닛의 넷·활동 묶음·파닉스 참고는 `reviews/r16/frequent-300-final.md` 「바꾼 유닛의 넷과 형식」. 형식 수(확정 300): 그림 카드 124 · 문장 속 듣고 고르기 83 · 따라 말하기 + 짝 잇기 25 · 동작 24 · 두 장면 비교 19 · 가족·부름말 16 · 소리 흉내 9.

### 재고 비교(같은 실행 · 들으며 읽기 95% · 구간 다(80) · 라 섬6(60) · 열린 바다(150))

| 책 | 셈 | 15차 300 | 16차 확정 300 |
|---|---|---|---|
| 575권(15차와 같은 책) | 지금 낭독 있는 책 · 95% | 46 · 38 · 70 | 47 · 41 · 74 |
| 575권 | 낭독 책 전부 가정 · 95% | 125 · 75 · 153 | 125 · 80 · 157 |
| 575권 | 들으며 읽기 없음(혼자 98%) | 37 · 40 · 66 | 38 · 43 · 70 |
| 585권(오늘) | 지금 낭독 있는 책 · 95% | 46 · 38 · 70 | 47 · 41 · 74 |
| 585권 | 낭독 책 전부 가정 · 95% | 125 · 75 · 153 | 125 · 80 · 157 |

- 15차 기록(다 46/125 · 라 38/75 · 바다 70/153)을 이 실행이 그대로 재현했고, 확정 300 은 **어느 칸도 줄지 않는다**(가·나 같음 · 섬 1~2 첫 등장 같음). 그래서 다시 고른 대체 없음.
- 낭독 있는 책은 오늘 96권(15차 69권)이지만 다·라·바다 지금 줄은 15차와 같다. 585권은 섬 2 에 새 10권이 더해져 나(40) 가 8 → 18(−22) — 300 과 무관.
- 남는 것: 지금 낭독만으로는 다·라·바다를 여전히 못 채움(15차와 같이 낭독 약 80권 더 필요) · 나(섬 2~3)는 300 과 들으며 읽기로 풀리지 않음. 실제 학습 효과·아이 반응은 재지 않았다(형식은 설계 제안).
