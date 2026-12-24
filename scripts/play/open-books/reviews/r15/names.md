# 이름 판정 — 15차(읽기만)

만든 것: `scripts/play/open-books/names-listen.mts` · 시각 주입 2026-12-24T00:00:00.000Z · 결과 `reviews/r15/names.json` · 책 575권(14차와 같은 책)

## 규칙

- 이름 사전 = DB shared_dictionary.word(archived 아님 · 50762꼴 · SELECT 만) + 코스 1,597 낱말 + 기능어 · 꼴 그대로 또는 -s/-es/-ies 원형이 사전에 있으면 사전 낱말. 저장소의 NGSL 목록(packages/library-pipeline/data/ngsl)은 약 2,800 표제어라 crocodile·tortoise 같은 그림책 낱말을 이름으로 잘못 잡아 쓰지 않았다.
- 문장 처음 = 쪽 처음 · 줄 처음 · . ! ? … : 뒤 · 여는 따옴표 바로 뒤. 모두 대문자 꼴(STOP)은 증거로 치지 않는다. 묶음 열쇠는 소문자 + 끝 's 뗌(14차 토큰과 같음).
- 「이름」 = 문장 가운데 대문자 1번 이상 · 어디서도 소문자 0 · 사전 낱말 아님. 문장 처음에만 나오고(가운데 0) 소문자 0 · 사전 낱말 아닌 꼴도 이름으로 둔다(대부분 「Kavya ran」 같은 첫머리 이름 — 따로 세어 보고).
- 이름 셈 = 그 꼴을 처음부터 아는 것으로(분모에는 남김) — 「모르는 낱말로 세지 않는다」. 읽어 주기·혼자 읽기·들으며 읽기 셈 모두 같다.

## 셈

- 이름 1298꼴 · 토큰 6135(말뭉치 170224의 3.6%) — 문장 가운데 대문자 근거 1140꼴 · 문장 처음에만 158꼴.
- 14차 「고유명사 추정」(어디서도 소문자로 시작 안 함 · 사전 안 봄) 1839꼴과 비교: 14차엔 잡혔지만 이제 이름 아님 535묶음(대부분 사전 낱말 — 아래) · 새로 이름 12꼴.

## 이름 위 60(빈도 · 책 수)

