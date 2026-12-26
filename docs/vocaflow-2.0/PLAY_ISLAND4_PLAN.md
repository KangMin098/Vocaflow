# 섬 4(낱말 섬) 코스 초안 — 유닛 목록 · 낱말 배치표

> 29차 §4. 생성 코드 `apps/web/src/lib/play-content/word-island.draft.ts` · 시험 `__tests__/word-island-draft.test.ts`. **발행 없음 · DB 없음 · 그림·소리 파일 0**(경로만). 아래 표는 모두 생성 코드가 낸 결과에서 뽑았다.
> 섬 3 과 같은 꼴: 교육과정 계획(curriculum-plan.ts) word-island 30 유닛 × 날 틀 I4 / I4_REVIEW → 공장 조립(assemblePlayUnit → appendFactoryUnit)을 유닛마다 통과.

## 지킨 것

- **자주 쓰는 낱말 300 의 섬 4 몫 100**: 가르치는 유닛 5일째 넷(그림 P → 그림 잇기 · 나머지 → 문장 빈칸). 과녁이 못 된 말은 되짚기 유닛이 7번째 칸·같은 종류가 남는 읽기 칸에서 받는다. 시험: 100 모두 실림.
- **N2 들림 / 잼**: `wordIslandMeasures()` 가 칸마다 `judge`(meaning 뜻 · form 모양 · heard 들려주기만), `tests`(재는 낱말), `heard`(들리는 말)를 낸다. 들려주기 칸(그림 카드·챈트·따라 말하기·책)은 재지 않는다.
- **N1·R16 관계·동작 말**(사이트 워드의 자리 말 + give·put·front·near): 그림이 없다. 뜻 판정은 「같은 문장에서 그 말만 바꾼」 대조 장면이 보기인 문장 그림 고르기에서만. 터뜨리기·빈칸은 모양 판정이고, 빈칸 보기에서 관계 말끼리 겨루지 않는다.
- **보기 차례**: 고르는 활동의 정답 자리를 유닛 안 차례로 돈다(유닛마다 시작 자리를 민다). 화면의 R16 섞기(듣기 6종)와 따로, 발행본 자체가 한 자리에 몰리지 않는다.

정답 자리(보기 셋인 고르는 칸 257개): 첫째 31.1% · 둘째 36.6% · 셋째 32.3%.

사이트 워드 100 중 터뜨리기(모양 판정)로 재는 말 93 — 못 잰 말: when, but, some, over, enough, may, tonight(가르치는 유닛 터뜨리기 3칸 · 되짚기 4칸이 레벨 사이트 워드 20 보다 적다).

## 유닛 목록

