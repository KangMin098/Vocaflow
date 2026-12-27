# 자주 쓰는 낱말 갈래 — 14차(읽기만)

만든 것: `scripts/play/open-books/frequent-words.mts` · 시각 주입 2026-12-24T00:00:00.000Z · 결과 JSON `reviews/r14/frequent-words.json` · 배치 안 `docs/vocaflow-2.0/PLAY_FREQUENT_WORDS_PLAN.md`

책 575권 = 12차와 같은 책(12차 결과 파일과 책·책별 첫 코스 모두 같음) · 본문 없음 130권 밖(12차 때 106 — 그 뒤 쪽 글 없는 꾸러미가 늘었음) · 코스 905(섬 끝 배운 낱말 74·247·498·847·1222·1597 확인) · 12차 원래 셈 재현 일치 · 이 파일 엔진을 앱 셈 모드로 돌린 결과도 575권 모두 앱 함수와 같음.

말뭉치 토큰 170224 = 기능어 42 61098 · 코스 낱말로 앎(묶기) 77564 · 코스 밖 31562(묶음 5852개 · 고유명사 추정·한 글자 뺀 순위 4014개).

## 1. 섬별 첫 등장 책 수 · 구간 재고

넣는 자리 = 섬 3~5 가르치는 유닛 75개(되짚기 15유닛 제외) × 4 = 300. 섬 1~2 코스 그대로.

| 묶음 | 섬1 | 섬2 | 섬3 | 섬4 | 섬5 | 섬6 | 끝내 안 나옴 | 가(30) | 나(40) | 다(80) | 라 섬6(60) | 열린 바다(150) | 모두 채움 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---|
| 12차 원래 셈(앱 셈 · 묶기 없음 · 낱말 0) | 48 | 1 | 6 | 2 | 0 | 0 | 518 | 48 채움 | 7 (−33) | 2 (−78) | 0 (−60) | 3 (−147) | 아니오 |
| 묶기만(낱말 0) | 48 | 1 | 6 | 2 | 1 | 0 | 517 | 48 채움 | 7 (−33) | 3 (−77) | 0 (−60) | 4 (−146) | 아니오 |
| 묶기 + 낱말 50 | 48 | 1 | 6 | 3 | 4 | 2 | 511 | 48 채움 | 7 (−33) | 7 (−73) | 2 (−58) | 11 (−139) | 아니오 |
| 묶기 + 낱말 100 | 48 | 1 | 6 | 4 | 5 | 4 | 507 | 48 채움 | 7 (−33) | 9 (−71) | 4 (−56) | 15 (−135) | 아니오 |
| 묶기 + 낱말 150 | 48 | 1 | 6 | 6 | 7 | 7 | 500 | 48 채움 | 7 (−33) | 13 (−67) | 7 (−53) | 22 (−128) | 아니오 |
| 묶기 + 낱말 200 | 48 | 1 | 6 | 6 | 8 | 10 | 496 | 48 채움 | 7 (−33) | 14 (−66) | 10 (−50) | 23 (−127) | 아니오 |
| 묶기 + 낱말 300 | 48 | 1 | 6 | 6 | 20 | 21 | 473 | 48 채움 | 7 (−33) | 26 (−54) | 21 (−39) | 41 (−109) | 아니오 |
| (참고) 묶기 + 낱말 0 + 고유명사 앎 | 48 | 1 | 6 | 4 | 2 | 1 | 513 | 48 채움 | 7 (−33) | 6 (−74) | 1 (−59) | 8 (−142) | 아니오 |
| (참고) 묶기 + 낱말 300 + 고유명사 앎 | 48 | 1 | 7 | 11 | 35 | 46 | 427 | 48 채움 | 8 (−32) | 46 (−34) | 46 (−14) | 78 (−72) | 아니오 |