| # | 꼴 | 토큰 | 책 | 가운데 대문자 | 문장 처음 | 근거 | 예 |
|---:|---|---:|---:|---:|---:|---|---|
| 1 | anansi | 86 | 6 | 53 | 33 | 규칙 | Anansi and wisdom: …ided that he would give the pot of wisdom to Anansi. Every time Anansi looked in the c… |
| 2 | ghum | 56 | 1 | 40 | 14 | 규칙 | Ghum-Ghum Gharial’s Glorious Adventure: …Ghum-Ghum was excited. She was going fo… |
| 3 | aku | 55 | 2 | 36 | 19 | 규칙 | Aku the Sun Maker: …ed Sunland lived a girl with very long legs. Aku was her name. Aku wondered about a… |
| 4 | moru | 54 | 1 | 27 | 27 | 규칙 | Counting on Moru: …Moru had strong likes and dislikes. Whe… |
| 5 | bhaiya | 50 | 4 | 34 | 16 | 규칙 | The Novel Coronavirus: We Can Stay Safe: …Who Returned Bhaiya's smile? Written by Sanjana Kapur Il… |
| 6 | india | 43 | 20 | 40 | 3 | 나라·지명·언어(사전에 없음) — 이름 | An Umbrella for Druvi: …d gardens – travel across the open seas from India to Africa. They travel more than 1… |
| 7 | thabi | 40 | 2 | 25 | 15 | 규칙 | That’s Not Thabi, That’s a Hippopotamus: …Lucy woke up. Her sister Thabi wasn't in her bed.… |
| 8 | anna | 37 | 4 | 24 | 12 | 규칙 | Making Friends with Snakes (But from a Distance): …Come on, Anna. Get her out! Here comes Bhuvanesh… |
| 9 | chomnan | 37 | 1 | 9 | 28 | 규칙 | The Storybook Princess: …Chomnan is a child who likes listening to … |
| 10 | sathae | 36 | 1 | 25 | 11 | 규칙 | Prach and Sathae: …every day. He is a sixth grade student named Sathae. He told me not to tell anyone or … |
| 11 | thembi | 35 | 1 | 28 | 7 | 규칙 | Thembi and the Singing Tree: …Here lives Thembi, her brother, Bongani, and their G… |
| 12 | jojo | 33 | 2 | 29 | 4 | 규칙 | Brave Bora: …Bora is sitting at the clinic with Baba. Jojo, his stuffed monkey, came too. Joj… |
| 13 | albertina | 32 | 1 | 17 | 15 | 규칙 | Together We're Strong: …led brush. When she stroked its glossy coat, Albertina whispered, "You are the most beaut… |
| 14 | kavya | 32 | 2 | 20 | 12 | 규칙 | A Butterfly Smile: …ll the students hold hands, chattering away. Kavya stands by herself. As they start w… |
| 15 | arjun | 31 | 3 | 18 | 13 | 규칙 | Pranav the Pattern Detective: …"You climb the tree. It's your turn!" says Arjun. Pranav looks up at the tree, and … |
| 16 | mkhize | 31 | 2 | 30 | 1 | 규칙 | Mr Mkhize\'s quarters: …In Mr Mkhize's shop, the chips are nearly ready, … |
| 17 | lajjo | 30 | 1 | 14 | 16 | 규칙 | The Scavenger Hunt: …Lajjo lives in a village on the banks of… |
| 18 | akku | 29 | 1 | 23 | 6 | 규칙 | Angry Akku: …n laughed and screamed with joy. All, except Akku. Akku was ANGRY !… |
| 19 | cikizwa | 29 | 1 | 22 | 7 | 규칙 | The fish and chicken’s wedding: …There once lived a chicken, called Cikizwa, who was an orphan. One day Cikizw… |
| 20 | mary | 29 | 4 | 22 | 7 | 규칙 | Alidu's family visits the zoo: …i, lived Alidu's family. Alidu and his wife, Mary, had two children, named Alima and… |
| 21 | ranj | 29 | 1 | 10 | 19 | 규칙 | The Case of the Missing Water: …The tank in Ranj's village was almost dry. Ajji began… |
| 22 | sania | 29 | 1 | 14 | 15 | 규칙 | I Spy!: …Sania was excited. She was turning six t… |
| 23 | tito | 29 | 1 | 6 | 23 | 규칙 | The Amazing Adventure: …Near a stream, Tito was tired and upset. Rika, his cou… |
| 24 | meera | 28 | 3 | 19 | 9 | 규칙 | The Novel Coronavirus: We Can Stay Safe: …Uma Versus the Virus Written by Meera Ganapathi Illustrated by Renuka Ra… |
| 25 | jabu | 27 | 2 | 19 | 8 | 규칙 | Mr Mkhize\'s quarters: …Jabu and Zodwa are buying lunch. Zodwa … |
| 26 | farai | 26 | 1 | 7 | 19 | 규칙 | Sekuru Mkuku: …Farai lived in the city of Harare. His p… |
| 27 | mboza | 26 | 2 | 12 | 14 | 규칙 | The Day All Colours Disappeared: …ed to sneak out of the house and hide in the Mboza cave. Grey was left deep in his sl… |
| 28 | puchku | 26 | 1 | 13 | 13 | 규칙 | A Book for Puchku: …"Puchku! Have a bath!" "Puchku! Eat your f… |
| 29 | sundari | 26 | 1 | 0 | 26 | 문장 처음에만 · 사전에 없음 | The Girl Who Could Not Stop Laughing: …"T. Sundari! Please leave the classroom," he s… |
| 30 | africa | 25 | 13 | 25 | 0 | 나라·지명·언어·행성(사전에 있음) — 이름으로 둠 | An Umbrella for Druvi: … – travel across the open seas from India to Africa. They travel more than 16,000 kilo… |
| 31 | gobani | 25 | 1 | 18 | 7 | 규칙 | Thimba to the rescue!: …Gobani was a very tall man. The villagers… |
| 32 | vikram | 25 | 2 | 14 | 10 | 규칙 | The Magic Letter: …Ijas lives in Haryana and Vikram lives in Andhra Pradesh. Even thou… |
| 33 | abike | 24 | 1 | 10 | 14 | 규칙 | Abike\'s day: …Abike was lying down on her mat. She was… |
| 34 | ajji | 24 | 4 | 16 | 8 | 규칙 | The Drawing Game: …o friends here. She is bored. "Play with me, Ajji!" she says. Ajji says, "Go get a p… |
| 35 | amara | 24 | 2 | 10 | 14 | 규칙 | Amara and animals: …Amara was nine years old. She went to Ke… |
| 36 | appa | 24 | 6 | 20 | 4 | 규칙 | When Will Amma Be Back?: …Amma to give me milk. Not you!" says Roja to Appa. Tick tock! Tick tock! It is 8 o'c… |
| 37 | chiru | 24 | 2 | 12 | 12 | 규칙 | The Novel Coronavirus: We Can Stay Safe: …ya talks to Mama and Papa. And he plays with Chiru. He isn't as alone anymore. Bhaiya… |
| 38 | dira | 24 | 1 | 9 | 15 | 규칙 | Dira and Chaku: …Dira and his younger brother, Chaku, we… |
| 39 | jadav | 24 | 1 | 14 | 10 | 규칙 | Jadav and The Tree-Place: …This is Jadav, a tree-planter. He loves tree-pla… |
| 40 | kaage | 24 | 1 | 13 | 11 | 규칙 | The Generous Crow: …It was dawn. In her nest, Kaage the crow woke up and looked around… |
| 41 | kaka | 24 | 4 | 17 | 7 | 규칙 | Teaching Pa: …o Pa, it's not difficult. Remember when Ramu Kaka and you brought back our share of … |
| 42 | raghu | 24 | 2 | 13 | 11 | 규칙 | Lazy Mama: …Knock, knock! Amma opened the door. "Raghu Mama!" Amish and Soni cried, givin… |
| 43 | unni | 24 | 1 | 11 | 13 | 규칙 | Unni's Wish: …THUMP, THUMP, THUMP! The noise wakes up Unni and he looks outside the window. S… |
| 44 | barry | 23 | 1 | 23 | 0 | 규칙 | The Cottonwool Doctor: …who was a famous painter. His name was James Barry. One of James Barry's friends was … |
| 45 | pongal | 23 | 1 | 3 | 20 | 규칙 | The Pig With The Runaway Tail: …Pongal the pig loves sleeping. Sometimes … |
| 46 | tooka | 23 | 1 | 9 | 14 | 규칙 | Let's Go Seed Collecting!: …Tooka and Poi love collecting things. Sm… |
| 47 | helen | 22 | 1 | 15 | 7 | 규칙 | Miss Helen’s Magical World: …Meet my friend Helen. She was born in a little Karoo to… |
| 48 | maisha | 22 | 1 | 12 | 10 | 규칙 | The Night the Moon Went Missing: …ht, when her Amma and Achan are fast asleep, Maisha grabs her goggles and sneaks out o… |
| 49 | mme | 22 | 2 | 12 | 10 | 규칙 | Mme Maneo\'s Pumpkin: …One day, Mme Maneo planted a pumpkin seed. It g… |
| 50 | rinky | 22 | 2 | 8 | 14 | 규칙 | The Magic Block: …Rinky loves her elder brother's handwrit… |
| 51 | sophy | 22 | 1 | 13 | 9 | 규칙 | Big-Eyed Bee: …Sophy the bee has big eyes and is very p… |
| 52 | thabo | 22 | 3 | 12 | 10 | 규칙 | Funny story: …Grandmother Thabo is cooking. She is cooking in a bl… |
| 53 | zodwa | 22 | 3 | 14 | 8 | 규칙 | Waiting for baby: …ns like some of my friends." Thabi thinks of Zodwa and Brenda, twin sisters who look … |
| 54 | abel | 21 | 1 | 11 | 10 | 규칙 | Abel and his sister's doll: …There was a boy whose name was Abel. He made himself a cart. Abel had … |
| 55 | bhabho | 21 | 1 | 14 | 7 | 규칙 | Bhabho the Buffalo: …Bhabho's horns got wet in the rain. The win… |
| 56 | fibonacci | 21 | 1 | 20 | 1 | 규칙 | The Fascinating Fibonaccis: …ed to a beautiful number sequence called the Fibonacci (or Hemachandra) Sequence of numbe… |
| 57 | ijas | 21 | 1 | 9 | 12 | 규칙 | The Magic Letter: …Ijas lives in Haryana and Vikram lives … |
| 58 | kanchi | 21 | 1 | 14 | 7 | 규칙 | The Birthday Menu: …Kanchi burst into tears. "Sorry, Kanchi, … |
| 59 | rika | 21 | 1 | 10 | 11 | 규칙 | The Amazing Adventure: …Near a stream, Tito was tired and upset. Rika, his cousin, asked him to play foo… |
| 60 | akai | 20 | 1 | 12 | 8 | 규칙 | Akai's special mat: …When Akai was a little girl, her mother used… |