| 유닛 | 제목 | 사이트 워드(굵게 = 관계 말) | 그림 낱말(n·v·a) | 그림 없는 말(x · 활동에 안 실음) | 관계 말(r) | 자주 쓰는 낱말 | 채운 그림 낱말 | 쓰인 낱말 | 대조로 재는 관계 말 |
|---|---|---|---|---|---|---|---|---|---|
| i4-l16-u1 | 여럿이면 -s | a the and to | break crayon lie badminton help | last keep fact type film | - | deer(P) alien(P) claw(P) sibling(F) | - | 16 | - |
| i4-l16-u2 | -es 붙는 말 | **in** **on** **at** it | church delicious | business news focus address discuss miss video guess | - | isn't(R) baba(F) mat(P) you'll(R) | 2개(앞 유닛·섬 1~3) | 15 | in |
| i4-l16-u3 | a와 an | i you he she | umbrella basketball television | alright memory issue idea agree art begin | - | rooster(P) lovely(S) insect(P) princess(P) | 1개(앞 유닛·섬 1~3) | 16 | on |
| i4-l16-u4 | this·that | we they this that | drop build | size trip file style software speed gas blood | - | dirty(P) scientist(P) dr(F) palm(P) | 2개(앞 유닛·섬 1~3) | 16 | - |
| i4-l16-u5 | 문장 첫 대문자 | what who where when | burn listen | left live skin plastic dialogue website double | give | anyone(S) onto(S) sigh(A) we're(R) | 2개(앞 유닛·섬 1~3) | 15 | give |
| i4-l16-u6 | 자주 보는 말 1 · 여럿 되짚기 (되짚기) | - | - | - | - | - | 레벨 낱말 2씩 | 17 | - |
| i4-l17-u1 | -ing 동작 | why how be do | wear ribbon | right true laser recreation learn habit danger country | - | whose(S) owl(P) ripe(P) mummy(F) | 2개(앞 유닛·섬 1~3) | 15 | - |
| i4-l17-u2 | -ed 지난 일 | have can will not | frog pet sheep snake balloon rainbow | nation next great group | - | vulture(P) jungle(P) baboon(P) wow(R) | - | 17 | - |
| i4-l17-u3 | 물음표 문장 | no yes of for | castle island giraffe zebra dolphin whale ant bug | couple | put | grey(P) aeroplane(P) dragon(P) nobody(S) | - | 20 | put |
| i4-l17-u4 | 반대말 짝 | with from **by** but | nest leaf seed bean lemon melon pear strawberry scissors | cousin | - | building(P) disappear(A) shiny(P) fat(P) | - | 20 | - |
| i4-l17-u5 | 같은 소리 다른 철자 | or so all some | honey pie toast tea snack picnic pocket glove carry | favorite | - | biggest(C) buffalo(P) crawl(A) needle(P) | - | 18 | - |
| i4-l17-u6 | 자주 보는 말 2 · 동작 되짚기 (되짚기) | - | - | - | - | - | 레벨 낱말 2씩 | 18 | - |
| i4-l18-u1 | 합쳐진 낱말 | any many much very | subway scarf sweater jeans | week weekend homework human move marry | - | dove(P) rhino(P) treasure(P) computer(P) | - | 16 | - |
| i4-l18-u2 | 두 마디 낱말 | too here there now | present | problem question second program control design condition love early | - | jar(P) puff(N) squirrel(P) tummy(P) | 3개(앞 유닛·섬 1~3) | 16 | - |
| i4-l18-u3 | 소리 안 나는 글자 | again also always never | night light uniform towel shower | member fight weight welcome area | - | agreed(S) closer(C) nearby(S) slowly(C) | - | 17 | - |
| i4-l18-u4 | 부드러운 c·g | often only just please | bridge race prince circle stairs roof | science twice become forget | - | easy(S) older(C) hop(A) mine(S) | - | 18 | - |
| i4-l18-u5 | 무리 짓기 | well **off** **out** **over** | curtain fence garage lamp mirror shelf blanket bowl | sure sorry | - | aunty(F) sir(F) being(S) pea(P) | - | 19 | off |
| i4-l18-u6 | 낱말 짜임 되짚기 (되짚기) | - | - | - | - | - | 레벨 낱말 2씩 | 20 | out |
| i4-l19-u1 | 때 낱말 | **under** **into** about after | summer winter dish plate pan pot oven | season nature work | - | camel(P) hippo(P) whip(A) ape(P) | - | 17 | over |
| i4-l19-u2 | 자리 낱말 | before because if than | court heavy wheel | land west east middle culture world | front | funny(P) hey(R) everybody(S) lucky(P) | 1개(앞 유닛·섬 1~3) | 16 | under |
| i4-l19-u3 | 사람 낱말 | as **around** **away** **back** | police rocket | team guy adult partner parent people word | near | somewhere(S) spin(A) meeting(P) less(S) | 2개(앞 유닛·섬 1~3) | 16 | into |
| i4-l19-u4 | 마음 낱말 | every both another enough | planet coin gift stamp restaurant | mind worry dream certain visit | - | cricket(P) sneeze(A) electricity(P) villager(P) | - | 18 | front |
| i4-l19-u5 | 날씨·자연 | could should must may | envelope diary dictionary magazine photo puzzle mask | heat service beauty | - | important(S) crop(A) tasty(P) mum(F) | - | 20 | around |
| i4-l19-u6 | 생활 낱말 무리 되짚기 (되짚기) | - | - | - | - | - | 레벨 낱말 2씩 | 21 | away |
| i4-l20-u1 | 수 11~100 | might nothing ago already | crown ghost giant full | eleven hundred third thirteen twelve care | - | naughty(P) rectangle(P) papaya(P) taller(C) | - | 18 | back |
| i4-l20-u2 | 학교 낱말 | almost **ahead** **along** **above** | picture tower palace office high | test music project lesson example | - | o'clock(R) clap(A) beak(P) longer(C) | - | 18 | near |
| i4-l20-u3 | 먹는 것 | **across** **below** **behind** **beside** | steak breakfast smell sugar biscuit coffee pool little | taste air | - | spider(P) thirsty(P) bye(R) yam(P) | - | 17 | along |
| i4-l20-u4 | 놀이·운동 | **between** during against however | tennis bubble brick field basket read | club movie festival difficult | - | cluck(N) fetch(A) wasn't(R) they're(R) | - | 15 | above |
| i4-l20-u5 | 우리 마을 | together today tomorrow tonight | knee toe cheek shoulder tongue | color cost gentleman pass | - | celebrate(A) myself(S) exclaimed(S) cloth(P) | - | 16 | across |
| i4-l20-u6 | 교과 낱말 무리 되짚기 (되짚기) | - | - | - | - | - | 레벨 낱말 2씩 | 22 | below |