(참고) 줄 = 고유명사 추정 꼴 1839개(말뭉치 어디서도 소문자로 시작하지 않음 · I'm 류·Mr/Dr 제외)을 처음부터 아는 것으로 — 앱 셈에 없는 가정, 이름이 막는 몫을 가르는 용도.

채움 수(나·다·라 섬6·열린 바다 넷 중): 12차 원래 셈 0/4 · 묶기만 0/4 · 묶기 + 낱말 50 0/4 · 묶기 + 낱말 100 0/4 · 묶기 + 낱말 150 0/4 · 묶기 + 낱말 200 0/4 · 묶기 + 낱말 300 0/4

## 2. 묶기만으로 풀리는 몫 · 낱말을 더해야 풀리는 몫

| 구간(최소) | 12차 원래 재고 · 모자람 | 묶기만 재고 · 모자람 | 묶기로 풀림 | 낱말로 풀어야 함 | 권고 묶음 재고 · 모자람 |
|---|---:|---:|---:|---:|---:|
| 가 섬1 (30) | 48 · 0 | 48 · 0 | 0 | 0 | 48 · 0 |
| 나 섬2~3 (40) | 7 · 33 | 7 · 33 | 0 | 33 | 7 · 33 |
| 다 섬4~5 (80) | 2 · 78 | 3 · 77 | 1 | 77 | 26 · 54 |
| 라 섬6 (60) | 0 · 60 | 0 · 60 | 0 | 60 | 21 · 39 |
| 열린 바다 (150) | 3 · 147 | 4 · 146 | 1 | 146 | 41 · 109 |

## 3. 재고 최소를 채우는 가장 작은 묶음(빈도 순 · 10 단위로 훑고 1 단위로 다듬음)

| 구간 | 처음 채우는 N | 훑은 범위 최대 재고(그때 N) |
|---|---:|---:|
| 가 섬1 (30) | 0 | 48 (N=0) |
| 나 섬2~3 (40) | 못 채움 | 8 (N=690) |
| 다 섬4~5 (80) | 2416 | 85 (N=2860) |
| 라 섬6 (60) | 1206 | 95 (N=2960) |
| 열린 바다 (150) | 못 채움 | 141 (N=2940) |

- 다섯 구간 모두: 훑은 범위(N ≤ 3000)에서 못 채움 · 나·다·열린 바다: 못 채움
- 참고(고유명사 앎 · 빈도 순): 모두 못 채움 · 나·다·열린 바다 못 채움 · 구간별 나 섬2~3 못 채움(최대 9) · 다 섬4~5 800 · 라 섬6 420 · 열린 바다 760 (10 단위)
- 참고(책 수 순으로 고를 때): 모두 못 채움 · 나·다·열린 바다 못 채움 · 구간별 나 섬2~3 못 채움 · 다 섬4~5 2420 · 라 섬6 1270 · 열린 바다 못 채움 (10 단위)

**권고 묶음 = 300** (어느 묶음도 모두 채우지 못함 → 유닛당 넷 규칙의 최대 300). 그때 남는 것: 섬 6 끝에도 안 나옴 473권(섬 6 끝 커버리지 중앙값 89% · 95% 이상 64권) · 그 책들의 모르는 토큰 18689 이 낱말 5541개에 흩어짐(절반 781개 · 80% 2363개) · 나 후보(섬 3 끝까지 안 나온 520권) 읽어 주기 비율 90% 이상 1 · 85% 이상 2 · 80% 이상 5(중앙값 43.9%).

남은 모르는 낱말 위 30(권고 시점): anansi×86(6권) · gogo×60(11권) · amma×56(15권) · ghum×56(1권) · aku×55(2권) · moru×54(1권) · bhaiya×50(4권) · india×43(20권) · thabi×40(2권) · anna×37(4권) · chomnan×37(1권) · t×37(10권) · pa×36(7권) · sathae×36(1권) · thembi×35(1권) · tine×34(1권) · jojo×33(2권) · albertina×32(1권) · kavya×32(2권) · arjun×31(3권) · mkhize×31(2권) · lajjo×30(1권) · akku×29(1권) · cikizwa×29(1권) · mary×29(4권) · ranj×29(1권) · sania×29(1권) · tito×29(1권) · meera×28(3권) · jabu×27(2권)

나 후보 가까운 15권(섬 3 끝 · 읽어 주기 % / 혼자 읽기 % / 뜻 낱말 토큰): My Body 90.9/97.9/11 · Small and Big 85/90.6/40 · Rain 84.6/91.1/26 · Counting animals 83.3/89.2/48 · Farm animals 80/80/10 · Cat & Dog and the Hat 79/88.1/124 · Let's Count Legs ★ 77.8/77.8/36 · Run, Run, Run! 76.3/85.2/38 · Everyone Eats ★ 76.3/82.7/38 · Run Rabbit run! 76.1/82.3/109 · Do and don't 75/88/68 · Can Duck Jump? 75/84.1/40 · My red ball 74.4/86.1/39 · Different Houses 73.7/86.1/76 · Puppy's Birthday Party 73.7/82.9/95

### 훑기(빈도 순 · 50 단위 발췌)

| N | 섬1 | 섬2 | 섬3 | 섬4 | 섬5 | 섬6 | 안 나옴 | 나 | 다 | 라 섬6 | 열린 바다 |
|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 0 | 48 | 1 | 6 | 2 | 1 | 0 | 517 | 7 | 3 | 0 | 4 |
| 50 | 48 | 1 | 6 | 3 | 4 | 2 | 511 | 7 | 7 | 2 | 11 |
| 100 | 48 | 1 | 6 | 4 | 5 | 4 | 507 | 7 | 9 | 4 | 15 |
| 150 | 48 | 1 | 6 | 6 | 7 | 7 | 500 | 7 | 13 | 7 | 22 |
| 200 | 48 | 1 | 6 | 6 | 8 | 10 | 496 | 7 | 14 | 10 | 23 |
| 250 | 48 | 1 | 6 | 6 | 10 | 16 | 488 | 7 | 16 | 16 | 29 |
| 300 | 48 | 1 | 6 | 6 | 20 | 21 | 473 | 7 | 26 | 21 | 41 |
| 350 | 48 | 1 | 6 | 6 | 21 | 22 | 471 | 7 | 27 | 22 | 43 |
| 400 | 48 | 1 | 6 | 6 | 23 | 23 | 468 | 7 | 29 | 23 | 46 |
| 450 | 48 | 1 | 6 | 6 | 27 | 25 | 462 | 7 | 33 | 25 | 52 |
| 500 | 48 | 1 | 6 | 6 | 29 | 24 | 461 | 7 | 35 | 24 | 53 |
| 550 | 48 | 1 | 6 | 7 | 30 | 26 | 457 | 7 | 37 | 26 | 56 |
| 600 | 48 | 1 | 6 | 7 | 32 | 29 | 452 | 7 | 39 | 29 | 59 |
| 800 | 48 | 1 | 7 | 8 | 39 | 39 | 433 | 8 | 47 | 39 | 75 |
| 1000 | 48 | 1 | 7 | 8 | 46 | 49 | 416 | 8 | 54 | 49 | 85 |
| 1200 | 48 | 1 | 7 | 9 | 49 | 59 | 402 | 8 | 58 | 59 | 95 |
| 1400 | 48 | 1 | 7 | 9 | 52 | 66 | 392 | 8 | 61 | 66 | 102 |
| 1600 | 48 | 1 | 7 | 9 | 59 | 71 | 380 | 8 | 68 | 71 | 109 |
| 1800 | 48 | 1 | 7 | 9 | 62 | 74 | 374 | 8 | 71 | 74 | 114 |
| 2000 | 48 | 1 | 7 | 10 | 66 | 82 | 361 | 8 | 76 | 82 | 125 |
| 2200 | 48 | 1 | 7 | 10 | 68 | 84 | 357 | 8 | 78 | 84 | 129 |
| 2400 | 48 | 1 | 7 | 10 | 69 | 92 | 348 | 8 | 79 | 92 | 134 |
| 2600 | 48 | 1 | 7 | 10 | 71 | 93 | 345 | 8 | 81 | 93 | 137 |
| 2800 | 48 | 1 | 7 | 10 | 73 | 94 | 342 | 8 | 83 | 94 | 139 |
| 3000 | 48 | 1 | 7 | 10 | 75 | 95 | 339 | 8 | 85 | 95 | 141 |

## 4. 코스 밖 낱말 빈도 위 300(묶기 셈 · 고유명사 추정 뺌)

| # | 낱말 | 총 빈도 | 책 수 | 꼴 |
|---:|---|---:|---:|---|
| 1 | me | 684 | 225 | me×684 |
| 2 | them | 447 | 195 | them×447 |
| 3 | him | 314 | 130 | him×314 |
| 4 | don't | 295 | 145 | don't×295 |
| 5 | oh | 232 | 119 | oh×232 |
| 6 | more | 224 | 126 | more×224 |
| 7 | us | 205 | 107 | us×205 |
| 8 | i'm | 179 | 93 | i'm×179 |
| 9 | everyone | 163 | 98 | everyone×163 |
| 10 | these | 147 | 92 | these×147 |
| 11 | teacher | 140 | 42 | teacher×127 teachers×13 |
| 12 | can't | 135 | 81 | can't×135 |
| 13 | best | 133 | 81 | best×133 |
| 14 | something | 130 | 73 | something×130 |
| 15 | through | 128 | 81 | through×128 |
| 16 | different | 125 | 73 | different×124 differents×1 |
| 17 | mama | 124 | 34 | mama×124 |
| 18 | colour | 108 | 42 | colour×53 colours×48 colouring×4 coloured×3 |
| 19 | birthday | 98 | 30 | birthday×96 birthdays×2 |
| 20 | special | 94 | 49 | special×94 |
| 21 | beautiful | 92 | 59 | beautiful×92 |
| 22 | didn't | 89 | 55 | didn't×89 |
| 23 | really | 86 | 59 | really×86 |
| 24 | mr | 86 | 20 | mr×76 mrs×10 |
| 25 | i'll | 84 | 52 | i'll×84 |
| 26 | you're | 81 | 49 | you're×81 |
| 27 | ma | 80 | 27 | ma×80 |
| 28 | sometimes | 78 | 45 | sometimes×78 |
| 29 | most | 76 | 51 | most×76 |
| 30 | crocodile | 72 | 17 | crocodile×60 crocodiles×12 |
| 31 | goat | 70 | 25 | goat×54 goats×16 |
| 32 | turtle | 70 | 13 | turtle×52 turtles×18 |
| 33 | hen | 68 | 8 | hen×66 hens×2 |
| 34 | outside | 65 | 51 | outside×65 |
| 35 | grandpa | 65 | 10 | grandpa×64 grandpas×1 |
| 36 | maya | 65 | 7 | maya×65 |
| 37 | tortoise | 64 | 10 | tortoise×61 tortoises×3 |
| 38 | those | 63 | 41 | those×63 |
| 39 | mango | 63 | 20 | mango×38 mangoes×25 |
| 40 | papa | 63 | 19 | papa×63 |
| 41 | bonda | 63 | 3 | bonda×63 |
| 42 | everything | 62 | 49 | everything×62 |
| 43 | angry | 62 | 34 | angry×62 |
| 44 | butterfly | 62 | 19 | butterflies×34 butterfly×28 |
| 45 | grandma | 62 | 12 | grandma×62 |
| 46 | better | 61 | 47 | better×61 |
| 47 | bigger | 61 | 29 | bigger×61 |
| 48 | snail | 60 | 13 | snail×50 snails×10 |
| 49 | lay | 59 | 32 | lay×47 laid×7 laying×3 lays×2 |
| 50 | quickly | 58 | 46 | quickly×58 |
| 51 | later | 57 | 44 | later×57 |
| 52 | suddenly | 55 | 49 | suddenly×55 |
| 53 | anything | 55 | 47 | anything×55 |
| 54 | himself | 55 | 37 | himself×55 |
| 55 | horn | 55 | 17 | horn×41 horns×14 |
| 56 | finally | 54 | 49 | finally×54 |
| 57 | crow | 54 | 18 | crow×34 crows×16 crowed×4 |
| 58 | feather | 53 | 19 | feathers×32 feather×21 |
| 59 | pumpkin | 53 | 7 | pumpkin×51 pumpkins×2 |
| 60 | couldn't | 52 | 37 | couldn't×52 |
| 61 | firefly | 52 | 8 | firefly×27 fireflies×25 |
| 62 | creature | 50 | 29 | creatures×37 creature×13 |
| 63 | feeling | 49 | 23 | feeling×35 feelings×14 |
| 64 | someone | 48 | 37 | someone×48 |
| 65 | cannot | 48 | 35 | cannot×48 |
| 66 | dear | 48 | 30 | dear×48 |
| 67 | grandmother | 47 | 19 | grandmother×45 grandmothers×2 |
| 68 | coconut | 47 | 17 | coconut×43 coconuts×4 |
| 69 | sparrow | 47 | 9 | sparrow×39 sparrows×8 |
| 70 | herself | 46 | 30 | herself×46 |
| 71 | won't | 46 | 28 | won't×46 |
| 72 | golden | 46 | 11 | golden×46 |
| 73 | enjoy | 45 | 32 | enjoy×20 enjoyed×17 enjoys×5 enjoying×3 |
| 74 | trunk | 45 | 19 | trunk×37 trunks×8 |
| 75 | kota | 45 | 2 | kota×26 kotas×19 |
| 76 | flap | 44 | 15 | flap×23 flapped×12 flapping×6 flaps×3 |
| 77 | eagle | 44 | 14 | eagle×41 eagles×3 |
| 78 | ha | 43 | 14 | ha×43 |
| 79 | doesn't | 42 | 33 | doesn't×42 |
| 80 | bicycle | 42 | 14 | bicycle×40 bicycles×2 |
| 81 | favourite | 41 | 29 | favourite×40 favourites×1 |
| 82 | kitten | 41 | 7 | kitten×38 kittens×3 |
| 83 | bucket | 40 | 15 | bucket×28 buckets×12 |
| 84 | warthog | 40 | 9 | warthog×34 warthogs×6 |
| 85 | poori | 40 | 1 | poori×26 pooris×14 |
| 86 | happily | 39 | 34 | happily×39 |
| 87 | everywhere | 38 | 31 | everywhere×38 |
| 88 | hungry | 38 | 28 | hungry×38 |
| 89 | die | 38 | 24 | die×18 died×11 dying×8 dies×1 |
| 90 | i've | 37 | 26 | i've×37 |
| 91 | okay | 37 | 26 | okay×37 |
| 92 | glow | 37 | 12 | glow×21 glowing×8 glowed×4 glows×4 |
| 93 | wonderful | 36 | 32 | wonderful×36 |
| 94 | carefully | 36 | 31 | carefully×36 |
| 95 | roar | 36 | 27 | roared×14 roar×9 roars×8 roaring×5 |
| 96 | loudly | 36 | 26 | loudly×36 |
| 97 | farmer | 36 | 15 | farmer×31 farmers×5 |
| 98 | giggle | 35 | 24 | giggled×12 giggle×11 giggles×8 giggling×4 |
| 99 | aren't | 35 | 22 | aren't×35 |
| 100 | faster | 35 | 20 | faster×35 |
| 101 | deer | 35 | 15 | deer×35 |
| 102 | alien | 35 | 4 | alien×34 aliens×1 |
| 103 | doof | 35 | 1 | doof×30 doofs×5 |
| 104 | hatchu | 35 | 1 | hatchu×35 |
| 105 | isn't | 34 | 30 | isn't×34 |
| 106 | baba | 34 | 13 | baba×34 |
| 107 | mat | 34 | 7 | mat×30 mats×4 |
| 108 | you'll | 33 | 29 | you'll×33 |
| 109 | rooster | 33 | 7 | rooster×33 |
| 110 | lovely | 32 | 29 | lovely×32 |
| 111 | insect | 32 | 19 | insects×19 insect×13 |
| 112 | princess | 32 | 2 | princess×32 |
| 113 | dirty | 31 | 15 | dirty×31 |
| 114 | scientist | 31 | 11 | scientists×25 scientist×6 |
| 115 | dr | 31 | 6 | dr×29 drring×2 |
| 116 | sniffle | 31 | 1 | sniffle×26 sniffles×5 |
| 117 | anyone | 30 | 28 | anyone×30 |
| 118 | onto | 30 | 24 | onto×30 |
| 119 | sigh | 30 | 23 | sighed×16 sigh×7 sighs×5 sighing×2 |
| 120 | we're | 30 | 20 | we're×30 |
| 121 | whose | 30 | 14 | whose×30 |
| 122 | owl | 30 | 12 | owl×22 owls×8 |
| 123 | ripe | 30 | 11 | ripe×30 |
| 124 | mummy | 30 | 10 | mummy×30 |
| 125 | vulture | 30 | 6 | vulture×27 vultures×3 |
| 126 | jungle | 29 | 16 | jungle×26 jungles×3 |
| 127 | baboon | 29 | 5 | baboon×28 baboons×1 |
| 128 | wow | 28 | 22 | wow×28 |
| 129 | grey | 28 | 13 | grey×28 |
| 130 | aeroplane | 28 | 6 | aeroplanes×18 aeroplane×10 |
| 131 | dragon | 28 | 3 | dragons×17 dragon×11 |
| 132 | sandy | 28 | 2 | sandy×28 |
| 133 | building | 27 | 23 | building×15 buildings×12 |
| 134 | disappear | 27 | 22 | disappear×10 disappeared×9 disappears×6 disappearing×2 |
| 135 | shiny | 27 | 21 | shiny×27 |
| 136 | fat | 27 | 20 | fat×26 fats×1 |
| 137 | biggest | 27 | 17 | biggest×27 |
| 138 | buffalo | 27 | 14 | buffalo×18 buffaloes×9 |
| 139 | crawl | 27 | 14 | crawl×14 crawled×6 crawling×5 crawls×2 |
| 140 | needle | 27 | 6 | needle×25 needles×2 |
| 141 | dove | 27 | 5 | dove×17 doves×10 |
| 142 | rhino | 26 | 8 | rhino×25 rhinos×1 |
| 143 | treasure | 26 | 8 | treasure×18 treasures×8 |
| 144 | computer | 26 | 7 | computer×22 computers×4 |
| 145 | jar | 26 | 7 | jar×22 jars×4 |
| 146 | puff | 26 | 7 | puff×15 puffed×8 puffs×2 puffing×1 |
| 147 | squirrel | 26 | 7 | squirrel×24 squirrels×2 |
| 148 | handshape | 26 | 1 | handshape×26 |
| 149 | agreed | 25 | 22 | agreed×25 |
| 150 | closer | 25 | 22 | closer×25 |
| 151 | nearby | 25 | 21 | nearby×25 |
| 152 | slowly | 25 | 21 | slowly×25 |
| 153 | easy | 25 | 19 | easy×25 |
| 154 | older | 25 | 19 | older×25 |
| 155 | hop | 25 | 15 | hop×15 hops×4 hopping×4 hopped×2 |
| 156 | mine | 25 | 15 | mine×21 mining×3 mines×1 |
| 157 | aunty | 25 | 10 | aunty×21 aunties×4 |
| 158 | sir | 25 | 9 | sir×25 |
| 159 | being | 25 | 8 | beings×25 |
| 160 | pea | 25 | 7 | pea×13 peas×12 |
| 161 | camel | 25 | 6 | camel×19 camels×6 |
| 162 | hippo | 25 | 6 | hippo×24 hippos×1 |
| 163 | whip | 25 | 6 | whip×22 whipped×3 |
| 164 | ape | 25 | 4 | ape×23 apes×2 |
| 165 | funny | 24 | 20 | funny×24 |
| 166 | hey | 24 | 20 | hey×24 |
| 167 | everybody | 24 | 17 | everybody×24 |
| 168 | lucky | 24 | 17 | lucky×24 |
| 169 | somewhere | 24 | 16 | somewhere×24 |
| 170 | spin | 24 | 16 | spinning×10 spin×9 spins×5 |
| 171 | meeting | 24 | 14 | meeting×21 meetings×3 |
| 172 | less | 24 | 13 | less×24 |
| 173 | cricket | 24 | 12 | cricket×21 crickets×3 |
| 174 | sneeze | 24 | 11 | sneeze×10 sneezed×6 sneezing×4 sneezes×4 |
| 175 | electricity | 24 | 9 | electricity×24 |
| 176 | villager | 24 | 8 | villagers×23 villager×1 |
| 177 | important | 23 | 22 | important×23 |
| 178 | crop | 23 | 18 | crops×18 crop×5 |
| 179 | tasty | 23 | 12 | tasty×23 |
| 180 | mum | 23 | 8 | mum×23 |
| 181 | naughty | 23 | 7 | naughty×23 |
| 182 | rectangle | 23 | 7 | rectangle×18 rectangles×5 |
| 183 | papaya | 23 | 6 | papayas×13 papaya×10 |
| 184 | gram | 23 | 3 | grams×21 gram×2 |
| 185 | o'clock | 23 | 2 | o'clock×23 |
| 186 | clap | 22 | 17 | clapped×8 clap×7 clapping×4 claps×3 |
| 187 | beak | 22 | 16 | beak×19 beaks×3 |
| 188 | longer | 22 | 16 | longer×22 |
| 189 | spider | 22 | 14 | spider×20 spiders×2 |
| 190 | thirsty | 22 | 14 | thirsty×22 |
| 191 | bye | 22 | 10 | bye×22 |
| 192 | yam | 22 | 7 | yam×15 yams×7 |
| 193 | cluck | 22 | 6 | cluck×18 clucking×2 clucked×1 clucks×1 |
| 194 | kg | 22 | 2 | kg×20 kgs×2 |
| 195 | wasn't | 21 | 21 | wasn't×21 |
| 196 | they're | 21 | 16 | they're×21 |
| 197 | celebrate | 21 | 14 | celebrate×13 celebrated×6 celebrates×1 celebrating×1 |
| 198 | myself | 21 | 13 | myself×21 |
| 199 | exclaimed | 21 | 12 | exclaimed×21 |
| 200 | cloth | 21 | 9 | cloth×20 cloths×1 |
| 201 | raw | 21 | 6 | raw×21 |
| 202 | la | 21 | 3 | la×21 |
| 203 | tamarind | 21 | 2 | tamarind×21 |
| 204 | anymore | 20 | 19 | anymore×20 |
| 205 | themselves | 20 | 18 | themselves×20 |
| 206 | exactly | 20 | 17 | exactly×20 |
| 207 | we'll | 20 | 17 | we'll×20 |
| 208 | won | 20 | 14 | won×20 |
| 209 | leader | 20 | 12 | leader×11 leaders×9 |
| 210 | practise | 20 | 12 | practise×10 practised×5 practises×4 practising×1 |
| 211 | shark | 20 | 11 | shark×13 sharks×7 |
| 212 | thunder | 20 | 11 | thunder×17 thundered×2 thundering×1 |
| 213 | mosquito | 20 | 6 | mosquito×17 mosquitoes×2 mosquitos×1 |
| 214 | mamma | 20 | 5 | mamma×20 |
| 215 | thief | 20 | 5 | thief×20 |
| 216 | rhyme | 20 | 3 | rhyme×7 rhyming×7 rhymes×6 |
| 217 | tick | 20 | 3 | tick×18 ticks×2 |
| 218 | careful | 19 | 19 | careful×19 |
| 219 | allow | 19 | 18 | allowed×13 allow×4 allows×2 |
| 220 | anywhere | 19 | 18 | anywhere×19 |
| 221 | frown | 19 | 17 | frowned×6 frowns×5 frowning×5 frown×3 |
| 222 | nearly | 19 | 16 | nearly×19 |
| 223 | noisy | 19 | 14 | noisy×19 |
| 224 | higher | 19 | 12 | higher×19 |
| 225 | neighbour | 19 | 11 | neighbours×8 neighbouring×7 neighbour×4 |
| 226 | elder | 19 | 9 | elders×13 elder×6 |
| 227 | grumpy | 19 | 9 | grumpy×19 |
| 228 | chameleon | 19 | 5 | chameleon×19 |
| 229 | metre | 19 | 5 | metres×14 metre×5 |
| 230 | bo | 19 | 4 | bo×18 boing×1 |
| 231 | fibre | 19 | 2 | fibres×15 fibre×4 |
| 232 | colourful | 18 | 17 | colourful×18 |
| 233 | healthy | 18 | 15 | healthy×18 |
| 234 | march | 18 | 14 | marching×8 march×5 marched×4 marches×1 |
| 235 | cave | 18 | 13 | cave×14 caves×4 |
| 236 | steal | 18 | 11 | steal×8 stole×6 stealing×4 |
| 237 | object | 18 | 10 | objects×11 object×7 |
| 238 | monster | 18 | 9 | monster×17 monsters×1 |
| 239 | army | 18 | 8 | army×17 armies×1 |
| 240 | kite | 18 | 8 | kite×13 kites×5 |
| 241 | suck | 18 | 8 | sucking×7 sucks×5 suck×4 sucked×2 |
| 242 | thread | 18 | 8 | thread×16 threads×1 threaded×1 |
| 243 | granny | 18 | 5 | granny×18 |
| 244 | guava | 18 | 5 | guavas×12 guava×6 |
| 245 | woof | 18 | 5 | woof×18 |
| 246 | fabric | 18 | 2 | fabric×12 fabrics×6 |
| 247 | gms | 18 | 1 | gms×18 |
| 248 | pht | 18 | 1 | pht×18 |
| 249 | tock | 18 | 1 | tock×18 |
| 250 | feast | 17 | 16 | feast×12 feasting×2 feasts×2 feasted×1 |
| 251 | actually | 17 | 15 | actually×17 |
| 252 | smaller | 17 | 15 | smaller×17 |
| 253 | haven't | 17 | 14 | haven't×17 |
| 254 | state | 17 | 12 | state×13 states×4 |
| 255 | learnt | 17 | 11 | learnt×17 |
| 256 | itself | 17 | 10 | itself×17 |
| 257 | soap | 17 | 10 | soap×16 soaped×1 |
| 258 | lizard | 17 | 8 | lizard×16 lizards×1 |
| 259 | sniff | 17 | 6 | sniff×14 sniffed×2 sniffs×1 |
| 260 | beep | 17 | 5 | beep×14 beeped×2 beeping×1 |
| 261 | petal | 17 | 4 | petals×15 petalled×1 petal×1 |
| 262 | peanut | 17 | 3 | peanuts×14 peanut×3 |
| 263 | either | 16 | 16 | either×16 |
| 264 | whenever | 16 | 15 | whenever×16 |
| 265 | yourself | 16 | 15 | yourself×16 |
| 266 | especially | 16 | 13 | especially×16 |
| 267 | famous | 16 | 13 | famous×16 |
| 268 | frighten | 16 | 13 | frightened×14 frightening×1 frighten×1 |
| 269 | activity | 16 | 12 | activities×9 activity×7 |
| 270 | juicy | 16 | 12 | juicy×16 |
| 271 | receive | 16 | 12 | receive×8 received×7 receives×1 |
| 272 | sleepy | 16 | 12 | sleepy×16 |
| 273 | we've | 16 | 12 | we've×16 |
| 274 | laughter | 16 | 11 | laughter×16 |
| 275 | entire | 16 | 10 | entire×16 |
| 276 | parrot | 16 | 10 | parrot×10 parrots×6 |
| 277 | wound | 16 | 9 | wound×11 wounds×4 wounded×1 |
| 278 | buzz | 16 | 8 | buzz×8 buzzing×7 buzzed×1 |
| 279 | donkey | 16 | 8 | donkey×16 |
| 280 | produce | 16 | 8 | produced×9 produce×5 producing×1 produces×1 |
| 281 | beam | 16 | 7 | beam×11 beaming×2 beams×2 beamed×1 |
| 282 | caw | 16 | 4 | caw×9 cawed×4 cawing×2 caws×1 |
| 283 | spear | 16 | 4 | spear×15 spears×1 |
| 284 | cabbage | 16 | 2 | cabbages×15 cabbage×1 |
| 285 | mielie | 16 | 2 | mielies×14 mielie×2 |
| 286 | realise | 15 | 14 | realised×6 realise×5 realises×3 realising×1 |
| 287 | sadly | 15 | 14 | sadly×15 |
| 288 | born | 15 | 13 | born×15 |
| 289 | tickle | 15 | 13 | tickle×6 tickled×5 tickling×2 tickles×2 |
| 290 | chew | 15 | 12 | chewing×8 chew×5 chews×2 |
| 291 | discover | 15 | 10 | discovered×11 discover×2 discovering×2 |
| 292 | seek | 15 | 10 | seek×15 |
| 293 | web | 15 | 10 | web×11 webs×2 webbed×2 |
| 294 | lightning | 15 | 8 | lightning×15 |
| 295 | cattle | 15 | 7 | cattle×15 |
| 296 | highest | 15 | 7 | highest×15 |
| 297 | worm | 15 | 7 | worms×8 worm×7 |
| 298 | chicks | 15 | 5 | chicks×15 |
| 299 | seller | 15 | 5 | seller×13 sellers×2 |
| 300 | germ | 15 | 4 | germs×14 germ×1 |

고유명사 추정(순위에서 뺌) 위 30: anansi×86(6권) · gogo×60(11권) · amma×56(15권) · ghum×56(1권) · aku×55(2권) · moru×54(1권) · bhaiya×50(4권) · india×43(20권) · thabi×40(2권) · anna×37(4권) · chomnan×37(1권) · pa×36(7권) · sathae×36(1권) · thembi×35(1권) · tine×34(1권) · jojo×33(2권) · kavya×32(2권) · albertina×32(1권) · arjun×31(3권) · mkhize×31(2권) · lajjo×30(1권) · mary×29(4권) · akku×29(1권) · cikizwa×29(1권) · ranj×29(1권) · sania×29(1권) · tito×29(1권) · meera×28(3권) · jabu×27(2권) · mboza×26(2권)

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

불규칙 표(IRREGULAR): said→say · says→say · went→go · gone→go · goes→go · going→go · had→have · having→have · did→do · done→do · doing→do · came→come · saw→see · seen→see · took→take · taken→take · got→get · gotten→get · made→make · ran→run · ate→eat · eaten→eat · was→be · were→be · been→be · being→be · knew→know · known→know · thought→think · told→tell · found→find · gave→give · given→give · left→leave · felt→feel · kept→keep · slept→sleep · sat→sit · stood→stand · fell→fall · fallen→fall · flew→fly · flown→fly · grew→grow · grown→grow · threw→throw · thrown→throw · drew→draw · drawn→draw · drank→drink · swam→swim · sang→sing · sung→sing · began→begin · begun→begin · rang→ring · brought→bring · bought→buy · caught→catch · taught→teach · built→build · sent→send · spent→spend · lost→lose · met→meet · paid→pay · heard→hear · held→hold · meant→mean · woke→wake · woken→wake · wore→wear · worn→wear · broke→break · broken→break · chose→choose · chosen→choose · rode→ride · ridden→ride · wrote→write · written→write · spoke→speak · spoken→speak · stole→steal · hid→hide · hidden→hide · shook→shake · forgot→forget · forgotten→forget · understood→understand · became→become · sold→sell · dug→dig · hung→hang · fed→feed · fought→fight · froze→freeze · frozen→freeze · blew→blow · blown→blow · tore→tear · torn→tear · laid→lay · dying→die · lying→lie · tying→tie · children→child · men→man · women→woman · feet→foot · teeth→tooth · mice→mouse · geese→goose · sank→sink · stuck→stick · swept→sweep · wept→weep · crept→creep · bent→bend · lent→lend · fled→flee