## 거르기 표(규칙에 걸렸거나 걸칠 수 있는 꼴의 판정)

| 꼴 | 토큰 | 책 | 판정 | 이유 |
|---|---:|---:|---|---|
| i'm | 179 | 93 | 낱말(모르는 낱말로 셈) | I 꼴(늘 대문자인 대명사) |
| i'll | 84 | 52 | 낱말(모르는 낱말로 셈) | I 꼴(늘 대문자인 대명사) |
| mr | 76 | 16 | 낱말(모르는 낱말로 셈) | 호칭 Mr·Mrs·Ms·Dr |
| i've | 37 | 26 | 낱말(모르는 낱말로 셈) | I 꼴(늘 대문자인 대명사) |
| dr | 29 | 5 | 낱말(모르는 낱말로 셈) | 호칭 Mr·Mrs·Ms·Dr |
| africa | 25 | 13 | 이름 | 나라·지명·언어·행성(사전에 있음) — 이름으로 둠 |
| tra | 23 | 2 | 낱말(모르는 낱말로 셈) | 감탄·소리 흉내·말버릇 — 사전에 없지만 이름 아님 |
| whaaat | 18 | 1 | 낱말(모르는 낱말로 셈) | 감탄·소리 흉내·말버릇 — 사전에 없지만 이름 아님 |
| african | 17 | 7 | 이름 | 나라·지명·언어·행성(사전에 있음) — 이름으로 둠 |
| gra | 17 | 2 | 낱말(모르는 낱말로 셈) | 감탄·소리 흉내·말버릇 — 사전에 없지만 이름 아님 |
| ms | 14 | 4 | 낱말(모르는 낱말로 셈) | 호칭 Mr·Mrs·Ms·Dr |
| saturday | 14 | 13 | 낱말(모르는 낱말로 셈) | 요일·달 — 가르칠 낱말 |
| ouch | 12 | 12 | 낱말(모르는 낱말로 셈) | 감탄·소리 흉내·말버릇 — 사전에 없지만 이름 아님 |
| english | 11 | 6 | 이름 | 나라·지명·언어·행성(사전에 있음) — 이름으로 둠 |
| nh | 11 | 1 | 낱말(모르는 낱말로 셈) | 감탄·소리 흉내·말버릇 — 사전에 없지만 이름 아님 |
| i'd | 10 | 7 | 낱말(모르는 낱말로 셈) | I 꼴(늘 대문자인 대명사) |
| mrs | 10 | 5 | 낱말(모르는 낱말로 셈) | 호칭 Mr·Mrs·Ms·Dr |
| shhh | 9 | 8 | 낱말(모르는 낱말로 셈) | 감탄·소리 흉내·말버릇 — 사전에 없지만 이름 아님 |
| ooh | 8 | 7 | 낱말(모르는 낱말로 셈) | 감탄·소리 흉내·말버릇 — 사전에 없지만 이름 아님 |
| sunday | 8 | 7 | 낱말(모르는 낱말로 셈) | 요일·달 — 가르칠 낱말 |
| aha | 7 | 7 | 낱말(모르는 낱말로 셈) | 감탄·소리 흉내·말버릇 — 사전에 없지만 이름 아님 |
| nepal | 7 | 4 | 이름 | 나라·지명·언어·행성(사전에 있음) — 이름으로 둠 |
| monday | 6 | 6 | 낱말(모르는 낱말로 셈) | 요일·달 — 가르칠 낱말 |
| vroom | 6 | 4 | 낱말(모르는 낱말로 셈) | 감탄·소리 흉내·말버릇 — 사전에 없지만 이름 아님 |
| wednesday | 6 | 6 | 낱말(모르는 낱말로 셈) | 요일·달 — 가르칠 낱말 |
| yay | 6 | 5 | 낱말(모르는 낱말로 셈) | 감탄·소리 흉내·말버릇 — 사전에 없지만 이름 아님 |
| friday | 5 | 4 | 낱말(모르는 낱말로 셈) | 요일·달 — 가르칠 낱말 |
| mhhmm | 5 | 1 | 낱말(모르는 낱말로 셈) | 감탄·소리 흉내·말버릇 — 사전에 없지만 이름 아님 |
| oho | 5 | 4 | 낱말(모르는 낱말로 셈) | 감탄·소리 흉내·말버릇 — 사전에 없지만 이름 아님 |
| phew | 5 | 5 | 낱말(모르는 낱말로 셈) | 감탄·소리 흉내·말버릇 — 사전에 없지만 이름 아님 |
| august | 4 | 1 | 낱말(모르는 낱말로 셈) | 요일·달 — 가르칠 낱말 |
| china | 4 | 3 | 이름 | 나라·지명·언어·행성(사전에 있음) — 이름으로 둠 |
| mars | 4 | 4 | 이름 | 나라·지명·언어·행성(사전에 있음) — 이름으로 둠 |
| whooosh | 4 | 3 | 낱말(모르는 낱말로 셈) | 감탄·소리 흉내·말버릇 — 사전에 없지만 이름 아님 |
| eek | 3 | 3 | 낱말(모르는 낱말로 셈) | 감탄·소리 흉내·말버릇 — 사전에 없지만 이름 아님 |
| february | 3 | 3 | 낱말(모르는 낱말로 셈) | 요일·달 — 가르칠 낱말 |
| hiee | 3 | 1 | 낱말(모르는 낱말로 셈) | 감탄·소리 흉내·말버릇 — 사전에 없지만 이름 아님 |
| huh | 3 | 2 | 낱말(모르는 낱말로 셈) | 감탄·소리 흉내·말버릇 — 사전에 없지만 이름 아님 |
| january | 3 | 3 | 낱말(모르는 낱말로 셈) | 요일·달 — 가르칠 낱말 |
| khhhh | 3 | 1 | 낱말(모르는 낱말로 셈) | 감탄·소리 흉내·말버릇 — 사전에 없지만 이름 아님 |
| mmmm | 3 | 2 | 낱말(모르는 낱말로 셈) | 감탄·소리 흉내·말버릇 — 사전에 없지만 이름 아님 |
| neptune | 3 | 2 | 이름 | 나라·지명·언어·행성(사전에 있음) — 이름으로 둠 |
| oooo | 3 | 1 | 낱말(모르는 낱말로 셈) | 감탄·소리 흉내·말버릇 — 사전에 없지만 이름 아님 |
| pluto | 3 | 1 | 이름 | 나라·지명·언어·행성(사전에 있음) — 이름으로 둠 |
| psst | 3 | 3 | 낱말(모르는 낱말로 셈) | 감탄·소리 흉내·말버릇 — 사전에 없지만 이름 아님 |
| saturn | 3 | 3 | 이름 | 나라·지명·언어·행성(사전에 있음) — 이름으로 둠 |
| shh | 3 | 2 | 낱말(모르는 낱말로 셈) | 감탄·소리 흉내·말버릇 — 사전에 없지만 이름 아님 |
| splish | 3 | 3 | 낱말(모르는 낱말로 셈) | 감탄·소리 흉내·말버릇 — 사전에 없지만 이름 아님 |
| thursday | 3 | 3 | 낱말(모르는 낱말로 셈) | 요일·달 — 가르칠 낱말 |
| tuesday | 3 | 3 | 낱말(모르는 낱말로 셈) | 요일·달 — 가르칠 낱말 |
| ugh | 3 | 3 | 낱말(모르는 낱말로 셈) | 감탄·소리 흉내·말버릇 — 사전에 없지만 이름 아님 |
| wheeeee | 3 | 3 | 낱말(모르는 낱말로 셈) | 감탄·소리 흉내·말버릇 — 사전에 없지만 이름 아님 |
| yho | 3 | 1 | 낱말(모르는 낱말로 셈) | 감탄·소리 흉내·말버릇 — 사전에 없지만 이름 아님 |
| yuck | 3 | 3 | 낱말(모르는 낱말로 셈) | 감탄·소리 흉내·말버릇 — 사전에 없지만 이름 아님 |
| africans | 2 | 2 | 이름 | 나라·지명·언어·행성(사전에 있음) — 이름으로 둠 |
| april | 2 | 2 | 낱말(모르는 낱말로 셈) | 요일·달 — 가르칠 낱말 |
| aww | 2 | 2 | 낱말(모르는 낱말로 셈) | 감탄·소리 흉내·말버릇 — 사전에 없지만 이름 아님 |
| bippity | 2 | 1 | 낱말(모르는 낱말로 셈) | 감탄·소리 흉내·말버릇 — 사전에 없지만 이름 아님 |
| december | 2 | 1 | 낱말(모르는 낱말로 셈) | 요일·달 — 가르칠 낱말 |
| dhhummm | 2 | 1 | 낱말(모르는 낱말로 셈) | 감탄·소리 흉내·말버릇 — 사전에 없지만 이름 아님 |
| eeeeeee | 2 | 1 | 낱말(모르는 낱말로 셈) | 감탄·소리 흉내·말버릇 — 사전에 없지만 이름 아님 |
| eish | 2 | 2 | 낱말(모르는 낱말로 셈) | 감탄·소리 흉내·말버릇 — 사전에 없지만 이름 아님 |
| foooo | 2 | 1 | 낱말(모르는 낱말로 셈) | 감탄·소리 흉내·말버릇 — 사전에 없지만 이름 아님 |
| grrrrr | 2 | 2 | 낱말(모르는 낱말로 셈) | 감탄·소리 흉내·말버릇 — 사전에 없지만 이름 아님 |
| harrrumph | 2 | 2 | 낱말(모르는 낱말로 셈) | 감탄·소리 흉내·말버릇 — 사전에 없지만 이름 아님 |
| hmmm | 2 | 2 | 낱말(모르는 낱말로 셈) | 감탄·소리 흉내·말버릇 — 사전에 없지만 이름 아님 |
| july | 2 | 2 | 낱말(모르는 낱말로 셈) | 요일·달 — 가르칠 낱말 |
| jupiter | 2 | 2 | 이름 | 나라·지명·언어·행성(사전에 있음) — 이름으로 둠 |
| maaaa | 2 | 2 | 낱말(모르는 낱말로 셈) | 감탄·소리 흉내·말버릇 — 사전에 없지만 이름 아님 |
| mercury | 2 | 2 | 이름 | 나라·지명·언어·행성(사전에 있음) — 이름으로 둠 |
| mmm | 2 | 2 | 낱말(모르는 낱말로 셈) | 감탄·소리 흉내·말버릇 — 사전에 없지만 이름 아님 |
| mmmmm | 2 | 2 | 낱말(모르는 낱말로 셈) | 감탄·소리 흉내·말버릇 — 사전에 없지만 이름 아님 |
| mooo | 2 | 2 | 낱말(모르는 낱말로 셈) | 감탄·소리 흉내·말버릇 — 사전에 없지만 이름 아님 |
| mt | 2 | 1 | 낱말(모르는 낱말로 셈) | 감탄·소리 흉내·말버릇 — 사전에 없지만 이름 아님 |
| oops | 2 | 2 | 낱말(모르는 낱말로 셈) | 감탄·소리 흉내·말버릇 — 사전에 없지만 이름 아님 |
| pah | 2 | 2 | 낱말(모르는 낱말로 셈) | 감탄·소리 흉내·말버릇 — 사전에 없지만 이름 아님 |
| pii | 2 | 1 | 낱말(모르는 낱말로 셈) | 감탄·소리 흉내·말버릇 — 사전에 없지만 이름 아님 |
| shhhh | 2 | 2 | 낱말(모르는 낱말로 셈) | 감탄·소리 흉내·말버릇 — 사전에 없지만 이름 아님 |
| shiiih | 2 | 1 | 낱말(모르는 낱말로 셈) | 감탄·소리 흉내·말버릇 — 사전에 없지만 이름 아님 |
| tamil | 2 | 2 | 이름 | 나라·지명·언어·행성(사전에 있음) — 이름으로 둠 |
| uff | 2 | 2 | 낱말(모르는 낱말로 셈) | 감탄·소리 흉내·말버릇 — 사전에 없지만 이름 아님 |
| uranus | 2 | 2 | 이름 | 나라·지명·언어·행성(사전에 있음) — 이름으로 둠 |
| venus | 2 | 2 | 이름 | 나라·지명·언어·행성(사전에 있음) — 이름으로 둠 |
| whee | 2 | 2 | 낱말(모르는 낱말로 셈) | 감탄·소리 흉내·말버릇 — 사전에 없지만 이름 아님 |
| aaaah | 1 | 1 | 낱말(모르는 낱말로 셈) | 감탄·소리 흉내·말버릇 — 사전에 없지만 이름 아님 |
| aaagh | 1 | 1 | 낱말(모르는 낱말로 셈) | 감탄·소리 흉내·말버릇 — 사전에 없지만 이름 아님 |
| aaah | 1 | 1 | 낱말(모르는 낱말로 셈) | 감탄·소리 흉내·말버릇 — 사전에 없지만 이름 아님 |
| aargh | 1 | 1 | 낱말(모르는 낱말로 셈) | 감탄·소리 흉내·말버릇 — 사전에 없지만 이름 아님 |
| ahhh | 1 | 1 | 낱말(모르는 낱말로 셈) | 감탄·소리 흉내·말버릇 — 사전에 없지만 이름 아님 |
| aiyye | 1 | 1 | 낱말(모르는 낱말로 셈) | 감탄·소리 흉내·말버릇 — 사전에 없지만 이름 아님 |
| aiyyyye | 1 | 1 | 낱말(모르는 낱말로 셈) | 감탄·소리 흉내·말버릇 — 사전에 없지만 이름 아님 |
| arre | 1 | 1 | 낱말(모르는 낱말로 셈) | 감탄·소리 흉내·말버릇 — 사전에 없지만 이름 아님 |
| asia | 1 | 1 | 이름 | 나라·지명·언어·행성(사전에 있음) — 이름으로 둠 |
| atishoo | 1 | 1 | 낱말(모르는 낱말로 셈) | 감탄·소리 흉내·말버릇 — 사전에 없지만 이름 아님 |
| ayo | 1 | 1 | 낱말(모르는 낱말로 셈) | 감탄·소리 흉내·말버릇 — 사전에 없지만 이름 아님 |
| baaa | 1 | 1 | 낱말(모르는 낱말로 셈) | 감탄·소리 흉내·말버릇 — 사전에 없지만 이름 아님 |
| baaaaaa | 1 | 1 | 낱말(모르는 낱말로 셈) | 감탄·소리 흉내·말버릇 — 사전에 없지만 이름 아님 |
| baambooo | 1 | 1 | 낱말(모르는 낱말로 셈) | 감탄·소리 흉내·말버릇 — 사전에 없지만 이름 아님 |
| badaboom | 1 | 1 | 낱말(모르는 낱말로 셈) | 감탄·소리 흉내·말버릇 — 사전에 없지만 이름 아님 |
| bahahahaha | 1 | 1 | 낱말(모르는 낱말로 셈) | 감탄·소리 흉내·말버릇 — 사전에 없지만 이름 아님 |
| beepity | 1 | 1 | 낱말(모르는 낱말로 셈) | 감탄·소리 흉내·말버릇 — 사전에 없지만 이름 아님 |
| bengali | 1 | 1 | 이름 | 나라·지명·언어·행성(사전에 있음) — 이름으로 둠 |
| blech | 1 | 1 | 낱말(모르는 낱말로 셈) | 감탄·소리 흉내·말버릇 — 사전에 없지만 이름 아님 |
| boohoooo | 1 | 1 | 낱말(모르는 낱말로 셈) | 감탄·소리 흉내·말버릇 — 사전에 없지만 이름 아님 |
| brr | 1 | 1 | 낱말(모르는 낱말로 셈) | 감탄·소리 흉내·말버릇 — 사전에 없지만 이름 아님 |
| brrrrmmmm | 1 | 1 | 낱말(모르는 낱말로 셈) | 감탄·소리 흉내·말버릇 — 사전에 없지만 이름 아님 |
| brrrrr | 1 | 1 | 낱말(모르는 낱말로 셈) | 감탄·소리 흉내·말버릇 — 사전에 없지만 이름 아님 |
| bzzz | 1 | 1 | 낱말(모르는 낱말로 셈) | 감탄·소리 흉내·말버릇 — 사전에 없지만 이름 아님 |
| chinese | 1 | 1 | 이름 | 나라·지명·언어·행성(사전에 있음) — 이름으로 둠 |
| cleeeen | 1 | 1 | 낱말(모르는 낱말로 셈) | 감탄·소리 흉내·말버릇 — 사전에 없지만 이름 아님 |
| daaaddyyy | 1 | 1 | 낱말(모르는 낱말로 셈) | 감탄·소리 흉내·말버릇 — 사전에 없지만 이름 아님 |
| dufff | 1 | 1 | 낱말(모르는 낱말로 셈) | 감탄·소리 흉내·말버릇 — 사전에 없지만 이름 아님 |
| eeee | 1 | 1 | 낱말(모르는 낱말로 셈) | 감탄·소리 흉내·말버릇 — 사전에 없지만 이름 아님 |
| ewwwww | 1 | 1 | 낱말(모르는 낱말로 셈) | 감탄·소리 흉내·말버릇 — 사전에 없지만 이름 아님 |
| ewwwwwwwwww | 1 | 1 | 낱말(모르는 낱말로 셈) | 감탄·소리 흉내·말버릇 — 사전에 없지만 이름 아님 |
| french | 1 | 1 | 이름 | 나라·지명·언어·행성(사전에 있음) — 이름으로 둠 |
| gaaaabby | 1 | 1 | 낱말(모르는 낱말로 셈) | 감탄·소리 흉내·말버릇 — 사전에 없지만 이름 아님 |
| german | 1 | 1 | 이름 | 나라·지명·언어·행성(사전에 있음) — 이름으로 둠 |
| heeeee | 1 | 1 | 낱말(모르는 낱말로 셈) | 감탄·소리 흉내·말버릇 — 사전에 없지만 이름 아님 |
| heheeede | 1 | 1 | 낱말(모르는 낱말로 셈) | 감탄·소리 흉내·말버릇 — 사전에 없지만 이름 아님 |
| hellllooooo | 1 | 1 | 낱말(모르는 낱말로 셈) | 감탄·소리 흉내·말버릇 — 사전에 없지만 이름 아님 |
| hisss | 1 | 1 | 낱말(모르는 낱말로 셈) | 감탄·소리 흉내·말버릇 — 사전에 없지만 이름 아님 |
| hissss | 1 | 1 | 낱말(모르는 낱말로 셈) | 감탄·소리 흉내·말버릇 — 사전에 없지만 이름 아님 |
| hm | 1 | 1 | 낱말(모르는 낱말로 셈) | 감탄·소리 흉내·말버릇 — 사전에 없지만 이름 아님 |
| hmmph | 1 | 1 | 낱말(모르는 낱말로 셈) | 감탄·소리 흉내·말버릇 — 사전에 없지만 이름 아님 |
| iiish | 1 | 1 | 낱말(모르는 낱말로 셈) | 감탄·소리 흉내·말버릇 — 사전에 없지만 이름 아님 |
| maaamaaa | 1 | 1 | 낱말(모르는 낱말로 셈) | 감탄·소리 흉내·말버릇 — 사전에 없지만 이름 아님 |
| mammaaa | 1 | 1 | 낱말(모르는 낱말로 셈) | 감탄·소리 흉내·말버릇 — 사전에 없지만 이름 아님 |
| mmmhhh | 1 | 1 | 낱말(모르는 낱말로 셈) | 감탄·소리 흉내·말버릇 — 사전에 없지만 이름 아님 |
| mmmmmmm | 1 | 1 | 낱말(모르는 낱말로 셈) | 감탄·소리 흉내·말버릇 — 사전에 없지만 이름 아님 |
| mmmmmmprrrrffttrrrrrahhaahaha | 1 | 1 | 낱말(모르는 낱말로 셈) | 감탄·소리 흉내·말버릇 — 사전에 없지만 이름 아님 |
| mooooooo | 1 | 1 | 낱말(모르는 낱말로 셈) | 감탄·소리 흉내·말버릇 — 사전에 없지만 이름 아님 |
| neeemboo | 1 | 1 | 낱말(모르는 낱말로 셈) | 감탄·소리 흉내·말버릇 — 사전에 없지만 이름 아님 |
| ngrrrr | 1 | 1 | 낱말(모르는 낱말로 셈) | 감탄·소리 흉내·말버릇 — 사전에 없지만 이름 아님 |
| ngrrrrr | 1 | 1 | 낱말(모르는 낱말로 셈) | 감탄·소리 흉내·말버릇 — 사전에 없지만 이름 아님 |
| noooooooo | 1 | 1 | 낱말(모르는 낱말로 셈) | 감탄·소리 흉내·말버릇 — 사전에 없지만 이름 아님 |
| october | 1 | 1 | 낱말(모르는 낱말로 셈) | 요일·달 — 가르칠 낱말 |
| ohhh | 1 | 1 | 낱말(모르는 낱말로 셈) | 감탄·소리 흉내·말버릇 — 사전에 없지만 이름 아님 |
| ooooh | 1 | 1 | 낱말(모르는 낱말로 셈) | 감탄·소리 흉내·말버릇 — 사전에 없지만 이름 아님 |
| pappaaa | 1 | 1 | 낱말(모르는 낱말로 셈) | 감탄·소리 흉내·말버릇 — 사전에 없지만 이름 아님 |
| paris | 1 | 1 | 이름 | 나라·지명·언어·행성(사전에 있음) — 이름으로 둠 |
| pfffffffft | 1 | 1 | 낱말(모르는 낱말로 셈) | 감탄·소리 흉내·말버릇 — 사전에 없지만 이름 아님 |
| september | 1 | 1 | 낱말(모르는 낱말로 셈) | 요일·달 — 가르칠 낱말 |
| shhhhh | 1 | 1 | 낱말(모르는 낱말로 셈) | 감탄·소리 흉내·말버릇 — 사전에 없지만 이름 아님 |
| shhhhhh | 1 | 1 | 낱말(모르는 낱말로 셈) | 감탄·소리 흉내·말버릇 — 사전에 없지만 이름 아님 |
| shhhhhhhhh | 1 | 1 | 낱말(모르는 낱말로 셈) | 감탄·소리 흉내·말버릇 — 사전에 없지만 이름 아님 |
| snaaaaake | 1 | 1 | 낱말(모르는 낱말로 셈) | 감탄·소리 흉내·말버릇 — 사전에 없지만 이름 아님 |
| spanish | 1 | 1 | 이름 | 나라·지명·언어·행성(사전에 있음) — 이름으로 둠 |
| sssss | 1 | 1 | 낱말(모르는 낱말로 셈) | 감탄·소리 흉내·말버릇 — 사전에 없지만 이름 아님 |
| sssssssssssss | 1 | 1 | 낱말(모르는 낱말로 셈) | 감탄·소리 흉내·말버릇 — 사전에 없지만 이름 아님 |
| st | 1 | 1 | 낱말(모르는 낱말로 셈) | 감탄·소리 흉내·말버릇 — 사전에 없지만 이름 아님 |
| thooo | 1 | 1 | 낱말(모르는 낱말로 셈) | 감탄·소리 흉내·말버릇 — 사전에 없지만 이름 아님 |
| tvs | 1 | 1 | 낱말(모르는 낱말로 셈) | 감탄·소리 흉내·말버릇 — 사전에 없지만 이름 아님 |
| um | 1 | 1 | 낱말(모르는 낱말로 셈) | 감탄·소리 흉내·말버릇 — 사전에 없지만 이름 아님 |
| vrrrr | 1 | 1 | 낱말(모르는 낱말로 셈) | 감탄·소리 흉내·말버릇 — 사전에 없지만 이름 아님 |
| waaah | 1 | 1 | 낱말(모르는 낱말로 셈) | 감탄·소리 흉내·말버릇 — 사전에 없지만 이름 아님 |
| wheeee | 1 | 1 | 낱말(모르는 낱말로 셈) | 감탄·소리 흉내·말버릇 — 사전에 없지만 이름 아님 |
| wheeeeeee | 1 | 1 | 낱말(모르는 낱말로 셈) | 감탄·소리 흉내·말버릇 — 사전에 없지만 이름 아님 |
| whoaaa | 1 | 1 | 낱말(모르는 낱말로 셈) | 감탄·소리 흉내·말버릇 — 사전에 없지만 이름 아님 |
| whooooshh | 1 | 1 | 낱말(모르는 낱말로 셈) | 감탄·소리 흉내·말버릇 — 사전에 없지만 이름 아님 |
| whooooshooing | 1 | 1 | 낱말(모르는 낱말로 셈) | 감탄·소리 흉내·말버릇 — 사전에 없지만 이름 아님 |
| whoooshoo | 1 | 1 | 낱말(모르는 낱말로 셈) | 감탄·소리 흉내·말버릇 — 사전에 없지만 이름 아님 |
| whoooshoooo | 1 | 1 | 낱말(모르는 낱말로 셈) | 감탄·소리 흉내·말버릇 — 사전에 없지만 이름 아님 |
| wooooooo | 1 | 1 | 낱말(모르는 낱말로 셈) | 감탄·소리 흉내·말버릇 — 사전에 없지만 이름 아님 |
| wooooshh | 1 | 1 | 낱말(모르는 낱말로 셈) | 감탄·소리 흉내·말버릇 — 사전에 없지만 이름 아님 |
| yaaaaaa | 1 | 1 | 낱말(모르는 낱말로 셈) | 감탄·소리 흉내·말버릇 — 사전에 없지만 이름 아님 |
| yummmm | 1 | 1 | 낱말(모르는 낱말로 셈) | 감탄·소리 흉내·말버릇 — 사전에 없지만 이름 아님 |
| zzzzz | 1 | 1 | 낱말(모르는 낱말로 셈) | 감탄·소리 흉내·말버릇 — 사전에 없지만 이름 아님 |