교육과정 낱말(사이트 워드 뺀 것) 249 중 그림 낱말 124. **그림으로 뜻이 서지 않는 말 121**(business·software·nation·condition 같은 추상·어른 말)은 **이 초안의 어떤 활동에도 싣지 않았다** — 그림 없이 뜻을 재면 짐작 채점이 되고, 소리만 들려주면 N2 의 「들리는 말」만 는다. 결정 거리(사용자·Root): ① 교육과정 낱말을 그림이 서는 말로 바꾼다 ② 섬 5 문장 속 들리는 말로 넘긴다 ③ 그림 없이 터뜨리기(모양)로만 만난다.

그림 낱말이 넷보다 적은 유닛은 앞에서 배운 그림 낱말로 채웠다(표의 「채운 그림 낱말」).

## 관계·동작 말 — 대조 자리

| 말 | 처음 나온 유닛 | 대조 문장 | 바꾼 장면 | 재는 유닛 |
|---|---|---|---|---|
| in | i4-l16-u2 | The ball is in the box. | ball-on-box, ball-under-box | i4-l16-u2 |
| on | i4-l16-u2 | The ball is on the box. | ball-in-box, ball-under-box | i4-l16-u3 |
| at | i4-l16-u2 | — | 같은 문장에서 그 말만 바꿀 그림 짝 없음 | 모양 판정만 |
| by | i4-l17-u4 | — | 같은 문장에서 그 말만 바꿀 그림 짝 없음 | 모양 판정만 |
| off | i4-l18-u5 | The cat jumps off the box. | cat-jumps-on-box | i4-l18-u5 |
| out | i4-l18-u5 | The cat comes out. | cat-comes-in | i4-l18-u6 |
| over | i4-l18-u5 | The ball goes over the box. | ball-goes-under-box, ball-goes-around-box | i4-l19-u1 |
| under | i4-l19-u1 | The ball is under the box. | ball-in-box, ball-on-box | i4-l19-u2 |
| into | i4-l19-u1 | The frog jumps into the box. | frog-jumps-onto-box | i4-l19-u3 |
| around | i4-l19-u3 | The dog runs around the tree. | dog-runs-to-tree | i4-l19-u5 |
| away | i4-l19-u3 | The dog runs away. | dog-runs-back | i4-l19-u6 |
| back | i4-l19-u3 | The dog runs back. | dog-runs-away | i4-l20-u1 |
| ahead | i4-l20-u2 | — | 같은 문장에서 그 말만 바꿀 그림 짝 없음 | 모양 판정만 |
| along | i4-l20-u2 | The ant walks along the stick. | ant-walks-across-stick | i4-l20-u3 |
| above | i4-l20-u2 | The bird is above the tree. | bird-below-tree | i4-l20-u4 |
| across | i4-l20-u3 | The duck swims across the pond. | duck-swims-along-pond | i4-l20-u5 |
| below | i4-l20-u3 | The fish is below the boat. | fish-above-boat | i4-l20-u6 |
| behind | i4-l20-u3 | The cat is behind the box. | cat-beside-box, cat-on-box | 섬 4 자리 모자람 → 섬 5 |
| beside | i4-l20-u3 | The cat is beside the box. | cat-behind-box, cat-on-box | 섬 4 자리 모자람 → 섬 5 |
| between | i4-l20-u4 | The cat is between the boxes. | cat-behind-boxes | 섬 4 자리 모자람 → 섬 5 |
| onto | (자주 쓰는 낱말) | — | 같은 문장에서 그 말만 바꿀 그림 짝 없음 | 모양 판정만 |
| give | i4-l16-u5 | Pip gives Kit a ball. | pip-shows-kit-ball | i4-l16-u5 |
| put | i4-l17-u3 | Pip puts the cup on the shelf. | pip-drops-cup-shelf | i4-l17-u3 |
| front | i4-l19-u2 | The cat is at the front of the bus. | cat-back-bus | i4-l19-u4 |
| near | i4-l19-u3 | The cat sits near the lamp. | cat-sits-under-lamp | i4-l20-u2 |