- 요일·달·God·Mr 류는 대부분 사전 낱말이라 규칙에서 이미 빠진다(아래 「사전 낱말인데 문장 가운데 늘 대문자」). 표는 사전이 놓친 것과 일부러 이름으로 둔 것만.

## 사전 낱말인데 문장 가운데 늘 대문자(이름으로 안 셈 · 위 80)

gogo×60(11권) · amma×56(15권) · pa×36(7권) · tine×34(1권) · james×23(1권) · piggy×22(3권) · poi×22(1권) · boo×21(3권) · pacha×19(1권) · bon×17(1권) · didi×17(3권) · internet×17(1권) · rima×17(1권) · bora×14(2권) · diya×14(1권) · dolly×14(1권) · amish×12(1권) · tone×12(1권) · cape×11(4권) · babu×10(2권) · gul×10(1권) · headmaster×10(1권) · moo×10(4권) · nee×10(2권) · bobby×9(1권) · mina×9(1권) · woodpecker×9(1권) · ghats×8(1권) · quadrilaterals×8(1권) · western×8(2권) · amir×7(1권) · baa×7(2권) · drake×7(1권) · foxy×7(1권) · kingfisher×7(3권) · shin×7(1권) · sloth×7(1권) · ding×6(1권) · muslim×6(1권) · paralympics×6(1권) · polygon×6(1권) · spike×6(1권) · tun×6(1권) · virtual×6(1권) · annual×5(3권) · dash×5(5권) · general×5(1권) · librarian×5(1권) · maa×5(2권) · miranda×5(1권) · mongoose×5(1권) · octagon×5(1권) · turkey×5(1권) · brownie×4(1권) · chairperson×4(1권) · christmas×4(3권) · granddad×4(1권) · hyena×4(2권) · neigh×4(2권) · oriole×4(1권) · pip×4(2권) · sos×4(2권) · ufo×4(1권) · veer×4(1권) · viper×4(1권) · whoever×4(4권) · zag×4(1권) · bollywood×3(2권) · buddhist×3(3권) · equilateral×3(1권) · foundation×3(1권) · hector×3(1권) · heptagon×3(1권) · institute×3(3권) · madam×3(3권) · madras×3(2권) · mayor×3(1권) · mo×3(1권) · nana×3(2권) · pentagons×3(1권)

이 줄에는 Jack·Tom·Lily 처럼 사전에 흔한 낱말로도 있는 이름이 섞인다 — 규칙(사전 낱말 아님)대로 이름으로 세지 않았다(보수 쪽: 그만큼 모르는 낱말로 남음).

## 문장 처음에만 나오는 꼴(이름으로 둠 · 위 60)

sundari×26(1권) · kho×15(1권) · anaya×12(1권) · tlotlego×12(1권) · biramo×10(1권) · esuuk×7(1권) · kicchu×6(1권) · maita×5(1권) · sa×5(1권) · andzani×4(1권) · thaka×4(1권) · tjoeke×4(1권) · zimanz'iinwele×4(1권) · chanri×3(1권) · maharaj×3(1권) · samuel×3(1권) · al×2(1권) · billu×2(1권) · chikki×2(1권) · dooby×2(1권) · imanz'ilokhwe×2(1권) · jock×2(1권) · khotso×2(1권) · maansa×2(1권) · mera×2(1권) · miri×2(1권) · muna×2(1권) · paati×2(1권) · rita×2(1권) · shokoyagi×2(1권) · sophie×2(1권) · sothea×2(1권) · su×2(1권) · veganda×2(1권) · aamaa×1(1권) · abaran×1(1권) · adah×1(1권) · aditya×1(1권) · ajiish×1(1권) · ami×1(1권) · andi×1(1권) · apo×1(1권) · appan×1(1권) · arachis×1(1권) · artocarpus×1(1권) · asanda×1(1권) · aunite×1(1권) · ayator×1(1권) · balwan×1(1권) · beti×1(1권) · birdshook×1(1권) · bu×1(1권) · bubu×1(1권) · chakka×1(1권) · chakraa×1(1권) · chhath×1(1권) · chheda×1(1권) · chhole×1(1권) · chidubem×1(1권) · cicadarolled×1(1권)