대조로 재는 말 18 / 관계 말 25. 대조 장면은 있으나 섬 4 대조 자리(유닛마다 문장 그림 고르기 한 칸)가 모자라 못 잰 말: behind, beside, between — 섬 5(날마다 문장 그림 고르기 2~3칸) 앞쪽에서 잰다. 짝이 없어 모양 판정만: at, by, ahead, onto. 대조 자리가 관계 말이 나온 유닛보다 늦게 오는 말(under 1유닛 · near 3유닛 뒤 등)은 그 사이에 터뜨리기(모양)로만 만난다.

## 낱말 배치표(유닛마다 · 낱말 뜻·모양·들림 칸 수)

> 칸 수 = 그 낱말이 tests(재는 말)로 든 뜻 판정 칸 · 모양 판정 칸 · heard 로 든 들려주기 칸(사이트 워드는 들려주기 칸이 없어 -). 굵게 = 이 유닛 새 낱말. 0·0·0 = 확인 문항 보기나 다른 활동의 오답 보기로만 나온 말.

- **i4-l16-u1** 여럿이면 -s: **a** 0·1·- · **the** 0·2·- · **and** 0·1·- · **to** 0·0·- · alien 1·0·0 · **badminton** 2·0·6 · bread 0·0·0 · **break** 1·3·7 · claw 1·0·0 · **crayon** 0·1·8 · deer 1·0·0 · **help** 4·1·7 · **lie** 4·2·6 · long 0·0·0 · lunch 0·0·0 · push 3·1·5 · shop 1·0·0 · sibling 0·1·0 · wash 2·0·0 · wish 0·0·0
- **i4-l16-u2** -es 붙는 말: **in** 1·1·- · **on** 0·1·- · **at** 0·2·- · **it** 0·1·- · baba 0·0·0 · badminton 2·1·6 · break 3·0·0 · **church** 2·1·8 · crayon 4·0·0 · **delicious** 2·1·7 · fresh 0·0·0 · hard 0·0·0 · help 1·3·8 · hike 0·0·0 · isn't 0·1·0 · lie 3·2·0 · lip 0·0·0 · mat 1·0·0 · you'll 0·0·0
- **i4-l16-u3** a와 an: **i** 0·1·- · **you** 0·1·- · **he** 0·1·- · **she** 0·0·- · badminton 1·0·0 · **basketball** 3·0·7 · church 1·2·0 · delicious 0·0·6 · help 3·2·0 · insect 1·0·0 · lie 3·2·0 · lip 0·0·0 · lovely 0·1·0 · princess 1·0·0 · rooster 1·0·0 · **television** 2·1·8 · touch 1·0·0 · **umbrella** 2·1·8 · uncle 0·0·0 · up 0·0·0
- **i4-l16-u4** this·that: **we** 0·1·- · **they** 0·1·- · **this** 0·1·- · **that** 0·0·- · basketball 2·1·6 · **build** 2·2·7 · church 2·0·0 · delicious 0·0·0 · dirty 1·0·0 · dr 0·1·0 · **drop** 4·3·8 · hard 0·0·0 · help 3·0·0 · hike 0·0·0 · palm 1·0·0 · scientist 1·0·0 · shirt 0·0·0 · short 0·1·0 · television 3·0·8 · umbrella 1·1·0
- **i4-l16-u5** 문장 첫 대문자: **what** 0·1·- · **who** 0·1·- · **where** 0·1·- · **when** 0·0·- · anyone 0·1·0 · basketball 2·0·0 · build 3·3·8 · **burn** 3·2·8 · delicious 0·0·0 · drop 0·1·6 · **listen** 5·1·7 · long 0·0·0 · lunch 0·0·0 · onto 0·1·0 · sigh 0·0·0 · television 0·0·0 · turn 0·0·0 · umbrella 3·1·0 · we're 0·0·0
- **i4-l16-u6** 자주 보는 말 1 · 여럿 되짚기 (터뜨리기: to, it, she, that): baba 0·1·0 · basketball 1·0·6 · break 0·0·5 · build 4·0·7 · burn 4·1·6 · church 4·0·5 · crayon 2·0·6 · delicious 0·0·5 · drop 4·5·5 · help 0·0·0 · listen 0·0·6 · sigh 0·1·0 · television 0·0·0 · turn 0·0·0 · umbrella 3·1·6 · we're 0·1·0 · you'll 0·1·0
- **i4-l17-u1** -ing 동작: **why** 0·1·- · **how** 0·1·- · **be** 0·1·- · **do** 0·0·- · basketball 1·0·0 · build 1·0·0 · burn 3·3·6 · drop 0·1·0 · listen 4·2·8 · mummy 0·0·0 · owl 1·0·0 · ready 0·0·0 · **ribbon** 5·1·7 · rich 0·0·0 · ripe 1·0·0 · television 1·0·0 · turn 0·0·0 · **wear** 2·1·8 · whose 0·1·0
- **i4-l17-u2** -ed 지난 일: **have** 0·1·- · **can** 0·1·- · **will** 0·1·- · **not** 0·0·- · baboon 1·0·0 · **balloon** 3·0·6 · **frog** 0·4·7 · jungle 1·0·0 · **pet** 2·2·6 · **rainbow** 2·2·7 · ribbon 1·0·0 · sandwich 0·0·0 · **sheep** 5·0·8 · sing 0·0·0 · **snake** 2·0·5 · stand 1·0·0 · swim 1·0·0 · vulture 1·0·0 · wear 0·0·0 · wet 0·0·0 · wow 0·1·0
- **i4-l17-u3** 물음표 문장: **no** 0·1·- · **yes** 0·1·- · **of** 0·1·- · **for** 0·0·- · aeroplane 1·0·0 · afraid 0·0·0 · alone 0·0·0 · **ant** 1·2·7 · bake 1·0·0 · balloon 0·0·0 · big 0·0·0 · **bug** 1·1·5 · **castle** 1·1·7 · **dolphin** 1·0·6 · dragon 1·0·0 · **giraffe** 3·0·6 · grey 1·0·0 · **island** 4·0·6 · nobody 0·1·0 · rainbow 1·0·0 · walk 0·0·0 · **whale** 1·1·6 · write 1·0·0 · **zebra** 1·3·6
- **i4-l17-u4** 반대말 짝: **with** 0·1·- · **from** 0·1·- · **by** 0·1·- · **but** 0·0·- · ant 0·0·0 · bath 0·0·0 · **bean** 1·1·5 · bear 0·0·0 · bug 1·0·5 · building 1·0·0 · disappear 0·1·0 · fat 1·0·0 · hike 1·0·0 · **leaf** 2·3·6 · **lemon** 0·1·6 · **melon** 1·1·7 · **nest** 1·0·6 · **pear** 2·1·6 · **scissors** 3·0·6 · **seed** 3·0·7 · shiny 1·0·0 · skate 1·0·0 · **strawberry** 1·1·5 · write 0·0·0
- **i4-l17-u5** 같은 소리 다른 철자: **or** 0·1·- · **so** 0·1·- · **all** 0·1·- · **some** 0·0·- · biggest 0·1·0 · buffalo 1·0·0 · **carry** 3·1·6 · crawl 0·0·0 · **glove** 2·1·5 · **honey** 1·1·6 · money 0·0·0 · needle 1·0·0 · **picnic** 1·2·7 · **pie** 1·2·6 · **pocket** 1·0·6 · scissors 0·0·5 · skate 1·0·0 · **snack** 2·0·6 · strawberry 0·0·0 · **tea** 1·0·5 · **toast** 3·1·7 · wait 1·0·0
- **i4-l17-u6** 자주 보는 말 2 · 동작 되짚기 (터뜨리기: do, not, for, put): carry 2·0·0 · castle 1·0·6 · crawl 0·1·0 · frog 5·2·5 · glove 1·0·0 · honey 2·0·6 · island 1·0·6 · leaf 0·0·7 · mummy 0·1·0 · nest 0·1·5 · nice 0·0·0 · note 0·0·0 · paint 2·0·0 · pet 2·3·5 · pie 0·0·6 · ribbon 3·1·6 · wear 3·0·5 · wet 0·0·0
- **i4-l18-u1** 합쳐진 낱말: **any** 0·1·- · **many** 0·1·- · **much** 0·1·- · **very** 0·0·- · carry 0·0·0 · catch 0·0·0 · computer 2·0·0 · cook 1·0·0 · dove 2·0·0 · glove 1·0·0 · hurry 1·0·0 · **jeans** 1·4·6 · picnic 2·0·0 · pocket 2·0·0 · rhino 2·0·0 · **scarf** 4·1·7 · **subway** 3·1·8 · **sweater** 2·1·8 · treasure 2·0·0 · watch 0·1·0
- **i4-l18-u2** 두 마디 낱말: **too** 0·1·- · **here** 0·1·- · **there** 0·1·- · **now** 0·0·- · beach 0·0·0 · carry 0·0·0 · glove 0·0·0 · hurry 1·0·0 · jar 1·0·0 · jeans 5·3·7 · pocket 1·0·0 · **present** 5·0·8 · puff 0·1·0 · scarf 1·4·6 · squirrel 1·0·0 · subway 0·0·0 · sweater 3·0·8 · teach 0·1·0 · tummy 1·0·0 · turn 1·0·0
- **i4-l18-u3** 소리 안 나는 글자: **again** 0·1·- · **also** 0·1·- · **always** 0·1·- · **never** 0·0·- · agreed 0·1·0 · closer 0·1·0 · hurry 0·0·0 · jeans 1·0·0 · **light** 3·2·8 · long 0·0·0 · lunch 0·0·0 · nearby 0·0·0 · **night** 1·4·7 · point 1·0·0 · present 1·0·5 · **shower** 2·1·7 · slowly 0·0·0 · sweater 0·0·0 · **towel** 2·0·6 · turn 1·0·0 · **uniform** 5·1·6
- **i4-l18-u4** 부드러운 c·g: **often** 0·1·- · **only** 0·1·- · **just** 0·1·- · **please** 0·0·- · **bridge** 1·0·7 · **circle** 2·0·5 · easy 0·1·0 · hop 0·0·0 · hurry 0·0·0 · mine 0·0·0 · older 0·1·0 · point 1·0·0 · **prince** 5·0·8 · **race** 2·4·6 · **roof** 2·2·7 · room 0·0·0 · sandwich 0·0·0 · shower 1·0·0 · sing 0·0·0 · **stairs** 2·1·6 · towel 0·1·0 · turn 1·0·0
- **i4-l18-u5** 무리 짓기: **well** 0·1·- · **off** 1·1·- · **out** 0·1·- · **over** 0·0·- · aunty 0·1·0 · bath 0·0·0 · being 0·0·0 · **blanket** 2·1·7 · **bowl** 1·1·5 · camp 0·0·0 · **curtain** 3·1·7 · **fence** 4·0·6 · **garage** 2·1·6 · hurry 0·0·0 · **lamp** 0·2·6 · **mirror** 1·0·6 · pea 1·0·0 · point 1·0·0 · roof 0·1·0 · **shelf** 1·1·6 · sir 0·0·0 · stairs 1·0·0 · turn 1·0·0
- **i4-l18-u6** 낱말 짜임 되짚기 (터뜨리기: very, now, never, please): being 0·1·0 · blanket 1·0·0 · bowl 3·0·5 · bridge 0·0·7 · buy 2·0·0 · curtain 1·0·6 · fall 2·0·0 · fence 3·0·7 · hop 0·1·0 · light 1·1·5 · mine 0·1·0 · nearby 0·1·0 · night 2·1·5 · point 0·0·0 · present 3·1·6 · race 0·1·5 · scarf 2·2·5 · sir 0·1·0 · slowly 0·1·0 · subway 1·0·6
- **i4-l19-u1** 때 낱말: **under** 0·1·- · **into** 0·1·- · **about** 0·1·- · **after** 0·0·- · ape 1·0·0 · blanket 1·0·0 · bowl 1·1·5 · buy 0·0·0 · camel 1·0·0 · **dish** 4·1·6 · hippo 1·0·0 · **oven** 0·2·6 · **pan** 1·0·7 · **plate** 2·1·5 · **pot** 1·3·6 · push 1·0·0 · **summer** 1·0·7 · wash 1·0·0 · whip 0·1·0 · **winter** 3·0·7 · wish 0·0·0
- **i4-l19-u2** 자리 낱말: **before** 0·1·- · **because** 0·1·- · **if** 0·1·- · **than** 0·0·- · **court** 2·0·8 · dish 2·1·0 · everybody 0·0·0 · funny 1·0·0 · **heavy** 1·2·7 · hey 0·1·0 · hot 0·0·0 · lucky 1·0·0 · oven 1·2·6 · pan 2·0·0 · plate 3·0·0 · pot 1·1·0 · push 0·0·0 · wash 1·0·0 · **wheel** 2·2·8 · wish 1·0·0
- **i4-l19-u3** 사람 낱말: **as** 0·1·- · **around** 0·1·- · **away** 0·1·- · **back** 0·0·- · court 0·0·0 · heavy 1·1·6 · hot 0·0·0 · less 0·0·0 · meeting 1·0·0 · oven 0·0·0 · pan 2·0·0 · **police** 4·1·8 · pot 1·1·0 · push 0·0·0 · **rocket** 4·2·7 · somewhere 0·1·0 · spin 0·0·0 · wash 1·0·0 · wheel 3·3·8 · wish 1·0·0
- **i4-l19-u4** 마음 낱말: **every** 0·1·- · **both** 0·1·- · **another** 0·1·- · **enough** 0·0·- · **coin** 3·2·8 · cricket 1·0·0 · electricity 1·0·0 · **gift** 4·1·6 · join 0·0·0 · **planet** 2·3·7 · police 1·0·0 · push 0·0·0 · **restaurant** 1·0·7 · rocket 0·1·5 · sandwich 0·0·0 · sing 0·0·0 · sneeze 0·1·0 · **stamp** 2·1·6 · villager 1·0·0 · wash 1·0·0 · wheel 1·0·0 · wish 1·0·0
- **i4-l19-u5** 날씨·자연: **could** 0·1·- · **should** 0·1·- · **must** 0·1·- · **may** 0·0·- · crop 0·0·0 · **diary** 3·0·7 · **dictionary** 3·1·6 · earth 0·0·0 · eight 0·0·0 · **envelope** 2·0·7 · important 0·1·0 · **magazine** 1·1·5 · **mask** 2·1·6 · mum 0·0·0 · **photo** 1·1·7 · push 0·0·0 · **puzzle** 2·3·6 · restaurant 0·0·5 · ring 0·0·0 · sing 0·1·0 · stamp 1·0·0 · tasty 1·0·0 · wash 1·0·0 · wish 1·0·0
- **i4-l19-u6** 생활 낱말 무리 되짚기 (터뜨리기: after, than, front, back): coin 0·2·7 · court 5·0·5 · crop 0·1·0 · diary 1·0·6 · envelope 2·0·6 · everybody 0·1·0 · heavy 0·3·5 · join 0·0·0 · less 0·1·0 · mask 1·0·0 · mum 0·1·0 · planet 0·0·5 · police 1·2·6 · push 0·0·0 · puzzle 0·0·0 · rocket 0·0·6 · spin 0·1·0 · summer 2·0·5 · wash 2·0·0 · winter 5·0·6 · wish 2·0·0
- **i4-l20-u1** 수 11~100: **might** 0·1·- · **nothing** 0·1·- · **ago** 0·1·- · **already** 0·0·- · **crown** 1·1·8 · fill 0·0·0 · fly 0·0·0 · fresh 0·0·0 · **full** 3·2·6 · **ghost** 3·1·7 · **giant** 4·3·8 · magazine 0·0·0 · mask 2·0·0 · naughty 1·0·0 · papaya 1·0·0 · photo 0·0·0 · push 0·0·0 · puzzle 1·1·0 · rectangle 1·0·0 · taller 0·1·0 · wash 1·0·0 · wish 1·0·0
- **i4-l20-u2** 학교 낱말: **almost** 0·1·- · **ahead** 0·1·- · **along** 0·1·- · **above** 0·0·- · beak 1·0·0 · clap 0·0·0 · fill 0·0·0 · full 3·1·5 · ghost 0·0·0 · giant 1·0·0 · **high** 3·1·7 · longer 0·0·0 · o'clock 0·1·0 · **office** 2·0·6 · **palace** 4·2·6 · **picture** 1·0·7 · push 0·0·0 · teach 0·0·0 · touch 0·0·0 · **tower** 1·4·8 · wash 1·0·0 · wish 1·0·0
- **i4-l20-u3** 먹는 것: **across** 0·1·- · **below** 0·1·- · **behind** 0·1·- · **beside** 0·0·- · **biscuit** 1·0·6 · **breakfast** 3·0·6 · bye 0·1·0 · **coffee** 1·1·6 · high 0·0·0 · **little** 0·0·5 · office 2·0·0 · **pool** 1·2·7 · push 1·0·0 · small 0·0·0 · **smell** 2·3·6 · spider 1·0·0 · **steak** 3·1·7 · **sugar** 1·1·6 · thirsty 1·0·0 · wash 1·0·0 · yam 1·0·0
- **i4-l20-u4** 놀이·운동: **between** 0·1·- · **during** 0·1·- · **against** 0·1·- · **however** 0·0·- · **basket** 1·1·6 · **brick** 4·1·8 · **bubble** 2·3·6 · cluck 0·1·0 · fetch 0·0·0 · **field** 0·0·5 · head 0·0·0 · little 2·0·0 · pool 2·0·0 · push 1·0·0 · **read** 2·2·7 · **tennis** 1·1·7 · they're 0·0·0 · wash 1·0·0 · wasn't 0·1·0
- **i4-l20-u5** 우리 마을: **together** 0·1·- · **today** 0·1·- · **tomorrow** 0·1·- · **tonight** 0·0·- · basket 1·1·0 · celebrate 0·1·0 · **cheek** 3·0·6 · cloth 1·0·0 · exclaimed 0·0·0 · field 3·0·0 · **knee** 4·3·7 · myself 0·0·0 · push 1·0·0 · read 0·0·5 · **shoulder** 1·0·6 · teach 0·0·0 · **toe** 2·2·8 · **tongue** 1·2·7 · toy 0·0·0 · wash 1·0·0
- **i4-l20-u6** 교과 낱말 무리 되짚기 (터뜨리기: already, above, beside, however): breakfast 0·0·6 · bubble 3·1·7 · clap 0·1·0 · crown 1·2·5 · exclaimed 0·1·0 · fetch 0·1·0 · ghost 2·0·6 · knee 4·1·6 · longer 0·1·0 · myself 0·1·0 · picture 3·0·5 · push 0·0·0 · shoulder 0·0·0 · steak 1·0·6 · tennis 2·0·5 · they're 0·1·0 · toe 1·1·6 · tongue 0·0·0 · tower 0·1·5 · toy 0·0·0 · wash 2·0·0 · wish 2·0·0

## 만들어야 할 자산(경로만 정함 · 파일 0)

- 그림: 낱말 173칸(시트 words-01~11) · 낱말별 그림 27 · 대조 장면 32 — Codex 그림 몫(PLAY_VISUAL_STYLE).
- 소리: 낱말 319 · 그림 문장 55 · 자주 쓰는 낱말 문장 51 · 대조 문장 18 · 책 짝 78 · 확인 150 · 새 안내 3.
- 섬 1~3 자산 재사용: 안내 음성(sight-pop·sentence-build·word-sort 뺀 종류) · 채운 그림 낱말.