## 표본 30(FNV 해시 순 · 결정적) — 눈 검토

| # | 꼴 | 토큰 | 책 | 근거 | 문맥 |
|---:|---|---:|---:|---|---|
| 1 | ganga | 2 | 2 | 나라·지명·언어(사전에 없음) — 이름 | Ghum-Ghum Gharial’s Glorious Adventure: …Ghum-Ghum lives by the great river Ganga with her big, noisy family of ghar… ⁄ Tara Finds Her Stars: …She walked towards the banks of the river Ganga and got into a crowded boat. "Who … |
| 2 | philip | 1 | 1 | 규칙 | A Dancer’s Tale: …Soon Phyllis found love when she met Philip Boyd, a dancer himself! They were … |
| 3 | fubi | 2 | 1 | 규칙 | Esuuk Builds a Bridge: …She gathered her friends: Fubi the Tortoise, Boma the Baboon, and… ⁄ Esuuk Builds a Bridge: …"It's a good start, but add handrails," said Fubi.… |
| 4 | dadi | 3 | 1 | 규칙 | Aaloo-Maaloo-Kaaloo: …Dadi says, "Well done, Maaloo! Go and g… ⁄ Aaloo-Maaloo-Kaaloo: …"Dadi, the potatoes aren't ready yet," s… |
| 5 | kadogo | 5 | 1 | 규칙 | Africa Unity Race: …Kadogo and Juma are friends who love runn… ⁄ Africa Unity Race: …'s go, we can do it! African unity!" cheered Kadogo.… |
| 6 | boishakhi | 1 | 1 | 규칙 | Brave Rima: …ma went to the fair with her uncle. It was a Boishakhi fair! So many colours everywhere. … |
| 7 | lihiya | 1 | 1 | 규칙 | African Day at my School: …Majoni will wear the Eswatini Lihiya. It is a mix of bright colours. We… |
| 8 | fafa | 8 | 1 | 규칙 | Grumpy Cloud: …illed with feelings, there lived a boy named Fafa.… ⁄ Grumpy Cloud: …Fafa was a cheerful boy who loved to ru… |
| 9 | hatchuram | 19 | 1 | 규칙 | Hatchu! Ha-aaa-tchu!: …here lived a man called Ram. He was known as Hatchuram because whenever he sneezed he mad… ⁄ Hatchu! Ha-aaa-tchu!: …HatCHU HATCHU! Malli, the baby, bounced with Hatchuram's hatchu hatchu. Jaggu, the boy, dro… |
| 10 | britain | 2 | 1 | 규칙 | The Cottonwool Doctor: …nd called Ireland, in a country called Great Britain. Margaret was clever and curious. … ⁄ The Cottonwool Doctor: … the first woman to become a doctor in Great Britain. Dr James Barry has shown us that … |
| 11 | nile | 2 | 2 | 나라·지명·언어(사전에 없음) — 이름 | Africa Unity Race: … turned and headed east, following the River Nile to East Africa.… ⁄ Maddy Moona’s Menagerie: …I want a Nile crocodile sent to me by the pharao… |
| 12 | mercury | 2 | 2 | 나라·지명·언어·행성(사전에 있음) — 이름으로 둠 | Leo's Planetary Parade: …er space. Stars twinkled all over the place. Mercury is a small planet spinning fast. "… ⁄ 3…2…1… Blast Off: …Four rocky inner PLANETS -- Mercury, Venus, Earth, Mars -- and four ga… |
| 13 | anton | 19 | 1 | 규칙 | Lynne\'s birthday surprise: … for the party had been hard work. Lynne and Anton had to do most of it themselves as… ⁄ Lynne\'s birthday surprise: …hat's okay, Oupa," said Lynne with a smile. "Anton and I can do it. We just need to f… |
| 14 | andhra | 3 | 3 | 규칙 | The Magic Letter: …Ijas lives in Haryana and Vikram lives in Andhra Pradesh. Even though they live so … ⁄ 3…2…1… Blast Off: …e Satish Dhawan Space Centre in Sriharikota, Andhra Pradesh.… |
| 15 | chidubem | 1 | 1 | 문장 처음에만 · 사전에 없음 | Emotions come and go: …Chidubem is worried about his school work. … |
| 16 | kaage | 24 | 1 | 규칙 | The Generous Crow: …It was dawn. In her nest, Kaage the crow woke up and looked around… ⁄ The Generous Crow: …For a while, Kaage enjoyed the song. Then she got mad… |
| 17 | amanda | 3 | 1 | 규칙 | I’m the Colour of Honey: …My name is Amanda. I live with my Mummy, my Daddy an… ⁄ I’m the Colour of Honey: …"Amanda, show me that smile, that's just l… |
| 18 | priya | 9 | 2 | 규칙 | The Novel Coronavirus: We Can Stay Safe: …Written by Bijal Vachharajani Illustrated by Priya Kuriyan When it's coronavirus time… ⁄ I Spy!: … - Aman, Zoya, Harpreet, Jude, Karan, Maria, Priya (who was very bossy), Rohan, and S… |
| 19 | sonu | 5 | 1 | 규칙 | All About Nepal: …"Aamaa look, the play is starting!" Sonu exclaimed as the curtain opened.… ⁄ All About Nepal: …"Baba, are they going to fight now?" Sonu asked her father.… |
| 20 | diaka | 1 | 1 | 규칙 | The electric fish: …Our village is on the banks of the Diaka River.… |
| 21 | cameroon | 1 | 1 | 규칙 | Africa Unity Race: … ran through Namibia, Angola, DRC, Congo and Cameroon. Runners quickly joined them from … |
| 22 | tanzania | 3 | 3 | 나라·지명·언어(사전에 없음) — 이름 | An Umbrella for Druvi: …om India in October and reach countries like Tanzania in January. On the way, they stop … ⁄ Africa Unity Race: …ake the unity torch to Mount Kilimanjaro, in Tanzania."… |
| 23 | arjun | 31 | 3 | 규칙 | Pranav the Pattern Detective: …"You climb the tree. It's your turn!" says Arjun. Pranav looks up at the tree, and … ⁄ Jadav and The Tree-Place: …Soon, his Arjun, ejar and gulmohar, his koroi, moj… |
| 24 | velaphi | 1 | 1 | 규칙 | Together We're Strong: …ew strong. Ma Monikazi had another baby boy, Velaphi, and another, Qudalele. Finally an… |
| 25 | nepal | 7 | 4 | 나라·지명·언어·행성(사전에 있음) — 이름으로 둠 | We Are All Nepali: …e from so many different communities live in Nepal," said Aliza's brother. "Our langu… ⁄ The Animals Meeting: …beings for making them the national birds of Nepal.… |
| 26 | accra | 6 | 2 | 규칙 | The Big City: …Accra is a very big city. It is the capi… ⁄ The Big City: … city of Ghana. There are a lot of people in Accra. Kwabena and his family live in Ad… |
| 27 | mangu | 1 | 1 | 규칙 | Goodnight, Tinku!: …s a bright moonlit night. All the animals in Mangu's farm were sleeping. Except Tinku!… |
| 28 | piet | 1 | 1 | 규칙 | Miss Helen’s Magical World: …rs. Three men from the village, Jonas Adams, Piet van der Merwe, and Koos Malgas, ma… |
| 29 | spectacled | 2 | 1 | 규칙 | Making Friends with Snakes (But from a Distance): … listen to our story. I'm Naagin, a venomous Spectacled Cobra... and I'm Dhaman, a non-ven… ⁄ Making Friends with Snakes (But from a Distance): …THE BIG FOUR 1. Spectacled Cobra I can easily be identified b… |
| 30 | manav | 1 | 1 | 규칙 | Welcome to the Forest: …3 visually impaired students from the Ananya Manav Sai Samiti, Jabalpur. The students… |

## 눈 검토 결과(사람 아님 · Claude 가 문맥을 읽고 판정 · ai_review)

- 표본 30(위 표): 이름이 아닌데 잡힌 것 **2/30 = 6.7%** — 7 lihiya(에스와티니 옷 이름 · 물건), 29 spectacled(「Spectacled Cobra」 의 형용사 — 사전에 없는 영어 낱말). 경계 2건은 맞음으로 셈: 4 dadi(할머니 부름말 — 이름처럼 쓰임), 23 arjun(대부분 사람 이름 · 한 책은 나무 이름). 나라·지명·언어·행성 9건(ganga·britain·nile·mercury·cameroon·tanzania·nepal·accra·andhra)은 결정대로 이름.
- 빈도 위 60(위 표): 잘못 잡힌 것 0/60 — 모두 사람·동물 이름이거나 이름처럼 쓰는 부름말(bhaiya·ajji·appa·kaka·mme)·지명(India·Africa)·고유명사(Fibonacci).
- 반대 방향(이름인데 놓친 것): 「사전 낱말인데 문장 가운데 늘 대문자」 표의 gogo·amma·pa·tine·james·piggy·didi·rima·diya·dolly·amish·mina·bobby·miranda·hector 처럼 사전에 같은 철자가 있는 이름은 규칙대로 모르는 낱말로 남았다(보수 쪽). 이 표 위 80 중 대략 절반이 이름·부름말이다(눈 판정 · 정밀 집계 안 함).
- 사전이 놓친 영어 낱말(spectacled 류 · 띄어쓰기가 붙은 오탈자 cicadarolled 류)은 대부분 한 책 1~2회라 셈 영향이 작다.


